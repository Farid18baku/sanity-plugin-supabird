import {buildTheme} from '@sanity/ui/theme'
import {ThemeProvider} from '@sanity/ui'
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react'
import {afterEach, describe, expect, it, vi} from 'vitest'

import {SupaBirdError, type SupaBirdClient} from './api'
import {ShareForm} from './ShareForm'
import {SupaBirdToolView} from './SupaBirdTool'

const theme = buildTheme()
const wrap = (ui: React.ReactElement) => render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>)

function fakeClient(over: Partial<SupaBirdClient> = {}): SupaBirdClient {
  return {
    me: vi.fn(async () => ({name: 'Spiffy', x_username: 'usespiffy', plan: 'pro'})),
    socialSets: vi.fn(async () => [{id: 's1', name: 'main', is_default: true}]),
    createDraft: vi.fn(async () => ({id: 'draft1'})),
    schedulePost: vi.fn(async () => ({id: 'post1', scheduled_at: '2027-01-05T09:00:00.000Z'})),
    listScheduled: vi.fn(async () => []),
    listDrafts: vi.fn(async () => []),
    unschedule: vi.fn(async () => ({})),
    ...over,
  }
}

afterEach(cleanup)

describe('ShareForm', () => {
  it('asks for a key when none is set', () => {
    wrap(<ShareForm apiKey="" initialText="x" />)
    expect(screen.getByText(/Add your SupaBird API key first/)).toBeTruthy()
  })

  it('prefills the text and saves a draft', async () => {
    const client = fakeClient()
    wrap(<ShareForm apiKey="k" initialText="Hello world" client={client} />)
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('Hello world')
    fireEvent.click(screen.getByRole('button', {name: 'Save draft'}))
    await waitFor(() => expect(screen.getByTestId('supabird-result').textContent).toContain('draft1'))
    expect(client.createDraft).toHaveBeenCalledWith({text: 'Hello world', networks: ['x'], socialSet: undefined})
    expect(client.schedulePost).not.toHaveBeenCalled()
  })

  it('schedules for the next free slot', async () => {
    const client = fakeClient()
    wrap(<ShareForm apiKey="k" initialText="Hello" client={client} />)
    fireEvent.click(screen.getByLabelText(/next free posting slot/))
    fireEvent.click(screen.getByRole('button', {name: 'Schedule'}))
    await waitFor(() => expect(client.schedulePost).toHaveBeenCalled())
    expect((client.schedulePost as any).mock.calls[0][1]).toEqual({nextSlot: true})
    await waitFor(() => expect(screen.getByTestId('supabird-result').textContent).toContain('post1'))
  })

  it('needs a future date before scheduling for a date', async () => {
    const client = fakeClient()
    wrap(<ShareForm apiKey="k" initialText="Hello" client={client} />)
    fireEvent.click(screen.getByLabelText(/date and time/))
    expect((screen.getByRole('button', {name: 'Schedule'}) as HTMLButtonElement).disabled).toBe(true)
    const input = document.querySelector('input[type="datetime-local"]') as HTMLInputElement
    fireEvent.change(input, {target: {value: '2099-01-01T09:00'}})
    expect((screen.getByRole('button', {name: 'Schedule'}) as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(screen.getByRole('button', {name: 'Schedule'}))
    await waitFor(() => expect(client.schedulePost).toHaveBeenCalled())
    const when = (client.schedulePost as any).mock.calls[0][1]
    expect(when.scheduledAt).toBe(new Date('2099-01-01T09:00').toISOString())
  })

  it('shows API errors in plain words', async () => {
    const client = fakeClient({
      createDraft: vi.fn(async () => {
        throw new SupaBirdError(402, 'plan_required', 'x')
      }),
    })
    wrap(<ShareForm apiKey="k" initialText="Hello" client={client} />)
    fireEvent.click(screen.getByRole('button', {name: 'Save draft'}))
    await waitFor(() => expect(screen.getByTestId('supabird-result').textContent).toContain('Pro or trial'))
  })

  it('disables submit with empty text or no network', () => {
    wrap(<ShareForm apiKey="k" initialText="" client={fakeClient()} />)
    expect((screen.getByRole('button', {name: 'Save draft'}) as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('SupaBirdToolView', () => {
  it('shows the connected account, scheduled posts and drafts', async () => {
    const client = fakeClient({
      listScheduled: vi.fn(async () => [{id: 'a', text: 'Scheduled one', scheduled_at: '2027-01-05T09:00:00.000Z'}]),
      listDrafts: vi.fn(async () => [{id: 'b', content: 'A draft'}]),
    })
    wrap(<SupaBirdToolView apiKey="k" locked={false} onSaveKey={() => {}} client={client} />)
    await waitFor(() => expect(screen.getByTestId('supabird-status').textContent).toContain('Connected as Spiffy (@usespiffy)'))
    await waitFor(() => expect(screen.getByText('Scheduled one')).toBeTruthy())
    expect(screen.getByText('A draft')).toBeTruthy()
  })

  it('saves a pasted key', () => {
    const onSave = vi.fn()
    wrap(<SupaBirdToolView apiKey="" locked={false} onSaveKey={onSave} />)
    fireEvent.change(screen.getByPlaceholderText('sb_live_...'), {target: {value: ' sb_live_abc '}})
    fireEvent.click(screen.getByRole('button', {name: 'Save key'}))
    expect(onSave).toHaveBeenCalledWith(' sb_live_abc ')
  })
})
