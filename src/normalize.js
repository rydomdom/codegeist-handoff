/**
 * Converts raw Jira REST JSON into the small normalized shapes documented in
 * src/pack.js. Pure functions, no Forge imports, so they can be tested
 * against real API responses.
 */

/** Fields requested from Jira search; only what the pack uses. */
export const ISSUE_FIELDS = [
  'summary',
  'status',
  'priority',
  'duedate',
  'updated',
  'created',
  'resolutiondate',
  'statuscategorychangedate',
  'assignee',
  'reporter',
  'issuelinks',
  'comment',
];

export const person = (u) => (u ? { accountId: u.accountId, displayName: u.displayName ?? 'Unknown' } : null);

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
    // Team-managed projects often move issues to Done without setting a
    // resolution, so fall back to when the status category last changed.
    resolutionDate:
      f.resolutiondate ?? ((f.status?.statusCategory?.key ?? 'new') === 'done' ? f.statuscategorychangedate ?? null : null),
    assignee: person(f.assignee),
    reporter: person(f.reporter),
    blockedBy,
    commenters,
  };
}
