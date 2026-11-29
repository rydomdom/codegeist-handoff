# Review request, round 2: Handoff (Codegeist 2026)

**Review only.** Do not edit files, create branches, pull requests, issues or repositories, or push. Put everything in your reply. Claude Code is the only builder on this repository.

Repository: https://github.com/rydomdom/codegeist-handoff
Contest: https://codegeist2026.devpost.com (rules: /rules). Deadline Dec 22, 2026, 12:00 PM Pacific. Judging Jan 5 to Feb 3, 2027.
Entering: Apps for Business Teams, plus the Rovo agent, MCP and Teamwork Graph bonuses.

## What changed since your first review (commits after de4df5c)
Your first review's ten-evening list, and what was done:
1. **Ranking fix:** a due date more than 30 days past scores +1 ("needs a new date") and gets no priority or in-progress points; blockers still score. `\bblocked\b` regex. Tests added. (`src/pack.js` `scoreIssue`)
2. **Jira page parity:** Ask column, "and N more" under stale items, unique list keys. (`src/frontend/index.jsx`)
3. **Away dates:** optional `awayFrom`/`awayUntil` (YYYY-MM-DD) on both actions and date pickers on the page. Items due in the window score +4 with the reason "due Dec 15, while they're away", and the summary counts them. No storage, no trigger.
4. **Honest partial reads:** `getIssuesFor` returns `truncated`; Confluence searches use `allSettled` and return `unavailable`; a deactivated person adds a note; notes appear in the summary, agent payload, Jira page and published page.
5. **Person resolution:** `choosePerson` in `src/normalize.js` asks when several people match, allows a deactivated exact match, prefers active people for partial names. Bot comment authors (`accountType === 'app'`) are skipped.
6. **Seed/script:** `scripts/seed-demo.py --refresh` moves demo due dates relative to today. (Stale tickets can't be seeded: Jira sets `updated` itself. The video is recorded on the Codegeist demo site, which has 26 genuinely stale tickets for the demo person.) `docs/DEMO-SCRIPT.md` rewritten: no manifest tour, optional MCP scene, captions with optional voice.
7. **Devpost pass:** `docs/SUBMISSION.md` rewritten: new tagline, opens with the before/after, states the difference, blunt testing paragraph, one-line "What's next", test count fixed.
8. **Teamwork Graph:** `src/graph.js` calls the curated `atlassianUserGoalsAndProjects` (roles OWNS, CONTRIBUTES, first 25) via `api.asUser().requestTeamworkGraph`. The query was validated with graphql-js against the live TWG SDL. Fail-open: an error adds a note, an empty result adds nothing. Scopes `read:graph:user|goal|project:atlassian`. Owner comparison uses the identity ARI suffix. **Not yet confirmed returning data on a live site.**
9. **skill.md:** `skills/handoff/SKILL.md`, plus the output contract in the action description.
10. **Blocker-owner retry:** recursive split on failure.

Also: calendar-day due-date comparison in the asker's Jira time zone; "More than one space matches"; `app.rovo` metadata (required from Jan 5 for `rovo:mcp`); unexpected errors return `{ error }`. 47 tests.

## What I'd like from you
1. **Re-score the five criteria** (1–10) with the single change that would most raise each.
2. **Check the new code for bugs:** `src/pack.js` (`scoreIssue`, away logic, `daysUntil`/`todayIn`, `summarize`), `src/normalize.js` (`choosePerson`, `normalizeGoalsAndProjects`), `src/graph.js`, `src/jira.js` (`ownersOf` recursion, `getIssuesFor` truncation), `src/confluence.js` (`getRelevantPages`, `resolveSpace`), `src/index.js` (`makePackUnsafe`), `src/frontend/index.jsx` (DatePicker usage, UI Kit components).
3. **Teamwork Graph:** is the query and scope set right? Does the identity ARI comparison match what `AtlassianGoal.owner.id` returns? Any risk adding these scopes poses to the judge install?
4. **Away-date edge cases:** a due date before `awayFrom` but after today; single-day away; away dates in the past.
5. **Demo script and write-up (`docs/DEMO-SCRIPT.md`, `docs/SUBMISSION.md`):** anything still overclaimed, unclear, or contradicted by what the app does?
6. **Anything that could fail during judging** (Jan 5 to Feb 3), for example Preview API changes, deprecations, or rule details.
7. **Is there anything left that's worth doing before Dec 18,** ranked by points per hour?

Cite sources for claims about Atlassian APIs or rules.
