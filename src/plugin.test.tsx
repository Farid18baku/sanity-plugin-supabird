import {describe, expect, it} from 'vitest'

import {createShareAction} from './action'
import {supabird} from './index'

describe('supabird plugin', () => {
  it('registers a document action and a tool', () => {
    const cfg = (supabird() as any)
    expect(cfg.name).toBe('sanity-plugin-supabird')
    expect(cfg.document.actions(['publish'])).toHaveLength(2)
    expect(cfg.tools[0].name).toBe('supabird')
  })

  it('exposes a named action component', () => {
    expect(createShareAction({}).displayName).toBe('ShareToSupaBird')
  })
})

import {ThemeProvider} from '@sanity/ui'
import {buildTheme} from '@sanity/ui/theme'
import {cleanup, fireEvent, render, screen} from '@testing-library/react'
import {afterEach} from 'vitest'

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

function Harness({action, doc, type = 'post'}: {action: any; doc: any; type?: string}) {
  const d = action({type, draft: doc, published: null, onComplete() {}})
  if (!d) return <span data-testid="hidden" />
  return (
    <ThemeProvider theme={buildTheme()}>
      <button onClick={d.onHandle}>{d.label}</button>
      {d.dialog && d.dialog.content}
    </ThemeProvider>
  )
}

describe('Share to SupaBird action', () => {
  it('opens a dialog prefilled with the title, body and link', () => {
    window.localStorage.setItem('supabird:apiKey', 'sb_live_x')
    const action = createShareAction({getUrl: (d) => `https://example.com/${d.slug}`})
    render(<Harness action={action} doc={{title: 'My post', excerpt: 'Short', slug: 'my-post'}} />)
    fireEvent.click(screen.getByRole('button', {name: 'Share to SupaBird'}))
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe(
      'My post\n\nShort\n\nhttps://example.com/my-post',
    )
  })

  it('points to the SupaBird tool when no key is saved', () => {
    render(<Harness action={createShareAction({})} doc={{title: 'T'}} />)
    fireEvent.click(screen.getByRole('button', {name: 'Share to SupaBird'}))
    expect(screen.getByText(/Add your SupaBird API key first/)).toBeTruthy()
  })

  it('hides on other document types when documentTypes is set', () => {
    render(<Harness action={createShareAction({documentTypes: ['article']})} doc={{title: 'T'}} type="page" />)
    expect(screen.getByTestId('hidden')).toBeTruthy()
  })

  it('uses a custom getText and a key from the plugin config', () => {
    const action = createShareAction({apiKey: 'sb_live_cfg', getText: (d) => `Custom: ${d.title}`})
    render(<Harness action={action} doc={{title: 'T'}} />)
    fireEvent.click(screen.getByRole('button', {name: 'Share to SupaBird'}))
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('Custom: T')
  })
})
