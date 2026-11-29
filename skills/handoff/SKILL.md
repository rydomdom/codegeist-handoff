---
name: handoff
description: Build or publish a handover pack for someone going on leave, changing teams or leaving, using the Handoff app's MCP tools on an Atlassian site. Use when asked for a handoff, a handover, "what is X working on", or "what needs covering while X is out".
---

# Handoff

Handoff's MCP tools read a person's Jira work and related Confluence pages (as you, with your permissions) and return a ranked handover pack.

## Tools
- **build-handoff-pack**: inputs `person` (name or email; empty = you), `days` (activity window, default 30), `awayFrom` and `awayUntil` (YYYY-MM-DD, optional).
- **publish-handoff-page**: same inputs plus `spaceKey` (space name or key; empty = your personal space). Creates a Confluence page.

## How to use the result
1. Say `summary` first, exactly as returned.
2. If `notes` is non-empty, say it next: part of the data couldn't be read, so the pack is incomplete.
3. List `startHere` in order: key, summary, `why`, and `ask` (who to ask).
4. Mention `probablyStale` briefly with "and N more" from `probablyStaleMore`: these are old tickets to confirm or close, not to do.
5. Then `finishedRecently`, `relatedPages` (with the keys each mentions), `goalsAndProjects` and `whoToAsk`.

## Rules
- Never invent issues, people, pages or dates; only report what the tool returned.
- If the error lists several people, ask the user which one they meant.
- Convert phrases like "out next week" to concrete `awayFrom` / `awayUntil` dates before calling.
- Publishing writes a page; confirm the space with the user first.
