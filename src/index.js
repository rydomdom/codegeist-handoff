/**
 * Forge function handlers. Each export is referenced from manifest.yml.
 *
 * Rovo actions and MCP tools receive (payload, context): `payload` holds the
 * action's inputs plus a `context` object describing where the user is.
 */
import { buildHandoffPack as buildPack, isStale, normalizeAway, renderStorage, summarize, todayIn } from './pack.js';
import { getRelevantPages, publishPage } from './confluence.js';
import { getGoalsAndProjects } from './graph.js';
import { ISSUE_LIMIT, findPerson, getBaseUrl, getIssuesFor, getMyself, getPersonById, withBlockerOwners } from './jira.js';

const DEFAULT_DAYS = 30;
const MAX_DAYS = 180;
/** How many stale items to show in chat. */
const STALE_SHOWN = 5;
/** How many goals/projects to show in chat and on the Jira page (the published page lists all). */
const GOALS_SHOWN = 10;
/** Open issues to look up related Confluence pages for (one search each). */
const MAX_PAGE_LOOKUPS = 10;

/** Clamps the user's window to something sensible; defaults to 30 days. */
export function windowDays(input) {
  const n = Number.parseInt(input, 10);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_DAYS;
  return Math.min(n, MAX_DAYS);
}

/** Compact, agent-friendly view of a pack: the summary first, then the detail. */
export function packForAgent(pack) {
  return {
    summary: summarize(pack),
    person: pack.person.displayName,
    windowDays: pack.sinceDays,
    away: pack.away,
    notes: pack.notes,
    startHere: pack.needsAttention.map((r) => ({
      key: r.issue.key,
      summary: r.issue.summary,
      url: r.issue.url,
      why: r.reasons,
      ask: r.askFirst?.displayName ?? null,
    })),
    openWork: pack.openWork.map((r) => ({
      key: r.issue.key,
      summary: r.issue.summary,
      status: r.issue.status,
      due: r.issue.dueDate,
      url: r.issue.url,
      why: r.reasons,
      ask: r.askFirst?.displayName ?? null,
    })),
    // The oldest few are enough to make the point in chat; the published
    // Confluence page lists all of them.
    probablyStale: pack.stale.slice(0, STALE_SHOWN).map((s) => ({ key: s.issue.key, summary: s.issue.summary, url: s.issue.url, idleDays: s.idleDays })),
    probablyStaleTotal: pack.stale.length,
    probablyStaleMore: Math.max(0, pack.stale.length - STALE_SHOWN),
    finishedRecently: pack.recentlyDone.map((i) => ({ key: i.key, summary: i.summary, url: i.url })),
    relatedPages: pack.docs.map((p) => ({ title: p.title, url: p.url, space: p.space, mentions: p.mentions ?? [], editedByThem: Boolean(p.editedByPerson) })),
    goalsAndProjects: pack.goals.slice(0, GOALS_SHOWN),
    goalsAndProjectsMore: Math.max(0, pack.goals.length - GOALS_SHOWN),
    whoToAsk: pack.contacts.map((c) => ({ name: c.person.displayName, knowsAbout: c.items })),
  };
}

/** Turns an unexpected failure into the { error } shape every caller already handles. */
async function safely(what, fn) {
  try {
    return await fn();
  } catch (err) {
    console.error(`${what} failed: ${err.stack ?? err.message}`);
    return { error: `Handoff couldn't ${what}: ${err.message}. Try again; if it keeps happening, check you can open Jira and Confluence normally.` };
  }
}

/**
 * Shared by the Rovo actions and the Jira page: resolves the person, reads
 * Jira, Confluence and Teamwork Graph as the asking user, and builds the pack.
 * Returns { error } for bad input or unexpected failures, never throws.
 */
export async function makePack(payload) {
  return safely('build the pack', () => makePackUnsafe(payload));
}

async function makePackUnsafe(payload) {
  const days = windowDays(payload?.days);
  const who = (payload?.person ?? '').trim();

  const me = await getMyself();
  let person = me;
  if (payload?.accountId) {
    person = await getPersonById(payload.accountId);
  } else if (who) {
    const found = await findPerson(who);
    if (found.candidates) {
      return { error: `More than one person matches "${who}": ${found.candidates.join('; ')}. Which one did you mean?`, candidates: found.candidates };
    }
    person = found.person;
  }
  if (!person) {
    return { error: `I couldn't find anyone matching "${who}". Try their full name or email address.` };
  }

  const baseUrl = await getBaseUrl();
  const now = new Date();
  const timeZone = me?.timeZone ?? undefined;
  let away = normalizeAway({ from: payload?.awayFrom, until: payload?.awayUntil });
  const pastAway = away && away.until < todayIn(now, timeZone) ? away : null;
  if (pastAway) away = null; // a leave that already ended can't fall due "while they're away"
  const { issues: raw, truncated } = await getIssuesFor(person.accountId, days, baseUrl);
  const { issues, ownersIncomplete } = await withBlockerOwners(raw);
  // Look for pages about the person's live work (not the stale backlog).
  const liveKeys = issues
    .filter((i) => i.statusCategory !== 'done' && i.assignee?.accountId === person.accountId && !isStale(i, now, timeZone))
    .map((i) => i.key)
    .slice(0, MAX_PAGE_LOOKUPS);
  const [{ pages, unavailable }, graph] = await Promise.all([
    getRelevantPages(person.accountId, days, liveKeys, baseUrl),
    getGoalsAndProjects(person.accountId),
  ]);

  const notes = [];
  if (person.deactivated) notes.push(`${person.displayName}'s account is deactivated, so nobody is watching this work.`);
  if (truncated) notes.push(`Showing the ${ISSUE_LIMIT} most recently updated issues; there are more.`);
  if (unavailable) notes.push(unavailable);
  if (ownersIncomplete) notes.push("Some blockers are in projects you can't see, so not every blocker's owner is named.");
  if (pastAway) notes.push(`The away dates (${pastAway.from} to ${pastAway.until}) are in the past, so they were ignored.`);
  else if (!away && (String(payload?.awayFrom ?? '').trim() || String(payload?.awayUntil ?? '').trim())) {
    notes.push(`The away dates ("${payload?.awayFrom ?? ''}" to "${payload?.awayUntil ?? ''}") couldn't be read; use YYYY-MM-DD.`);
  }
  if (graph.unavailable) notes.push(graph.unavailable);

  const pack = buildPack({ person, issues, pages, now, sinceDays: days, askerId: me?.accountId, away, timeZone, notes, goals: graph.items });
  return { pack, baseUrl, askerId: me?.accountId };
}

/** Rovo action + MCP tool: build a handoff pack (for the asker when no person is given). */
export async function buildHandoffPack(payload) {
  const result = await makePack(payload);
  return result.error ? result : packForAgent(result.pack);
}

/**
 * Rovo action + MCP tool: build the pack and publish it as a Confluence page,
 * in the given space or the asker's personal space.
 */
export async function publishHandoffPage(payload) {
  const result = await makePack(payload);
  if (result.error) return result;
  return publishPack(result, payload?.spaceKey);
}

/** Publishes an already-built pack; shared with the Jira page. */
export async function publishPack({ pack, baseUrl, askerId }, spaceKey) {
  try {
    const page = await publishPage({
      title: `Handoff: ${pack.person.displayName} (${pack.generatedAt.slice(0, 10)})`,
      storage: renderStorage(pack),
      spaceKey,
      askerId,
      baseUrl,
    });
    return { published: true, title: page.title, url: page.url, space: page.space, summary: summarize(pack) };
  } catch (err) {
    return { error: `The pack was built but couldn't be published: ${err.message}` };
  }
}
