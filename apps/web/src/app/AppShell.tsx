import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Icon, type IconName } from "@/components/Icon";
import { useDict } from "@/i18n";
import { useOnline } from "@/services/network";
import { PwaUpdateBanner } from "./pwa";
import { useModules } from "./useModules";
import { prefetchRoute } from "./routePrefetch";
import { APP_VERSION } from "./version";
import "./shell.css";

interface NavItem {
  to: string;
  key: keyof ReturnType<typeof useDict>["nav"];
  icon: IconName;
  available: boolean;
  primary?: boolean; // affiché dans la barre inférieure mobile
}

export const NAV_ITEMS: NavItem[] = [
  { to: "/", key: "home", icon: "home", available: true, primary: true },
  { to: "/elements", key: "elements", icon: "atom", available: true, primary: true },
  { to: "/molecules", key: "molecules", icon: "molecule", available: true, primary: true },
  { to: "/simulations", key: "simulations", icon: "flask", available: true },
  { to: "/labo", key: "lab", icon: "beaker", available: true },
  { to: "/materiaux", key: "materials", icon: "cube", available: true },
  { to: "/biolab", key: "biolab", icon: "dna", available: true },
  { to: "/physique", key: "physics", icon: "ruler", available: true },
  // Mode Étude volontairement en pause (voir MODULES.status = "paused") : l'entrée reste déclarée
  // pour que la navigation et l'accueil sachent qu'elle existe, mais `available: false` retire
  // l'accès. Aucune autre ligne n'est à modifier pour réactiver.
  { to: "/etude", key: "study", icon: "book", available: false },
  { to: "/bibliotheque", key: "library", icon: "book", available: true, primary: true },
  { to: "/assistant", key: "assistant", icon: "bot", available: true },
  { to: "/parametres", key: "settings", icon: "settings", available: true },
];

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="nx-lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#35e0ff" />
          <stop offset="1" stopColor="#ffb454" />
        </linearGradient>
      </defs>
      <path d="M32 3 L58 17 V47 L32 61 L6 47 V17 Z" fill="none" stroke="url(#nx-lg)" strokeWidth="3" />
      <ellipse cx="32" cy="32" rx="17" ry="7" fill="none" stroke="#35e0ff" strokeWidth="2.2" transform="rotate(-30 32 32)" />
      <ellipse cx="32" cy="32" rx="17" ry="7" fill="none" stroke="#35e0ff" strokeWidth="2.2" transform="rotate(30 32 32)" />
      <circle cx="32" cy="32" r="3.2" fill="#ffb454" />
    </svg>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const d = useDict();
  const online = useOnline();
  const { modules } = useModules();

  /**
   * Libellé de statut d'une entrée de navigation, **dérivé du registre des modules** et non de la
   * seule déclaration de navigation.
   *
   * Sans cela, le menu affichait « Bientôt » pour un module en pause, alors que la page d'accueil
   * affichait « En pause » pour le même module. Deux mots différents pour le même état, sur le même
   * écran : l'utilisateur en conclut que l'application ne sait pas où elle en est. Ici, un seul
   * statut fait foi — celui que la résolution à l'exécution a calculé.
   */
  const statusLabel = (to: string, available: boolean): { text: string; paused: boolean } => {
    const resolved = modules.find((m) => m.manifest.route === to)?.status;
    if (resolved === "paused") return { text: d.home.moduleStatusShort.paused, paused: true };
    if (available) return { text: "", paused: false };
    return { text: d.home.moduleStatusShort.planned, paused: false };
  };
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("nexus.nav.collapsed") === "1");
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const moreButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  /**
   * Feuille « Plus » (mobile) : comportement de dialogue.
   *
   * Trois choses que l'implémentation précédente ne faisait pas, et qui rendaient la feuille
   * inutilisable au clavier :
   *  1. **Échap ne fermait rien.** Le seul moyen de sortir était de toucher le fond.
   *  2. **Le focus restait derrière la feuille.** Tabuler depuis le bouton « Plus » continuait de
   *     parcourir la page masquée, invisible, sans qu'aucun élément ne réponde visiblement.
   *  3. **La fermeture ne rendait pas le focus.** Après fermeture, le focus repartait du document :
   *     au clavier, il fallait re-tabuler depuis le début pour revenir au menu.
   */
  useEffect(() => {
    if (!moreOpen) return;
    const sheet = sheetRef.current;
    const first = sheet?.querySelector<HTMLElement>("a, button");
    first?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMoreOpen(false);
        moreButtonRef.current?.focus();
        return;
      }
      if (e.key !== "Tab" || !sheet) return;
      const focusables = Array.from(sheet.querySelectorAll<HTMLElement>("a, button")).filter(
        (el) => !el.hasAttribute("disabled"),
      );
      if (focusables.length === 0) return;
      const firstEl = focusables[0]!;
      const lastEl = focusables[focusables.length - 1]!;
      // Piège de focus : Tab sur le dernier ramène au premier, Maj+Tab sur le premier va au dernier.
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [moreOpen]);

  useEffect(() => {
    localStorage.setItem("nexus.nav.collapsed", collapsed ? "1" : "0");
  }, [collapsed]);

  const primary = NAV_ITEMS.filter((n) => n.primary);
  const secondary = NAV_ITEMS.filter((n) => !n.primary);

  return (
    <div className={`shell ${collapsed ? "shell--collapsed" : ""}`}>
      <a href="#main" className="skip-link">
        {d.nav.skip}
      </a>

      {/* Barre latérale (grand écran) */}
      <aside className="sidebar" aria-label={d.nav.mainNav}>
        <div className="sidebar__brand">
          <Logo />
          {!collapsed && (
            <div>
              <div className="sidebar__name">{d.app.name}</div>
              <div className="sidebar__eco">{d.app.ecosystem}</div>
            </div>
          )}
        </div>
        <nav className="sidebar__nav">
          {NAV_ITEMS.map((item) => {
            const status = statusLabel(item.to, item.available);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) => `navlink ${isActive ? "navlink--active" : ""}`}
                title={collapsed ? `${d.nav[item.key]}${status.text ? ` — ${status.text}` : ""}` : undefined}
                onPointerEnter={() => prefetchRoute(item.to)}
                onFocus={() => prefetchRoute(item.to)}
              >
                <Icon name={item.icon} size={20} />
                {!collapsed && <span className="navlink__label">{d.nav[item.key]}</span>}
                {!collapsed && status.text && (
                  // Une entrée non disponible reste cliquable : la page explique pourquoi. Un lien
                  // désactivé laisserait l'utilisateur devant un menu qui ne répond pas.
                  <span className={`navlink__soon ${status.paused ? "navlink__soon--paused" : ""}`} title={d.nav.unavailableHint}>
                    {status.text}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
        <div className="sidebar__foot">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? d.nav.expand : d.nav.collapse}
            aria-expanded={!collapsed}
          >
            <Icon name={collapsed ? "chevron-right" : "chevron-left"} size={18} />
            {!collapsed && <span>{d.nav.collapse}</span>}
          </button>
          {!collapsed && (
            <div className="mono mut small" style={{ padding: "6px 10px" }}>
              v{APP_VERSION}
            </div>
          )}
        </div>
      </aside>

      {/* Zone principale */}
      <div className="main-col">
        <header className="topbar">
          <a href="/index.html" className="topbar__back" title={d.nav.backToSiteHint}>
            {d.nav.backToSite}
          </a>
          <div className="topbar__brand">
            <Logo size={24} />
            <span className="topbar__name">{d.app.name}</span>
          </div>
          <div className="topbar__meta">
            <span className="mono mut small">v{APP_VERSION}</span>
            <span className={`conn ${online ? "conn--on" : "conn--off"}`} title={online ? d.status.online : d.status.offlineHint}>
              <Icon name={online ? "wifi" : "wifi-off"} size={15} />
              <span>{online ? d.status.online : d.status.offline}</span>
            </span>
          </div>
        </header>
        <PwaUpdateBanner />
        <main id="main" className="content" tabIndex={-1}>
          {children}
        </main>
      </div>

      {/* Barre inférieure (mobile) */}
      <nav className="bottombar" aria-label={d.nav.mainNav}>
        {primary.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) => `tab ${isActive ? "tab--active" : ""}`}
            onPointerEnter={() => prefetchRoute(item.to)}
            onFocus={() => prefetchRoute(item.to)}
            onTouchStart={() => prefetchRoute(item.to)}
          >
            <Icon name={item.icon} size={21} />
            <span>{d.nav[item.key]}</span>
          </NavLink>
        ))}
        <button
          ref={moreButtonRef}
          type="button"
          className={`tab ${moreOpen || secondary.some((s) => location.pathname.startsWith(s.to)) ? "tab--active" : ""}`}
          onClick={() => setMoreOpen((o) => !o)}
          aria-expanded={moreOpen}
          aria-controls="more-sheet"
          aria-label={moreOpen ? d.nav.closeMenu : d.nav.more}
        >
          <Icon name="more" size={21} />
          <span>{d.nav.more}</span>
        </button>
      </nav>
      {moreOpen && (
        <div className="sheet-backdrop" onClick={() => setMoreOpen(false)}>
          <div
            id="more-sheet"
            ref={sheetRef}
            className="sheet"
            role="menu"
            aria-label={d.nav.mainNav}
            onClick={(e) => e.stopPropagation()}
          >
            {secondary.map((item) => {
              const status = statusLabel(item.to, item.available);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `navlink ${isActive ? "navlink--active" : ""}`}
                  role="menuitem"
                  onPointerEnter={() => prefetchRoute(item.to)}
                  onFocus={() => prefetchRoute(item.to)}
                >
                  <Icon name={item.icon} size={20} />
                  <span className="navlink__label">{d.nav[item.key]}</span>
                  {status.text && (
                    <span className={`navlink__soon ${status.paused ? "navlink__soon--paused" : ""}`} title={d.nav.unavailableHint}>
                      {status.text}
                    </span>
                  )}
                </NavLink>
              );
            })}
            <div className="mono mut small" style={{ padding: "8px 12px" }}>
              {d.app.name} v{APP_VERSION} — {d.app.ecosystem}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
