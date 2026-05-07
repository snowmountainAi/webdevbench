import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "@/index.css";
import App from "@/App.tsx";
import { AuthInitializer } from "@/auth";
// LLM: Always use Toaster from sonner for toast notifications
import { Toaster } from "@/components/ui/sonner";
import { ErrorProvider } from "@/contexts/ErrorContext";
import { LanguageProvider } from "@/lib/i18n";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <LanguageProvider>
        <ErrorProvider>
          <AuthInitializer>
            <App />
            <Toaster position="top-right" richColors />
          </AuthInitializer>
        </ErrorProvider>
      </LanguageProvider>
    </BrowserRouter>
  </StrictMode>
);
