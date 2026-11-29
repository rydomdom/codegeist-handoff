/**
 * Forge function handlers. Each export is referenced from manifest.yml.
 *
 * Rovo actions and MCP tools receive (payload, context): `payload` holds the
 * action's inputs plus a `context` object describing where the user is.
 */
import { buildHandoffPack as buildPack, summarize } from './pack.js';
import { findPerson, getBaseUrl, getIssuesFor, getMyself, withBlockerOwners } from './jira.js';

const DEFAULT_DAYS = 30;
const MAX_DAYS = 180;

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
    })),
    probablyStale: pack.stale.map((s) => ({ key: s.issue.key, summary: s.issue.summary, url: s.issue.url, idleDays: s.idleDays })),
    finishedRecently: pack.recentlyDone.map((i) => ({ key: i.key, summary: i.summary, url: i.url })),
    recentPages: pack.docs.map((p) => ({ title: p.title, url: p.url, space: p.space })),
    whoToAsk: pack.contacts.map((c) => ({ name: c.person.displayName, knowsAbout: c.items })),
  };
}

/**
 * Rovo action + MCP tool: build a handoff pack for a person (or for the
 * person asking, when no name is given).
 */
export async function buildHandoffPack(payload) {
  const days = windowDays(payload?.days);
  const who = (payload?.person ?? '').trim();

  const me = await getMyself();
  const person = who ? await findPerson(who) : me;
  if (!person) {
    return { error: `I couldn't find anyone matching "${who}". Try their full name or email address.` };
  }

  const baseUrl = await getBaseUrl();
  const issues = await withBlockerOwners(await getIssuesFor(person.accountId, days, baseUrl));
  const pack = buildPack({ person, issues, pages: [], now: new Date(), sinceDays: days, askerId: me?.accountId });
  return packForAgent(pack);
}
