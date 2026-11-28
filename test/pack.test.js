import { describe, expect, it } from 'vitest';
import { buildHandoffPack, collaborators, daysUntil, openBlockers, renderStorage, scoreIssue, summarize } from '../src/pack.js';

const NOW = new Date('2026-12-01T12:00:00Z');
const ana = { accountId: 'a-ana', displayName: 'Ana Ruiz' };
const ben = { accountId: 'a-ben', displayName: 'Ben Cho' };
const cai = { accountId: 'a-cai', displayName: 'Cai Lin' };

const issue = (over) => ({
  key: 'OPS-1',
  summary: 'Something',
  url: 'https://x.atlassian.net/browse/OPS-1',
  status: 'To Do',
  statusCategory: 'new',
  priority: 'Medium',
  dueDate: null,
  updated: '2026-11-30T10:00:00Z',
  created: '2026-11-01T10:00:00Z',
  resolutionDate: null,
  assignee: ana,
  reporter: ben,
  blockedBy: [],
  commenters: [],
  ...over,
});

describe('dates', () => {
  it('counts days until a due date, negative when overdue', () => {
    expect(daysUntil('2026-12-01', NOW)).toBe(0);
    expect(daysUntil('2026-12-04', NOW)).toBe(3);
    expect(daysUntil('2026-11-28', NOW)).toBe(-3);
    expect(daysUntil(null, NOW)).toBeNull();
  });
});

describe('scoreIssue', () => {
  it('puts overdue, blocked, high-priority work at the top and says why', () => {
    const s = scoreIssue(
      issue({ dueDate: '2026-11-28', priority: 'High', blockedBy: [{ key: 'OPS-9', summary: 'x', statusCategory: 'indeterminate' }] }),
      NOW,
    );
    expect(s.score).toBe(5 + 4 + 2);
    expect(s.reasons).toEqual(['overdue by 3 days', 'blocked by OPS-9', 'High priority']);
  });

  it('ignores blockers that are already done', () => {
    const i = issue({ blockedBy: [{ key: 'OPS-9', summary: 'x', statusCategory: 'done' }] });
    expect(openBlockers(i)).toEqual([]);
    expect(scoreIssue(i, NOW).reasons).toEqual([]);
  });

  it('treats a "Blocked" status as blocked even without a link', () => {
    expect(scoreIssue(issue({ status: 'Blocked' }), NOW).reasons).toContain('status is "Blocked"');
  });

  it('flags work that has gone quiet', () => {
    expect(scoreIssue(issue({ updated: '2026-11-10T00:00:00Z' }), NOW).reasons).toEqual(['no updates for 21 days']);
  });
});

describe('collaborators', () => {
  it('ranks the reporter above occasional commenters and leaves out the person handing off', () => {
    const i = issue({ reporter: cai, commenters: [ben, ana, ben] });
    expect(collaborators(i, ana.accountId)).toEqual([cai, ben]);
  });
});

describe('buildHandoffPack', () => {
  const issues = [
    issue({ key: 'OPS-1', summary: 'Renew vendor contract', dueDate: '2026-11-29', priority: 'High' }),
    issue({ key: 'OPS-2', summary: 'Quarterly report', statusCategory: 'indeterminate', status: 'In Progress', commenters: [cai] }),
    issue({ key: 'OPS-3', summary: 'Someone else’s task', assignee: ben }),
    issue({ key: 'OPS-4', summary: 'Shipped onboarding guide', statusCategory: 'done', status: 'Done', resolutionDate: '2026-11-20T00:00:00Z' }),
    issue({ key: 'OPS-5', summary: 'Old finished thing', statusCategory: 'done', status: 'Done', resolutionDate: '2026-09-01T00:00:00Z' }),
  ];
  const pages = [
    { id: '1', title: 'Vendor runbook', url: 'https://x/wiki/1', space: 'OPS', lastModified: '2026-11-25T00:00:00Z', contributors: [ana] },
    { id: '2', title: 'Ancient notes', url: 'https://x/wiki/2', space: 'OPS', lastModified: '2025-01-01T00:00:00Z', contributors: [ana] },
  ];
  const pack = buildHandoffPack({ person: ana, issues, pages, now: NOW, sinceDays: 30 });

  it('includes only the person’s own open work, most urgent first', () => {
    expect(pack.openWork.map((r) => r.issue.key)).toEqual(['OPS-1', 'OPS-2']);
    expect(pack.needsAttention.map((r) => r.issue.key)).toEqual(['OPS-1']);
  });

  it('keeps recent finished work and pages inside the window only', () => {
    expect(pack.recentlyDone.map((i) => i.key)).toEqual(['OPS-4']);
    expect(pack.docs.map((p) => p.title)).toEqual(['Vendor runbook']);
  });

  it('lists who to ask, with the items they know about', () => {
    expect(pack.contacts).toEqual([
      { person: ben, items: ['OPS-1', 'OPS-2'] },
      { person: cai, items: ['OPS-2'] },
    ]);
  });

  it('summarizes in one sentence, leading with the top item', () => {
    expect(summarize(pack)).toBe(
      'Ana Ruiz has 2 open items, 1 needs attention first, 1 finished in the last 30 days, 1 recently edited page. Start with OPS-1 (overdue by 2 days, High priority).',
    );
  });

  it('says plainly when there is nothing to hand off', () => {
    const empty = buildHandoffPack({ person: ana, issues: [], pages: [], now: NOW });
    expect(summarize(empty)).toMatch(/There is nothing to hand off\.$/);
  });

  it('renders a Confluence page and escapes user text', () => {
    const html = renderStorage(buildHandoffPack({ person: ana, issues: [issue({ summary: '<script>x</script>' })], pages: [], now: NOW }));
    expect(html).toContain('<h2>Start here</h2>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>');
  });
});
