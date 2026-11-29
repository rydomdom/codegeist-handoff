/**
 * Everything that reads from Jira. Calls run *as the user* who asked, so the
 * pack only ever contains issues that person is allowed to see.
 *
 * The rest of the app never touches raw Jira JSON: normalizeIssue() turns each
 * search result into the small shape that src/pack.js documents.
 */
import api, { route } from '@forge/api';
import { ISSUE_FIELDS, attachBlockerOwners, normalizeIssue, openBlockerKeys, person } from './normalize.js';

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
  return person(await jiraJson(res, 'current user lookup'));
}

/**
 * Finds a person by name or email. Returns the best match, or null.
 * Exact display-name matches win over partial ones.
 */
export async function findPerson(query) {
  const res = await api.asUser().requestJira(route`/rest/api/3/user/search?query=${query}&maxResults=10`);
  const users = (await jiraJson(res, 'user search')).filter((u) => u.accountType === 'atlassian' && u.active !== false);
  if (users.length === 0) return null;
  const q = query.trim().toLowerCase();
  const exact = users.find((u) => (u.displayName ?? '').toLowerCase() === q);
  return person(exact ?? users[0]);
}

/**
 * Issues relevant to a handoff: everything the person is assigned and hasn't
 * finished, plus anything assigned to them that moved to Done in the window.
 * (statusCategoryChangedDate, not resolved: team-managed projects often reach
 * Done without a resolution.)
 * Pages through Jira's enhanced search until done or `limit` is reached.
 */
export async function getIssuesFor(accountId, sinceDays, baseUrl, limit = 200) {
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
  return issues.slice(0, limit);
}

/**
 * Looks up who owns each open blocker (one search for all of them), so the
 * pack can say "blocked by MC-70 (Kevin Campbell)" and point at the person
 * who can unblock it. Blockers the user can't see are simply left as-is.
 */
export async function withBlockerOwners(issues) {
  const keys = openBlockerKeys(issues).slice(0, 100);
  if (keys.length === 0) return issues;
  let page;
  try {
    const res = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ jql: `key in (${keys.join(',')})`, fields: ['assignee'], maxResults: keys.length }),
    });
    page = await jiraJson(res, 'blocker lookup');
  } catch (err) {
    // A blocker in a project the viewer can't see makes JQL reject the whole
    // query. Owners are a nice-to-have: keep the pack, skip the names.
    console.warn(`Skipping blocker owners: ${err.message}`);
    return issues;
  }
  const owners = {};
  for (const raw of page.issues ?? []) {
    const owner = person(raw.fields?.assignee);
    if (owner) owners[raw.key] = owner;
  }
  return attachBlockerOwners(issues, owners);
}

/** A person by account ID (from a user picker), or null. */
export async function getPersonById(accountId) {
  const res = await api.asUser().requestJira(route`/rest/api/3/user?accountId=${accountId}`);
  if (res.status === 404) return null;
  return person(await jiraJson(res, 'user lookup'));
}
