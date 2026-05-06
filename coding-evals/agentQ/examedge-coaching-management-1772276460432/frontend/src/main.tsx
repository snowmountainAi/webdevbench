import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "@/index.css";
import App from "@/App.tsx";
import { AuthInitializer } from "@/auth";
// LLM: Always use Toaster from sonner for toast notifications
import { Toaster } from "@/components/ui/sonner";
import { ErrorProvider } from "@/contexts/ErrorContext";
import { I18nProvider } from "@/i18n/context";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <I18nProvider>
        <ErrorProvider>
          <AuthInitializer>
            <App />
            <Toaster />
          </AuthInitializer>
        </ErrorProvider>
      </I18nProvider>
    </BrowserRouter>
  </StrictMode>
);
