import { BrowserRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui";
import { AppShell } from "./AppShell";
import { ErrorBoundary } from "./ErrorBoundary";
import { PreferencesProvider } from "./PreferencesContext";
import { AppRoutes } from "./routes";
import { ScrollToTop } from "./ScrollToTop";

export default function App() {
  const basename = import.meta.env.BASE_URL.replace(/\/$/, "") || "/";
  return (
    <ErrorBoundary>
      <PreferencesProvider>
        <ToastProvider>
          <BrowserRouter basename={basename}>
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
