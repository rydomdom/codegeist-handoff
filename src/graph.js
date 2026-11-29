/**
 * Teamwork Graph: the Atlassian goals and projects a person owns or
 * contributes to. A handoff isn't only tickets; whoever covers also needs to
 * know which goals and projects now have nobody driving them.
 *
 * Uses the curated query atlassianUserGoalsAndProjects (no Cypher, no
 * registration). Results are permission-filtered for the asking user.
 * Fail-open by design: the API is in Preview, and a missing scope returns an
 * empty result, so any error or empty answer simply leaves the section out
 * (with a note on errors); it never changes the rest of the pack.
 */
import api from '@forge/api';
import { normalizeGoalsAndProjects } from './normalize.js';

const query = (withRoles) => `query handoff_goalsAndProjects($userId: ID!, $after: String) {
  atlassianUserGoalsAndProjects(userId: $userId, ${withRoles ? 'roles: [OWNS, CONTRIBUTES], ' : ''}first: 25, after: $after) {
    edges {
      node {
        __typename
        ... on AtlassianGoal { id key name url archived dueDateEndedAt owner { id } }
        ... on AtlassianProject { id key name url archived dueDateEndedAt state owner { id } }
      }
    }
    pageInfo { hasNextPage endCursor }
  }
}`;

export const GOALS_AND_PROJECTS_QUERY = query(true);
/** Without the roles filter: some sites answer "not implemented" for it. */
export const GOALS_AND_PROJECTS_QUERY_NO_ROLES = query(false);

/** Curated queries return at most 25 rows a page; read a few pages at most. */
const MAX_PAGES = 4;

/**
 * Runs the query, following pages, and returns { atlassianUserGoalsAndProjects:
 * { edges } } with all edges read. Without the roles filter the results also
 * include goals someone merely viewed, so owned ones may sit past page one.
 */
async function run(q, userId) {
  const edges = [];
  let after = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const res = await api.asUser().requestTeamworkGraph(q, { userId, after }, 'handoff_goalsAndProjects');
    const body = await res.json();
    if (!res.ok || body.errors?.length) throw new Error(body.errors?.[0]?.message ?? `HTTP ${res.status}`);
    const conn = body.data?.atlassianUserGoalsAndProjects;
    edges.push(...(conn?.edges ?? []));
    if (!conn?.pageInfo?.hasNextPage || !conn.pageInfo.endCursor) break;
    after = conn.pageInfo.endCursor;
  }
  return { atlassianUserGoalsAndProjects: { edges } };
}

/** { items, unavailable } where items are normalized goals/projects. */
export async function getGoalsAndProjects(accountId) {
  const userId = `ari:cloud:identity::user/${accountId}`;
  try {
    try {
      return { items: normalizeGoalsAndProjects(await run(GOALS_AND_PROJECTS_QUERY, userId), accountId), unavailable: null };
    } catch (err) {
      if (!/not implemented|roles/i.test(err.message)) throw err;
      console.warn(`Teamwork Graph roles filter refused (${err.message}); retrying without it, owned items only`);
      const data = await run(GOALS_AND_PROJECTS_QUERY_NO_ROLES, userId);
      const all = normalizeGoalsAndProjects(data, accountId);
      const ownerForm = String(data?.atlassianUserGoalsAndProjects?.edges?.[0]?.node?.owner?.id ?? 'none').replace(/[^/:]+$/, '<id>');
      console.log(`Teamwork Graph: ${all.length} live goals/projects, ${all.filter((g) => g.owns).length} owned; owner id form ${ownerForm}`);
      return { items: all.filter((g) => g.owns), unavailable: null };
    }
  } catch (err) {
    console.warn(`Teamwork Graph goals/projects skipped: ${err.message}`);
    return { items: [], unavailable: 'Goals and projects (Teamwork Graph) could not be read.' };
  }
}
