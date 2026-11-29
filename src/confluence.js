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
  try {
    const [edited, ...mentioned] = await Promise.all([
      searchPages(pageSearchCql(accountId, sinceDays), baseUrl, 25),
      ...issueKeys.map((key) => searchPages(pageMentionCql(key), baseUrl, 10)),
    ]);
    return mergePages(edited, Object.fromEntries(issueKeys.map((k, i) => [k, mentioned[i]])));
  } catch (err) {
    console.warn(`Skipping Confluence pages: ${err.message}`);
    return [];
  }
}

/** The asking user's personal space key, if they have one. */
async function personalSpaceKey() {
  const res = await api.asUser().requestConfluence(route`/wiki/rest/api/user/current?expand=personalSpace`);
  const me = await confluenceJson(res, 'current user lookup');
  return me.personalSpace?.key ?? null;
}

/** Global spaces the user can see: [{ key, name }]. */
async function listSpaces() {
  const res = await api.asUser().requestConfluence(route`/wiki/rest/api/space?type=global&limit=100`);
  const body = await confluenceJson(res, 'space list');
  return (body.results ?? []).map((sp) => ({ key: sp.key, name: sp.name }));
}

/**
 * Turns what the user typed ("Marketing", "MAR", "marketing space") into a
 * space key, or explains which spaces exist when nothing matches.
 */
export async function resolveSpaceKey(input) {
  const wanted = (input ?? '').trim();
  if (!wanted) {
    const personal = await personalSpaceKey();
    if (personal) return personal;
    const spaces = await listSpaces();
    throw new Error(
      `You don't have a personal Confluence space. Say which space to publish in, for example ${spaces
        .slice(0, 5)
        .map((sp) => `${sp.name} (${sp.key})`)
        .join(', ')}.`,
    );
  }
  const spaces = await listSpaces();
  const key = matchSpace(wanted, spaces);
  if (key) return key;
  throw new Error(`No space matches "${wanted}". Spaces you can use include ${spaces.slice(0, 8).map((sp) => `${sp.name} (${sp.key})`).join(', ')}.`);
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

/**
 * Creates a page from storage-format HTML. Publishes to `spaceKey` (a space
 * key or name), or the asker's personal space when none is given. If a page with the same title
 * already exists there, adds the time so publishing twice in a day works.
 */
export async function publishPage({ title, storage, spaceKey, baseUrl }) {
  const key = await resolveSpaceKey(spaceKey);
  const create = async (pageTitle) =>
    api.asUser().requestConfluence(route`/wiki/rest/api/content`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'page',
        title: pageTitle,
        space: { key },
        body: { storage: { value: storage, representation: 'storage' } },
      }),
    });

  let res = await create(title);
  if (res.status === 400) {
    const text = await res.text();
    if (!/already exists/i.test(text)) throw new Error(`Confluence page create failed (400): ${text.slice(0, 300)}`);
    res = await create(`${title} ${new Date().toISOString().slice(11, 16)} UTC`);
  }
  const page = await confluenceJson(res, 'page create');
  return { id: page.id, title: page.title, space: key, url: `${baseUrl}/wiki${page._links?.webui ?? ''}` };
}
