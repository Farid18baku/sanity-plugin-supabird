type Doc = Record<string, any>

/** Flatten Portable Text (an array of blocks) into plain paragraphs. */
export function portableTextToPlain(blocks: unknown): string {
  if (!Array.isArray(blocks)) return ''
  return blocks
    .filter((b) => b && b._type === 'block' && Array.isArray(b.children))
    .map((b) => b.children.map((c: any) => (typeof c.text === 'string' ? c.text : '')).join(''))
    .filter(Boolean)
    .join('\n\n')
}

function asText(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  return portableTextToPlain(value).trim()
}

const BODY_FIELDS = ['text', 'body', 'content', 'excerpt', 'description', 'summary']

/**
 * Default post text for a document: its title, then the first body-like field
 * (text, body, content, excerpt, description, summary). Pass `textField` to use one field only.
 */
export function extractDocumentText(doc: Doc | null | undefined, textField?: string): string {
  if (!doc) return ''
  if (textField) return asText(doc[textField])
  const title = asText(doc.title)
  const body = BODY_FIELDS.map((f) => asText(doc[f])).find(Boolean) ?? ''
  return [title, body].filter(Boolean).join('\n\n')
}

/** Append a link on its own line when it is not already in the text. */
export function withUrl(text: string, url?: string): string {
  if (!url || text.includes(url)) return text
  return text ? `${text}\n\n${url}` : url
}
