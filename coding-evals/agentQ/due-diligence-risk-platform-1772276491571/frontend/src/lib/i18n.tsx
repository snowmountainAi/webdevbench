import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import { LOCAL_STORAGE_KEYS } from "@/constants";

// ═══════════════════════════════════════════════════════════════════════════════
// TRANSLATIONS
// ═══════════════════════════════════════════════════════════════════════════════

type Language = "en" | "hi";

const translations: Record<Language, Record<string, string>> = {
  en: {
    // Navigation
    "nav.dashboard": "Dashboard",
    "nav.cases": "Cases",
    "nav.reports": "Reports",
    "nav.simulations": "Simulations",
    "nav.audit_trail": "Audit Trail",
    "nav.credit_management": "Credit Management",
    "nav.team_management": "Team Management",
    "nav.workspace_settings": "Workspace Settings",

    // Buttons
    "btn.save": "Save",
    "btn.cancel": "Cancel",
    "btn.create": "Create",
    "btn.delete": "Delete",
    "btn.approve": "Approve",
    "btn.reject": "Reject",
    "btn.sign_out": "Sign Out",
    "btn.submit": "Submit",
    "btn.back": "Back",
    "btn.next": "Next",
    "btn.search": "Search",
    "btn.save_changes": "Save Changes",
    "btn.save_weights": "Save Weights",
    "btn.request_join": "Request to Join",
    "btn.get_started": "Get Started",
    "btn.browse_workspaces": "Browse Workspaces",
    "btn.create_workspace": "Create Workspace",
    "btn.sign_in_google": "Sign In with Google",

    // Auth
    "auth.sign_in": "Sign In",
    "auth.sign_out": "Sign Out",
    "auth.welcome_back": "Welcome back",
    "auth.pending_approval": "Pending Approval",
    "auth.request_pending": "Your request is pending approval",
    "auth.request_pending_desc": "A workspace administrator will review your request shortly",
    "auth.request_declined": "Your request was declined",
    "auth.access_approved": "Welcome! Your access has been approved",

    // Status
    "status.active": "Active",
    "status.pending": "Pending",
    "status.suspended": "Suspended",
    "status.removed": "Removed",

    // Roles
    "role.firm_admin": "Firm Admin",
    "role.lead_analyst": "Lead Analyst",
    "role.junior_analyst": "Junior Analyst",
    "role.compliance_officer": "Compliance Officer",
    "role.viewer": "Viewer",

    // Onboarding
    "onboarding.title": "AI-Powered Due Diligence Platform",
    "onboarding.create_workspace": "Create New Workspace",
    "onboarding.create_workspace_desc": "Set up your firm's due diligence workspace",
    "onboarding.join_workspace": "Join Existing Workspace",
    "onboarding.join_workspace_desc": "Join your team's workspace",
    "onboarding.firm_name": "Firm Name",
    "onboarding.sebi_number": "SEBI Registration Number",
    "onboarding.primary_contact_name": "Primary Contact Name",
    "onboarding.primary_contact_email": "Primary Contact Email",
    "onboarding.primary_contact_phone": "Primary Contact Phone",
    "onboarding.compliance_email": "Compliance Officer Email",
    "onboarding.select_role": "Select Role",
    "onboarding.search_workspaces": "Search workspaces...",

    // Common
    "common.loading": "Loading...",
    "common.no_data": "No data available",
    "common.error": "Error",
    "common.success": "Success",
    "common.search": "Search...",
    "common.actions": "Actions",
    "common.name": "Name",
    "common.email": "Email",
    "common.role": "Role",
    "common.status": "Status",
    "common.date": "Date",
    "common.coming_soon": "Coming in the next phase",
    "common.total": "Total",

    // Dashboard
    "dashboard.total_members": "Total Team Members",
    "dashboard.pending_approvals": "Pending Approvals",
    "dashboard.credits_remaining": "Credits Remaining",
    "dashboard.active_cases": "Active Cases",
    "dashboard.recent_activity": "Recent Activity",
    "dashboard.quick_actions": "Quick Actions",
    "dashboard.no_activity": "No recent activity",
    "dashboard.manage_team": "Manage Team",
    "dashboard.view_credits": "View Credits",
    "dashboard.workspace_settings": "Workspace Settings",
    "dashboard.new_case": "New Case",
    "dashboard.view_reports": "View Reports",
    "dashboard.my_cases": "My Cases",
    "dashboard.completed_reports": "Completed Reports",
    "dashboard.audit_trail": "Audit Trail",
    "dashboard.shared_reports": "Shared Reports",

    // Team Management
    "team.pending_requests": "Pending Requests",
    "team.active_members": "Active Members",
    "team.approve_member": "Approve Member",
    "team.select_role": "Select role for approval",
    "team.confirm_reject": "Are you sure you want to reject this request?",
    "team.confirm_suspend": "Are you sure you want to suspend this member?",
    "team.member_approved": "Member approved successfully",
    "team.member_rejected": "Member request rejected",
    "team.role_updated": "Role updated successfully",
    "team.status_updated": "Status updated successfully",
    "team.cannot_modify_self": "Cannot modify your own account",
    "team.joined": "Joined",
    "team.desired_role": "Desired Role",
    "team.filter_role": "Filter by role",
    "team.all_roles": "All Roles",

    // Settings
    "settings.general": "General",
    "settings.risk_weights": "Risk Weights",
    "settings.financial": "Financial",
    "settings.legal": "Legal",
    "settings.operational": "Operational",
    "settings.market": "Market",
    "settings.regulatory": "Regulatory",
    "settings.weight_total": "Total Weight",
    "settings.must_equal_100": "Weights must sum to 100",
    "settings.saved": "Settings saved successfully",
    "settings.weights_saved": "Risk weights saved successfully",

    // Login
    "login.tagline": "AI-Powered Due Diligence for Indian Investment Firms",
    "login.trusted_by": "Trusted by leading investment firms across India",
    "login.feature_ai": "AI Analysis",
    "login.feature_ai_desc": "Deep learning models analyze thousands of data points",
    "login.feature_compliance": "Regulatory Compliance",
    "login.feature_compliance_desc": "Built for SEBI-regulated investment firms",
    "login.feature_monitoring": "Real-time Monitoring",
    "login.feature_monitoring_desc": "Continuous risk monitoring and alerts",
    "login.feature_collab": "Collaborative",
    "login.feature_collab_desc": "Team-based workflow with role-based access",

    // AppShell
    "shell.switch_workspace": "Switch Workspace",
    "shell.notifications": "Notifications",
    "shell.search_placeholder": "Search... ⌘K",
    "shell.language": "Language",

    // Additional keys (aliases for compatibility)
    "onboarding.subtitle": "Set up your workspace to get started",
    "dashboard.title": "Dashboard",
    "dashboard.welcome": "Welcome back",
    "dashboard.total_cases": "Total Cases",
    "dashboard.credits_remaining": "Credits Remaining",
    "nav.documents": "Documents",
  },
  hi: {
    // Navigation
    "nav.dashboard": "डैशबोर्ड",
    "nav.cases": "केस",
    "nav.reports": "रिपोर्ट",
    "nav.simulations": "सिमुलेशन",
    "nav.audit_trail": "ऑडिट ट्रेल",
    "nav.credit_management": "क्रेडिट प्रबंधन",
    "nav.team_management": "टीम प्रबंधन",
    "nav.workspace_settings": "वर्कस्पेस सेटिंग्स",

    // Buttons
    "btn.save": "सहेजें",
    "btn.cancel": "रद्द करें",
    "btn.create": "बनाएं",
    "btn.delete": "हटाएं",
    "btn.approve": "स्वीकृत करें",
    "btn.reject": "अस्वीकार करें",
    "btn.sign_out": "साइन आउट",
    "btn.submit": "सबमिट करें",
    "btn.back": "वापस",
    "btn.next": "आगे",
    "btn.search": "खोजें",
    "btn.save_changes": "परिवर्तन सहेजें",
    "btn.save_weights": "वज़न सहेजें",
    "btn.request_join": "शामिल होने का अनुरोध",
    "btn.get_started": "शुरू करें",
    "btn.browse_workspaces": "वर्कस्पेस ब्राउज़ करें",
    "btn.create_workspace": "वर्कस्पेस बनाएं",
    "btn.sign_in_google": "Google से साइन इन करें",

    // Auth
    "auth.sign_in": "साइन इन",
    "auth.sign_out": "साइन आउट",
    "auth.welcome_back": "वापसी पर स्वागत है",
    "auth.pending_approval": "स्वीकृति लंबित",
    "auth.request_pending": "आपका अनुरोध स्वीकृति के लिए लंबित है",
    "auth.request_pending_desc": "एक वर्कस्पेस व्यवस्थापक जल्द ही आपके अनुरोध की समीक्षा करेगा",
    "auth.request_declined": "आपका अनुरोध अस्वीकार कर दिया गया",
    "auth.access_approved": "स्वागत है! आपकी पहुँच स्वीकृत हो गई है",

    // Status
    "status.active": "सक्रिय",
    "status.pending": "लंबित",
    "status.suspended": "निलंबित",
    "status.removed": "हटाया गया",

    // Roles
    "role.firm_admin": "फर्म व्यवस्थापक",
    "role.lead_analyst": "लीड विश्लेषक",
    "role.junior_analyst": "जूनियर विश्लेषक",
    "role.compliance_officer": "अनुपालन अधिकारी",
    "role.viewer": "दर्शक",

    // Onboarding
    "onboarding.title": "AI-संचालित उचित परिश्रम मंच",
    "onboarding.create_workspace": "नया वर्कस्पेस बनाएं",
    "onboarding.create_workspace_desc": "अपनी फर्म का उचित परिश्रम वर्कस्पेस सेट करें",
    "onboarding.join_workspace": "मौजूदा वर्कस्पेस से जुड़ें",
    "onboarding.join_workspace_desc": "अपनी टीम के वर्कस्पेस में शामिल हों",
    "onboarding.firm_name": "फर्म का नाम",
    "onboarding.sebi_number": "SEBI पंजीकरण संख्या",
    "onboarding.primary_contact_name": "प्राथमिक संपर्क नाम",
    "onboarding.primary_contact_email": "प्राथमिक संपर्क ईमेल",
    "onboarding.primary_contact_phone": "प्राथमिक संपर्क फ़ोन",
    "onboarding.compliance_email": "अनुपालन अधिकारी ईमेल",
    "onboarding.select_role": "भूमिका चुनें",
    "onboarding.search_workspaces": "वर्कस्पेस खोजें...",

    // Common
    "common.loading": "लोड हो रहा है...",
    "common.no_data": "कोई डेटा उपलब्ध नहीं",
    "common.error": "त्रुटि",
    "common.success": "सफलता",
    "common.search": "खोजें...",
    "common.actions": "कार्य",
    "common.name": "नाम",
    "common.email": "ईमेल",
    "common.role": "भूमिका",
    "common.status": "स्थिति",
    "common.date": "तिथि",
    "common.coming_soon": "अगले चरण में आ रहा है",
    "common.total": "कुल",

    // Dashboard
    "dashboard.total_members": "कुल टीम सदस्य",
    "dashboard.pending_approvals": "लंबित स्वीकृतियां",
    "dashboard.credits_remaining": "शेष क्रेडिट",
    "dashboard.active_cases": "सक्रिय केस",
    "dashboard.recent_activity": "हाल की गतिविधि",
    "dashboard.quick_actions": "त्वरित कार्य",
    "dashboard.no_activity": "कोई हाल की गतिविधि नहीं",
    "dashboard.manage_team": "टीम प्रबंधित करें",
    "dashboard.view_credits": "क्रेडिट देखें",
    "dashboard.workspace_settings": "वर्कस्पेस सेटिंग्स",
    "dashboard.new_case": "नया केस",
    "dashboard.view_reports": "रिपोर्ट देखें",
    "dashboard.my_cases": "मेरे केस",
    "dashboard.completed_reports": "पूर्ण रिपोर्ट",
    "dashboard.audit_trail": "ऑडिट ट्रेल",
    "dashboard.shared_reports": "साझा रिपोर्ट",

    // Team Management
    "team.pending_requests": "लंबित अनुरोध",
    "team.active_members": "सक्रिय सदस्य",
    "team.approve_member": "सदस्य स्वीकृत करें",
    "team.select_role": "स्वीकृति के लिए भूमिका चुनें",
    "team.confirm_reject": "क्या आप वाकई इस अनुरोध को अस्वीकार करना चाहते हैं?",
    "team.confirm_suspend": "क्या आप वाकई इस सदस्य को निलंबित करना चाहते हैं?",
    "team.member_approved": "सदस्य सफलतापूर्वक स्वीकृत",
    "team.member_rejected": "सदस्य अनुरोध अस्वीकार",
    "team.role_updated": "भूमिका सफलतापूर्वक अपडेट की गई",
    "team.status_updated": "स्थिति सफलतापूर्वक अपडेट की गई",
    "team.cannot_modify_self": "अपना खाता संशोधित नहीं कर सकते",
    "team.joined": "शामिल हुए",
    "team.desired_role": "वांछित भूमिका",
    "team.filter_role": "भूमिका से फ़िल्टर करें",
    "team.all_roles": "सभी भूमिकाएं",

    // Settings
    "settings.general": "सामान्य",
    "settings.risk_weights": "जोखिम भार",
    "settings.financial": "वित्तीय",
    "settings.legal": "कानूनी",
    "settings.operational": "परिचालन",
    "settings.market": "बाज़ार",
    "settings.regulatory": "नियामक",
    "settings.weight_total": "कुल भार",
    "settings.must_equal_100": "भार का योग 100 होना चाहिए",
    "settings.saved": "सेटिंग्स सफलतापूर्वक सहेजी गईं",
    "settings.weights_saved": "जोखिम भार सफलतापूर्वक सहेजे गए",

    // Login
    "login.tagline": "भारतीय निवेश फर्मों के लिए AI-संचालित उचित परिश्रम",
    "login.trusted_by": "पूरे भारत की प्रमुख निवेश फर्मों द्वारा विश्वसनीय",
    "login.feature_ai": "AI विश्लेषण",
    "login.feature_ai_desc": "डीप लर्निंग मॉडल हजारों डेटा बिंदुओं का विश्लेषण करते हैं",
    "login.feature_compliance": "नियामक अनुपालन",
    "login.feature_compliance_desc": "SEBI-विनियमित निवेश फर्मों के लिए निर्मित",
    "login.feature_monitoring": "रीयल-टाइम मॉनिटरिंग",
    "login.feature_monitoring_desc": "निरंतर जोखिम निगरानी और अलर्ट",
    "login.feature_collab": "सहयोगात्मक",
    "login.feature_collab_desc": "भूमिका-आधारित पहुँच के साथ टीम-आधारित कार्यप्रवाह",

    // AppShell
    "shell.switch_workspace": "वर्कस्पेस बदलें",
    "shell.notifications": "सूचनाएं",
    "shell.search_placeholder": "खोजें... ⌘K",
    "shell.language": "भाषा",

    // Additional keys (aliases for compatibility)
    "onboarding.subtitle": "शुरू करने के लिए अपना वर्कस्पेस सेट करें",
    "dashboard.title": "डैशबोर्ड",
    "dashboard.welcome": "वापसी पर स्वागत है",
    "dashboard.total_cases": "कुल केस",
    "dashboard.credits_remaining": "शेष क्रेडिट",
    "nav.documents": "दस्तावेज़",
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// CONTEXT
// ═══════════════════════════════════════════════════════════════════════════════

interface I18nContextValue {
  t: (key: string) => string;
  language: Language;
  setLanguage: (lang: Language) => void;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

// ═══════════════════════════════════════════════════════════════════════════════
// PROVIDER
// ═══════════════════════════════════════════════════════════════════════════════

function getInitialLanguage(): Language {
  try {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEYS.LANGUAGE);
    if (stored === "hi" || stored === "en") return stored;
  } catch {
    // ignore
  }
  return "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEYS.LANGUAGE, lang);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    // sync on mount
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEYS.LANGUAGE);
      if (stored === "hi" || stored === "en") {
        setLanguageState(stored);
      }
    } catch {
      // ignore
    }
  }, []);

  const t = useCallback(
    (key: string): string => {
      return translations[language]?.[key] ?? translations.en?.[key] ?? key;
    },
    [language],
  );

  const value = useMemo(
    () => ({ t, language, setLanguage }),
    [t, language, setLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

// ═══════════════════════════════════════════════════════════════════════════════
// HOOK
// ═══════════════════════════════════════════════════════════════════════════════

// eslint-disable-next-line react-refresh/only-export-components
export function useTranslation(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    // Fallback
    return {
      t: (key: string) => translations.en?.[key] ?? key,
      language: "en",
      setLanguage: () => {},
    };
  }
  return context;
}

export type { Language };
