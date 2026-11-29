/**
 * Builds a handoff pack from a person's Jira issues and Confluence pages.
 *
 * Pure functions only: no network, no Forge APIs. Everything that talks to
 * Atlassian lives in src/jira.js and src/confluence.js and hands normalized
 * records to these functions, so the ranking and wording are fully testable.
 *
 * Normalized issue:
 *   { key, summary, url, status, statusCategory: 'new'|'indeterminate'|'done',
 *     priority, dueDate: 'YYYY-MM-DD'|null, updated: ISO, created: ISO,
 *     resolutionDate: ISO|null, assignee: Person|null, reporter: Person|null,
 *     blockedBy: [{ key, summary, statusCategory, owner?: Person }], commenters: Person[] }
 * Normalized page:
 *   { id, title, url, space, lastModified: ISO, contributors: Person[],
 *     mentions?: issue keys it mentions, editedByPerson?: boolean }
 * Person: { accountId, displayName }
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const PRIORITY_WEIGHT = { highest: 3, high: 2, medium: 1, low: 0, lowest: 0 };

/** Recently edited pages shown when they don't mention any of the person's tickets. */
export const MAX_EDITED_ONLY_PAGES = 5;

/**
 * Pages Atlassian creates on every new site, attributed to the admin. They
 * look like recent edits but say nothing about anyone's work.
 */
export function isStarterPage(page) {
  const t = (page?.title ?? '').trim();
  return /^Template - /i.test(t) || /^(Overview|My first space|Getting started in Confluence( from Jira)?)$/i.test(t);
}

/** Untouched this long, an open item is probably abandoned rather than urgent. */
export const STALE_IDLE_DAYS = 60;
/** ...unless it is due soon or only slightly overdue. */
export const STALE_OVERDUE_DAYS = 30;

/**
 * Real Jira projects collect old tickets nobody will do. Ranking those by
 * "overdue by 600 days" would bury the real work, so they get their own
 * list: confirm with the team, then close or re-plan.
 */
export function isStale(issue, now, timeZone) {
  const idle = daysSince(issue.updated, now);
  if (idle === null || idle < STALE_IDLE_DAYS) return false;
  const due = daysUntil(issue.dueDate, now, timeZone);
  return due === null || due < -STALE_OVERDUE_DAYS;
}

/** Today's calendar date (YYYY-MM-DD) in a time zone; UTC when none is known. */
export function todayIn(now, timeZone) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

const dayNumber = (ymd) => {
  const t = Date.parse(`${ymd}T00:00:00Z`);
  return Number.isNaN(t) ? null : Math.round(t / DAY_MS);
};

/**
 * Whole calendar days from today (in `timeZone`) until `dateStr`; negative
 * when overdue. Calendar dates, not instants: an item due today stays "due
 * today" all day wherever the reader is.
 */
export function daysUntil(dateStr, now, timeZone) {
  if (!dateStr) return null;
  const due = dayNumber(dateStr);
  const today = dayNumber(todayIn(now, timeZone));
  return due === null || today === null ? null : due - today;
}

/** A YYYY-MM-DD string, or null. */
export const validDate = (s) => {
  // Accept "2026-12-15" and also a full ISO time like "2026-12-15T00:00:00.000Z".
  const m = typeof s === 'string' ? s.trim().match(/^(\d{4}-\d{2}-\d{2})(?:$|T)/) : null;
  return m && dayNumber(m[1]) !== null ? m[1] : null;
};

const shortDate = (ymd) =>
  new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Whole days since an ISO timestamp. */
export function daysSince(iso, now) {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return Math.floor((now.getTime() - t) / DAY_MS);
}

/** Unresolved blockers only: a "blocked by" link to an issue that is done no longer blocks. */
export function openBlockers(issue) {
  return (issue.blockedBy ?? []).filter((b) => b.statusCategory !== 'done');
}

/**
 * Scores one open issue and explains the score in plain words, so the pack
 * can say *why* something is near the top instead of just ordering it.
 */
export function scoreIssue(issue, now, { away = null, timeZone } = {}) {
  const reasons = [];
  let score = 0;

  const due = daysUntil(issue.dueDate, now, timeZone);
  // A due date more than a month gone is fiction, not urgency: it shouldn't
  // also collect priority and "in progress" points and land in Start here.
  const dateUntrusted = due !== null && due < -STALE_OVERDUE_DAYS;
  if (dateUntrusted) {
    score += 1;
    reasons.push(`due date passed ${-due} days ago, needs a new date`);
  } else if (due !== null && due < 0) {
    score += 5;
    reasons.push(`overdue by ${-due} day${-due === 1 ? '' : 's'}`);
  } else if (due !== null && due <= 7) {
    score += 3;
    reasons.push(due === 0 ? 'due today' : `due in ${due} day${due === 1 ? '' : 's'}`);
  }

  // The point of a handoff: what falls due while they're out is someone
  // else's problem now, so it always makes Start here.
  if (!dateUntrusted && away && issue.dueDate && issue.dueDate >= away.from && issue.dueDate <= away.until) {
    score += 4;
    // One reason, not two: replace "due in 4 days" with the date and why.
    const i = reasons.findIndex((r) => r === 'due today' || r.startsWith('due in '));
    const text = `due ${shortDate(issue.dueDate)}, while they're away`;
    if (i >= 0) reasons[i] = text;
    else reasons.push(text);
  }

  // Blockers stay strong either way: someone has to unblock it.
  const blockers = openBlockers(issue);
  const statusSaysBlocked = /\bblocked\b/i.test(issue.status ?? '');
  if (blockers.length > 0) {
    score += 4;
    const who = (b) =>
      !b.owner ? b.key : b.owner.accountId === issue.assignee?.accountId ? `${b.key} (also theirs)` : `${b.key} (${b.owner.displayName})`;
    reasons.push(`blocked by ${blockers.map(who).join(', ')}`);
  } else if (statusSaysBlocked) {
    score += 4;
    reasons.push(`status is "${issue.status}"`);
  }

  if (!dateUntrusted) {
    const p = PRIORITY_WEIGHT[(issue.priority ?? '').toLowerCase()] ?? 0;
    if (p >= 2) {
      score += p;
      reasons.push(`${issue.priority} priority`);
    }
    if (issue.statusCategory === 'indeterminate') {
      score += 2;
      reasons.push('in progress');
    }
  }

  const idle = daysSince(issue.updated, now);
  if (idle !== null && idle >= 14) {
    score += 1;
    reasons.push(`no updates for ${idle} days`);
  }

  return { score, reasons };
}

/**
 * People who can help with an item, most useful first: whoever owns an open
 * blocker (they can unblock it), then the reporter, then commenters.
 * `excludeIds` leaves out the person handing off and the person asking:
 * "ask yourself" is not advice.
 */
export function collaborators(issue, excludeIds) {
  const exclude = new Set(typeof excludeIds === 'string' ? [excludeIds] : excludeIds ?? []);
  const counts = new Map();
  const add = (p, weight) => {
    if (!p?.accountId || exclude.has(p.accountId)) return;
    const cur = counts.get(p.accountId) ?? { person: p, weight: 0 };
    cur.weight += weight;
    counts.set(p.accountId, cur);
  };
  for (const b of openBlockers(issue)) add(b.owner, 3);
  add(issue.reporter, 2);
  for (const c of issue.commenters ?? []) add(c, 1);
  return [...counts.values()].sort((a, b) => b.weight - a.weight).map((c) => c.person);
}

/** { from, until } as YYYY-MM-DD with from <= until, or null when not given or invalid. */
export function normalizeAway(away) {
  const from = validDate(away?.from);
  const until = validDate(away?.until) ?? from;
  if (!from) return null;
  return from <= until ? { from, until } : { from: until, until: from };
}

/**
 * The whole pack. `since` bounds "recent" activity; `now` is injected so the
 * output is reproducible in tests and in the demo.
 */
export function buildHandoffPack({ person, issues, pages, now = new Date(), sinceDays = 30, askerId = null, away = null, timeZone, notes = [], goals = [] }) {
  away = normalizeAway(away);
  const exclude = [person.accountId, askerId].filter(Boolean);
  const open = issues.filter((i) => i.statusCategory !== 'done' && i.assignee?.accountId === person.accountId);

  const stale = open
    .filter((i) => isStale(i, now, timeZone))
    .sort((a, b) => (a.updated ?? '').localeCompare(b.updated ?? '') || a.key.localeCompare(b.key))
    .map((issue) => ({ issue, idleDays: daysSince(issue.updated, now) }));

  const ranked = open
    .filter((i) => !isStale(i, now, timeZone))
    .map((issue) => ({ issue, ...scoreIssue(issue, now, { away, timeZone }), askFirst: collaborators(issue, exclude)[0] ?? null }))
    .sort((a, b) => b.score - a.score || (a.issue.dueDate ?? '9999').localeCompare(b.issue.dueDate ?? '9999') || a.issue.key.localeCompare(b.issue.key));

  const needsAttention = ranked.filter((r) => r.score >= 4);
  const dueWhileAway = away ? ranked.filter((r) => r.reasons.some((x) => x.endsWith("while they're away"))).length : 0;

  const recentlyDone = issues
    .filter((i) => i.statusCategory === 'done' && (daysSince(i.resolutionDate ?? i.updated, now) ?? Infinity) <= sinceDays)
    .sort((a, b) => (b.resolutionDate ?? b.updated).localeCompare(a.resolutionDate ?? a.updated));

  // Pages that mention the person's open work matter however old they are;
  // pages they merely edited only count inside the window.
  const sorted = [...pages]
    .filter((p) => (p.mentions?.length ?? 0) > 0 || ((daysSince(p.lastModified, now) ?? Infinity) <= sinceDays && !isStarterPage(p)))
    .sort(
      (a, b) =>
        (b.mentions?.length ?? 0) - (a.mentions?.length ?? 0) ||
        (b.lastModified ?? '').localeCompare(a.lastModified ?? ''),
    );
  // Pages tied to their tickets are the point; keep only a few merely-edited ones.
  const docs = [
    ...sorted.filter((p) => p.mentions?.length),
    ...sorted.filter((p) => !p.mentions?.length).slice(0, MAX_EDITED_ONLY_PAGES),
  ];

  // Who to ask overall: everyone tied to the open work, most involved first.
  const contactWeight = new Map();
  for (const r of ranked) {
    for (const [i, p] of collaborators(r.issue, exclude).entries()) {
      const cur = contactWeight.get(p.accountId) ?? { person: p, weight: 0, items: new Set() };
      cur.weight += i === 0 ? 2 : 1;
      cur.items.add(r.issue.key);
      contactWeight.set(p.accountId, cur);
    }
  }
  const contacts = [...contactWeight.values()]
    .sort((a, b) => b.weight - a.weight || a.person.displayName.localeCompare(b.person.displayName))
    .map((c) => ({ person: c.person, items: [...c.items].sort() }));

  return {
    person,
    generatedAt: now.toISOString(),
    sinceDays,
    away,
    notes,
    counts: { open: open.length, active: ranked.length, stale: stale.length, needsAttention: needsAttention.length, dueWhileAway, recentlyDone: recentlyDone.length, docs: docs.length },
    openWork: ranked,
    needsAttention,
    stale,
    recentlyDone,
    docs,
    contacts,
    goals,
  };
}

/** One-paragraph summary the agent can say out loud before the details. */
export function summarize(pack) {
  const { counts, person } = pack;
  if (counts.open === 0 && counts.recentlyDone === 0 && counts.docs === 0 && !(pack.goals ?? []).length && !(pack.notes ?? []).length) {
    return `${person.displayName} has no open Jira work, nothing finished in the last ${pack.sinceDays} days, and no recent Confluence pages. There is nothing to hand off.`;
  }
  const parts = [`${person.displayName} has ${counts.open} open item${counts.open === 1 ? '' : 's'}`];
  if (counts.needsAttention > 0) parts.push(`${counts.needsAttention} need${counts.needsAttention === 1 ? 's' : ''} attention first`);
  if (counts.stale > 0) parts.push(`${counts.stale} look${counts.stale === 1 ? 's' : ''} stale (untouched for ${STALE_IDLE_DAYS}+ days)`);
  parts.push(`${counts.recentlyDone} finished in the last ${pack.sinceDays} days`);
  parts.push(`${counts.docs} related Confluence page${counts.docs === 1 ? '' : 's'}`);
  const owned = (pack.goals ?? []).filter((g) => g.owns).length;
  if (owned > 0) parts.push(`owns ${owned} active goal${owned === 1 ? '' : 's'} or project${owned === 1 ? '' : 's'}`);
  const top = pack.needsAttention[0];
  const lead = top ? ` Start with ${top.issue.key} (${top.reasons.join(', ')}).` : '';
  const away = pack.away
    ? ` Away ${shortDate(pack.away.from)}${pack.away.until !== pack.away.from ? ` to ${shortDate(pack.away.until)}` : ''}: ${counts.dueWhileAway} item${counts.dueWhileAway === 1 ? '' : 's'} fall${counts.dueWhileAway === 1 ? 's' : ''} due while they're out.`
    : '';
  // Notes are shown separately (agent payload, page banner, published page), not repeated here.
  return `${parts.join(', ')}.${away}${lead}`;
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const link = (url, text) => (url ? `<a href="${esc(url)}">${esc(text)}</a>` : esc(text));

/** Confluence storage format (XHTML) for publishing the pack as a page. */
export function renderStorage(pack) {
  const out = [];
  out.push(`<p><em>Generated ${esc(pack.generatedAt.slice(0, 10))} by Handoff. Activity window: last ${pack.sinceDays} days.</em></p>`);
  out.push(`<p>${esc(summarize(pack))}</p>`);
  if (pack.notes?.length) out.push(`<p><strong>Incomplete data:</strong> ${esc(pack.notes.join(' '))}</p>`);

  out.push('<h2>Start here</h2>');
  if (pack.needsAttention.length === 0) out.push('<p>Nothing is overdue, blocked or urgent.</p>');
  else {
    out.push('<ol>');
    for (const r of pack.needsAttention) {
      const ask = r.askFirst ? ` Ask: ${esc(r.askFirst.displayName)}.` : '';
      out.push(`<li>${link(r.issue.url, r.issue.key)} ${esc(r.issue.summary)}: ${esc(r.reasons.join(', '))}.${ask}</li>`);
    }
    out.push('</ol>');
  }

  out.push('<h2>All open work</h2>');
  if (pack.openWork.length === 0) out.push('<p>No open Jira items.</p>');
  else {
    out.push('<table><tbody><tr><th>Issue</th><th>Status</th><th>Due</th><th>Why it matters</th><th>Ask</th></tr>');
    for (const r of pack.openWork) {
      out.push(
        `<tr><td>${link(r.issue.url, r.issue.key)} ${esc(r.issue.summary)}</td><td>${esc(r.issue.status)}</td><td>${esc(r.issue.dueDate ?? '')}</td><td>${esc(r.reasons.join(', ') || 'routine')}</td><td>${esc(r.askFirst?.displayName ?? '')}</td></tr>`,
      );
    }
    out.push('</tbody></table>');
  }

  if (pack.stale.length > 0) {
    out.push('<h2>Probably stale: confirm or close</h2>');
    out.push(`<p>Open, but untouched for ${STALE_IDLE_DAYS}+ days. Check with the team before anyone picks these up.</p>`);
    out.push(`<ul>${pack.stale.map((s) => `<li>${link(s.issue.url, s.issue.key)} ${esc(s.issue.summary)} (no updates for ${s.idleDays} days)</li>`).join('')}</ul>`);
  }

  out.push(`<h2>Finished recently</h2>`);
  if (pack.recentlyDone.length === 0) out.push('<p>None in this window.</p>');
  else out.push(`<ul>${pack.recentlyDone.map((i) => `<li>${link(i.url, i.key)} ${esc(i.summary)}</li>`).join('')}</ul>`);

  out.push('<h2>Related pages</h2>');
  if (pack.docs.length === 0) out.push('<p>No pages mention this work, and none were edited in this window.</p>');
  else {
    const why = (p) => [p.mentions?.length ? `mentions ${p.mentions.join(', ')}` : null, p.editedByPerson ? 'recently edited by them' : null].filter(Boolean).join('; ');
    out.push(`<ul>${pack.docs.map((p) => `<li>${link(p.url, p.title)}${p.space ? ` (${esc(p.space)})` : ''}${why(p) ? `: ${esc(why(p))}` : ''}</li>`).join('')}</ul>`);
  }

  if (pack.goals?.length) {
    out.push('<h2>Goals and projects</h2>');
    out.push('<p>From Teamwork Graph. Owned items need someone to drive them while they are away.</p>');
    out.push(`<ul>${pack.goals.map((g) => `<li>${link(g.url, g.name)} (${g.kind}${g.owns ? ', owner' : ', contributor'}${g.due ? `, due ${esc(g.due)}` : ''})</li>`).join('')}</ul>`);
  }

  out.push('<h2>Who to ask</h2>');
  if (pack.contacts.length === 0) out.push('<p>No collaborators found on the open work.</p>');
  else out.push(`<ul>${pack.contacts.map((c) => `<li>${esc(c.person.displayName)}: ${esc(c.items.join(', '))}</li>`).join('')}</ul>`);

  return out.join('\n');
}
