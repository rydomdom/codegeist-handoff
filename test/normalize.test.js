/**
 * Runs a real Jira search response (the seeded demo project, with personal
 * details replaced) through normalizeIssue and the pack builder, so the
 * parsing is tested against what Jira actually returns, not a guess.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { attachBlockerOwners, normalizeIssue, openBlockerKeys } from '../src/normalize.js';
import { buildHandoffPack, summarize } from '../src/pack.js';

const raw = JSON.parse(readFileSync(new URL('./fixtures/jira-search-wr.json', import.meta.url), 'utf8'));
const issues = raw.issues.map((i) => normalizeIssue(i, 'https://example.atlassian.net'));
const byKey = Object.fromEntries(issues.map((i) => [i.key, i]));
const lead = { accountId: 'demo-account-1', displayName: 'Demo Lead' };

describe('normalizeIssue on a real Jira response', () => {
  it('reads status categories, due dates and links', () => {
    expect(byKey['WR-1']).toMatchObject({ statusCategory: 'indeterminate', status: 'In Progress', url: 'https://example.atlassian.net/browse/WR-1' });
    expect(byKey['WR-1'].dueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(byKey['WR-7'].statusCategory).toBe('done');
    expect(byKey['WR-7'].resolutionDate).not.toBeNull();
  });

  it('knows WR-3 is blocked by WR-2, and WR-2 is not blocked', () => {
    expect(byKey['WR-3'].blockedBy).toEqual([{ key: 'WR-2', summary: 'Set up URL redirects from the old site', statusCategory: 'indeterminate' }]);
    expect(byKey['WR-2'].blockedBy).toEqual([]);
  });

  it('collects comment authors', () => {
    expect(byKey['WR-5'].commenters.map((c) => c.displayName)).toEqual(['Demo Lead', 'Demo Lead']);
  });
});

describe('the pack for the seeded project', () => {
  // The seed sets due dates relative to the day it ran; judge "now" from WR-1,
  // which was seeded as due two days ago.
  const seededOn = new Date(Date.parse(`${byKey['WR-1'].dueDate}T12:00:00Z`) + 2 * 86400000);
  const pack = buildHandoffPack({ person: lead, issues, pages: [], now: seededOn, sinceDays: 30 });

  it('starts with the overdue item and the blocked item', () => {
    expect(pack.needsAttention.map((r) => r.issue.key)).toEqual(['WR-1', 'WR-3', 'WR-2']);
    expect(pack.needsAttention[0].reasons).toEqual(['overdue by 2 days', 'in progress']);
    expect(pack.needsAttention[1].reasons).toEqual(['due in 4 days', 'blocked by WR-2']);
  });

  it('counts open, done and pages correctly', () => {
    expect(pack.counts).toEqual({ open: 6, active: 6, stale: 0, needsAttention: 3, recentlyDone: 3, docs: 0 });
    expect(summarize(pack)).toMatch(/^Demo Lead has 6 open items, 3 need attention first/);
  });
});

describe('blocker owners', () => {
  it('finds open blocker keys and attaches their owners', () => {
    expect(openBlockerKeys(issues)).toEqual(['WR-2']);
    const kevin = { accountId: 'k', displayName: 'Kevin Campbell' };
    const enriched = attachBlockerOwners(issues, { 'WR-2': kevin });
    expect(enriched.find((i) => i.key === 'WR-3').blockedBy[0].owner).toEqual(kevin);
  });
});
