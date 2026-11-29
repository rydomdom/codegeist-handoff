/**
 * Backend for the Jira "Handoff" page. The page calls these with invoke();
 * they reuse the same code as the Rovo actions, running as the viewing user.
 */
import Resolver from '@forge/resolver';
import { makePack, packForAgent, publishPack } from './index.js';

const resolver = new Resolver();

/** Builds the pack for { accountId?, days? } and returns the agent-shaped view plus counts. */
resolver.define('buildPack', async ({ payload }) => {
  const result = await makePack(payload);
  if (result.error) return { error: result.error };
  return { ...packForAgent(result.pack), counts: result.pack.counts, allStale: result.pack.stale.length };
});

/** Builds and publishes in one step, so the page never sends HTML back up. */
resolver.define('publish', async ({ payload }) => {
  const result = await makePack(payload);
  if (result.error) return { error: result.error };
  return publishPack(result, payload?.spaceKey);
});

export const handler = resolver.getDefinitions();
