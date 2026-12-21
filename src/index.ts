import {definePlugin} from 'sanity'

import {createShareAction} from './action'
import type {SupaBirdConfig} from './config'
import {RocketIcon} from '@sanity/icons/Rocket'
import {createSupaBirdTool} from './SupaBirdTool'

export type {Network, PostInput, ScheduleTime, SupaBirdClient, SupaBirdClientOptions} from './api'
export {createSupaBirdClient, describeError, SupaBirdError} from './api'
export type {SupaBirdConfig} from './config'

/**
 * Share any document to SupaBird (X, LinkedIn, Threads, Bluesky) as a draft or a scheduled post.
 *
 * ```ts
 * import {defineConfig} from 'sanity'
 * import {supabird} from 'sanity-plugin-supabird'
 *
 * export default defineConfig({
 *   // ...
 *   plugins: [supabird()],
 * })
 * ```
 *
 * @public
 */
export const supabird = definePlugin<SupaBirdConfig | void>((config) => {
  const cfg = config ?? {}
  return {
    name: 'sanity-plugin-supabird',
    document: {
      actions: (prev) => [...prev, createShareAction(cfg)],
    },
    tools: [
      {
        name: 'supabird',
        title: 'SupaBird',
        icon: RocketIcon,
        component: createSupaBirdTool(cfg),
      },
    ],
  }
})
