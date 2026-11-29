/**
 * Everything that talks to Confluence. Like the Jira side, calls run as the
 * user who asked, so pages they can't see never appear in a pack.
 */
import api, { route } from '@forge/api';
import { mergePages, normalizePage, pageMentionCql, pageSearchCql } from './normalize.js';

async function confluenceJson(response, what) {
  if (!response.ok) {
    const text = await response.text();
    const err = new Error(`Confluence ${what} failed (${response.status}): ${text.slice(0, 300)}`);
    err.status = response.status;
    throw err;
  }
  return response.json();
}

/** Runs one CQL search; returns normalized pages. */
async function searchPages(cql, baseUrl, limit) {
  const res = await api.asUser().requestConfluence(route`/wiki/rest/api/search?cql=${cql}&limit=${limit}`);
  const body = await confluenceJson(res, 'page search');
  return (body.results ?? []).map((r) => normalizePage(r, baseUrl)).filter(Boolean);
}

/**
 * The pages a successor needs: ones the person edited in the window, and ones
 * that mention their open issues (plans, runbooks, specs), however old.
 * Returns [] instead of failing when Confluence isn't connected, so a
 * Jira-only site still gets a pack.
 */
export async function getRelevantPages(accountId, sinceDays, issueKeys, baseUrl) {
  const results = await Promise.allSettled([
    searchPages(pageSearchCql(accountId, sinceDays), baseUrl, 25),
    ...issueKeys.map((key) => searchPages(pageMentionCql(key), baseUrl, 10)),
  ]);
  const failed = results.filter((r) => r.status === 'rejected');
  for (const f of failed) console.warn(`Confluence search failed: ${f.reason?.message}`);
  const ok = (r) => (r.status === 'fulfilled' ? r.value : []);
  const [edited, ...mentioned] = results;
  const pages = mergePages(ok(edited), Object.fromEntries(issueKeys.map((k, i) => [k, ok(mentioned[i])])));
  // Keep what worked, and say plainly what didn't, so "no pages" is never a
  // silent failure.
  const unavailable =
    failed.length === 0
      ? null
      : failed.length === results.length
        ? 'Related Confluence pages could not be read (Confluence may not be connected, or you may not have access).'
        : `Some Confluence searches failed (${failed.length} of ${results.length}), so related pages may be incomplete.`;
  return { pages, unavailable };
}

/*
 * Space lookup and page creation use the v2 REST API: Atlassian blocks the
 * older v1 space and content endpoints for Forge apps (they answer 410).
 */

/** All spaces of one type the user can see: [{ id, key, name, authorId }]. */
async function listSpaces(type) {
  const res = await api.asUser().requestConfluence(route`/wiki/api/v2/spaces?type=${type}&status=current&limit=250`);
  const body = await confluenceJson(res, 'space list');
  return (body.results ?? []).map((sp) => ({ id: sp.id, key: sp.key, name: sp.name, authorId: sp.authorId }));
}

/** Exact key, then exact name, then name with "space" removed, then a unique partial name. */
export function matchSpace(wanted, spaces) {
  const w = wanted.toLowerCase().replace(/\s+space$/, '').trim();
  const byKey = spaces.find((sp) => sp.key.toLowerCase() === w);
  if (byKey) return byKey.key;
  const byName = spaces.find((sp) => sp.name.toLowerCase() === w);
  if (byName) return byName.key;
  const partial = spaces.filter((sp) => sp.name.toLowerCase().includes(w));
  return partial.length === 1 ? partial[0].key : null;
}

const examples = (spaces, n) => spaces.slice(0, n).map((sp) => `${sp.name} (${sp.key})`).join(', ');

/**
 * Turns what the user typed ("Marketing", "MAR", "marketing space") into a
 * space, or explains which spaces exist when nothing matches. With nothing
 * typed, uses the asker's personal space if they have one.
 */
export async function resolveSpace(input, askerId) {
  const wanted = (input ?? '').trim();
  if (!wanted) {
    const personal = (await listSpaces('personal')).find((sp) => sp.authorId === askerId);
    if (personal) return personal;
    const spaces = await listSpaces('global');
    throw new Error(`You don't have a personal Confluence space. Say which space to publish in, for example ${examples(spaces, 5)}.`);
  }
  const spaces = await listSpaces('global');
  const key = matchSpace(wanted, spaces);
  if (key) return spaces.find((sp) => sp.key === key);
  const w = wanted.toLowerCase().replace(/\s+space$/, '').trim();
  const several = spaces.filter((sp) => sp.name.toLowerCase().includes(w));
  if (several.length > 1) throw new Error(`More than one space matches "${wanted}": ${examples(several, 8)}. Say which one, or use its key.`);
  throw new Error(`No space matches "${wanted}". Spaces you can use include ${examples(spaces, 8)}.`);
}

/**
 * Creates a page from storage-format HTML in the space the user named (or
 * their personal space). If a page with the same title already exists there,
 * adds the time so publishing twice in a day works.
 */
export async function publishPage({ title, storage, spaceKey, askerId, baseUrl }) {
  const space = await resolveSpace(spaceKey, askerId);
  const create = (pageTitle) =>
    api.asUser().requestConfluence(route`/wiki/api/v2/pages`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spaceId: space.id,
        status: 'current',
        title: pageTitle,
        body: { representation: 'storage', value: storage },
      }),
    });

  let res = await create(title);
  if (res.status === 400) {
    const text = await res.text();
    if (!/already exists/i.test(text)) throw new Error(`Confluence page create failed (400): ${text.slice(0, 300)}`);
    res = await create(`${title} ${new Date().toISOString().slice(11, 16)} UTC`);
  }
  const page = await confluenceJson(res, 'page create');
  const base = page._links?.base ?? `${baseUrl}/wiki`;
  return { id: page.id, title: page.title, space: space.name, url: `${base}${page._links?.webui ?? ''}` };
}
