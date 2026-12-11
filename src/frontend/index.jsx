/**
 * The Handoff page in Jira (Apps > Handoff). Pick a person and a time
 * window, review the pack, then publish it to Confluence.
 * UI Kit only: every component comes from @forge/react.
 */
import React, { useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  DatePicker,
  DynamicTable,
  Heading,
  Inline,
  Label,
  Link,
  List,
  ListItem,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Strong,
  Text,
  Textfield,
  UserPicker,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const WINDOWS = [
  { label: 'Last 14 days', value: 14 },
  { label: 'Last 30 days', value: 30 },
  { label: 'Last 90 days', value: 90 },
];

/** Lozenge colour for a reason, so urgency is visible at a glance. */
const tone = (why) =>
  /overdue|blocked|while they're away/.test(why) ? 'removed' : /due (today|in)/.test(why) ? 'moved' : /needs a new date/.test(why) ? 'default' : 'inprogress';

const IssueLink = ({ item }) => (item.url ? <Link href={item.url} openNewTab>{item.key}</Link> : <Text>{item.key}</Text>);

const App = () => {
  const [accountId, setAccountId] = useState(null);
  const [days, setDays] = useState(WINDOWS[1]);
  const [awayFrom, setAwayFrom] = useState('');
  const [awayUntil, setAwayUntil] = useState('');
  const [pack, setPack] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [spaceKey, setSpaceKey] = useState('');
  const [published, setPublished] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState(null);

  const build = async () => {
    setLoading(true);
    setError(null);
    setPack(null);
    setPublished(null);
    setPublishError(null);
    const result = await invoke('buildPack', { accountId, days: days.value, awayFrom, awayUntil }).catch((err) => ({ error: `Something went wrong: ${err.message}` }));
    setLoading(false);
    if (result.error) setError(result.error);
    else setPack(result);
  };

  const publish = async () => {
    setPublishing(true);
    setPublishError(null);
    setPublished(null);
    const result = await invoke('publish', { accountId, days: days.value, awayFrom, awayUntil, spaceKey }).catch((err) => ({ error: `Something went wrong: ${err.message}` }));
    setPublishing(false);
    if (result.error) setPublishError(result.error);
    else setPublished(result);
  };

  const openRows = (pack?.openWork ?? []).map((w) => ({
    key: w.key,
    cells: [
      { key: 'issue', content: <Inline space="space.050"><IssueLink item={w} /><Text>{w.summary}</Text></Inline> },
      { key: 'status', content: <Text>{w.status}</Text> },
      { key: 'due', content: <Text>{w.due ?? ''}</Text> },
      { key: 'why', content: <Inline space="space.050" shouldWrap>{(w.why.length ? w.why : ['routine']).map((r) => <Lozenge key={r} appearance={tone(r)} maxWidth={360}>{r}</Lozenge>)}</Inline> },

      { key: 'ask', content: <Text>{w.ask ?? ''}</Text> },
    ],
  }));

  return (
    <Stack space="space.300">
      <Stack space="space.100">
        <Heading as="h1">Handoff</Heading>
        <Text>Build a handover pack for anyone going on leave, changing teams or leaving: their open work ranked by urgency, related pages, and who to ask.</Text>
      </Stack>

      <Inline space="space.200" alignBlock="end" shouldWrap>
        <Box xcss={{ width: '320px' }}>
          <UserPicker label="Person handing off" name="person" placeholder="Leave empty for yourself" onChange={(u) => setAccountId(u?.id ?? null)} />
        </Box>
        <Box xcss={{ width: '200px' }}>
          <Label labelFor="window">Activity window</Label>
          <Select id="window" options={WINDOWS} value={days} onChange={setDays} />
        </Box>
        <Box xcss={{ width: '170px' }}>
          <Label labelFor="away-from">Away from (optional)</Label>
          <DatePicker id="away-from" placeholder="Select a date" value={awayFrom} onChange={(v) => setAwayFrom(v ?? '')} />
        </Box>
        <Box xcss={{ width: '170px' }}>
          <Label labelFor="away-until">Last day away</Label>
          <DatePicker id="away-until" placeholder="Select a date" value={awayUntil} onChange={(v) => setAwayUntil(v ?? '')} />
        </Box>
        <Button appearance="primary" onClick={build} isDisabled={loading}>Build handoff pack</Button>
      </Inline>

      {loading && <Spinner label="Building the pack" />}
      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}

      {pack && (
        <Stack space="space.300">
          <SectionMessage appearance="information" title={`Handoff for ${pack.person}`}>
            <Text>{pack.summary}</Text>
          </SectionMessage>
          {pack.notes?.length > 0 && (
            <SectionMessage appearance="warning" title="Part of the data couldn't be read">
              {pack.notes.map((n) => <Text key={n}>{n}</Text>)}
            </SectionMessage>
          )}

          <Stack space="space.100">
            <Heading as="h2">Start here</Heading>
            {pack.startHere.length === 0 ? (
              <Text>Nothing is overdue, blocked or urgent.</Text>
            ) : (
              <List type="ordered">
                {pack.startHere.map((s) => (
                  <ListItem key={s.key}>
                    <Inline space="space.050" shouldWrap>
                      <IssueLink item={s} />
                      <Text>{s.summary}</Text>
                      {s.why.map((r) => <Lozenge key={r} appearance={tone(r)} maxWidth={360}>{r}</Lozenge>)}
                      {s.ask && <Text>Ask <Strong>{s.ask}</Strong></Text>}
                    </Inline>
                  </ListItem>
                ))}
              </List>
            )}
          </Stack>

          <Stack space="space.100">
            <Heading as="h2">All open work</Heading>
            <DynamicTable
              head={{ cells: [{ key: 'issue', content: 'Issue' }, { key: 'status', content: 'Status' }, { key: 'due', content: 'Due' }, { key: 'why', content: 'Why it matters' }, { key: 'ask', content: 'Ask' }] }}
              rows={openRows}
              emptyView="No open work."
            />
          </Stack>

          {pack.allStale > 0 && (
            <SectionMessage appearance="warning" title={`${pack.allStale} probably stale`}>
              <Text>Open but untouched for 60+ days. Confirm with the team, then close or re-plan. Oldest:</Text>
              <List type="unordered">
                {pack.probablyStale.map((s) => (
                  <ListItem key={s.key}><Inline space="space.050"><IssueLink item={s} /><Text>{s.summary} ({s.idleDays} days idle)</Text></Inline></ListItem>
                ))}
              </List>
              {pack.probablyStaleMore > 0 && <Text>and {pack.probablyStaleMore} more (all listed on the published page)</Text>}
            </SectionMessage>
          )}

          <Inline space="space.400" shouldWrap alignBlock="start">
            <Stack space="space.100">
              <Heading as="h3">Finished recently</Heading>
              {pack.finishedRecently.length === 0 ? <Text>None in this window.</Text> : (
                <List type="unordered">{pack.finishedRecently.map((f) => <ListItem key={f.key}><Inline space="space.050"><IssueLink item={f} /><Text>{f.summary}</Text></Inline></ListItem>)}</List>
              )}
            </Stack>
            <Stack space="space.100">
              <Heading as="h3">Related pages</Heading>
              {pack.relatedPages.length === 0 ? <Text>None found.</Text> : (
                <List type="unordered">{pack.relatedPages.map((p) => <ListItem key={p.url}><Inline space="space.050"><Link href={p.url} openNewTab>{p.title}</Link>{p.mentions.length > 0 && <Text>({p.mentions.join(', ')})</Text>}</Inline></ListItem>)}</List>
              )}
            </Stack>
            {pack.goalsAndProjects?.length > 0 && (
              <Stack space="space.100">
                <Heading as="h3">Goals and projects</Heading>
                <List type="unordered">{pack.goalsAndProjects.map((g) => <ListItem key={g.url ?? g.name}><Inline space="space.050">{g.url ? <Link href={g.url} openNewTab>{g.name}</Link> : <Text>{g.name}</Text>}<Lozenge appearance={g.owns ? 'inprogress' : 'default'}>{g.owns ? `${g.kind}, owner` : g.kind}</Lozenge></Inline></ListItem>)}</List>
                {pack.goalsAndProjectsMore > 0 && <Text>and {pack.goalsAndProjectsMore} more (all listed on the published page)</Text>}
              </Stack>
            )}
            <Stack space="space.100">
              <Heading as="h3">Who to ask</Heading>
              {pack.whoToAsk.length === 0 ? <Text>No collaborators found.</Text> : (
                <List type="unordered">{pack.whoToAsk.map((w, i) => <ListItem key={`${w.name}-${i}`}><Text><Strong>{w.name}</Strong>: {w.knowsAbout.join(', ')}</Text></ListItem>)}</List>
              )}
            </Stack>
          </Inline>

          <Stack space="space.100">
            <Heading as="h2">Publish to Confluence</Heading>
            <Inline space="space.200" alignBlock="end" shouldWrap>
              <Box xcss={{ width: '320px' }}>
                <Label labelFor="space">Space name or key</Label>
                <Textfield id="space" placeholder="e.g. Marketing (empty = your personal space)" value={spaceKey} onChange={(e) => setSpaceKey(e.target.value)} />
              </Box>
              <Button appearance="primary" onClick={publish} isDisabled={publishing}>{publishing ? 'Publishing…' : 'Publish page'}</Button>
            </Inline>
            <Text>Publishing reads Jira and Confluence again, so the page reflects any changes since you built the pack.</Text>
            {publishError && <SectionMessage appearance="error"><Text>{publishError}</Text></SectionMessage>}
            {published && (
              <SectionMessage appearance="success" title="Published">
                <Text>Created <Link href={published.url} openNewTab>{published.title}</Link> in {published.space}.</Text>
              </SectionMessage>
            )}
          </Stack>
        </Stack>
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
