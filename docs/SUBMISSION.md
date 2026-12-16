# Devpost submission (paste field by field)

Ready to paste. The numbers (34 open, 4 to start with, 26 stale) match the live pack and the video, recorded Dec 11, 2026.

## Project name
Handoff

## Elevator pitch (tagline)
The handover pack Jira already has the facts for: what to pick up first, what's safe to close, and who can unblock it.

## Category
Apps for Business Teams

## Bonus prize
Best Agents - Rovo/Assignable agents

The form takes one bonus prize. Rovo is the main way in to Handoff, so this is the strongest fit; the MCP and Teamwork Graph work is described in the technology answer.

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
Handoff is built entirely on Forge. The manifest declares a rovo:agent, two actions (build-handoff-pack and publish-handoff-page), a rovo:mcp server and a jira:globalPage built with UI Kit. All logic runs in Forge functions. There is no outside backend, and nothing is stored.

- Jira (required): reads the person's open, blocking and recently finished issues as the asking user, so the pack only shows what that user can see. It also hosts the Handoff page under Apps.
- Confluence: finds pages that mention the person's live tickets, and publishes the finished pack as a page in the space you choose.
- Rovo: the Handoff agent is the main way in. It builds the pack from a chat request, and Rovo asks for confirmation before the publish action writes anything.
- Atlassian MCP: both actions are exposed through rovo:mcp, so any MCP client can build or publish a pack with the same per-user permissions as the agent.
- Teamwork Graph: the atlassianUserGoalsAndProjects query adds the goals and projects the person owns, which need someone to drive them while they're away.

## Installation link for judges
https://developer.atlassian.com/console/install/5ab79715-dafd-4aa3-ae89-68f9fbc419f6?signature=AYABePhSZhxUKEdGOW%2FdPJcZbGYAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBu9Te2Ufl2fx%2FqJW%2F01YZIAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOERQjuG5lCbGXaEQQIBEIA7u3RgEppUdG%2FSrJAnccfIrJh5CAovbhTfU%2Bnq88WCpmapUBJwdAEnyO4vPxbWJm5oIZrj%2FHy7d7ti4HUAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFP94QQMWjRvHY4X4SuhNXPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMQ3IdJoBBNaeMpQH1AgEQgDt6d50Jch3I%2FdXMGDZ1gC5MWOcnIYdXzS3kvhLzJlG099WHc1kWjZPTDG4OSWT%2FSVcLLj4FEjv6HN1PawAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEARh3q1vcOVN%2BBG8IihabT4AAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAz7YFNZcpPE1DXWQy0CARCAO5PXXWfgH1UTIeCaZ4%2FliE55%2FEto9LrMHoDqKph9ljnFR%2Brkb1t3jiMzFMHvtFw%2BgTm6Z%2Fpv7ZUnswLXAgAAAAAMAAAQAAAAAAAAAAAAAAAAALPQFQt9JoL9rbf7K%2Bkz%2BHj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIp3DXrt5SMFlZblsHpPiHCvzyWiS1OLGiE2YeFHkt8elShHtlvIe0x7InAD950xa5gWTKq1PHSYEyhX0eEfkZa%2Bdw%3D&product=jira&product=confluence

## Project start date
11/28/2026 (first commit). The project is new; it did not exist before October 27, 2026.

## Why this category
Handoffs are a business-team problem. Marketing, operations, finance and project teams all lose work when someone goes on leave, changes roles or leaves, and the handover is usually a rushed doc written on the last afternoon. Handoff turns what's already in Jira and Confluence into a handover pack for whoever is covering, with no setup, so any team on Jira can use it the day it's installed. The demo follows a marketing lead handing over a website relaunch.

## Experience building with Forge
What worked well: one manifest gave me a Rovo agent, an MCP server and a Jira page that share the same functions. Calling Jira and Confluence as the user meant permissions came for free, so the pack never shows anything the reader couldn't already see. Rovo's confirmation step for CREATE actions gave me a safe publish without building my own confirm screen, and UI Kit made the Jira page quick to build.

What I struggled with: Teamwork Graph is in Preview. On some sites the role filter returns "not implemented", and calls occasionally fail, so I added a retry and made the goals section optional so a Preview hiccup never breaks a pack. Tuning the agent's prompt took a deploy each time, which slowed iteration. The signed install link is about 1,500 characters, too long for Devpost's 255-character link fields.

What I'd improve: a faster way to test agent prompt changes without redeploying, sample Teamwork Graph data on developer sites, and shorter install links.

## AI tools used
Claude Code (Anthropic's Claude) was my main coding assistant. It helped write and test the Forge functions, the Rovo agent prompt, the demo seed script and the docs, and it edited the demo video. I used Cursor and Grok to review code. The video voiceover was generated with Kokoro, an open-source text-to-speech model. I reviewed and approved every change and deploy.

## Testing instructions for judges
1. As a site admin, open https://github.com/rydomdom/codegeist-handoff#install and click "Install Handoff". (The direct Atlassian link is too long for Devpost's link fields.) Install Handoff on your test site. It installs in Jira and connects to Confluence on the same site. Approve the permissions (Jira, Confluence, Teamwork Graph read).
2. **Rovo:** open Rovo chat, choose the **Handoff** agent and ask `Build a handoff pack for <a person on your site>` (or `Build my handoff pack`). Optionally add away dates: `...they're out next week`. Then `Publish it to the <space name> space` and click **Confirm**.
3. **Jira page:** Apps → **Handoff**. Pick a person, optionally set away dates, click **Build handoff pack**, then enter a space name and click **Publish page**.
4. **MCP:** the tools `build-handoff-pack` and `publish-handoff-page` appear under the Handoff MCP server in Rovo Studio.

What to expect: on a fresh site where the person has no assigned issues, the pack correctly says there is nothing to hand off. For a fuller pack, pick someone with assigned issues that have due dates, priorities and an "is blocked by" link, or run `scripts/seed-demo.py` from the repo with an API token: it creates the website-relaunch story (overdue, blocked, due-while-away and finished work, plus two Confluence pages) in any project. The "probably stale" list only appears for tickets that have genuinely been untouched for 60+ days, which a script can't fake; the video's stale tickets are real old tickets on Atlassian's Codegeist demo site. Teamwork Graph is in Preview; if it returns nothing on your site, the goals section is simply omitted and the rest of the pack is unchanged.

## Bonus write-ups
**Best Agents (Rovo):** a `rovo:agent` with two actions. It builds the pack, presents it in a fixed, scannable order with keys as links, converts "out next week" into away dates, surfaces any incomplete-data notes, asks which person when a name is ambiguous, and offers to publish. Publishing is a CREATE action, so Rovo asks for confirmation before anything is written.

**Best app with Atlassian MCP:** both actions are exposed through `rovo:mcp` with app-level Rovo metadata, so any MCP-compatible AI client can build or publish a handoff pack with the same per-user permissions as the agent. The build action's description carries the output contract (summary, notes, startHere, probablyStaleMore, goalsAndProjects, whoToAsk) for clients that never see the agent prompt, and `skills/handoff/SKILL.md` tells third-party agents how to present the result.

**Best Teamwork Graph integration:** the pack consumes the Teamwork Graph API (the curated `atlassianUserGoalsAndProjects` query, as the asking user) to list the goals and projects the person owns, the work beyond tickets that needs a driver while they're away. It asks for owned and contributed items; where a site doesn't yet support the role filter ("not implemented" in Preview), it retries unfiltered and keeps owned items. It's fail-open, so Preview hiccups never break a pack.
