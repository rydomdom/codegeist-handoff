# Demo video script (about 2:45; hard limit 5:00)

## Before you record
1. **Claude refreshes the demo data on the day you record** (moves the due dates relative to that day and checks every caption number against the live pack). Ask: "refresh the demo for recording". The values below are from the Dec 9 refresh; they stay correct for about two days.
2. Mac: Chrome or Safari, browser zoom 110%, one theme, other tabs closed, notifications off (Focus mode).
3. Open three tabs in this order:
   1. Rovo chat with the **Handoff** agent (click **New chat**)
   2. Jira → **Apps → Handoff**
   3. The **Marketing** space in Confluence
4. Rehearse the clicks once without recording. Move the mouse slowly and pause about 3 seconds on each thing a caption talks about.

## Recording (no voice)
- **Cmd + Shift + 5**, **Record Selected Portion** around the browser window, **Options → Microphone: None**.
- Record the scenes below in one take (or one file per scene; that's fine too). Don't worry about captions.
- Send the recording(s) to Claude (attach in the Claude app, or put them in Google Drive and share the name). Claude adds the captions below as burned-in text and sends back a finished MP4 to upload.
- Upload to YouTube as **Public**, titled `Handoff – Codegeist 2026`. No music.

---

## Scene 1: The problem (0:00–0:20)
**Show:** Jira, Emma Paris's assigned work (open her profile or search `assignee = "Emma Paris"`). Scroll slowly through the long list.
**Caption:** "Emma runs the website relaunch and is out Dec 12 to 19. Jira says she has 34 open tickets. Most of them nobody will ever do. Which ones does her backup actually need?"

## Scene 2: Ask Rovo (0:20–1:10)
**Do:** In Rovo with the Handoff agent, type `Build a handoff pack for Emma Paris, she's out Dec 12 to Dec 19` *(dates from the Dec 9 refresh; Claude updates them on recording day)*. Wait for the answer and scroll slowly.
**Captions, one per beat:**
- "Handoff reads her Jira and Confluence as you, so it only shows what you're allowed to see."
- Pause on **Start here**: "34 tickets become a short list of 4, each with a reason: overdue, blocked, due while she's away."
- Pause on the blocked item: "Blocked? It names who can unblock it."
- Pause on **Probably stale**: "26 tickets nobody has touched in months are set aside to confirm or close, not to do. Old due dates read 'needs a new date', not 'urgent'."
- Pause on **Related pages**: "And the launch plan and redirect map that mention her tickets."

## Scene 3: Publish (1:10–1:35)
**Do:** Type `Publish it to the Marketing space`, click **Confirm selected**, then click the page link and scroll briefly.
**Caption:** "One step turns it into a Confluence page the whole team can use."

## Scene 4: The Jira page (1:35–1:55)
**Do:** Jira → Apps → Handoff. Pick Emma Paris, set **Away from** Dec 12 and **Last day away** Dec 19, click **Build handoff pack**, and scroll once over the colored labels.
**Caption:** "Prefer a screen to a chat? The same pack lives in Jira."

## Scene 4b: Goals and projects (about 10 s)
**Do:** Reload the Handoff page (so the person is empty, meaning you, and the dates are clear), click **Build handoff pack**, and scroll to **Goals and projects**. *(Reload rather than clearing the picker; it's the reliable way to get back to 'yourself'.)*
**Caption:** "It also pulls in the goals and projects someone owns, from Teamwork Graph, because those need a driver while they're away too."

## Scene 5 (optional, about 20 s): The same tools for any AI agent (1:55–2:15)
**Do:** Show Handoff's MCP tools being used outside the Handoff agent: a custom agent in Rovo Studio with the Handoff tools added, or an external MCP client. *(Claude sets this up with you beforehand if you include it.)*
**Caption:** "The same two tools are exposed over MCP, so any AI agent can build or publish a handoff."

## Scene 6: Close (2:15–2:30)
**Show:** The published Confluence page, top section.
**Caption:** "Handoff doesn't reassign work or guess a successor. It tells the person covering what matters, why, and who to ask. Built on Forge with Rovo, MCP and Teamwork Graph. Stores nothing."
*(Scene 4b shows the Teamwork Graph goals, so the closing line can name it.)*
