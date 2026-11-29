import { describe, expect, it } from 'vitest';
import { buildHandoffPack, collaborators, daysUntil, isStale, openBlockers, renderStorage, scoreIssue, summarize } from '../src/pack.js';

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
      'Ana Ruiz has 2 open items, 1 needs attention first, 1 finished in the last 30 days, 1 related Confluence page. Start with OPS-1 (overdue by 2 days, High priority).',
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

describe('stale work', () => {
  it('treats long-untouched, long-overdue items as stale, not urgent', () => {
    const ancient = issue({ key: 'OLD-1', dueDate: '2025-03-01', updated: '2025-04-01T00:00:00Z' });
    expect(isStale(ancient, NOW)).toBe(true);
    // Untouched for months but due next week: still real work.
    expect(isStale(issue({ dueDate: '2026-12-05', updated: '2026-08-01T00:00:00Z' }), NOW)).toBe(false);
    // Overdue but touched recently: urgent, not stale.
    expect(isStale(issue({ dueDate: '2025-03-01', updated: '2026-11-29T00:00:00Z' }), NOW)).toBe(false);
    // No due date and quiet for 60+ days: stale.
    expect(isStale(issue({ updated: '2026-09-01T00:00:00Z' }), NOW)).toBe(true);
  });

  it('keeps stale items out of "start here" and lists them separately, oldest first', () => {
    const pack = buildHandoffPack({
      person: ana,
      now: NOW,
      pages: [],
      issues: [
        issue({ key: 'NEW-1', summary: 'Real urgent thing', dueDate: '2026-11-30' }),
        issue({ key: 'OLD-2', summary: 'Forgotten', dueDate: '2025-05-01', updated: '2025-06-01T00:00:00Z' }),
        issue({ key: 'OLD-1', summary: 'Very forgotten', dueDate: '2025-03-01', updated: '2025-04-01T00:00:00Z' }),
      ],
    });
    expect(pack.needsAttention.map((r) => r.issue.key)).toEqual(['NEW-1']);
    expect(pack.stale.map((s) => s.issue.key)).toEqual(['OLD-1', 'OLD-2']);
    expect(pack.counts).toMatchObject({ open: 3, active: 1, stale: 2 });
    expect(summarize(pack)).toContain('2 look stale (untouched for 60+ days)');
    expect(renderStorage(pack)).toContain('<h2>Probably stale: confirm or close</h2>');
  });
});

describe('who to ask and long-past due dates', () => {
  it('says a months-old due date needs a new date instead of ranking it as urgent', () => {
    const s = scoreIssue(issue({ dueDate: '2025-06-01', updated: '2026-11-29T00:00:00Z' }), NOW);
    expect(s.reasons).toEqual(['due date passed 548 days ago, needs a new date']);
    expect(s.score).toBeLessThan(4);
  });

  it('points at the owner of an open blocker first, and names them in the reason', () => {
    const kevin = { accountId: 'a-kev', displayName: 'Kevin Campbell' };
    const i = issue({ reporter: cai, blockedBy: [{ key: 'MC-70', summary: 'x', statusCategory: 'indeterminate', owner: kevin }] });
    expect(collaborators(i, ana.accountId)[0]).toEqual(kevin);
    expect(scoreIssue(i, NOW).reasons).toContain('blocked by MC-70 (Kevin Campbell)');
  });

  it('never tells the asker to ask themselves', () => {
    const me = { accountId: 'a-me', displayName: 'Me' };
    const pack = buildHandoffPack({ person: ana, askerId: me.accountId, now: NOW, pages: [], issues: [issue({ reporter: me, commenters: [ben] })] });
    expect(pack.contacts.map((c) => c.person.displayName)).toEqual(['Ben Cho']);
  });
});

describe('real-site polish', () => {
  it('says a blocker is also theirs instead of naming them', () => {
    const i = issue({ blockedBy: [{ key: 'WR-2', summary: 'x', statusCategory: 'indeterminate', owner: ana }] });
    expect(scoreIssue(i, NOW).reasons).toContain('blocked by WR-2 (also theirs)');
  });

  it("drops Atlassian's starter pages and caps pages that only were edited", () => {
    const page = (id, title) => ({ id, title, url: id, lastModified: '2026-11-28T00:00:00Z', contributors: [], mentions: [] });
    const pages = [
      page('t1', 'Template - Meeting notes'), page('t2', 'My first space'), page('t3', 'Overview'),
      page('t4', 'Getting started in Confluence from Jira'),
      ...['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((x) => page(x, `Notes ${x}`)),
      { ...page('m', 'Launch plan'), lastModified: '2024-01-01T00:00:00Z', mentions: ['OPS-1'] },
    ];
    const pack = buildHandoffPack({ person: ana, issues: [], pages, now: NOW });
    expect(pack.docs[0].title).toBe('Launch plan');
    expect(pack.docs).toHaveLength(6);
    expect(pack.docs.some((p) => /Template|first space|Overview|Getting started/.test(p.title))).toBe(false);
  });
});

describe('ranking obeys the stale idea', () => {
  it('keeps a Highest, in-progress ticket with a 400-day-old due date out of Start here', () => {
    const old = issue({ key: 'OLD-9', priority: 'Highest', statusCategory: 'indeterminate', status: 'In Progress', dueDate: '2025-10-27' });
    const pack = buildHandoffPack({ person: ana, issues: [old], pages: [], now: NOW });
    expect(pack.needsAttention).toEqual([]);
    expect(pack.openWork[0].reasons).toEqual(['due date passed 400 days ago, needs a new date']);
  });
  it('still puts it in Start here when it is also blocked', () => {
    const old = issue({ priority: 'Highest', dueDate: '2025-10-27', blockedBy: [{ key: 'X-1', summary: 'x', statusCategory: 'new' }] });
    expect(buildHandoffPack({ person: ana, issues: [old], pages: [], now: NOW }).needsAttention).toHaveLength(1);
  });
  it('does not read "Unblocked" as blocked', () => {
    expect(scoreIssue(issue({ status: 'Unblocked' }), NOW).reasons).toEqual([]);
  });
});

describe('away dates', () => {
  it('puts anything due while they are away into Start here, and says so', () => {
    const later = issue({ key: 'OPS-7', summary: 'Quarterly numbers', dueDate: '2026-12-15', priority: 'Low' });
    const before = issue({ key: 'OPS-8', dueDate: '2026-12-03', priority: 'Low' });
    const pack = buildHandoffPack({ person: ana, issues: [later, before], pages: [], now: NOW, away: { from: '2026-12-10', until: '2026-12-20' } });
    const r = pack.openWork.find((x) => x.issue.key === 'OPS-7');
    expect(r.reasons).toContain("due Dec 15, while they're away");
    expect(pack.needsAttention.map((x) => x.issue.key)).toContain('OPS-7');
    expect(pack.counts.dueWhileAway).toBe(1);
    expect(summarize(pack)).toContain("Away Dec 10 to Dec 20: 1 item falls due while they're out.");
  });

  it('ignores invalid dates and swaps a reversed range', async () => {
    const { normalizeAway } = await import('../src/pack.js');
    expect(normalizeAway({ from: 'next week' })).toBeNull();
    expect(normalizeAway({ from: '2026-12-20', until: '2026-12-10' })).toEqual({ from: '2026-12-10', until: '2026-12-20' });
    expect(normalizeAway({ from: '2026-12-10' })).toEqual({ from: '2026-12-10', until: '2026-12-10' });
  });
});

describe('calendar days in the reader time zone', () => {
  it('keeps "due today" all afternoon in Los Angeles', () => {
    const laAfternoon = new Date('2026-12-02T00:30:00Z'); // 4:30 PM Dec 1 in LA
    expect(daysUntil('2026-12-01', laAfternoon, 'America/Los_Angeles')).toBe(0);
    expect(daysUntil('2026-12-01', laAfternoon)).toBe(-1); // UTC is already Dec 2
  });
});

describe('incomplete data', () => {
  it('says when part of the data could not be read', () => {
    const pack = buildHandoffPack({ person: ana, issues: [issue({})], pages: [], now: NOW, notes: ['Related pages could not be read.'] });
    expect(summarize(pack)).not.toContain('Note:'); // said once, in notes, not in the summary
    expect(pack.notes).toEqual(['Related pages could not be read.']);
    expect(renderStorage(pack)).toContain('<strong>Incomplete data:</strong>');
  });
});

describe('second review fixes', () => {
  it('accepts a full ISO timestamp as an away date', async () => {
    const { normalizeAway } = await import('../src/pack.js');
    expect(normalizeAway({ from: '2026-12-15T00:00:00.000Z', until: '2026-12-20' })).toEqual({ from: '2026-12-15', until: '2026-12-20' });
  });
  it('does not say "nothing to hand off" when they own goals', () => {
    const pack = buildHandoffPack({ person: ana, issues: [], pages: [], now: NOW, goals: [{ kind: 'goal', name: 'Grow signups', owns: true }] });
    expect(summarize(pack)).not.toMatch(/nothing to hand off/);
    expect(summarize(pack)).toContain('owns 1 active goal or project');
  });
});
