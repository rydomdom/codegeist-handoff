# Handoff

**The handover pack Jira already has the facts for: what to pick up first, what's safe to close, and who can unblock it.**

When someone steps away, their work doesn't. Today the handover is a rushed doc written on the last afternoon, or nothing at all. Handoff builds it from what's already in Jira and Confluence, in seconds:

- **Start here:** open work ranked by urgency, with the reason in plain words (overdue by 2 days, blocked by MC-70 (Kevin Campbell), due in 4 days, high priority, in progress).
- **All open work** in one table, with who to ask about each item.
- **Probably stale:** tickets untouched for 60+ days are set aside to confirm or close, instead of burying the real work.
- **Finished recently**, so the successor knows what's already done.
- **Related pages:** Confluence plans, runbooks and specs that mention the person's live tickets, however old.
- **Who to ask:** owners of blocking work first, then reporters and commenters. Never "ask yourself".
- **Away dates (optional):** anything due while they're out joins Start here.
- **Goals and projects** they own (and contribute to, where the site supports Teamwork Graph's role filter).
- **Honest when incomplete:** says when Confluence couldn't be read, the backlog is larger than it read, or the account is deactivated.
- **Publish to Confluence** as a page in any space, in one step.

Handoff doesn't reassign work or guess a successor. It separates the live work from the graveyard of old tickets and explains the rest.

## Install

Install Handoff on your Atlassian site (site admin needed). It installs in Jira and connects to Confluence on the same site:

[Install Handoff](https://developer.atlassian.com/console/install/5ab79715-dafd-4aa3-ae89-68f9fbc419f6?signature=AYABePhSZhxUKEdGOW%2FdPJcZbGYAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBu9Te2Ufl2fx%2FqJW%2F01YZIAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOERQjuG5lCbGXaEQQIBEIA7u3RgEppUdG%2FSrJAnccfIrJh5CAovbhTfU%2Bnq88WCpmapUBJwdAEnyO4vPxbWJm5oIZrj%2FHy7d7ti4HUAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFP94QQMWjRvHY4X4SuhNXPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMQ3IdJoBBNaeMpQH1AgEQgDt6d50Jch3I%2FdXMGDZ1gC5MWOcnIYdXzS3kvhLzJlG099WHc1kWjZPTDG4OSWT%2FSVcLLj4FEjv6HN1PawAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEARh3q1vcOVN%2BBG8IihabT4AAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAz7YFNZcpPE1DXWQy0CARCAO5PXXWfgH1UTIeCaZ4%2FliE55%2FEto9LrMHoDqKph9ljnFR%2Brkb1t3jiMzFMHvtFw%2BgTm6Z%2Fpv7ZUnswLXAgAAAAAMAAAQAAAAAAAAAAAAAAAAALPQFQt9JoL9rbf7K%2Bkz%2BHj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIp3DXrt5SMFlZblsHpPiHCvzyWiS1OLGiE2YeFHkt8elShHtlvIe0x7InAD950xa5gWTKq1PHSYEyhX0eEfkZa%2Bdw%3D&product=jira&product=confluence)

## Three ways to use it

| Where | How |
|---|---|
| **Rovo chat** | Pick the **Handoff** agent and ask *"Build a handoff pack for Emma Paris"*, then *"Publish it to the Marketing space."* |
| **Jira page** | **Apps → Handoff**: choose a person and a time window, review the pack, click **Publish page**. |
| **Any MCP client** | The `build-handoff-pack` and `publish-handoff-page` actions are exposed as Rovo MCP tools; see [`skills/handoff/SKILL.md`](skills/handoff/SKILL.md). |

## How it works

- Built on **Atlassian Forge** (Node.js 24 runtime, UI Kit).
- Modules: `rovo:agent`, two `action`s, `rovo:mcp`, `jira:globalPage`.
- Every request runs **as the person asking** (`asUser()`), so a pack only ever contains issues and pages that person is allowed to see.
- Jira: enhanced JQL search for the person's open work plus work moved to Done in the window (status-category change date, so team-managed projects without resolutions work too), and a lookup of who owns each open blocker (split and retried, within a small budget, if one blocker is in a project the viewer can't see).
- Teamwork Graph: the curated `atlassianUserGoalsAndProjects` query, fail-open.
- Confluence: CQL search for pages the person edited in the window and pages that mention each live issue key; publishing uses the v2 pages API.
- The ranking is pure, tested logic in [`src/pack.js`](src/pack.js). No data is stored and nothing leaves Atlassian.

Scopes: `read:jira-work`, `read:jira-user`, `search:confluence`, `read:confluence-content.summary`, `read:space:confluence`, `write:page:confluence`, `read:graph:user:atlassian`, `read:graph:goal:atlassian`, `read:graph:project:atlassian`.

## Development

```bash
npm install
npm test                 # 51 tests, including a real (anonymized) Jira response
forge deploy -e development
forge install --site <your-site>.atlassian.net --product jira -e development
```

`scripts/seed-demo.py` creates the demo story in any project: a website relaunch with overdue, blocked and finished work, plus two Confluence pages. Run it with `--refresh` to move its due dates relative to today.

## License

MIT
