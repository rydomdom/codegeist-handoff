# Devpost submission (paste field by field)

Items in [brackets] are filled in once the production release and video exist.

## Project name
Handoff

## Elevator pitch (tagline)
One-click handover packs from Jira and Confluence, for anyone going on leave, changing teams or leaving.

## Category
Apps for Business Teams

## Bonus prizes
- Best Agents - Rovo/Assignable agents
- Best app with Atlassian MCP

## About the project

### Inspiration
Every team has lived this: someone goes on leave, moves teams or leaves, and their work goes quiet. The handover is a document written in a rush on the last afternoon, or it never happens. Everything a successor needs is already in Jira and Confluence. It just isn't in one place, in the right order.

### What it does
Handoff builds a handover pack for any person in seconds:
- **Start here:** their open work ranked by urgency, each with a plain-language reason: "overdue by 2 days", "blocked by MC-70 (Kevin Campbell)", "due in 4 days", "High priority", "in progress".
- **All open work** in one table, with who to ask about each item.
- **Probably stale:** real Jira projects are full of tickets nobody will do. Anything untouched for 60+ days is set aside to confirm or close, so it doesn't bury the real work. Long-past due dates read "needs a new date" rather than "overdue by 549 days".
- **Finished recently**, so nobody redoes work.
- **Related pages:** Confluence plans, runbooks and specs that mention the person's live tickets, however old, plus pages they edited recently.
- **Who to ask:** the owner of blocking work first, then reporters and commenters. It never tells you to ask yourself.
- **Publish:** one step turns the pack into a Confluence page in any space.

It works three ways: the **Handoff Rovo agent** in chat, a **Handoff page in Jira** (Apps → Handoff), and **Rovo MCP tools** that any MCP-compatible AI client can call.

### How we built it
Handoff is a Forge app (Node.js 24 runtime) with a `rovo:agent`, two `action` modules (build a pack, publish a page), a `rovo:mcp` module exposing both actions as tools, and a `jira:globalPage` built with UI Kit. Jira is required and Confluence optional, so a Jira-only site still gets a pack.

Every request runs as the person asking (`asUser()`), so the pack only contains issues and pages they're allowed to see. Jira data comes from the enhanced JQL search, plus one extra search to find the owners of open blockers. Confluence data comes from CQL searches for pages the person edited and pages that mention each live issue key. Publishing uses the Confluence v2 pages API. The ranking and wording are pure functions with 31 automated tests, including a real, anonymized Jira response. Nothing is stored and nothing leaves Atlassian; the production release is eligible for the **Runs on Atlassian** program.

### Challenges we ran into
- **Real data is messy.** On the demo site, the "most urgent" item was 549 days overdue. That's a stale ticket, not an emergency. We added the stale list and the "needs a new date" wording so the pack leads with what actually matters.
- **Team-managed projects** move issues to Done without a resolution, so "resolved in the last 30 days" found nothing. We switched to the status-category change date.
- **Publishing failed with 410 Gone** from Rovo, because some older Confluence endpoints are closed to apps. We moved to the v2 API and granular scopes.

### Accomplishments that we're proud of
- The pack explains *why* each item matters and *who* can help, not just a list of tickets.
- One codebase serves chat, a Jira page and MCP clients.
- It handles real, messy sites, not only clean demo data.

### What we learned
Ranking is easy; ranking that a person trusts needs reasons. Every item carries the reason it's there.

### What's next for Handoff
- A scheduled "out-of-office" mode: build and publish the pack automatically the day before someone's leave.
- Teamwork Graph: pull in pull requests and meetings to widen the picture.
- Marketplace listing.

## Built with
forge, rovo, javascript, node.js, react, ui-kit, jira, confluence, mcp

## "Try it out" links
- Code: https://github.com/rydomdom/codegeist-handoff
- Installation link: [from Developer Console → Distribution]

## Video
[YouTube link]

## How the project meets the main technology requirement
Handoff is a Forge app (manifest with `rovo:agent`, `action`, `rovo:mcp` and `jira:globalPage` modules) that integrates with Jira (required), Confluence (optional) and Rovo. All logic runs on Forge functions.

## Testing instructions for judges
1. Open the installation link [link] and install Handoff on your test site (site admin needed). Jira is required. [Confirm the step for connecting Confluence once tested.]
2. **Rovo:** open Rovo chat, choose the **Handoff** agent, and ask: `Build a handoff pack for <a person on your site>` (or `Build my handoff pack`). Then: `Publish it to the <space name> space` and click **Confirm**.
3. **Jira page:** go to **Apps → Handoff**, pick a person, click **Build handoff pack**, then enter a space name and click **Publish page**.
4. **MCP:** the tools `build-handoff-pack` and `publish-handoff-page` appear under the Handoff MCP server in Rovo Studio.
5. Best results come from a person with assigned Jira issues that have due dates, priorities and "is blocked by" links. Optionally run `scripts/seed-demo.py` from the repo to create the demo story in any project.

## Bonus write-ups
**Best Agents (Rovo):** Handoff ships a `rovo:agent` with two actions. It builds the pack, presents it in a fixed, scannable order with keys as links, and offers to publish. Publishing is a CREATE action, so Rovo asks for confirmation before anything is written.

**Best app with Atlassian MCP:** Both actions are exposed through a `rovo:mcp` module, so any MCP-compatible AI client can build or publish a handoff pack, with the same per-user permissions as the agent.
