import { useEffect, useState } from "react";
import { Notice, Panel, useToast } from "@/components/ui";
import { getOneIdClient, isOneIdConfigured, syncProjects, type SyncReport } from "@/services/oneid";

/**
 * Compte Arkanos ONE ID + synchronisation explicite des projets.
 * Local-first : sans compte ni configuration, tout reste sur l'appareil.
 */
export default function OneIdPanel() {
  const toast = useToast();
  const configured = isOneIdConfigured();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [account, setAccount] = useState<{ email: string | null; displayName: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<SyncReport | null>(null);

  useEffect(() => {
    const c = getOneIdClient();
    if (!c?.session) return;
    let cancelled = false;
    void (async () => {
      try {
        await c.ensureSession();
        const me = await c.me();
        if (!cancelled) setAccount({ email: me.email, displayName: me.display_name });
      } catch {
        if (!cancelled) setAccount(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!configured) {
    return (
      <Panel title="Compte Arkanos ONE ID" className="stack">
        <Notice kind="info">
          La synchronisation des projets n'est pas configurée sur ce déploiement. Vos projets restent sur cet appareil ;
          l'application fonctionne intégralement hors ligne.
        </Notice>
      </Panel>
    );
  }

  const signIn = async () => {
    const c = getOneIdClient();
    if (!c) return;
    setBusy(true);
    try {
      await c.signIn(email.trim(), password);
      await c.touchApp("nexus_lab");
      const me = await c.me();
      setAccount({ email: me.email, displayName: me.display_name });
      toast.push("Connecté à Arkanos ONE ID.", "ok");
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "Connexion impossible.", "info");
    } finally {
      setBusy(false);
    }
  };

  const signUp = async () => {
    const c = getOneIdClient();
    if (!c) return;
    setBusy(true);
    try {
      const r = await c.signUp(email.trim(), password);
      if (r.session) {
        await c.touchApp("nexus_lab");
        const me = await c.me();
        setAccount({ email: me.email, displayName: me.display_name });
        toast.push("Compte créé et connecté.", "ok");
      } else {
        toast.push("Compte créé : confirmez votre e-mail puis connectez-vous.", "ok");
      }
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "Inscription impossible.", "info");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    const c = getOneIdClient();
    if (!c) return;
    await c.signOut();
    setAccount(null);
    setReport(null);
    toast.push("Déconnecté. Vos projets locaux sont toujours sur cet appareil.", "ok");
  };

  const sync = async () => {
    setBusy(true);
    try {
      const r = await syncProjects();
      setReport(r);
      toast.push("Synchronisation terminée.", "ok");
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "Synchronisation impossible.", "info");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="Compte Arkanos ONE ID" className="stack">
      <p className="mut small" style={{ margin: 0 }}>
        ONE ID est votre compte Arkanos commun. La synchronisation est <b>explicite</b> : rien ne part de cet appareil
        tant que vous ne la lancez pas. En cas de conflit, la copie locale est conservée et rien n'est écrasé.
      </p>
      {account ? (
        <>
          <p style={{ margin: 0 }}>
            Connecté : <b>{account.displayName || account.email || "Compte Arkanos"}</b>
            {account.displayName && account.email ? <span className="mut small"> ({account.email})</span> : null}
          </p>
          {report && (
            <Notice kind={report.conflicts > 0 ? "warn" : "ok"}>
              Envoyés : {report.pushed} · Reçus : {report.pulled} · Conflits (copie locale conservée) : {report.conflicts}
              {report.skippedOtherOwner > 0 ? ` · Ignorés (autre compte) : ${report.skippedOtherOwner}` : ""}
            </Notice>
          )}
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn btn--sm" onClick={() => void sync()} disabled={busy}>
              Synchroniser mes projets
            </button>
            <button type="button" className="btn btn--sm" onClick={() => void signOut()} disabled={busy}>
              Se déconnecter
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="field">
            <label htmlFor="oneid-email">E-mail</label>
            <input id="oneid-email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="oneid-password">Mot de passe</label>
            <input id="oneid-password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn btn--sm" onClick={() => void signIn()} disabled={busy || !email || !password}>
              Se connecter
            </button>
            <button type="button" className="btn btn--sm" onClick={() => void signUp()} disabled={busy || !email || !password}>
              Créer un compte
            </button>
          </div>
          <p className="mut small" style={{ margin: 0 }}>
            Même compte que le site Arkanos. Un rôle sur Arkanos ne donne aucun rôle particulier ici.
          </p>
        </>
      )}
    </Panel>
  );
}
