import {RocketIcon} from '@sanity/icons/Rocket'
import {useState} from 'react'
import type {DocumentActionComponent} from 'sanity'

import type {SupaBirdConfig} from './config'
import {useSettings} from './settings'
import {ShareForm} from './ShareForm'
import {extractDocumentText, withUrl} from './text'

/** Build the "Share to SupaBird" document action for a plugin config. */
export function createShareAction(config: SupaBirdConfig): DocumentActionComponent {
  const ShareToSupaBird: DocumentActionComponent = (props) => {
    const settings = useSettings(config)
    const [open, setOpen] = useState(false)

    if (config.documentTypes && !config.documentTypes.includes(props.type)) return null

    const doc = (props.draft ?? props.published) as Record<string, any> | null
    if (!doc) return null

    const base = config.getText ? config.getText(doc) : extractDocumentText(doc, config.textField)
    const initialText = withUrl(base, config.getUrl?.(doc))

    return {
      label: 'Share to SupaBird',
      icon: RocketIcon,
      onHandle: () => setOpen(true),
      dialog: open && {
        type: 'dialog',
        header: 'Share to SupaBird',
        onClose: () => {
          setOpen(false)
          props.onComplete()
        },
        content: (
          <ShareForm
            apiKey={settings.apiKey}
            baseUrl={config.baseUrl}
            initialText={initialText}
            defaultNetworks={config.networks}
            socialSet={settings.socialSet}
          />
        ),
      },
    }
  }
  ShareToSupaBird.displayName = 'ShareToSupaBird'
  return ShareToSupaBird
}
