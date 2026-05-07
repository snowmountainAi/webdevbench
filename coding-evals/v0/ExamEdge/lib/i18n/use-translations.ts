'use client'

import { useCallback } from 'react'
import { translations, Language } from './translations'

type NestedKeyOf<T> = T extends object
  ? {
      [K in keyof T & string]: T[K] extends object
        ? `${K}.${NestedKeyOf<T[K]>}` | K
        : K
    }[keyof T & string]
  : never

type TranslationPath = NestedKeyOf<typeof translations.en>

function getNestedValue(obj: Record<string, unknown>, path: string): string {
  const keys = path.split('.')
  let current: unknown = obj
  for (const key of keys) {
    if (current && typeof current === 'object' && key in current) {
      current = (current as Record<string, unknown>)[key]
    } else {
      return path
    }
  }
  return typeof current === 'string' ? current : path
}

export function useTranslations(language: Language = 'en') {
  const t = useCallback(
    (path: TranslationPath): string => {
      return getNestedValue(translations[language] as Record<string, unknown>, path)
    },
    [language]
  )

  return { t, language }
}

export function getTranslation(language: Language, path: string): string {
  return getNestedValue(translations[language] as Record<string, unknown>, path)
}
