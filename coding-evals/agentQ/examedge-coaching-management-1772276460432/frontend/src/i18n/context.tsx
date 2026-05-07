import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useI18nStore } from '../stores/i18n';

interface I18nProviderProps {
  children: ReactNode;
  initialLanguage?: 'en' | 'hi';
}

export function I18nProvider({ children, initialLanguage }: I18nProviderProps) {
  const setLanguage = useI18nStore((s) => s.setLanguage);

  useEffect(() => {
    if (initialLanguage) {
      setLanguage(initialLanguage);
    }
  }, [initialLanguage, setLanguage]);

  return <>{children}</>;
}
