import {describe, expect, it, vi} from 'vitest'

import {createSupaBirdClient, describeError, SupaBirdError} from './api'

function reply(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {status, headers})
}

function client(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const fetch = vi.fn(async (url: any, init: any) => handler(String(url), init))
  return {fetch, api: createSupaBirdClient({apiKey: 'sb_live_test', fetch: fetch as any})}
}

describe('createSupaBirdClient', () => {
  it('sends the key as a Bearer token and reads /v1/me', async () => {
    const {fetch, api} = client(() => reply(200, {name: 'Spiffy', plan: 'pro'}))
    expect((await api.me()).name).toBe('Spiffy')
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe('https://api.supabird.io/v1/me')
    expect((init.headers as any).Authorization).toBe('Bearer sb_live_test')
  })

  it('saves a draft with text, networks and social_set, and no time', async () => {
    const {fetch, api} = client(() => reply(201, {id: 'd1'}))
    await api.createDraft({text: 'Hello', networks: ['x', 'linkedin'], socialSet: 'main'})
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe('https://api.supabird.io/v1/drafts')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({text: 'Hello', networks: ['x', 'linkedin'], social_set: 'main'})
  })

  it('schedules for the next slot', async () => {
    const {fetch, api} = client(() => reply(201, {id: 'p1', status: 'scheduled'}))
    await api.schedulePost({text: 'Hi'}, {nextSlot: true})
    expect(JSON.parse(fetch.mock.calls[0][1].body as string)).toEqual({text: 'Hi', next_slot: true})
  })

  it('schedules for a date', async () => {
    const {fetch, api} = client(() => reply(201, {id: 'p1'}))
    await api.schedulePost({text: 'Hi', networks: ['x']}, {scheduledAt: '2027-01-05T09:00:00.000Z'})
    expect(JSON.parse(fetch.mock.calls[0][1].body as string)).toEqual({
      text: 'Hi',
      networks: ['x'],
      scheduled_at: '2027-01-05T09:00:00.000Z',
    })
  })

  it('polls a 202 job until it completes', async () => {
    vi.useFakeTimers()
    let polls = 0
    const {api} = client((url) => {
      if (url.endsWith('/posts')) return reply(202, {job_id: 'j1'})
      polls++
      return polls < 2 ? reply(200, {status: 'running'}) : reply(200, {status: 'completed', result: {id: 'p9'}})
    })
    const p = api.schedulePost({text: 'x'}, {nextSlot: true})
    await vi.advanceTimersByTimeAsync(5000)
    expect(await p).toEqual({id: 'p9'})
    vi.useRealTimers()
  })

  it('throws a typed error with the API code and Retry-After', async () => {
    const {api} = client(() => reply(429, {error: 'rate_limited', message: 'slow down'}, {'Retry-After': '12'}))
    const err = await api.me().catch((e) => e)
    expect(err).toBeInstanceOf(SupaBirdError)
    expect(err.status).toBe(429)
    expect(err.code).toBe('rate_limited')
    expect(err.retryAfter).toBe(12)
    expect(describeError(err)).toContain('12 seconds')
  })

  it('maps known errors to editor-friendly text', () => {
    expect(describeError(new SupaBirdError(402, 'plan_required', 'x'))).toContain('Pro or trial')
    expect(describeError(new SupaBirdError(401, 'invalid_api_key', 'x'))).toContain('not valid')
    expect(describeError(new SupaBirdError(409, 'no_free_slot', 'x'))).toContain('Pick a date')
    expect(describeError(new SupaBirdError(422, 'media_not_supported', 'Custom text'))).toBe('Custom text')
  })

  it('lists scheduled posts and drafts with a limit, and unschedules', async () => {
    const {fetch, api} = client(() => reply(200, {data: [{id: 'a'}]}))
    expect(await api.listScheduled(5)).toEqual([{id: 'a'}])
    expect(await api.listDrafts(5)).toEqual([{id: 'a'}])
    await api.unschedule('a')
    expect(fetch.mock.calls.map((c) => c[0])).toEqual([
      'https://api.supabird.io/v1/posts/scheduled?limit=5',
      'https://api.supabird.io/v1/drafts?limit=5',
      'https://api.supabird.io/v1/posts/a',
    ])
    expect(fetch.mock.calls[2][1].method).toBe('DELETE')
  })
})
