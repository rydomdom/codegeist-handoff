#!/usr/bin/env python3
"""
Seeds a Jira project with realistic demo work for the Handoff demo.

Story: a marketing lead is about to go on leave in the middle of a website
relaunch. Their work includes an overdue item, an item blocked by a
teammate's task, items due soon, work in progress and work finished
recently, so every part of a handoff pack has something to show. Teammates
appear as reporters and as the owner of the blocking task, so "who to ask"
has real names.

Usage:
  JIRA_SITE=https://example.atlassian.net JIRA_EMAIL=you@example.com \\
  JIRA_API_TOKEN=... python3 scripts/seed-demo.py PROJECTKEY \\
      [--assignee "Name"] [--reporters "Name A,Name B"] [--blocker-owner "Name"] \\
      [--confluence-space KEY] [--force]

Defaults: everything is assigned to and reported by the person running it.
Statuses adapt to the project's workflow: each item names a preferred status
and falls back to any status in the same category (to do / in progress /
done), walking the workflow a few steps if needed.

With --confluence-space, also creates two pages in that space (a launch plan
and a redirect map) that reference the seeded issue keys, so the pack's
"related pages" section has real documents to point at.

Safe to re-run: issues get the label "handoff-demo" and the script stops if
any already exist in the project (pass --force to add another set).
Dates are relative to today, so the demo stays realistic whenever it runs.
"""
import argparse
import base64
import datetime as dt
import json
import os
import ssl
import sys
import urllib.parse
import urllib.request

SITE = os.environ.get("JIRA_SITE", "").rstrip("/")
EMAIL = os.environ.get("JIRA_EMAIL", "")
TOKEN = os.environ.get("JIRA_API_TOKEN", "")
LABEL = "handoff-demo"

_ctx = ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE") or None)
_auth = "Basic " + base64.b64encode(f"{EMAIL}:{TOKEN}".encode()).decode()


def call(method, path, body=None):
    req = urllib.request.Request(
        SITE + path,
        method=method,
        data=None if body is None else json.dumps(body).encode(),
        headers={"Authorization": _auth, "Accept": "application/json", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, context=_ctx) as res:
            raw = res.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        sys.exit(f"{method} {path} failed: {e.code} {e.read().decode()[:400]}")


def adf(*paragraphs):
    """Plain paragraphs as Atlassian Document Format."""
    return {
        "type": "doc",
        "version": 1,
        "content": [{"type": "paragraph", "content": [{"type": "text", "text": p}]} for p in paragraphs],
    }


def day(offset):
    return (dt.date.today() + dt.timedelta(days=offset)).isoformat()


def find_user(name):
    users = call("GET", f"/rest/api/3/user/search?query={urllib.parse.quote(name)}&maxResults=10")
    users = [u for u in users if u.get("accountType") == "atlassian" and u.get("active", True)]
    exact = [u for u in users if u["displayName"].lower() == name.lower()]
    if not (exact or users):
        sys.exit(f"No active user matches '{name}'")
    return (exact or users)[0]


# name: (summary, preferred status, category, due offset or None, priority, description, comments, owner)
# owner "lead" = the person handing off; "blocker" = the teammate who owns the blocking task.
WORK = {
    "copy": ("Finalize homepage copy", "In Progress", "indeterminate", -2, "High",
             "Hero headline, three value props and the pricing teaser. Legal reviewed v2; v3 needs one more pass.",
             ["Legal is fine with v3 except the 'guaranteed' wording in the pricing teaser.",
              "Remaining: swap the hero image caption and get sign-off from the product lead."], "lead"),
    "redirects": ("Set up URL redirects from the old site", "In Progress", "indeterminate", 1, "High",
                  "Map every old URL to its new page so search rankings and bookmarks survive the move. 214 URLs in total.",
                  ["168 of 214 mapped. The /resources/* section is the tricky part."], "blocker"),
    "blog": ("Migrate blog posts to the new CMS", "To Do", "new", 4, "Medium",
             "Move 86 published posts with images and author bylines. Can't start until redirects are in place, otherwise old links break.",
             [], "lead"),
    "email": ("Send launch announcement email to customers", "To Do", "new", 6, "High",
              "Segment: active customers plus trial users from the last 90 days. Draft is in the marketing drive.",
              ["Draft v1 is ready for review; subject line still undecided."], "lead"),
    "press": ("Draft press release for launch day", "In Review", "indeterminate", 9, "Medium",
              "One-page release with two customer quotes. Waiting on approval of the second quote.",
              ["Quote from the pilot customer approved.", "Second quote still pending approval from their comms team."], "lead"),
    "a11y": ("Fix accessibility issues from the audit", "To Do", "new", None, "Low",
             "12 issues from the audit: mostly color contrast and missing form labels. Not a launch blocker but should land in the first week.",
             [], "lead"),
    "analytics": ("Choose the analytics tool", "Done", "done", None, "Medium",
                  "Picked the privacy-friendly option; consent banner not needed for the basic setup.", [], "lead"),
    "palette": ("Get brand color palette signed off", "Done", "done", None, "Medium",
                "Final palette approved by design and product.", [], "lead"),
    "photo": ("Book launch-day photographer", "Done", "done", None, "Low",
              "Booked for the morning of launch day; shot list shared.", [], "lead"),
}


def move_to(key, preferred, category):
    """Walks the workflow toward `preferred`, accepting any status in `category`.

    Prefers a direct transition; otherwise steps through in-progress statuses
    it hasn't visited yet (so it can't loop back and forth), up to 10 steps.
    """
    visited = set()
    for _ in range(10):
        issue = call("GET", f"/rest/api/3/issue/{key}?fields=status")
        status = issue["fields"]["status"]
        if status["name"] == preferred or status["statusCategory"]["key"] == category:
            return status["name"]
        visited.add(status["name"])
        transitions = call("GET", f"/rest/api/3/issue/{key}/transitions")["transitions"]
        pick = (
            next((t for t in transitions if t["to"]["name"] == preferred), None)
            or next((t for t in transitions if t["to"]["statusCategory"]["key"] == category), None)
            or next((t for t in transitions if t["to"]["statusCategory"]["key"] == "indeterminate"
                     and t["to"]["name"] not in visited), None)
        )
        if pick is None:
            sys.exit(f"Can't move {key} toward '{preferred}'; available: {[t['to']['name'] for t in transitions]}")
        call("POST", f"/rest/api/3/issue/{key}/transitions", {"transition": {"id": pick["id"]}})
    sys.exit(f"Gave up moving {key} toward '{preferred}' after 10 steps")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--assignee")
    ap.add_argument("--reporters", default="")
    ap.add_argument("--blocker-owner")
    ap.add_argument("--confluence-space")
    ap.add_argument("--pages-only", action="store_true",
                    help="only create the Confluence pages, for a project that is already seeded")
    ap.add_argument("--refresh", action="store_true",
                    help="move the seeded issues' due dates so they are relative to today again (run on recording day)")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    if not (SITE and EMAIL and TOKEN):
        sys.exit(__doc__)

    existing = call("POST", "/rest/api/3/search/jql",
                    {"jql": f'project = "{args.project}" AND labels = "{LABEL}" ORDER BY key DESC', "maxResults": 50,
                     "fields": ["summary", "assignee"]})
    if args.refresh:
        by_summary = {}
        for i in existing.get("issues", []):  # newest first
            by_summary.setdefault(i["fields"]["summary"], i)
        for name, w in WORK.items():
            issue, due = by_summary.get(w[0]), w[3]
            if issue is None or due is None:
                continue
            call("PUT", f"/rest/api/3/issue/{issue['key']}", {"fields": {"duedate": day(due)}})
            print(f"{issue['key']:<8} due {day(due)}  {w[0]}")
        return
    if args.pages_only:
        if not args.confluence_space:
            sys.exit("--pages-only needs --confluence-space")
        by_summary = {}
        for i in existing.get("issues", []):  # newest first, so the latest set wins
            by_summary.setdefault(i["fields"]["summary"], i)
        keys = {name: by_summary[w[0]]["key"] for name, w in WORK.items() if w[0] in by_summary}
        if len(keys) != len(WORK):
            sys.exit(f"Couldn't find all seeded issues in {args.project}; run without --pages-only first.")
        lead_name = by_summary[WORK["copy"][0]]["fields"]["assignee"]["displayName"]
        blocker_name = by_summary[WORK["redirects"][0]]["fields"]["assignee"]["displayName"]
        create_pages(args.confluence_space, keys, lead_name, blocker_name)
        return
    if existing.get("issues") and not args.force:
        sys.exit(f"Demo issues already exist in {args.project} (label {LABEL}). Pass --force to add another set.")

    me = call("GET", "/rest/api/3/myself")
    lead = find_user(args.assignee) if args.assignee else me
    blocker = find_user(args.blocker_owner) if args.blocker_owner else lead
    reporters = [find_user(n.strip()) for n in args.reporters.split(",") if n.strip()] or [me]

    meta = call("GET", f"/rest/api/3/issue/createmeta/{args.project}/issuetypes")
    task_type = next(t["id"] for t in meta.get("issueTypes", meta.get("values", [])) if t["name"] == "Task")
    fields_meta = call("GET", f"/rest/api/3/issue/createmeta/{args.project}/issuetypes/{task_type}")
    available = {f["fieldId"] for f in fields_meta.get("fields", fields_meta.get("values", []))}

    keys = {}
    for i, (name, (summary, status, category, due, priority, description, comments, owner)) in enumerate(WORK.items()):
        assignee = blocker if owner == "blocker" else lead
        fields = {
            "project": {"key": args.project},
            "issuetype": {"id": task_type},
            "summary": summary,
            "description": adf(description),
            "assignee": {"accountId": assignee["accountId"]},
            "labels": [LABEL],
        }
        if "reporter" in available:
            fields["reporter"] = {"accountId": reporters[i % len(reporters)]["accountId"]}
        if due is not None:
            fields["duedate"] = day(due)
        if "priority" in available:
            fields["priority"] = {"name": priority}
        key = call("POST", "/rest/api/3/issue", {"fields": fields})["key"]
        keys[name] = key
        for text in comments:
            call("POST", f"/rest/api/3/issue/{key}/comment", {"body": adf(text)})
        final = move_to(key, status, category)
        print(f"{key:<8} {final:<16} {assignee['displayName']:<16} {summary}")

    # The blog migration waits on the redirects. Jira's create call reads as
    # "inwardIssue <outward verb> outwardIssue", i.e. inward BLOCKS outward
    # (verified: the blocked issue then shows "is blocked by" the blocker).
    call("POST", "/rest/api/3/issueLink", {
        "type": {"name": "Blocks"},
        "inwardIssue": {"key": keys["redirects"]},
        "outwardIssue": {"key": keys["blog"]},
    })
    print(f"Linked: {keys['redirects']} blocks {keys['blog']}")

    if args.confluence_space:
        create_pages(args.confluence_space, keys, lead["displayName"], blocker["displayName"])


def create_pages(space, keys, lead_name, blocker_name):
    for title, html in confluence_pages(keys, lead_name, blocker_name):
        page = call("POST", "/wiki/rest/api/content", {
            "type": "page",
            "title": title,
            "space": {"key": space},
            "body": {"storage": {"value": html, "representation": "storage"}},
        })
        print(f"Page: {page['title']}  {SITE}/wiki{page['_links']['webui']}")


def confluence_pages(keys, lead, blocker):
    """Two working documents a successor would need, referencing the issues."""
    k = keys
    plan = f"""<p>Owner: {lead}. Launch target: {day(10)}.</p>
<h2>Workstreams</h2>
<table><tbody>
<tr><th>Workstream</th><th>Jira</th><th>Status</th></tr>
<tr><td>Homepage copy</td><td>{k['copy']}</td><td>Legal fine with v3 except the pricing teaser wording.</td></tr>
<tr><td>Blog migration</td><td>{k['blog']}</td><td>Waiting on redirects ({k['redirects']}).</td></tr>
<tr><td>Launch email</td><td>{k['email']}</td><td>Draft v1 ready; subject line open.</td></tr>
<tr><td>Press release</td><td>{k['press']}</td><td>Second customer quote pending.</td></tr>
</tbody></table>
<h2>Decisions</h2>
<ul><li>Analytics: privacy-friendly tool, no consent banner for the basic setup.</li>
<li>Brand palette approved by design and product.</li></ul>"""
    redirects = f"""<p>Owner: {blocker}. Tracks {k['redirects']}; the blog migration ({k['blog']}) can't start until this is done.</p>
<p>214 old URLs in total, 168 mapped. Remaining: the /resources/* section (46 URLs).</p>
<h2>Rules</h2>
<ul><li>Permanent (301) redirects only.</li><li>Old blog URLs map 1:1 to new slugs; no redirect chains.</li></ul>"""
    return [("Website relaunch: launch plan", plan), ("Website relaunch: URL redirect map", redirects)]


if __name__ == "__main__":
    main()
