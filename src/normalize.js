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
  // Skip bots (Automation for Jira, integrations): they're not people to ask.
  const commenters = (f.comment?.comments ?? []).filter((c) => c.author?.accountType !== 'app').map((c) => person(c.author)).filter(Boolean);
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

/**
 * Adds `owner` (the assignee) to each open blocker, from a key -> Person map
 * built by one extra Jira search. Lets the pack say who can unblock an item.
 */
export function attachBlockerOwners(issues, ownersByKey) {
  return issues.map((i) => ({
    ...i,
    blockedBy: (i.blockedBy ?? []).map((b) => (ownersByKey[b.key] ? { ...b, owner: ownersByKey[b.key] } : b)),
  }));
}

/** Keys of blockers that are still open, across all issues, deduplicated. */
export function openBlockerKeys(issues) {
  const keys = new Set();
  for (const i of issues) for (const b of i.blockedBy ?? []) if (b.statusCategory !== 'done') keys.add(b.key);
  return [...keys].sort();
}

/**
 * CQL for pages a person created or edited in the last `sinceDays` days.
 * Account IDs are quoted; they contain ':' and are never user-typed text,
 * but quotes are stripped defensively anyway.
 */
export function pageSearchCql(accountId, sinceDays) {
  const id = String(accountId).replace(/"/g, '');
  const days = Math.max(1, Math.floor(Number(sinceDays) || 30));
  return `type = page AND contributor = "${id}" AND lastmodified >= now("-${days}d") ORDER BY lastmodified DESC`;
}

/** One Confluence search result -> normalized page (see src/pack.js). */
export function normalizePage(result, baseUrl) {
  const content = result?.content;
  if (!content?.id) return null;
  const webui = content._links?.webui ?? result.url ?? '';
  return {
    id: content.id,
    title: content.title ?? result.title ?? 'Untitled',
    url: webui ? `${baseUrl}/wiki${webui}` : null,
    space: result.resultGlobalContainer?.title ?? null,
    lastModified: result.lastModified ?? content.history?.lastUpdated?.when ?? null,
    contributors: [],
  };
}

/** CQL for pages that mention one Jira issue key (quoted as a phrase). */
export function pageMentionCql(issueKey) {
  const key = String(issueKey).replace(/[^A-Za-z0-9_-]/g, '');
  return `type = page AND text ~ "\\"${key}\\"" ORDER BY lastmodified DESC`;
}

/**
 * Merges page lists from several searches into one, keeping each page once
 * and collecting which issue keys it mentions and whether the person edited it.
 */
export function mergePages(edited, mentionsByKey) {
  const byId = new Map();
  const get = (p) => {
    if (!byId.has(p.id)) byId.set(p.id, { ...p, mentions: [], editedByPerson: false });
    return byId.get(p.id);
  };
  for (const p of edited) get(p).editedByPerson = true;
  for (const [key, pages] of Object.entries(mentionsByKey)) for (const p of pages) get(p).mentions.push(key);
  for (const p of byId.values()) p.mentions.sort();
  // Handoff pages we published earlier mention every key; they aren't
  // source material, so leave them out.
  return [...byId.values()].filter((p) => !isHandoffPage(p));
}

/** Pages this app publishes are titled "Handoff: <name> (<date>)". */
export function isHandoffPage(page) {
  return /^Handoff: .+ \(\d{4}-\d{2}-\d{2}\)/.test(page?.title ?? '');
}

/**
 * Picks the person a typed name or email means, from Jira user search results.
 * Returns { person } or { candidates: [names] } when it can't tell, or
 * { person: null } when nobody matches. Deactivated accounts are allowed
 * (people who have left are the classic handoff) and marked as such.
 */
export function choosePerson(query, users) {
  const q = String(query ?? '').trim().toLowerCase();
  const label = (u) => (u.active === false ? `${u.displayName} (deactivated)` : u.displayName);
  const pick = (u) => ({ person: { ...person(u), deactivated: u.active === false } });
  const exact = users.filter((u) => (u.displayName ?? '').toLowerCase() === q || (u.emailAddress ?? '').toLowerCase() === q);
  if (exact.length === 1) return pick(exact[0]);
  if (exact.length > 1) return { candidates: exact.map((u) => (u.emailAddress ? `${label(u)} <${u.emailAddress}>` : label(u))) };
  const active = users.filter((u) => u.active !== false);
  const pool = active.length ? active : users;
  if (pool.length === 1) return pick(pool[0]);
  if (pool.length > 1) return { candidates: pool.slice(0, 6).map(label) };
  return { person: null };
}

/**
 * Teamwork Graph goals/projects response -> [{ kind, key, name, url, owns,
 * due }], live ones only (not archived, not done), owned ones first.
 */
export function normalizeGoalsAndProjects(data, accountId) {
  const edges = data?.atlassianUserGoalsAndProjects?.edges ?? [];
  const items = [];
  const seen = new Set();
  for (const { node } of edges) {
    if (!node?.id || seen.has(node.id) || node.archived) continue;
    if (/^(DONE|CANCELLED|ARCHIVED|COMPLETED)$/i.test(node.state ?? '')) continue;
    seen.add(node.id);
    items.push({
      kind: node.__typename === 'AtlassianGoal' ? 'goal' : 'project',
      key: node.key ?? null,
      name: node.name ?? 'Untitled',
      url: node.url ?? null,
      // Owner ids are identity ARIs (ari:cloud:identity::user/<accountId>).
      owns: node.owner?.id === accountId || String(node.owner?.id ?? '').endsWith(`/${accountId}`),
      due: node.dueDateEndedAt ? String(node.dueDateEndedAt).slice(0, 10) : null,
    });
  }
  return items.sort((a, b) => Number(b.owns) - Number(a.owns) || a.name.localeCompare(b.name));
}
