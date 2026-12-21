import type {Network} from './api'

/** @public */
export interface SupaBirdConfig {
  /**
   * SupaBird API key (`sb_live_...`, from SupaBird, Profile, API & Apps).
   * Leave it out and each editor enters their own in the SupaBird tool (kept in their browser).
   * A key set here ships in the Studio's JavaScript, so only use it in a Studio behind login.
   */
  apiKey?: string
  /** Override the API base URL. Default `https://api.supabird.io`. */
  baseUrl?: string
  /** Show the "Share to SupaBird" action only on these document types. Default: all types. */
  documentTypes?: string[]
  /** Networks ticked by default in the dialog. Default `['x']`. */
  networks?: Network[]
  /** Social set (name, id or handle) to post from. Needed when the account has several. */
  socialSet?: string
  /** Use this one field as the post text instead of title + body. */
  textField?: string
  /** Build the post text yourself. Overrides `textField`. */
  getText?: (doc: Record<string, any>) => string
  /** A link to append to the text, e.g. the published page of the document. */
  getUrl?: (doc: Record<string, any>) => string | undefined
}
