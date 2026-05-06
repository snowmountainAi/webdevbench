import { useCallback } from 'react';
import { useI18nStore } from '../stores/i18n';
import { api } from '../api';

export function useTranslation() {
  const language = useI18nStore((s) => s.language);
  const translations = useI18nStore((s) => s.translations);
  const setLanguage = useI18nStore((s) => s.setLanguage);

  const t = useCallback((key: string, params?: Record<string, string | number>) => {
    // Navigate nested keys like "common.appName"
    const value = key.split('.').reduce<unknown>((obj, k) => {
      if (obj && typeof obj === 'object' && k in obj) {
        return (obj as Record<string, unknown>)[k];
      }
      return undefined;
    }, translations as unknown);
    const resolved = typeof value === 'string' ? value : key;

    if (!params) return resolved;

    // Interpolation: replace {{param}} or {param} with value
    return Object.entries(params).reduce(
      (str, [k, v]) => str
        .replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(v))
        .replace(new RegExp(`\\{${k}\\}`, 'g'), String(v)),
      resolved,
    );
  }, [translations]);

  const changeLanguage = useCallback(async (lang: 'en' | 'hi') => {
    setLanguage(lang);
    localStorage.setItem('preferred_language', lang);
    try {
      await api('/profile/me/language', undefined, {
        method: 'PUT',
        body: JSON.stringify({ language: lang }),
      });
    } catch (e) {
      // Silently fail - language is already updated locally
      console.warn('Failed to persist language preference:', e);
    }
  }, [setLanguage]);

  return { t, language, changeLanguage };
}

export { useI18nStore } from '../stores/i18n';
