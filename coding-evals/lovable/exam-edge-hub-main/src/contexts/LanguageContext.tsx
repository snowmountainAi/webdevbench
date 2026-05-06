import React, { createContext, useContext, useState } from "react";

const translations: Record<string, Record<string, string>> = {
  // Nav & common
  "dashboard": { en: "Dashboard", hi: "डैशबोर्ड" },
  "attendance": { en: "Attendance", hi: "उपस्थिति" },
  "assignments": { en: "Assignments", hi: "असाइनमेंट" },
  "tests": { en: "Tests & Scores", hi: "परीक्षा और अंक" },
  "doubts": { en: "Doubts", hi: "संदेह" },
  "fees": { en: "Fees", hi: "शुल्क" },
  "announcements": { en: "Announcements", hi: "घोषणाएँ" },
  "notifications": { en: "Notifications", hi: "सूचनाएँ" },
  "students": { en: "Students", hi: "छात्र" },
  "teachers": { en: "Teachers", hi: "शिक्षक" },
  "leaderboard": { en: "Leaderboard", hi: "लीडरबोर्ड" },
  "logout": { en: "Logout", hi: "लॉग आउट" },
  "login": { en: "Login", hi: "लॉग इन" },
  "email": { en: "Email", hi: "ईमेल" },
  "password": { en: "Password", hi: "पासवर्ड" },
  "sign_in": { en: "Sign In", hi: "साइन इन" },
  "welcome": { en: "Welcome", hi: "स्वागत है" },
  "powered_by": { en: "Powered by ExamEdge Academy", hi: "ExamEdge Academy द्वारा संचालित" },
  "branch": { en: "Branch", hi: "शाखा" },
  "batch": { en: "Batch", hi: "बैच" },
  "present": { en: "Present", hi: "उपस्थित" },
  "absent": { en: "Absent", hi: "अनुपस्थित" },
  "submit": { en: "Submit", hi: "जमा करें" },
  "download": { en: "Download", hi: "डाउनलोड" },
  "upload": { en: "Upload", hi: "अपलोड" },
  "search": { en: "Search", hi: "खोजें" },
  "save": { en: "Save", hi: "सहेजें" },
  "cancel": { en: "Cancel", hi: "रद्द करें" },
  "add": { en: "Add", hi: "जोड़ें" },
  "remove": { en: "Remove", hi: "हटाएँ" },
  "status": { en: "Status", hi: "स्थिति" },
  "paid": { en: "Paid", hi: "भुगतान किया" },
  "pending": { en: "Pending", hi: "लंबित" },
  "overdue": { en: "Overdue", hi: "अतिदेय" },
  "score": { en: "Score", hi: "अंक" },
  "percentage": { en: "Percentage", hi: "प्रतिशत" },
  "name": { en: "Name", hi: "नाम" },
  "subject": { en: "Subject", hi: "विषय" },
  "date": { en: "Date", hi: "तारीख" },
  "due_date": { en: "Due Date", hi: "नियत तारीख" },
  "all_branches": { en: "All Branches", hi: "सभी शाखाएँ" },
  "fee_due_banner": { en: "Fee payment is due. Please contact the office.", hi: "शुल्क भुगतान बकाया है। कृपया कार्यालय से संपर्क करें।" },
  "weekly_summary": { en: "Weekly Summary", hi: "साप्ताहिक सारांश" },
  "manage": { en: "Manage", hi: "प्रबंधन" },
};

interface LanguageContextType {
  lang: "en" | "hi";
  setLang: (l: "en" | "hi") => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<"en" | "hi">("en");

  const t = (key: string): string => {
    return translations[key]?.[lang] ?? key;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
};
