# Review request: make "Handoff" a winning Codegeist 2026 entry

You're reviewing a hackathon entry built with Claude Code. Please **review and suggest, don't edit or push**. Claude Code is the only builder on this repository; if you change files or push, our changes will collide. Put every suggestion in your reply, ideally as small, specific diffs or bullet points I can pass back.

Repository (public): https://github.com/rydomdom/codegeist-handoff
Open it in Cursor (clone it) to read the code.

## The contest
- **Atlassian Codegeist 2026** on Devpost: https://codegeist2026.devpost.com (rules: /rules). About 5,800 registrants.
- **Deadline:** December 22, 2026, 12:00 PM Pacific. We plan to submit around December 18.
- **Requirement:** a Forge app integrating with Jira, Confluence, JSM, Bitbucket, Teamwork Graph or Rovo. A YouTube demo video under 5 minutes, an installation link for judges, and testing instructions.
- **Judging:** five equal criteria, each 20%:
  1. **Technological implementation:** a genuine, non-trivial implementation, not a shallow wrapper or a single hardcoded demo path.
  2. **Design:** a complete, coherent product experience, not just a proof of concept.
  3. **Potential impact:** a credible, specific case for a real problem and real audience.
  4. **Innovation/idea:** how novel it is and how it differs from existing concepts.
  5. **Presentation:** the video clearly shows it working end to end, with a pitch that explains what, who and why.
- **Prizes:** three categories (Software Teams, Business Teams, Specialized Industries), each paying $15k, $8k and $5k. Plus 24 bonus prizes of $1,500: 6 each for best Rovo agent, best Atlassian MCP app, best Teamwork Graph integration, and best Marketplace-published app. One grand prize plus one bonus prize per submission.
- **We're entering:** Apps for Business Teams, plus the Rovo agent and MCP bonuses.

## The app
**Handoff** builds a handover pack for anyone going on leave, changing teams or leaving, from their Jira and Confluence data:
- **Start here:** open work ranked by urgency, each with a plain-language reason ("overdue by 2 days", "blocked by MC-70 (Kevin Campbell)", "due in 4 days", "High priority", "in progress").
- **All open work** in a table, with who to ask.
- **Probably stale:** items untouched for 60+ days are set aside to confirm or close. Due dates more than 30 days past read "needs a new date".
- **Finished recently** (by status-category change date, so team-managed projects without resolutions work).
- **Related pages:** Confluence pages mentioning the person's live tickets, plus up to 5 pages they edited recently. Atlassian starter pages and earlier Handoff pages are excluded.
- **Who to ask:** blocker owners first, then reporters and commenters. Never the asker or the person handing off.
- **Publish** the pack as a Confluence page in any space (by name or key).

**Three surfaces:**
1. a Rovo agent with two actions (build, publish)
2. the same actions exposed as Rovo MCP tools
3. a Jira global page (UI Kit) to pick a person, review and publish

**Technical notes:**
- Everything runs `asUser()`. Nothing is stored. The production release is eligible for Runs on Atlassian.
- Ranking logic is pure and tested: 33 vitest tests, including a real, anonymized Jira response.

**Key files:**
- `manifest.yml`: modules, scopes, agent prompt
- `src/pack.js`: ranking, stale detection, summaries, Confluence page rendering
- `src/normalize.js`: Jira/Confluence JSON to normalized shapes, CQL builders
- `src/jira.js`, `src/confluence.js`: API calls (Jira REST v3 enhanced search, Confluence CQL search, v2 spaces/pages)
- `src/index.js`: Rovo/MCP action handlers
- `src/resolvers.js` and `src/frontend/index.jsx`: the Jira page
- `docs/SUBMISSION.md`: Devpost write-up draft
- `docs/DEMO-SCRIPT.md`: video script
- `scripts/seed-demo.py`: demo data

**Tested end to end by a human:**
- Rovo chat build and publish on a Codegeist demo site
- the Jira page build and publish
- installing from the judges' install link on a separate site

## Known limitations and open questions
1. **Teamwork Graph bonus:** not implemented. Is there a low-risk way to consume Teamwork Graph data (for example, linked pull requests or meetings) in 1–2 days without breaking what works? Point to current docs and APIs.
2. **Marketplace bonus:** apps submitted to Marketplace can't use the installation link, so this would need a second copy of the app. Worth it?
3. **Ranking:** on the demo data, two "Highest priority, in progress" tickets with due dates 300–500 days past still land in Start here (with "needs a new date"). Should they rank lower?
4. **No scheduled or automatic mode yet,** for example: build and publish the day before someone's leave starts. Would a scheduled trigger meaningfully raise the impact score?
5. The Jira page is a single scrolling screen. Would a judge expect anything else (an issue panel, a project page, settings)?
6. **Other Codegeist 2026 entries** (check the project gallery): is anyone else building handoff, handover or out-of-office tools? How should we differentiate?

## What I'd like from you
1. **A judge's-eye score** for each of the five criteria (1–10), with the single change that would raise each one most.
2. **Bugs or risks** you spot in the code: permissions, error handling, API misuse, edge cases (no assigned issues, huge backlogs, people with the same name, Confluence not connected).
3. **The demo video script:** is it convincing in under 3 minutes? What would you cut or add?
4. **The Devpost write-up:** what would make it stand out to a judge reading dozens of these?
5. **A prioritized list** of improvements that fit in about 10 days of evening work, ranked by points per hour. Mark anything risky.
6. Anything about the rules we might be missing.

Please cite sources for any claim about Atlassian APIs, rules or other entries.
