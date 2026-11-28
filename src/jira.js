/**
 * Everything that reads from Jira. Calls run *as the user* who asked, so the
 * pack only ever contains issues that person is allowed to see.
 *
 * The rest of the app never touches raw Jira JSON: normalizeIssue() turns each
 * search result into the small shape that src/pack.js documents.
 */
import api, { route } from '@forge/api';

/** Fields requested from Jira search; only what the pack uses. */
export const ISSUE_FIELDS = [
  'summary',
  'status',
  'priority',
  'duedate',
  'updated',
  'created',
  'resolutiondate',
  'assignee',
  'reporter',
  'issuelinks',
  'comment',
];

const person = (u) => (u ? { accountId: u.accountId, displayName: u.displayName ?? 'Unknown' } : null);

/**
 * Converts one Jira search result into the normalized issue used by pack.js.
 * `baseUrl` is the site address, used to build clickable links.
 */
export function normalizeIssue(raw, baseUrl) {
  const f = raw.fields ?? {};
  // In Jira's standard "Blocks" link type, a link on THIS issue that carries
  // an inwardIssue reads "this issue <is blocked by> inwardIssue".
  const blockedBy = (f.issuelinks ?? [])
    .filter((l) => l.inwardIssue && /blocked by/i.test(l.type?.inward ?? ''))
    .map((l) => ({
      key: l.inwardIssue.key,
      summary: l.inwardIssue.fields?.summary ?? '',
      statusCategory: l.inwardIssue.fields?.status?.statusCategory?.key ?? 'new',
    }));
  const commenters = (f.comment?.comments ?? []).map((c) => person(c.author)).filter(Boolean);
  return {
    key: raw.key,
    summary: f.summary ?? '',
    url: baseUrl ? `${baseUrl}/browse/${raw.key}` : null,
    status: f.status?.name ?? '',
    statusCategory: f.status?.statusCategory?.key ?? 'new',
    priority: f.priority?.name ?? null,
    dueDate: f.duedate ?? null,
    updated: f.updated ?? null,
    created: f.created ?? null,
    resolutionDate: f.resolutiondate ?? null,
    assignee: person(f.assignee),
    reporter: person(f.reporter),
    blockedBy,
    commenters,
  };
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
 * finished, plus anything assigned to them that was finished in the window.
 * Pages through Jira's enhanced search until done or `limit` is reached.
 */
export async function getIssuesFor(accountId, sinceDays, baseUrl, limit = 200) {
  const jql =
    `assignee = "${accountId}" AND (statusCategory != Done OR resolved >= -${sinceDays}d) ORDER BY updated DESC`;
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
