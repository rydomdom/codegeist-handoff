/**
 * Forge function handlers. Each export is referenced from manifest.yml.
 *
 * Rovo actions and MCP tools receive (payload, context): `payload` holds the
 * action's inputs plus a `context` object describing where the user is.
 */
import { buildHandoffPack as buildPack, isStale, renderStorage, summarize } from './pack.js';
import { getRelevantPages, publishPage } from './confluence.js';
import { findPerson, getBaseUrl, getIssuesFor, getMyself, getPersonById, withBlockerOwners } from './jira.js';

const DEFAULT_DAYS = 30;
const MAX_DAYS = 180;
/** How many stale items to show in chat. */
const STALE_SHOWN = 5;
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
    whoToAsk: pack.contacts.map((c) => ({ name: c.person.displayName, knowsAbout: c.items })),
  };
}

/**
 * Shared by the Rovo actions and the Jira page: resolves the person, reads Jira and Confluence as
 * the asking user, and builds the pack. Returns { error } for bad input.
 */
/** Turns an unexpected failure into the { error } shape every caller already handles. */
async function safely(what, fn) {
  try {
    return await fn();
  } catch (err) {
    console.error(`${what} failed: ${err.stack ?? err.message}`);
    return { error: `Handoff couldn't ${what}: ${err.message}. Try again; if it keeps happening, check you can open Jira and Confluence normally.` };
  }
}

export async function makePack(payload) {
  return safely('build the pack', () => makePackUnsafe(payload));
}

async function makePackUnsafe(payload) {
  const days = windowDays(payload?.days);
  const who = (payload?.person ?? '').trim();

  const me = await getMyself();
  const person = payload?.accountId ? await getPersonById(payload.accountId) : who ? await findPerson(who) : me;
  if (!person) {
    return { error: `I couldn't find anyone matching "${who}". Try their full name or email address.` };
  }

  const baseUrl = await getBaseUrl();
  const now = new Date();
  const issues = await withBlockerOwners(await getIssuesFor(person.accountId, days, baseUrl));
  // Look for pages about the person's live work (not the stale backlog).
  const liveKeys = issues
    .filter((i) => i.statusCategory !== 'done' && i.assignee?.accountId === person.accountId && !isStale(i, now))
    .map((i) => i.key)
    .slice(0, MAX_PAGE_LOOKUPS);
  const pages = await getRelevantPages(person.accountId, days, liveKeys, baseUrl);
  const pack = buildPack({ person, issues, pages, now, sinceDays: days, askerId: me?.accountId });
  return { pack, baseUrl, askerId: me?.accountId };
}

export async function buildHandoffPack(payload) {
  const result = await makePack(payload);
  return result.error ? result : packForAgent(result.pack);
}

/**
 * Rovo action + MCP tool: build the pack and publish it as a Confluence page,
 * in the given space or the asker's personal space.
 */
/**
 * Rovo action + MCP tool: build a handoff pack for a person (or for the
 * person asking, when no name is given).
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
