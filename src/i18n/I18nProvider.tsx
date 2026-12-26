import { useCallback, useEffect, useMemo, type ReactNode } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { dictionaries } from '../locales'
import type { Lang } from '../types'
import { I18nContext, type TFunc } from './context'

const browserLang: Lang = navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en'

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useLocalStorage<Lang>('bct.lang', browserLang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const t = useCallback<TFunc>(
    (key, vars) => {
      let text = dictionaries[lang][key] ?? dictionaries.en[key] ?? key
      for (const [name, value] of Object.entries(vars ?? {})) {
        text = text.replaceAll(`{${name}}`, String(value))
      }
      return text
    },
    [lang],
  )

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
