export type Network = 'x' | 'linkedin' | 'threads' | 'bluesky' | 'instagram' | 'tiktok'

export const DEFAULT_BASE_URL = 'https://api.supabird.io'

export interface SupaBirdClientOptions {
  apiKey: string
  baseUrl?: string
  fetch?: typeof fetch
}

export interface PostInput {
  text: string
  networks?: Network[]
  socialSet?: string
}

export type ScheduleTime = {scheduledAt: string} | {nextSlot: true}

/** @public */
export class SupaBirdError extends Error {
  status: number
  code: string
  retryAfter?: number
  details: Record<string, unknown>

  constructor(status: number, code: string, message: string, details: Record<string, unknown> = {}) {
    super(message)
    this.name = 'SupaBirdError'
    this.status = status
    this.code = code
    this.details = details
  }
}

/** Turn an API error into a sentence a Studio editor can act on. */
export function describeError(err: unknown): string {
  if (!(err instanceof SupaBirdError)) return err instanceof Error ? err.message : String(err)
  switch (err.code) {
    case 'plan_required':
      return 'SupaBird Pro or trial needed for API access.'
    case 'invalid_api_key':
    case 'missing_credentials':
      return 'The SupaBird API key is missing or not valid. Check it in the SupaBird tool.'
    case 'rate_limited':
      return `Too many requests. Try again in ${err.retryAfter ?? 60} seconds.`
    case 'no_free_slot':
      return 'No free posting slot in the next 8 days. Pick a date instead.'
    case 'social_set_required':
      return 'This account has several social sets. Choose one.'
    default:
      return err.message
  }
}

export interface SupaBirdClient {
  me(): Promise<Record<string, any>>
  socialSets(): Promise<Array<Record<string, any>>>
  createDraft(input: PostInput): Promise<Record<string, any>>
  schedulePost(input: PostInput, when: ScheduleTime): Promise<Record<string, any>>
  listScheduled(limit?: number): Promise<Array<Record<string, any>>>
  listDrafts(limit?: number): Promise<Array<Record<string, any>>>
  unschedule(id: string): Promise<Record<string, any>>
}

/** @public */
export function createSupaBirdClient(options: SupaBirdClientOptions): SupaBirdClient {
  const base = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '')
  const doFetch = options.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a))

  async function request(method: string, path: string, body?: unknown): Promise<any> {
    const res = await doFetch(`${base}/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        Accept: 'application/json',
        ...(body === undefined ? {} : {'Content-Type': 'application/json'}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    let json: any = {}
    try {
      json = text ? JSON.parse(text) : {}
    } catch {
      json = {message: text}
    }
    if (!res.ok) {
      const err = new SupaBirdError(
        res.status,
        json.error ?? `http_${res.status}`,
        json.message ?? `SupaBird API error ${res.status}`,
        json,
      )
      const retry = res.headers?.get?.('Retry-After')
      if (retry) err.retryAfter = Number(retry)
      throw err
    }
    if (res.status === 202 && json.job_id) return pollJob(json.job_id)
    return json
  }

  // Long calls answer 202 with a job id; jobs are kept for an hour.
  async function pollJob(id: string): Promise<any> {
    for (let i = 0; i < 40; i++) {
      const job = await request('GET', `/jobs/${encodeURIComponent(id)}`)
      if (job.status === 'completed') return job.result ?? job
      if (job.status === 'failed') {
        throw new SupaBirdError(job.http_status ?? 500, 'job_failed', job.error ?? 'The job failed.', job)
      }
      await new Promise((r) => setTimeout(r, 1500))
    }
    throw new SupaBirdError(504, 'job_timeout', 'The job is still running. Check SupaBird in a minute.')
  }

  function postBody(input: PostInput) {
    return {
      text: input.text,
      ...(input.networks?.length ? {networks: input.networks} : {}),
      ...(input.socialSet ? {social_set: input.socialSet} : {}),
    }
  }

  const qs = (limit?: number) => (limit ? `?limit=${limit}` : '')

  return {
    me: () => request('GET', '/me'),
    socialSets: async () => (await request('GET', '/social-sets')).data ?? [],
    createDraft: (input) => request('POST', '/drafts', postBody(input)),
    schedulePost: (input, when) =>
      request('POST', '/posts', {
        ...postBody(input),
        ...('nextSlot' in when ? {next_slot: true} : {scheduled_at: when.scheduledAt}),
      }),
    listScheduled: async (limit) => (await request('GET', `/posts/scheduled${qs(limit)}`)).data ?? [],
    listDrafts: async (limit) => (await request('GET', `/drafts${qs(limit)}`)).data ?? [],
    unschedule: (id) => request('DELETE', `/posts/${encodeURIComponent(id)}`),
  }
}
