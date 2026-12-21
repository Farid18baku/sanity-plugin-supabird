import {useCallback, useEffect, useState} from 'react'

const KEY = 'supabird:apiKey'
const SET = 'supabird:socialSet'

function read(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

function write(key: string, value: string) {
  try {
    if (value) window.localStorage.setItem(key, value)
    else window.localStorage.removeItem(key)
    window.dispatchEvent(new Event('supabird-settings'))
  } catch {
    // storage blocked: the key then only lives for this session via plugin config
  }
}

export interface SupaBirdSettings {
  apiKey: string
  socialSet: string
  /** true when the key comes from plugin config and cannot be edited in the Studio */
  locked: boolean
  setApiKey: (v: string) => void
  setSocialSet: (v: string) => void
}

/**
 * The API key comes from the plugin config when set, otherwise from this browser's
 * localStorage (entered in the SupaBird tool). It is never written to the dataset.
 */
export function useSettings(config: {apiKey?: string; socialSet?: string}): SupaBirdSettings {
  const [apiKey, setKey] = useState(() => read(KEY))
  const [socialSet, setSet] = useState(() => read(SET))

  useEffect(() => {
    const sync = () => {
      setKey(read(KEY))
      setSet(read(SET))
    }
    window.addEventListener('supabird-settings', sync)
    return () => window.removeEventListener('supabird-settings', sync)
  }, [])

  return {
    apiKey: config.apiKey || apiKey,
    socialSet: config.socialSet || socialSet,
    locked: Boolean(config.apiKey),
    setApiKey: useCallback((v: string) => write(KEY, v.trim()), []),
    setSocialSet: useCallback((v: string) => write(SET, v), []),
  }
}
