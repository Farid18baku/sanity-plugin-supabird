import {describe, expect, it} from 'vitest'

import {extractDocumentText, portableTextToPlain, withUrl} from './text'

const block = (t: string) => ({_type: 'block', children: [{_type: 'span', text: t}]})

describe('text', () => {
  it('flattens Portable Text', () => {
    expect(portableTextToPlain([block('One'), {_type: 'image'}, block('Two')])).toBe('One\n\nTwo')
    expect(portableTextToPlain(undefined)).toBe('')
  })

  it('uses title plus the first body-like field', () => {
    expect(extractDocumentText({title: 'T', excerpt: 'E', body: [block('B')]})).toBe('T\n\nB')
    expect(extractDocumentText({title: 'T', excerpt: 'E'})).toBe('T\n\nE')
    expect(extractDocumentText({title: 'Only'})).toBe('Only')
  })

  it('uses one field when textField is set', () => {
    expect(extractDocumentText({title: 'T', tagline: 'Tag'}, 'tagline')).toBe('Tag')
  })

  it('appends the url once', () => {
    expect(withUrl('Hi', 'https://a.b')).toBe('Hi\n\nhttps://a.b')
    expect(withUrl('Hi https://a.b', 'https://a.b')).toBe('Hi https://a.b')
    expect(withUrl('Hi')).toBe('Hi')
  })
})
