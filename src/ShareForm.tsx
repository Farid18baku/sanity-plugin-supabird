import {Box, Button, Card, Checkbox, Flex, Radio, Stack, Text, TextArea, TextInput} from '@sanity/ui'
import {useEffect, useMemo, useState} from 'react'

import {
  createSupaBirdClient,
  describeError,
  type Network,
  type ScheduleTime,
  type SupaBirdClient,
} from './api'

type Mode = 'draft' | 'next_slot' | 'date'

const NETWORKS: Array<{id: Network; label: string}> = [
  {id: 'x', label: 'X'},
  {id: 'linkedin', label: 'LinkedIn'},
  {id: 'threads', label: 'Threads'},
  {id: 'bluesky', label: 'Bluesky'},
]

export interface ShareFormProps {
  apiKey: string
  baseUrl?: string
  initialText: string
  defaultNetworks?: Network[]
  socialSet?: string
  /** Test hook: use this client instead of creating one from apiKey. */
  client?: SupaBirdClient
  onDone?: () => void
}

/** The dialog body of the "Share to SupaBird" action. */
export function ShareForm(props: ShareFormProps) {
  const {apiKey, baseUrl, initialText, defaultNetworks = ['x'], onDone} = props
  const client = useMemo(
    () => props.client ?? createSupaBirdClient({apiKey, baseUrl}),
    [props.client, apiKey, baseUrl],
  )
  const [text, setText] = useState(initialText)
  const [networks, setNetworks] = useState<Network[]>(defaultNetworks)
  const [mode, setMode] = useState<Mode>('draft')
  const [when, setWhen] = useState('')
  const [sets, setSets] = useState<Array<{id: string; name: string}>>([])
  const [socialSet, setSocialSet] = useState(props.socialSet ?? '')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ok: boolean; message: string} | null>(null)

  useEffect(() => {
    if (!apiKey && !props.client) return
    let cancelled = false
    client
      .socialSets()
      .then((s) => {
        if (cancelled) return
        setSets(s.map((x) => ({id: x.id, name: x.name})))
        if (!props.socialSet && s.length > 1) setSocialSet((cur) => cur || s.find((x) => x.is_default)?.name || '')
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [client, apiKey, props.client, props.socialSet])

  if (!apiKey && !props.client) {
    return (
      <Card padding={3} tone="caution" radius={2}>
        <Text size={1}>
          Add your SupaBird API key first: open the SupaBird tool in the top bar and paste it there
          (SupaBird app, Profile, API &amp; Apps).
        </Text>
      </Card>
    )
  }

  const toggle = (n: Network) =>
    setNetworks((cur) => (cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n]))

  const dateInvalid = mode === 'date' && (!when || Number.isNaN(new Date(when).getTime()) || new Date(when) <= new Date())
  const canSubmit = !busy && text.trim().length > 0 && networks.length > 0 && !dateInvalid

  async function submit() {
    setBusy(true)
    setResult(null)
    try {
      const input = {text: text.trim(), networks, socialSet: socialSet || undefined}
      if (mode === 'draft') {
        const draft = await client.createDraft(input)
        setResult({ok: true, message: `Saved as a draft in SupaBird (id ${draft.id}). Open Plan, Drafts to review it.`})
      } else {
        const time: ScheduleTime = mode === 'next_slot' ? {nextSlot: true} : {scheduledAt: new Date(when).toISOString()}
        const post = await client.schedulePost(input, time)
        const at = post.scheduled_at ? new Date(post.scheduled_at).toLocaleString() : 'the chosen time'
        setResult({ok: true, message: `Scheduled for ${at} (post ${post.id}).`})
      }
      onDone?.()
    } catch (err) {
      setResult({ok: false, message: describeError(err)})
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack gap={4} padding={2}>
      <Stack gap={2}>
        <Text size={1} weight="semibold">Post text</Text>
        <TextArea value={text} rows={6} onChange={(e) => setText(e.currentTarget.value)} />
        <Text size={0} muted>{text.length} characters</Text>
      </Stack>

      <Stack gap={2}>
        <Text size={1} weight="semibold">Networks</Text>
        <Flex gap={4} wrap="wrap">
          {NETWORKS.map((n) => (
            <Flex key={n.id} align="center" gap={2} as="label">
              <Checkbox checked={networks.includes(n.id)} onChange={() => toggle(n.id)} />
              <Text size={1}>{n.label}</Text>
            </Flex>
          ))}
        </Flex>
      </Stack>

      {sets.length > 1 && (
        <Stack gap={2}>
          <Text size={1} weight="semibold">Social set</Text>
          <select value={socialSet} onChange={(e) => setSocialSet(e.currentTarget.value)}>
            {sets.map((s) => (
              <option key={s.id} value={s.name}>{s.name}</option>
            ))}
          </select>
        </Stack>
      )}

      <Stack gap={3}>
        <Text size={1} weight="semibold">When</Text>
        {(
          [
            ['draft', 'Save as a draft (nothing is posted)'],
            ['next_slot', 'Schedule for my next free posting slot'],
            ['date', 'Schedule for a date and time'],
          ] as Array<[Mode, string]>
        ).map(([m, label]) => (
          <Flex key={m} align="center" gap={2} as="label">
            <Radio name="supabird-mode" checked={mode === m} onChange={() => setMode(m)} value={m} />
            <Text size={1}>{label}</Text>
          </Flex>
        ))}
        {mode === 'date' && (
          <TextInput type="datetime-local" value={when} onChange={(e) => setWhen(e.currentTarget.value)} />
        )}
      </Stack>

      {result && (
        <Card padding={3} radius={2} tone={result.ok ? 'positive' : 'critical'} data-testid="supabird-result">
          <Text size={1}>{result.message}</Text>
        </Card>
      )}

      <Box>
        <Button
          text={busy ? 'Working...' : mode === 'draft' ? 'Save draft' : 'Schedule'}
          tone="primary"
          disabled={!canSubmit}
          onClick={submit}
        />
      </Box>
    </Stack>
  )
}
