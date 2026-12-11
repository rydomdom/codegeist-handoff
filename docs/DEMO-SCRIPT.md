# How to record the Handoff demo video

**You don't talk and you don't type captions.** You click through 6 short steps while your Mac records the screen. Claude adds the captions afterwards and sends you back the finished video.

- **Time:** about 20 minutes total (5 to set up, 5 to practice, 5 to record).
- **You need:** your Mac, signed in to Atlassian with the account that owns the demo site.
- **Record by Dec 13.** The demo data was refreshed on Dec 11 and works through Dec 13. If you record later, first tell Claude **"refresh the demo"** that morning, and Claude will update the dates in this guide.

> **Pausing:** whenever this guide says **PAUSE**, stop moving the mouse and count slowly "one-thousand, two-thousand, three-thousand". The captions appear during those pauses, so the pauses matter more than speed.

---

## Part A: Set up (5 minutes, before recording)

1. **Turn off notifications:** click the **Control Center** icon (two little switches, top right of the screen) → **Focus** → **Do Not Disturb**.
2. **Open Chrome** (or Safari). Close every other tab and window.
3. **Open these 3 tabs**, in this order. Click each link, or copy it into a new tab:
   - **Tab 1, Emma's tickets:**
     `https://one-atlas-fatb.atlassian.net/issues/?jql=assignee%20%3D%20%22Emma%20Paris%22%20AND%20statusCategory%20!%3D%20Done%20ORDER%20BY%20created%20ASC`
     You should see a long list of 34 tickets.
   - **Tab 2, Jira (for Rovo and the Handoff page):**
     `https://one-atlas-fatb.atlassian.net/jira`
   - **Tab 3, the Marketing space in Confluence:**
     `https://one-atlas-fatb.atlassian.net/wiki/spaces/MAR`
4. **Make the text a little bigger:** in each tab, press **Cmd and +** once (110%).
5. **Make the browser fill the screen:** double-click the top bar of the browser window.
6. **Close any pop-ups** Atlassian shows ("What's new", "Try this", and so on) by clicking their **X**.

## Part B: Practice once (5 minutes, not recording)

Do steps 1 to 6 below once **without recording**, so nothing surprises you. That run also creates one practice page in Confluence, which is fine. Then go back to **Tab 1** and start Part C.

---

## Part C: Record

### Start recording
1. Press **Cmd + Shift + 5**. A small toolbar appears at the bottom of the screen.
2. Click **Options** on that toolbar and make sure **Microphone** is set to **None**.
3. Click the button **Record Entire Screen** (the rectangle with a solid outline), then click **Record**.
4. You're recording. Go slowly; Claude can trim the start, the end and any slow parts.

### Step 1: The problem (about 15 seconds)
- **Where:** Tab 1 (Emma's tickets).
- **Do:** Scroll **slowly** down the list of tickets with your trackpad, for about 10 seconds, then scroll back to the top.
- **PAUSE.**

### Step 2: Ask Rovo (about 50 seconds)
- **Where:** Tab 2 (Jira).
- **Do:**
  1. At the **top right** of Jira, click **Rovo** (the button with the colorful sparkle, sometimes labeled **Ask Rovo**). A chat panel opens.
  2. In that panel, open the **agent list** (click the agent name or **Agents** at the top of the chat) and choose **Handoff**. If a previous conversation shows, click **New chat** (the pencil or **+** icon).
  3. Click in the message box, type exactly this, then press **Return**:
     `Build a handoff pack for Emma Paris, she's out Dec 14 to Dec 21`
  4. Wait for the full answer. It takes 10 to 30 seconds; just keep still while it writes.
  5. Scroll **slowly** through the answer, and **PAUSE** on each of these:
     - the **first paragraph** (the summary: "34 open items, 4 need attention first…")
     - **Start here** (the short list of 4)
     - the **MC-71** line that says **blocked by MC-70 (Kevin Campbell)**
     - **Probably stale**
     - **Related pages**

### Step 3: Publish to Confluence (about 25 seconds)
- **Where:** the same Rovo chat.
- **Do:**
  1. Type exactly this and press **Return**:
     `Publish it to the Marketing space`
  2. Rovo shows a box asking you to approve the action. Click **Confirm selected** (it may just say **Confirm**).
  3. Wait for the reply, then click the **page link** in it. The new Confluence page opens.
  4. **PAUSE** at the top of the page, then scroll **slowly** down it once.
- **Leave this page open in its tab.** You'll come back to it in Step 6.

### Step 4: The Handoff page in Jira (about 25 seconds)
- **Where:** go back to Tab 2 (Jira). Close the Rovo panel with its **X** if it's still open.
- **Do:**
  1. In the **left sidebar**, click **Apps**, then **Handoff**. (If you don't see Handoff, click **Apps** to expand it.)
  2. Click the **Person handing off** box, type `Emma`, and click **Emma Paris** in the list.
  3. Click the **Away from** box. A calendar opens. Click **14** (December 2026).
  4. Click the **Last day away** box and click **21**.
  5. Click the blue **Build handoff pack** button. Wait for it to load.
  6. Scroll **slowly** down over the colored labels and the table. **PAUSE** on **Start here**.

### Step 5: Goals and projects (about 15 seconds)
- **Where:** the same Handoff page.
- **Do:**
  1. Press **Cmd + R** to reload the page. The person box and dates are now empty, which means "me".
  2. Click **Build handoff pack** without filling anything in.
  3. Scroll down to the section **Goals and projects**. **PAUSE** there.

### Step 6: Finish (about 10 seconds)
- **Where:** the tab with the Confluence page from Step 3.
- **Do:** Scroll to the **top** of the page. **PAUSE** for about 5 seconds.

### Stop recording
- Click the **stop button** (a small square in a circle) in the menu bar at the **top** of the screen.
- The video is saved on your **Desktop**, named **Screen Recording** with today's date.

## Part D: Send it to Claude
- **Easiest:** upload it to **Google Drive**, then tell Claude the file's name. (Videos are large, so Drive is more reliable than attaching in chat.)
- Claude adds the captions and sends back a finished MP4. You upload that to YouTube as **Public**, titled `Handoff – Codegeist 2026`.

---

## If something goes wrong
- **You clicked the wrong thing or a step failed:** don't stop recording. Pause, then just do the step again. Claude cuts out the mistake.
- **Rovo answers strangely or says it can't find Emma:** click **New chat** and type the message again.
- **Something looks completely different from this guide:** stop recording, take a screenshot, and send it to Claude.
- **A pop-up covers the screen:** close it with its **X** and carry on; Claude can cut it.

---

## For Claude: captions to add (you don't need to read this part)

| Step | Caption |
|---|---|
| 0 (title card, 3 s) | **Handoff**: a handover pack for anyone going on leave, built into Jira, Confluence and Rovo. |
| 1 | Emma runs the website relaunch and is out Dec 14 to 21. Jira says she has 34 open tickets. Most of them nobody will ever do. Which ones does her backup actually need? |
| 2 (start) | Handoff reads her Jira and Confluence as you, so it only shows what you're allowed to see. |
| 2 Start here | 34 tickets become a short list of 4, each with a reason: overdue, blocked, due while she's away. |
| 2 MC-71 | Blocked? It names who can unblock it. |
| 2 Probably stale | 26 tickets nobody has touched in months are set aside to confirm or close, not to do. Old due dates read "needs a new date", not "urgent". |
| 2 Related pages | And the launch plan and redirect map that mention her tickets. |
| 3 | One step turns it into a Confluence page the whole team can use. |
| 4 | Prefer a screen to a chat? The same pack lives in Jira. |
| 5 | It also pulls in the goals and projects someone owns, from Teamwork Graph, because those need a driver while they're away too. |
| 6 | Handoff doesn't reassign work or guess a successor. It tells the person covering what matters, why, and who to ask. Built on Forge with Rovo, MCP and Teamwork Graph. Stores nothing. |

Numbers checked against the live demo site on Dec 11: 34 open, 4 in Start here, 26 probably stale, MC-71 blocked by MC-70 (Kevin Campbell), 2 related pages, 3 due while away.
