# Review request, round 3: full pre-release review of Handoff (Codegeist 2026)

**Review only.** Do not edit files, create branches, pull requests, issues or repositories, or push. Put everything in your reply. Claude Code is the only builder on this repository.

Repository: https://github.com/rydomdom/codegeist-handoff
Contest: https://codegeist2026.devpost.com (rules: /rules). Deadline Dec 22, 2026, 12:00 PM Pacific. Judging Jan 5 to Feb 3, 2027.
Entering: Apps for Business Teams, plus the Rovo agent, MCP and Teamwork Graph bonuses.

This is the last review before the production release that judges will install. Please review **the whole repository**, not just recent changes.

## Confirmed live (human-tested on Atlassian's Codegeist demo site)
- Rovo agent: build and publish (after the fix to Confluence v2).
- Jira page: build with away dates, publish to a space.
- Teamwork Graph: the roles-filtered query returns "In evaluation not implemented yet" on that site; the unfiltered fallback returned 24 owned goals and projects, and owner ids are `ari:cloud:identity::user/<accountId>`, so ownership matching works.
- Install from the judges' installation link on a second site (Jira and Confluence), on an earlier version.

## Changed since round 2 (commit 5bd1bce)
- Away dates in the past are ignored, with a note. Goals are capped at 10 in chat and on the page, plus "and N more".
- Teamwork Graph reads up to 4 pages (25 each) via `after`/`pageInfo`, because the unfiltered fallback includes viewed or favorited items and owned ones may be past page one. Queries were validated against the live SDL.
- Account ids are validated before going into JQL (`assertAccountId`).
- Publish errors on the Jira page show next to the Publish button.
- PRIVACY.md lists Teamwork Graph data; MIT LICENSE added; doc comments cleaned up. 50 tests.

## Please check
1. **Correctness across all of `src/`:** any bug, unhandled edge case, or mismatch between what the code does and what README/SUBMISSION/PRIVACY say.
2. **Release risk:** anything in `manifest.yml` (scopes, modules, `app.rovo`, compatibility, action descriptions within limits) that could block a deploy, break the judge install, or fail during judging. The production release will be a major version (new Teamwork Graph scopes).
3. **Security and privacy:** asUser everywhere? Any data that leaves Atlassian, gets stored, or is logged inappropriately? HTML escaping in the published page? Anything an MCP client could misuse via `publish-handoff-page`?
4. **Performance:** worst-case number of API calls per pack and whether any path could hit Forge's function timeout (Rovo actions in particular).
5. **Judge experience:** following `docs/SUBMISSION.md` testing instructions on a fresh site, what would a judge see, and what could confuse them?
6. **Final scores** (1–10) for the five criteria, and anything that would still be worth doing before Dec 18, ranked by points per hour. Mark anything risky.
7. **Files that shouldn't be public** in the repo at submission time.

Cite sources for claims about Atlassian APIs or rules.
