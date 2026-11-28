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
 *     blockedBy: [{ key, summary, statusCategory }], commenters: Person[] }
 * Normalized page:
 *   { id, title, url, space, lastModified: ISO, contributors: Person[] }
 * Person: { accountId, displayName }
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const PRIORITY_WEIGHT = { highest: 3, high: 2, medium: 1, low: 0, lowest: 0 };

/** Whole days from `now` until `dateStr` (negative when overdue). */
export function daysUntil(dateStr, now) {
  if (!dateStr) return null;
  const due = Date.parse(`${dateStr}T23:59:59Z`);
  if (Number.isNaN(due)) return null;
  return Math.floor((due - now.getTime()) / DAY_MS);
}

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
export function scoreIssue(issue, now) {
  const reasons = [];
  let score = 0;

  const due = daysUntil(issue.dueDate, now);
  if (due !== null && due < 0) {
    score += 5;
    reasons.push(`overdue by ${-due} day${-due === 1 ? '' : 's'}`);
  } else if (due !== null && due <= 7) {
    score += 3;
    reasons.push(due === 0 ? 'due today' : `due in ${due} day${due === 1 ? '' : 's'}`);
  }

  const blockers = openBlockers(issue);
  const statusSaysBlocked = /block/i.test(issue.status ?? '');
  if (blockers.length > 0) {
    score += 4;
    reasons.push(`blocked by ${blockers.map((b) => b.key).join(', ')}`);
  } else if (statusSaysBlocked) {
    score += 4;
    reasons.push(`status is "${issue.status}"`);
  }

  const p = PRIORITY_WEIGHT[(issue.priority ?? '').toLowerCase()] ?? 0;
  if (p >= 2) {
    score += p;
    reasons.push(`${issue.priority} priority`);
  }

  if (issue.statusCategory === 'indeterminate') {
    score += 2;
    reasons.push('in progress');
  }

  const idle = daysSince(issue.updated, now);
  if (idle !== null && idle >= 14) {
    score += 1;
    reasons.push(`no updates for ${idle} days`);
  }

  return { score, reasons };
}

/**
 * People who have worked on an item, minus the person handing off. Ordered by
 * how much they show up, so "who to ask" points at the most involved person.
 */
export function collaborators(issue, personId) {
  const counts = new Map();
  const add = (p, weight) => {
    if (!p?.accountId || p.accountId === personId) return;
    const cur = counts.get(p.accountId) ?? { person: p, weight: 0 };
    cur.weight += weight;
    counts.set(p.accountId, cur);
  };
  add(issue.reporter, 2);
  for (const c of issue.commenters ?? []) add(c, 1);
  return [...counts.values()].sort((a, b) => b.weight - a.weight).map((c) => c.person);
}

/**
 * The whole pack. `since` bounds "recent" activity; `now` is injected so the
 * output is reproducible in tests and in the demo.
 */
export function buildHandoffPack({ person, issues, pages, now = new Date(), sinceDays = 30 }) {
  const open = issues.filter((i) => i.statusCategory !== 'done' && i.assignee?.accountId === person.accountId);

  const ranked = open
    .map((issue) => ({ issue, ...scoreIssue(issue, now), askFirst: collaborators(issue, person.accountId)[0] ?? null }))
    .sort((a, b) => b.score - a.score || (a.issue.dueDate ?? '9999').localeCompare(b.issue.dueDate ?? '9999') || a.issue.key.localeCompare(b.issue.key));

  const needsAttention = ranked.filter((r) => r.score >= 4);

  const recentlyDone = issues
    .filter((i) => i.statusCategory === 'done' && (daysSince(i.resolutionDate ?? i.updated, now) ?? Infinity) <= sinceDays)
    .sort((a, b) => (b.resolutionDate ?? b.updated).localeCompare(a.resolutionDate ?? a.updated));

  const docs = [...pages]
    .filter((p) => (daysSince(p.lastModified, now) ?? Infinity) <= sinceDays)
    .sort((a, b) => b.lastModified.localeCompare(a.lastModified));

  // Who to ask overall: everyone tied to the open work, most involved first.
  const contactWeight = new Map();
  for (const r of ranked) {
    for (const [i, p] of collaborators(r.issue, person.accountId).entries()) {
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
    counts: { open: open.length, needsAttention: needsAttention.length, recentlyDone: recentlyDone.length, docs: docs.length },
    openWork: ranked,
    needsAttention,
    recentlyDone,
    docs,
    contacts,
  };
}

/** One-paragraph summary the agent can say out loud before the details. */
export function summarize(pack) {
  const { counts, person } = pack;
  if (counts.open === 0 && counts.recentlyDone === 0 && counts.docs === 0) {
    return `${person.displayName} has no open Jira work, nothing finished in the last ${pack.sinceDays} days, and no recent Confluence pages. There is nothing to hand off.`;
  }
  const parts = [`${person.displayName} has ${counts.open} open item${counts.open === 1 ? '' : 's'}`];
  if (counts.needsAttention > 0) parts.push(`${counts.needsAttention} need${counts.needsAttention === 1 ? 's' : ''} attention first`);
  parts.push(`${counts.recentlyDone} finished in the last ${pack.sinceDays} days`);
  parts.push(`${counts.docs} recently edited page${counts.docs === 1 ? '' : 's'}`);
  const top = pack.needsAttention[0];
  const lead = top ? ` Start with ${top.issue.key} (${top.reasons.join(', ')}).` : '';
  return `${parts.join(', ')}.${lead}`;
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const link = (url, text) => (url ? `<a href="${esc(url)}">${esc(text)}</a>` : esc(text));

/** Confluence storage format (XHTML) for publishing the pack as a page. */
export function renderStorage(pack) {
  const out = [];
  out.push(`<p><em>Generated ${esc(pack.generatedAt.slice(0, 10))} by Handoff. Activity window: last ${pack.sinceDays} days.</em></p>`);
  out.push(`<p>${esc(summarize(pack))}</p>`);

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

  out.push(`<h2>Finished recently</h2>`);
  if (pack.recentlyDone.length === 0) out.push('<p>None in this window.</p>');
  else out.push(`<ul>${pack.recentlyDone.map((i) => `<li>${link(i.url, i.key)} ${esc(i.summary)}</li>`).join('')}</ul>`);

  out.push('<h2>Recently edited pages</h2>');
  if (pack.docs.length === 0) out.push('<p>None in this window.</p>');
  else out.push(`<ul>${pack.docs.map((p) => `<li>${link(p.url, p.title)}${p.space ? ` (${esc(p.space)})` : ''}</li>`).join('')}</ul>`);

  out.push('<h2>Who to ask</h2>');
  if (pack.contacts.length === 0) out.push('<p>No collaborators found on the open work.</p>');
  else out.push(`<ul>${pack.contacts.map((c) => `<li>${esc(c.person.displayName)}: ${esc(c.items.join(', '))}</li>`).join('')}</ul>`);

  return out.join('\n');
}
