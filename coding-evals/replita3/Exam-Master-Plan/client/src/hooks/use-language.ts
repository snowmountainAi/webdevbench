import { createContext, useContext, useState, useCallback } from "react";
import { type Language, t } from "@/lib/i18n";

type LanguageContextType = {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (path: string) => string;
};

export const LanguageContext = createContext<LanguageContextType>({
  language: "en",
  setLanguage: () => {},
  t: (path: string) => path,
});

export function useLanguage() {
  return useContext(LanguageContext);
}

export function useLanguageProvider() {
  const stored = typeof window !== "undefined" ? localStorage.getItem("language") : null;
  const [language, setLang] = useState<Language>((stored as Language) || "en");

  const setLanguage = useCallback((lang: Language) => {
    setLang(lang);
    localStorage.setItem("language", lang);
  }, []);

  const translate = useCallback(
    (path: string) => t(language, path),
    [language]
  );

  return {
    language,
    setLanguage,
    t: translate,
  };
}
