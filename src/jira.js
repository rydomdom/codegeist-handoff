/**
 * Everything that reads from Jira. Calls run *as the user* who asked, so the
 * pack only ever contains issues that person is allowed to see.
 *
 * The rest of the app never touches raw Jira JSON: normalizeIssue() turns each
 * search result into the small shape that src/pack.js documents.
 */
import api, { route } from '@forge/api';
import { ISSUE_FIELDS, attachBlockerOwners, choosePerson, normalizeIssue, openBlockerKeys, person } from './normalize.js';

/** Most open issues read for one pack (most recently updated first). */
export const ISSUE_LIMIT = 200;

/** Account IDs go into JQL; refuse anything that isn't one (they're like 712020:abc-123). */
export function assertAccountId(accountId) {
  if (typeof accountId !== 'string' || !/^[A-Za-z0-9:_-]{1,128}$/.test(accountId)) {
    throw new Error('That is not a valid Atlassian account ID.');
  }
}

async function jiraJson(response, what) {
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Jira ${what} failed (${response.status}): ${text.slice(0, 300)}`);
  }
  return response.json();
}

/** The site's base address (e.g. https://example.atlassian.net). */
export async function getBaseUrl() {
  const res = await api.asUser().requestJira(route`/rest/api/3/serverInfo`);
  const info = await jiraJson(res, 'server info');
  return info.baseUrl;
}

/** The person who is asking, as a Person. */
export async function getMyself() {
  const res = await api.asUser().requestJira(route`/rest/api/3/myself`);
  const me = await jiraJson(res, 'current user lookup');
  return { ...person(me), timeZone: me.timeZone ?? null };
}

/**
 * Finds a person by name or email: { person } or { candidates } (see
 * choosePerson in normalize.js for the matching rules).
 */
export async function findPerson(query) {
  const res = await api.asUser().requestJira(route`/rest/api/3/user/search?query=${query}&maxResults=20`);
  const users = (await jiraJson(res, 'user search')).filter((u) => u.accountType === 'atlassian');
  return choosePerson(query, users);
}

/**
 * Issues relevant to a handoff: everything the person is assigned and hasn't
 * finished, plus anything assigned to them that moved to Done in the window.
 * (statusCategoryChangedDate, not resolved: team-managed projects often reach
 * Done without a resolution.)
 * Pages through Jira's enhanced search until done or `limit` is reached.
 */
export async function getIssuesFor(accountId, sinceDays, baseUrl, limit = ISSUE_LIMIT) {
  assertAccountId(accountId);
  const jql =
    `assignee = "${accountId}" AND (statusCategory != Done OR statusCategoryChangedDate >= -${sinceDays}d) ORDER BY updated DESC`;
  const issues = [];
  let nextPageToken;
  do {
    const body = { jql, fields: ISSUE_FIELDS, maxResults: 50, ...(nextPageToken ? { nextPageToken } : {}) };
    const res = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const page = await jiraJson(res, 'issue search');
    for (const raw of page.issues ?? []) issues.push(normalizeIssue(raw, baseUrl));
    nextPageToken = page.nextPageToken;
  } while (nextPageToken && issues.length < limit);
  // Say so when there was more than we read, instead of presenting a partial
  // list as the whole picture.
  return { issues: issues.slice(0, limit), truncated: Boolean(nextPageToken) || issues.length > limit };
}

/**
 * Looks up who owns each open blocker (one search for all of them), so the
 * pack can say "blocked by MC-70 (Kevin Campbell)" and point at the person
 * who can unblock it. Blockers the user can't see are simply left as-is.
 */
export async function withBlockerOwners(issues) {
  const keys = openBlockerKeys(issues).slice(0, 100);
  if (keys.length === 0) return { issues, ownersIncomplete: false };
  const budget = { calls: MAX_OWNER_LOOKUPS, exhausted: false };
  const owners = await ownersOf(keys, 0, budget);
  return { issues: attachBlockerOwners(issues, owners), ownersIncomplete: budget.exhausted };
}

/** Most Jira calls spent finding blocker owners, so the page stays inside Forge's 25 s limit. */
const MAX_OWNER_LOOKUPS = 12;

/**
 * Assignees for a set of issue keys. One issue in a project the viewer can't
 * see makes JQL reject the whole query, so on failure split the keys and try
 * each half, down to single keys; the unreadable ones are simply skipped.
 */
async function ownersOf(keys, depth, budget) {
  if (budget.calls <= 0) {
    budget.exhausted = true;
    return {};
  }
  budget.calls -= 1;
  try {
    const res = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ jql: `key in (${keys.join(',')})`, fields: ['assignee'], maxResults: keys.length }),
    });
    const page = await jiraJson(res, 'blocker lookup');
    const owners = {};
    for (const raw of page.issues ?? []) {
      const owner = person(raw.fields?.assignee);
      if (owner) owners[raw.key] = owner;
    }
    return owners;
  } catch (err) {
    // Only a 400 means one unreadable key spoiled the query; anything else
    // (rate limit, outage) would just multiply into a storm of calls.
    if (!/\(400\)/.test(err.message) || keys.length === 1 || depth >= 7) {
      console.warn(`Skipping blocker owners for ${keys.join(',')}: ${err.message}`);
      return {};
    }
    const mid = Math.ceil(keys.length / 2);
    const [a, b] = await Promise.all([ownersOf(keys.slice(0, mid), depth + 1, budget), ownersOf(keys.slice(mid), depth + 1, budget)]);
    return { ...a, ...b };
  }
}

/** A person by account ID (from a user picker), or null. */
export async function getPersonById(accountId) {
  assertAccountId(accountId);
  const res = await api.asUser().requestJira(route`/rest/api/3/user?accountId=${accountId}`);
  if (res.status === 404) return null;
  const u = await jiraJson(res, 'user lookup');
  return { ...person(u), deactivated: u.active === false };
}
