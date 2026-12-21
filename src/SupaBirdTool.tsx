import {Box, Button, Card, Container, Flex, Heading, Stack, Text, TextInput} from '@sanity/ui'
import {useCallback, useEffect, useMemo, useState} from 'react'

import {createSupaBirdClient, describeError, type SupaBirdClient} from './api'
import type {SupaBirdConfig} from './config'
import {useSettings} from './settings'

export interface SupaBirdToolViewProps {
  apiKey: string
  locked: boolean
  baseUrl?: string
  onSaveKey: (key: string) => void
  client?: SupaBirdClient
}

function PostList({title, items, empty}: {title: string; items: any[] | null; empty: string}) {
  return (
    <Stack gap={3}>
      <Heading size={1}>{title}</Heading>
      {items === null ? (
        <Text size={1} muted>Loading...</Text>
      ) : items.length === 0 ? (
        <Text size={1} muted>{empty}</Text>
      ) : (
        items.map((p) => (
          <Card key={p.id} padding={3} border radius={2}>
            <Stack gap={2}>
              <Text size={1}>{String(p.text ?? p.content ?? '').slice(0, 180)}</Text>
              <Text size={0} muted>
                {p.scheduled_at ? `Scheduled ${new Date(p.scheduled_at).toLocaleString()}` : 'Draft'}
              </Text>
            </Stack>
          </Card>
        ))
      )}
    </Stack>
  )
}

/** Settings (API key, connection check) and the account's scheduled posts and drafts. */
export function SupaBirdToolView(props: SupaBirdToolViewProps) {
  const {apiKey, locked, baseUrl, onSaveKey} = props
  const [keyInput, setKeyInput] = useState('')
  const [status, setStatus] = useState<{ok: boolean; message: string} | null>(null)
  const [scheduled, setScheduled] = useState<any[] | null>(null)
  const [drafts, setDrafts] = useState<any[] | null>(null)

  const client = useMemo(
    () => props.client ?? (apiKey ? createSupaBirdClient({apiKey, baseUrl}) : null),
    [props.client, apiKey, baseUrl],
  )

  const refresh = useCallback(async () => {
    if (!client) return
    setStatus(null)
    try {
      const me = await client.me()
      setStatus({ok: true, message: `Connected as ${me.name}${me.x_username ? ` (@${me.x_username})` : ''}, ${me.plan} plan.`})
      const [s, d] = await Promise.all([client.listScheduled(10), client.listDrafts(10)])
      setScheduled(s)
      setDrafts(d)
    } catch (err) {
      setStatus({ok: false, message: describeError(err)})
      setScheduled([])
      setDrafts([])
    }
  }, [client])

  useEffect(() => {
    refresh()
  }, [refresh])

  return (
    <Container width={1} padding={5}>
      <Stack gap={5}>
        <Heading as="h1" size={3}>SupaBird</Heading>
        <Text size={1} muted>
          Draft or schedule posts from any document with the "Share to SupaBird" document action.
        </Text>

        <Stack gap={3}>
          <Heading size={1}>API key</Heading>
          {locked ? (
            <Text size={1} muted>The key is set in the plugin config.</Text>
          ) : (
            <Flex gap={2}>
              <Box flex={1}>
                <TextInput
                  type="password"
                  placeholder={apiKey ? 'A key is saved in this browser' : 'sb_live_...'}
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.currentTarget.value)}
                />
              </Box>
              <Button
                text="Save key"
                tone="primary"
                disabled={!keyInput.trim()}
                onClick={() => {
                  onSaveKey(keyInput)
                  setKeyInput('')
                }}
              />
              {apiKey && <Button text="Remove" mode="ghost" onClick={() => onSaveKey('')} />}
            </Flex>
          )}
          <Text size={0} muted>
            Get a key in the SupaBird app: Profile, API &amp; Apps. It is stored in this browser only.
          </Text>
          {status && (
            <Card padding={3} radius={2} tone={status.ok ? 'positive' : 'critical'} data-testid="supabird-status">
              <Text size={1}>{status.message}</Text>
            </Card>
          )}
        </Stack>

        {client && (
          <>
            <PostList title="Scheduled" items={scheduled} empty="Nothing scheduled." />
            <PostList title="Drafts" items={drafts} empty="No drafts." />
            <Box>
              <Button text="Refresh" mode="ghost" onClick={refresh} />
            </Box>
          </>
        )}
      </Stack>
    </Container>
  )
}

/** The Studio tool component for a plugin config. */
export function createSupaBirdTool(config: SupaBirdConfig) {
  function SupaBirdTool() {
    const s = useSettings(config)
    return <SupaBirdToolView apiKey={s.apiKey} locked={s.locked} baseUrl={config.baseUrl} onSaveKey={s.setApiKey} />
  }
  return SupaBirdTool
}
