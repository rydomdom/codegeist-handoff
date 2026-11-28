#!/usr/bin/env python3
"""
Seeds a Jira project with realistic demo work for the Handoff demo.

Story: the person running this (the site owner) leads a website relaunch and
is about to go on leave. Their work includes an overdue item, a blocked item,
items due soon, work in progress and work finished recently, so every part of
a handoff pack has something to show.

Usage:
  JIRA_SITE=https://example.atlassian.net JIRA_EMAIL=you@example.com \
  JIRA_API_TOKEN=... python3 scripts/seed-demo.py WR

Safe to re-run: issues are tagged with the label "handoff-demo" and the
script stops if any already exist (pass --force to add another set).
Dates are relative to today, so the demo stays realistic whenever it runs.
"""
import base64
import datetime as dt
import json
import os
import ssl
import sys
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


# key: (summary, status, due offset in days or None, description, comments)
WORK = {
    "copy": ("Finalize homepage copy", "In Progress", -2,
             "Hero headline, three value props and the pricing teaser. Legal reviewed v2; v3 needs one more pass.",
             ["Legal is fine with v3 except the 'guaranteed' wording in the pricing teaser.",
              "Remaining: swap the hero image caption and get sign-off from the product lead."]),
    "redirects": ("Set up URL redirects from the old site", "In Progress", 1,
                  "Map every old URL to its new page so search rankings and bookmarks survive the move. Spreadsheet of 214 URLs is linked in the description of the migration epic.",
                  ["168 of 214 mapped. The /resources/* section is the tricky part."]),
    "blog": ("Migrate blog posts to the new CMS", "To Do", 4,
             "Move 86 published posts with images and author bylines. Can't start until redirects are in place, otherwise old links break.",
             []),
    "email": ("Send launch announcement email to customers", "To Do", 6,
              "Segment: active customers plus trial users from the last 90 days. Draft is in the marketing drive.",
              ["Draft v1 is ready for review; subject line still undecided."]),
    "press": ("Draft press release for launch day", "In Review", 9,
              "One-page release with two customer quotes. Waiting on approval of the second quote.",
              ["Quote from the pilot customer approved.", "Second quote still pending approval from their comms team."]),
    "a11y": ("Fix accessibility issues from the audit", "To Do", None,
             "12 issues from the audit: mostly color contrast and missing form labels. Not a launch blocker but should land in the first week.",
             []),
    "analytics": ("Choose the analytics tool", "Done", None,
                  "Picked the privacy-friendly option; consent banner not needed for the basic setup.", []),
    "palette": ("Get brand color palette signed off", "Done", None,
                "Final palette approved by design and product.", []),
    "photo": ("Book launch-day photographer", "Done", None,
              "Booked for the morning of launch day; shot list shared.", []),
}


def main():
    if not (SITE and EMAIL and TOKEN) or len(sys.argv) < 2:
        sys.exit(__doc__)
    project = sys.argv[1]
    force = "--force" in sys.argv

    existing = call("POST", "/rest/api/3/search/jql",
                    {"jql": f'project = "{project}" AND labels = "{LABEL}"', "maxResults": 1, "fields": ["summary"]})
    if existing.get("issues") and not force:
        sys.exit(f"Demo issues already exist in {project} (label {LABEL}). Pass --force to add another set.")

    me = call("GET", "/rest/api/3/myself")
    meta = call("GET", f"/rest/api/3/issue/createmeta/{project}/issuetypes")
    task_type = next(t["id"] for t in meta.get("issueTypes", meta.get("values", [])) if t["name"] == "Task")

    keys = {}
    for name, (summary, status, due, description, comments) in WORK.items():
        fields = {
            "project": {"key": project},
            "issuetype": {"id": task_type},
            "summary": summary,
            "description": adf(description),
            "assignee": {"accountId": me["accountId"]},
            "labels": [LABEL],
        }
        if due is not None:
            fields["duedate"] = day(due)
        created = call("POST", "/rest/api/3/issue", {"fields": fields})
        key = created["key"]
        keys[name] = key
        for text in comments:
            call("POST", f"/rest/api/3/issue/{key}/comment", {"body": adf(text)})
        if status != "To Do":
            transitions = call("GET", f"/rest/api/3/issue/{key}/transitions")["transitions"]
            match = next((t for t in transitions if t["to"]["name"] == status), None)
            if match is None:
                sys.exit(f"No transition to '{status}' for {key}; available: {[t['to']['name'] for t in transitions]}")
            call("POST", f"/rest/api/3/issue/{key}/transitions", {"transition": {"id": match["id"]}})
        print(f"{key}  {status:<11}  {summary}")

    # The blog migration waits on the redirects. Note Jira's create call reads
    # as "inwardIssue <outward verb> outwardIssue", i.e. inward BLOCKS outward
    # (verified against the issue view: the blocked issue then shows
    # "is blocked by" with the blocker as its inwardIssue).
    call("POST", "/rest/api/3/issueLink", {
        "type": {"name": "Blocks"},
        "inwardIssue": {"key": keys["redirects"]},
        "outwardIssue": {"key": keys["blog"]},
    })
    print(f"Linked: {keys['redirects']} blocks {keys['blog']}")


if __name__ == "__main__":
    main()
