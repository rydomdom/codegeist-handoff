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

export const GOALS_AND_PROJECTS_QUERY = `query handoff_goalsAndProjects($userId: ID!) {
  atlassianUserGoalsAndProjects(userId: $userId, roles: [OWNS, CONTRIBUTES], first: 25) {
    edges {
      node {
        __typename
        ... on AtlassianGoal { id key name url archived dueDateEndedAt owner { id } }
        ... on AtlassianProject { id key name url archived dueDateEndedAt state owner { id } }
      }
    }
  }
}`;

/** { items, unavailable } where items are normalized goals/projects. */
export async function getGoalsAndProjects(accountId) {
  try {
    const res = await api
      .asUser()
      .requestTeamworkGraph(GOALS_AND_PROJECTS_QUERY, { userId: `ari:cloud:identity::user/${accountId}` }, 'handoff_goalsAndProjects');
    const body = await res.json();
    if (!res.ok || body.errors?.length) {
      throw new Error(body.errors?.[0]?.message ?? `HTTP ${res.status}`);
    }
    return { items: normalizeGoalsAndProjects(body.data, accountId), unavailable: null };
  } catch (err) {
    console.warn(`Teamwork Graph goals/projects skipped: ${err.message}`);
    return { items: [], unavailable: 'Goals and projects (Teamwork Graph) could not be read.' };
  }
}
