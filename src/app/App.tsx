import { BrowserRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui";
import { AppShell } from "./AppShell";
import { ErrorBoundary } from "./ErrorBoundary";
import { PreferencesProvider } from "./PreferencesContext";
import { AppRoutes } from "./routes";
import { ScrollToTop } from "./ScrollToTop";

export default function App() {
  return (
    <ErrorBoundary>
      <PreferencesProvider>
        <ToastProvider>
          <BrowserRouter>
            <ScrollToTop />
            <AppShell>
              <AppRoutes />
            </AppShell>
          </BrowserRouter>
        </ToastProvider>
      </PreferencesProvider>
    </ErrorBoundary>
  );
}
