import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Icon, type IconName } from "@/components/Icon";
import { useDict } from "@/i18n";
import { useOnline } from "@/services/network";
import { PwaUpdateBanner } from "./pwa";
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
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("nexus.nav.collapsed") === "1");
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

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
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) => `navlink ${isActive ? "navlink--active" : ""}`}
              title={collapsed ? d.nav[item.key] : undefined}
            >
              <Icon name={item.icon} size={20} />
              {!collapsed && <span className="navlink__label">{d.nav[item.key]}</span>}
              {!collapsed && !item.available && <span className="navlink__soon">{d.status.comingSoon}</span>}
            </NavLink>
          ))}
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
          <NavLink key={item.to} to={item.to} end={item.to === "/"} className={({ isActive }) => `tab ${isActive ? "tab--active" : ""}`}>
            <Icon name={item.icon} size={21} />
            <span>{d.nav[item.key]}</span>
          </NavLink>
        ))}
        <button
          type="button"
          className={`tab ${moreOpen || secondary.some((s) => location.pathname.startsWith(s.to)) ? "tab--active" : ""}`}
          onClick={() => setMoreOpen((o) => !o)}
          aria-expanded={moreOpen}
          aria-controls="more-sheet"
        >
          <Icon name="more" size={21} />
          <span>{d.nav.more}</span>
        </button>
      </nav>
      {moreOpen && (
        <div className="sheet-backdrop" onClick={() => setMoreOpen(false)}>
          <div id="more-sheet" className="sheet" role="menu" onClick={(e) => e.stopPropagation()}>
            {secondary.map((item) => (
              <NavLink key={item.to} to={item.to} className={({ isActive }) => `navlink ${isActive ? "navlink--active" : ""}`} role="menuitem">
                <Icon name={item.icon} size={20} />
                <span className="navlink__label">{d.nav[item.key]}</span>
                {!item.available && <span className="navlink__soon">{d.status.comingSoon}</span>}
              </NavLink>
            ))}
            <div className="mono mut small" style={{ padding: "8px 12px" }}>
              {d.app.name} v{APP_VERSION} — {d.app.ecosystem}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
