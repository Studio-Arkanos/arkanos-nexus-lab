import { Component, type ErrorInfo, type ReactNode } from "react";
import { fr } from "@/i18n/fr";

interface State {
  error: Error | null;
}

/** Garde-fou global : aucune page blanche, détails techniques repliés. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[nexus] erreur d'interface", error, info.componentStack);
    try {
      sessionStorage.setItem("nexus.lastError", JSON.stringify({ at: new Date().toISOString(), message: error.message, stack: error.stack }));
    } catch {
      /* ignore */
    }
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page">
        <div className="notice notice--error" role="alert">
          <div>
            <h2 style={{ marginBottom: 8 }}>{fr.status.error}</h2>
            <p>{fr.errors.generic}</p>
            <details className="small mono mut">
              <summary>{fr.settings.diagnostics}</summary>
              <pre style={{ whiteSpace: "pre-wrap" }}>{this.state.error.message}</pre>
            </details>
            <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
              {fr.errors.reload}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
