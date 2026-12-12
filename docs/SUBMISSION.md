# Devpost submission (paste field by field)

Ready to paste. The numbers (34 open, 4 to start with, 26 stale) match the live pack and the video, recorded Dec 11, 2026.

## Project name
Handoff

## Elevator pitch (tagline)
The handover pack Jira already has the facts for: what to pick up first, what's safe to close, and who can unblock it.

## Category
Apps for Business Teams

## Bonus prizes (one can be won; entering several is allowed)
- Best Agents - Rovo/Assignable agents
- Best app with Atlassian MCP
- Best apps with Teamwork Graph integration

## About the project

Emma runs a website relaunch and is out next week. Jira says she has 34 open tickets. Handoff shows her backup the 4 that actually need someone, each with the reason and who to ask, and sets aside the 26 nobody has touched in months to confirm or close.

It's for the person going on leave, the colleague covering, and the manager who would otherwise write the handover doc on the last afternoon.

**What makes it different:** Handoff doesn't reassign work or guess a successor. It separates the live work from the graveyard of old tickets, explains why each live item matters, and names the person who can unblock it.

### Inspiration
Every team has lived this: someone goes on leave, moves teams or leaves, and their work goes quiet. The handover is a rushed document or nothing. Everything a successor needs is already in Jira and Confluence, just not in one place, in the right order, with the noise removed.

### What it does
- **Start here:** the short list, ranked, each item with a plain reason: "overdue by 2 days", "due Dec 17, while they're away", "blocked by MC-70 (Kevin Campbell)", "High priority", "in progress".
- **Away dates (optional):** anything due while the person is out joins Start here, and the summary counts it.
- **Probably stale:** open tickets untouched for 60+ days are listed to confirm or close. A due date more than a month gone reads "needs a new date" and doesn't pull a ticket to the top.
- **All open work** in a table with who to ask; **finished recently**, so nobody redoes it.
- **Related pages:** Confluence plans, runbooks and specs that mention the person's live tickets, however old.
- **Goals and projects** they own (and contribute to, where the site supports Teamwork Graph's role filter): the things that need a driver while they're away.
- **Who to ask:** the owner of blocking work first, then reporters and commenters. Never the asker, never a bot.
- **Honest when incomplete:** if Confluence can't be read, the backlog is larger than it reads, or the person's account is deactivated, the pack says so instead of looking clean.
- **Publish** the pack as a Confluence page in any space, in one step.

It works three ways: the **Handoff Rovo agent** in chat, a **Handoff page in Jira** (Apps → Handoff), and **Rovo MCP tools** that any MCP-compatible AI client can call (with a `skills/handoff/SKILL.md` for third-party agents).

### How we built it
A Forge app (Node.js 24) with a `rovo:agent`, two `action` modules (build, publish), a `rovo:mcp` module exposing both as tools, and a `jira:globalPage` in UI Kit. Jira is required, Confluence optional.

Every request runs as the person asking (`asUser()`), so the pack only contains what they're allowed to see. Jira: enhanced JQL search, plus a lookup of who owns each open blocker (split and retried if one blocker is in a private project). Confluence: CQL searches for pages mentioning each live issue key and pages the person edited; publishing uses the v2 pages API. Teamwork Graph: the curated `atlassianUserGoalsAndProjects` query, fail-open. Due dates are compared as calendar days in the asker's Jira time zone. Ranking and wording are pure functions with 51 automated tests, including a real, anonymized Jira response. Nothing is stored and nothing leaves Atlassian; the production release is eligible for the Runs on Atlassian program.

### Challenges we ran into
- **Real data is messy.** On the demo site the "most urgent" item was 549 days overdue and still marked Highest and in progress. Ranking by priority and due date put the graveyard on top, so a long-past due date now earns no priority points and reads "needs a new date".
- **Silence looks like success.** A failed Confluence search used to look like "no related pages". Every partial read now produces a note in the pack.
- **Team-managed projects** reach Done without a resolution, so we use the status-category change date.
- **Publishing failed with 410 Gone** from Rovo because older Confluence endpoints are closed to apps; we moved to the v2 API.

### What we learned
Ranking is easy; ranking a person trusts needs reasons, and needs to admit what it couldn't see.

### What's next for Handoff
A Marketplace listing.

## Built with
forge, rovo, mcp, teamwork-graph, javascript, node.js, react, ui-kit, jira, confluence

## "Try it out" links
- Code: https://github.com/rydomdom/codegeist-handoff
- Install: https://github.com/rydomdom/codegeist-handoff#install

Devpost limits these links to 255 characters and the install link is longer, so the second link points to the Install section of the README. The full link is in the testing instructions below.

## Video
https://youtu.be/3JKVZ_Os8zs

## How the project meets the main technology requirement
Handoff is a Forge app (manifest with `rovo:agent`, `action`, `rovo:mcp` and `jira:globalPage` modules) that integrates with Jira (required), Confluence (optional), Rovo and Teamwork Graph. All logic runs in Forge functions.

## Testing instructions for judges
1. Open this installation link as a site admin: https://developer.atlassian.com/console/install/5ab79715-dafd-4aa3-ae89-68f9fbc419f6?signature=AYABePhSZhxUKEdGOW%2FdPJcZbGYAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBu9Te2Ufl2fx%2FqJW%2F01YZIAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOERQjuG5lCbGXaEQQIBEIA7u3RgEppUdG%2FSrJAnccfIrJh5CAovbhTfU%2Bnq88WCpmapUBJwdAEnyO4vPxbWJm5oIZrj%2FHy7d7ti4HUAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFP94QQMWjRvHY4X4SuhNXPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMQ3IdJoBBNaeMpQH1AgEQgDt6d50Jch3I%2FdXMGDZ1gC5MWOcnIYdXzS3kvhLzJlG099WHc1kWjZPTDG4OSWT%2FSVcLLj4FEjv6HN1PawAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEARh3q1vcOVN%2BBG8IihabT4AAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAz7YFNZcpPE1DXWQy0CARCAO5PXXWfgH1UTIeCaZ4%2FliE55%2FEto9LrMHoDqKph9ljnFR%2Brkb1t3jiMzFMHvtFw%2BgTm6Z%2Fpv7ZUnswLXAgAAAAAMAAAQAAAAAAAAAAAAAAAAALPQFQt9JoL9rbf7K%2Bkz%2BHj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIp3DXrt5SMFlZblsHpPiHCvzyWiS1OLGiE2YeFHkt8elShHtlvIe0x7InAD950xa5gWTKq1PHSYEyhX0eEfkZa%2Bdw%3D&product=jira&product=confluence

   Install Handoff on your test site. It installs in Jira and connects to Confluence on the same site. Approve the permissions (Jira, Confluence, Teamwork Graph read).
2. **Rovo:** open Rovo chat, choose the **Handoff** agent and ask `Build a handoff pack for <a person on your site>` (or `Build my handoff pack`). Optionally add away dates: `...they're out next week`. Then `Publish it to the <space name> space` and click **Confirm**.
3. **Jira page:** Apps → **Handoff**. Pick a person, optionally set away dates, click **Build handoff pack**, then enter a space name and click **Publish page**.
4. **MCP:** the tools `build-handoff-pack` and `publish-handoff-page` appear under the Handoff MCP server in Rovo Studio.

What to expect: on a fresh site where the person has no assigned issues, the pack correctly says there is nothing to hand off. For a fuller pack, pick someone with assigned issues that have due dates, priorities and an "is blocked by" link, or run `scripts/seed-demo.py` from the repo with an API token: it creates the website-relaunch story (overdue, blocked, due-while-away and finished work, plus two Confluence pages) in any project. The "probably stale" list only appears for tickets that have genuinely been untouched for 60+ days, which a script can't fake; the video's stale tickets are real old tickets on Atlassian's Codegeist demo site. Teamwork Graph is in Preview; if it returns nothing on your site, the goals section is simply omitted and the rest of the pack is unchanged.

## Bonus write-ups
**Best Agents (Rovo):** a `rovo:agent` with two actions. It builds the pack, presents it in a fixed, scannable order with keys as links, converts "out next week" into away dates, surfaces any incomplete-data notes, asks which person when a name is ambiguous, and offers to publish. Publishing is a CREATE action, so Rovo asks for confirmation before anything is written.

**Best app with Atlassian MCP:** both actions are exposed through `rovo:mcp` with app-level Rovo metadata, so any MCP-compatible AI client can build or publish a handoff pack with the same per-user permissions as the agent. The build action's description carries the output contract (summary, notes, startHere, probablyStaleMore, goalsAndProjects, whoToAsk) for clients that never see the agent prompt, and `skills/handoff/SKILL.md` tells third-party agents how to present the result.

**Best Teamwork Graph integration:** the pack consumes the Teamwork Graph API (the curated `atlassianUserGoalsAndProjects` query, as the asking user) to list the goals and projects the person owns, the work beyond tickets that needs a driver while they're away. It asks for owned and contributed items; where a site doesn't yet support the role filter ("not implemented" in Preview), it retries unfiltered and keeps owned items. It's fail-open, so Preview hiccups never break a pack.
