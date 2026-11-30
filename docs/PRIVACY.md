# Handoff privacy policy

Last updated: November 29, 2026 (added Teamwork Graph goals and projects)

Handoff is a Forge app for Atlassian Jira and Confluence, published by Ryan Dominick (independent developer). This policy explains what data the app uses and what it does with it.

## What the app reads
When you ask for a handoff pack, the app reads, on your behalf and with your Atlassian permissions:
- Jira issues assigned to the person you name (summary, status, priority, due date, dates, issue links, reporter, comment authors), and the assignee of any issue blocking them.
- Basic Jira user profiles (name and account ID) to find the person you name.
- Titles, locations and edit dates of Confluence pages that person edited, or that mention their issues.
- The list of Confluence spaces you can see, when you publish.
- From Atlassian's Teamwork Graph: the names, links and due dates of Atlassian goals and projects that person owns or contributes to.

It only sees what you are already allowed to see.

## What the app writes
Only when you ask it to publish, it creates one Confluence page, in the space you choose, containing the handoff pack. That page is an ordinary Confluence page: anyone who can read that space can read it, including summaries of issues they couldn't open in Jira themselves. Choose the space accordingly.

## What the app stores
Nothing. The app has no database and keeps no copies of your data, account IDs or results. Each request is processed and then discarded.

## Where processing happens
All processing runs on Atlassian's Forge platform. The app makes no calls to any service outside Atlassian. When you use the Handoff agent in Rovo, Rovo's AI processing is provided by Atlassian under Atlassian's own terms.

## Logs
The Forge platform may keep short-lived technical logs (for example, an error message) that the developer can view for troubleshooting. They are retained and deleted by Atlassian.

## Your choices
An admin can uninstall the app at any time from the site's app settings. Because the app stores nothing, there is no data to delete afterwards. Published Confluence pages are ordinary pages you can edit or delete.

## Contact
Questions or requests: open an issue at https://github.com/rydomdom/codegeist-handoff/issues
