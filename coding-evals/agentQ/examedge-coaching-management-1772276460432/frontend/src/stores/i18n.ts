import { create } from 'zustand';
import en from '../i18n/en.json';
import hi from '../i18n/hi.json';

type Language = 'en' | 'hi';
type Translations = typeof en;

function getInitialLanguage(): Language {
  try {
    const stored = localStorage.getItem('preferred_language');
    if (stored === 'hi' || stored === 'en') return stored;
  } catch {
    // ignore
  }
  return 'en';
}

const initialLang = getInitialLanguage();

interface I18nState {
  language: Language;
  translations: Translations;
  setLanguage: (lang: Language) => void;
}

export const useI18nStore = create<I18nState>((set) => ({
  language: initialLang,
  translations: initialLang === 'hi' ? (hi as Translations) : en,
  setLanguage: (lang) => set({
    language: lang,
    translations: lang === 'hi' ? (hi as Translations) : en,
  }),
}));
