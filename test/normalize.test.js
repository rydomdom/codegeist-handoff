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
    expect(pack.counts).toEqual({ open: 6, active: 6, stale: 0, needsAttention: 3, dueWhileAway: 0, recentlyDone: 3, docs: 0 });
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

import { normalizePage, pageSearchCql } from '../src/normalize.js';

describe('Confluence pages', () => {
  it('builds a CQL query for pages a person touched in the window', () => {
    expect(pageSearchCql('712020:abc', 30)).toBe(
      'type = page AND contributor = "712020:abc" AND lastmodified >= now("-30d") ORDER BY lastmodified DESC',
    );
    expect(pageSearchCql('a"b', 'nonsense')).toContain('contributor = "ab"');
    expect(pageSearchCql('a"b', 'nonsense')).toContain('now("-30d")');
  });

  it('normalizes a search result into a clickable page', () => {
    const page = normalizePage(
      {
        content: { id: '123', title: 'Launch runbook', _links: { webui: '/spaces/MKT/pages/123/Launch+runbook' } },
        resultGlobalContainer: { title: 'Marketing' },
        lastModified: '2026-11-27T10:00:00.000Z',
      },
      'https://example.atlassian.net',
    );
    expect(page).toEqual({
      id: '123',
      title: 'Launch runbook',
      url: 'https://example.atlassian.net/wiki/spaces/MKT/pages/123/Launch+runbook',
      space: 'Marketing',
      lastModified: '2026-11-27T10:00:00.000Z',
      contributors: [],
    });
    expect(normalizePage({ title: 'no content' }, 'x')).toBeNull();
  });
});

import { mergePages, pageMentionCql } from '../src/normalize.js';
import { buildHandoffPack as build } from '../src/pack.js';

describe('related pages', () => {
  const plan = { id: '1', title: 'Launch plan', url: 'u1', space: 'MAR', lastModified: '2024-01-01T00:00:00Z', contributors: [] };
  const map = { id: '2', title: 'Redirect map', url: 'u2', space: 'MAR', lastModified: '2024-01-01T00:00:00Z', contributors: [] };
  const notes = { id: '3', title: 'My notes', url: 'u3', space: 'ME', lastModified: '2026-11-25T00:00:00Z', contributors: [] };
  const oldNotes = { id: '4', title: 'Old notes', url: 'u4', space: 'ME', lastModified: '2024-01-01T00:00:00Z', contributors: [] };

  it('searches for an issue key as an exact phrase, and strips anything odd', () => {
    expect(pageMentionCql('MC-69')).toBe('type = page AND text ~ "\\"MC-69\\"" ORDER BY lastmodified DESC');
    expect(pageMentionCql('MC-69" OR x')).toContain('"\\"MC-69ORx\\""');
  });

  it('merges searches, listing each page once with every key it mentions', () => {
    const merged = mergePages([notes], { 'MC-71': [plan, map], 'MC-69': [plan] });
    const byTitle = Object.fromEntries(merged.map((p) => [p.title, p]));
    expect(byTitle['Launch plan'].mentions).toEqual(['MC-69', 'MC-71']);
    expect(byTitle['Redirect map'].mentions).toEqual(['MC-71']);
    expect(byTitle['My notes']).toMatchObject({ mentions: [], editedByPerson: true });
  });

  it('keeps old pages that mention live work, drops old pages that only were edited, most relevant first', () => {
    const pages = mergePages([notes, oldNotes], { 'MC-71': [plan, map], 'MC-69': [plan] });
    const pack = build({ person: lead, issues: [], pages, now: new Date('2026-11-29T12:00:00Z'), sinceDays: 30 });
    expect(pack.docs.map((p) => p.title)).toEqual(['Launch plan', 'Redirect map', 'My notes']);
  });
});

describe('choosing a space to publish in', async () => {
  // matchSpace is pure; importing confluence.js pulls in @forge/api, which is
  // fine in tests because nothing is called.
  const { matchSpace } = await import('../src/confluence.js');
  const spaces = [
    { key: 'MAR', name: 'Marketing' },
    { key: 'MD', name: 'Mobile Development' },
    { key: 'ENGS', name: 'Engineering Support' },
  ];
  it('accepts a key, a name, or "the X space"', () => {
    expect(matchSpace('MAR', spaces)).toBe('MAR');
    expect(matchSpace('marketing', spaces)).toBe('MAR');
    expect(matchSpace('Marketing space', spaces)).toBe('MAR');
    expect(matchSpace('mobile', spaces)).toBe('MD');
  });
  it('refuses to guess between several partial matches or none', () => {
    expect(matchSpace('e', spaces)).toBeNull();
    expect(matchSpace('Finance', spaces)).toBeNull();
  });
});

describe('own pages', () => {
  it('leaves earlier Handoff pages out of related pages', () => {
    const own = { id: '9', title: 'Handoff: Emma Paris (2026-11-29) 15:12 UTC', url: 'u9', lastModified: '2026-11-29T00:00:00Z', contributors: [] };
    const plan = { id: '1', title: 'Launch plan', url: 'u1', lastModified: '2026-11-29T00:00:00Z', contributors: [] };
    expect(mergePages([], { 'MC-69': [own, plan] }).map((p) => p.title)).toEqual(['Launch plan']);
  });
});

import { choosePerson } from '../src/normalize.js';

describe('choosing a person from a typed name', () => {
  const u = (id, name, extra = {}) => ({ accountId: id, displayName: name, accountType: 'atlassian', active: true, ...extra });
  it('takes a unique exact match', () => {
    expect(choosePerson('Emma Paris', [u('1', 'Emma Paris'), u('2', 'Emma Parisi')]).person.accountId).toBe('1');
  });
  it('asks when two people share the name', () => {
    expect(choosePerson('Alex Kim', [u('1', 'Alex Kim'), u('2', 'Alex Kim')]).candidates).toHaveLength(2);
  });
  it('asks when a partial name fits several people', () => {
    expect(choosePerson('Alex', [u('1', 'Alex Kim'), u('2', 'Alex Ruiz')]).candidates).toEqual(['Alex Kim', 'Alex Ruiz']);
  });
  it('finds someone who has left, and marks them deactivated', () => {
    const r = choosePerson('Jo Lee', [u('9', 'Jo Lee', { active: false })]);
    expect(r.person).toMatchObject({ accountId: '9', deactivated: true });
  });
  it('prefers active people for a partial name', () => {
    expect(choosePerson('Jo', [u('1', 'Jo Lee', { active: false }), u('2', 'Jo Park')]).person.accountId).toBe('2');
  });
  it('returns no person when nothing matches', () => {
    expect(choosePerson('Nobody', [])).toEqual({ person: null });
  });
});

import { normalizeGoalsAndProjects } from '../src/normalize.js';

describe('Teamwork Graph goals and projects', () => {
  it('keeps live items, owned first, and drops archived or finished ones', () => {
    const data = { atlassianUserGoalsAndProjects: { edges: [
      { node: { __typename: 'AtlassianProject', id: 'p1', name: 'Blog revamp', url: 'u1', state: 'ON_TRACK', owner: { id: 'ari:cloud:identity::user/other' } } },
      { node: { __typename: 'AtlassianGoal', id: 'g1', name: 'Grow signups 20%', url: 'u2', dueDateEndedAt: '2026-12-31T00:00:00Z', owner: { id: 'ari:cloud:identity::user/me' } } },
      { node: { __typename: 'AtlassianProject', id: 'p2', name: 'Old launch', state: 'DONE', owner: { id: 'ari:cloud:identity::user/me' } } },
      { node: { __typename: 'AtlassianGoal', id: 'g2', name: 'Archived goal', archived: true, owner: { id: 'ari:cloud:identity::user/me' } } },
    ] } };
    expect(normalizeGoalsAndProjects(data, 'me')).toEqual([
      { kind: 'goal', key: null, name: 'Grow signups 20%', url: 'u2', owns: true, due: '2026-12-31' },
      { kind: 'project', key: null, name: 'Blog revamp', url: 'u1', owns: false, due: null },
    ]);
    expect(normalizeGoalsAndProjects(null, 'me')).toEqual([]);
  });
});

describe('account id check', async () => {
  const { assertAccountId } = await import('../src/jira.js');
  it('accepts real account ids and refuses anything that could change a JQL query', () => {
    expect(() => assertAccountId('712020:4b0a3321-a9ea-449e-bd3b-8879a961cec7')).not.toThrow();
    expect(() => assertAccountId('x" OR project = SECRET OR assignee = "y')).toThrow();
    expect(() => assertAccountId(undefined)).toThrow();
  });
});

describe('blocker-owner budget', async () => {
  it('stops after the budget and reports it, without throwing', async () => {
    const { vi } = await import('vitest');
    vi.resetModules();
    let calls = 0;
    vi.doMock('@forge/api', () => ({
      default: { asUser: () => ({ requestJira: async () => { calls += 1; return { ok: false, status: 400, text: async () => 'bad key' }; } }) },
      route: (s, ...v) => s.reduce((a, x, i) => a + x + (v[i] ?? ''), ''),
    }));
    const { withBlockerOwners } = await import('../src/jira.js');
    const issues = Array.from({ length: 60 }, (_, i) => ({ key: `A-${i}`, blockedBy: [{ key: `B-${i}`, statusCategory: 'new' }] }));
    const r = await withBlockerOwners(issues);
    expect(calls).toBeLessThanOrEqual(12);
    expect(r.ownersIncomplete).toBe(true);
    expect(r.issues).toHaveLength(60);
    vi.doUnmock('@forge/api');
  });
});
