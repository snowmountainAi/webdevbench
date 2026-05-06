import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "@/index.css";
import App from "@/App.tsx";
import { AuthInitializer, AuthNavigator } from "@/auth";
// LLM: Always use Toaster from sonner for toast notifications
import { Toaster } from "@/components/ui/sonner";
import { ErrorProvider } from "@/contexts/ErrorContext";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ErrorProvider>
        <AuthInitializer>
          <AuthNavigator />
          <App />
          <Toaster />
        </AuthInitializer>
      </ErrorProvider>
    </BrowserRouter>
  </StrictMode>
);
