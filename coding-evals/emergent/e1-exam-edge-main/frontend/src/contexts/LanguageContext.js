import { createContext, useContext, useState, useCallback } from 'react';
import { translations } from '../lib/i18n';

const LanguageContext = createContext(null);
export const useLanguage = () => useContext(LanguageContext);

export function LanguageProvider({ children }) {
    const [lang, setLang] = useState('en');
    const t = useCallback((key) => translations[lang]?.[key] || translations['en']?.[key] || key, [lang]);
    const toggleLang = useCallback(() => setLang(l => l === 'en' ? 'hi' : 'en'), []);

    return (
        <LanguageContext.Provider value={{ lang, setLang, t, toggleLang }}>
            {children}
        </LanguageContext.Provider>
    );
}
