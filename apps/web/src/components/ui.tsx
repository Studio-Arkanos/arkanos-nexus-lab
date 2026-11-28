/**
 * Composants génériques (sans dépendance UI externe).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fmtDate, useDict } from "@/i18n";
import type { PropertyStatus, ScientificSource } from "@nexus-lab/domain";
import { formulaSegments } from "@/scientific/formula";
import { Icon, type IconName } from "./Icon";

/* ---------- Panneau ---------- */
export function Panel({
  title,
  action,
  notch,
  children,
  className = "",
}: {
  title?: ReactNode;
  action?: ReactNode;
  notch?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${notch ? "panel--notch" : ""} ${className}`}>
      {(title || action) && (
        <div className="panel__title">
          {title ? <h3>{title}</h3> : <span />}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/* ---------- Badge ---------- */
export function Badge({ tone = "", title, children }: { tone?: "" | "cy" | "am" | "ok" | "mg" | "vio"; title?: string; children: ReactNode }) {
  return (
    <span className={`badge ${tone ? `badge--${tone}` : ""}`} title={title}>
      {children}
    </span>
  );
}

/** Badge de statut de provenance — obligatoire sur toute valeur scientifique affichée. */
export function StatusBadge({ status }: { status: PropertyStatus }) {
  const d = useDict();
  const tone: Record<PropertyStatus, "cy" | "am" | "ok" | "mg" | "vio" | ""> = {
    measured: "ok",
    database: "cy",
    computed: "am",
    illustrative: "vio",
    unknown: "",
  };
  return (
    <Badge tone={tone[status]}>
      {d.provenance[status]}
    </Badge>
  );
}

/* ---------- Notice ---------- */
export function Notice({
  kind = "info",
  children,
}: {
  kind?: "info" | "warn" | "error" | "ok";
  children: ReactNode;
}) {
  const icon: Record<string, IconName> = { info: "info", warn: "warning", error: "warning", ok: "check" };
  return (
    <div className={`notice notice--${kind}`} role={kind === "error" ? "alert" : "note"}>
      <span className="notice__icon">
        <Icon name={icon[kind] ?? "info"} size={14} />
      </span>
      <div>{children}</div>
    </div>
  );
}

/* ---------- États ---------- */
export function EmptyState({ title, children, icon = "info" }: { title: string; children?: ReactNode; icon?: IconName }) {
  return (
    <div className="empty">
      <Icon name={icon} size={30} style={{ opacity: 0.5, marginBottom: 8 }} />
      <h3>{title}</h3>
      {children}
    </div>
  );
}

/**
 * Indicateur de chargement — **silencieux pendant 250 ms**.
 *
 * Un module chargé à la demande (tableau périodique, BioLab, atlas) répond souvent en moins de
 * 100 ms une fois le précache installé. Afficher un spinner immédiatement produit alors un
 * clignotement : l'utilisateur voit apparaître puis disparaître un élément qui ne lui apprend rien,
 * et perçoit l'application comme lente alors qu'elle est instantanée.
 *
 * En différant l'affichage, on distingue les deux situations : chargement imperceptible (rien ne
 * s'affiche, la page arrive directement) et chargement réel (le spinner apparaît, et il informe).
 *
 * Le délai est doublé d'un `prefers-reduced-motion` respecté : sous ce réglage, le spinner ne
 * tourne pas, il reste une barre fixe — une animation imposée peut déclencher un malaise.
 */
export function Loading({ label }: { label?: string }) {
  const d = useDict();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 250);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) {
    // Rien à afficher, mais la zone doit garder une hauteur stable pour éviter le saut de mise en
    // page quand le contenu arrive. `aria-busy` informe les lecteurs d'écran sans rien montrer.
    return <div className="loading-hold" role="status" aria-live="polite" aria-busy="true" />;
  }

  return (
    <div className="row loading-row" role="status" aria-live="polite">
      <div className="spinner" />
      <span className="mut">{label ?? d.status.loading}</span>
    </div>
  );
}

/* ---------- Formule chimique ---------- */
export function Formula({ value, className = "" }: { value: string | null | undefined; className?: string }) {
  const d = useDict();
  if (!value) return <span className="prop__value--na">{d.status.noData}</span>;
  return (
    <span className={`formula ${className}`} aria-label={value}>
      {formulaSegments(value).map((s, i) =>
        s.kind === "sub" ? <sub key={i}>{s.text}</sub> : s.kind === "sup" ? <sup key={i}>{s.text}</sup> : <span key={i}>{s.text}</span>,
      )}
    </span>
  );
}

/* ---------- Ligne de propriété ---------- */
export function Prop({
  label,
  value,
  unit,
  status,
  note,
  mono = true,
}: {
  label: ReactNode;
  value: ReactNode | null | undefined;
  unit?: string;
  status?: PropertyStatus;
  note?: ReactNode;
  mono?: boolean;
}) {
  const d = useDict();
  const isNa = value === null || value === undefined || value === "";
  return (
    <div className="prop">
      <div className="prop__label">{label}</div>
      <div className={isNa ? "prop__value prop__value--na" : mono ? "prop__value" : "prop__value"} style={mono ? undefined : { fontFamily: "var(--fb)" }}>
        {isNa ? d.status.noData : value}
        {!isNa && unit ? <span className="prop__unit">{unit}</span> : null}
        {note ? (
          <div className="mut small" style={{ fontFamily: "var(--fb)", marginTop: 2 }}>
            {note}
          </div>
        ) : null}
      </div>
      <div>{status && !isNa ? <StatusBadge status={status} /> : status ? <StatusBadge status="unknown" /> : null}</div>
    </div>
  );
}

/* ---------- Sources ---------- */
export function SourceList({ sources }: { sources: ScientificSource[] }) {
  const d = useDict();
  return (
    <ul style={{ margin: 0, paddingLeft: 18 }} className="small">
      {sources.map((s) => (
        <li key={s.id} style={{ marginBottom: 6 }}>
          <strong>{s.provider}</strong>
          {s.recordId ? <> — {s.recordId}</> : null}
          {s.title ? <> · {s.title}</> : null}
          {s.url ? (
            <>
              {" "}
              ·{" "}
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {d.actions.open} <Icon name="external" size={12} />
              </a>
            </>
          ) : null}
          <div className="mut">
            {d.provenance.retrievedAt} {fmtDate(s.retrievedAt)}
            {s.license ? <> · {d.provenance.license} : {s.license}</> : null}
          </div>
          {s.notes ? <div className="mut">{s.notes}</div> : null}
        </li>
      ))}
    </ul>
  );
}

/* ---------- Champ de recherche ---------- */
export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  label: string;
  autoFocus?: boolean;
}) {
  const d = useDict();
  return (
    <div style={{ position: "relative", flex: 1, minWidth: 220 }}>
      <label className="sr-only" htmlFor="search-input">
        {label}
      </label>
      <Icon name="search" size={18} style={{ position: "absolute", left: 12, top: 13, color: "var(--mut)" }} />
      <input
        id="search-input"
        className="input"
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{ paddingLeft: 38, paddingRight: value ? 40 : 12 }}
        autoFocus={autoFocus}
        autoComplete="off"
        spellCheck={false}
      />
      {value ? (
        <button
          type="button"
          className="btn btn--ghost btn--icon"
          onClick={() => onChange("")}
          aria-label={d.actions.clear}
          style={{ position: "absolute", right: 0, top: 0, minHeight: 44 }}
        >
          <Icon name="x" size={16} />
        </button>
      ) : null}
    </div>
  );
}

/* ---------- Boîte de dialogue de confirmation ---------- */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const d = useDict();
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="dialog-backdrop" onClick={onCancel}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-title" onClick={(e) => e.stopPropagation()}>
        <h3 id="dlg-title" style={{ marginBottom: 10 }}>
          {title}
        </h3>
        <div style={{ marginBottom: 16 }}>{message}</div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn" onClick={onCancel} ref={ref}>
            {d.actions.cancel}
          </button>
          <button type="button" className={`btn ${danger ? "btn--danger" : "btn--primary"}`} onClick={onConfirm}>
            {confirmLabel ?? d.actions.confirm}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Toasts ---------- */
interface Toast {
  id: number;
  text: string;
  kind: "info" | "ok" | "error";
}
const ToastCtx = createContext<{ push: (text: string, kind?: Toast["kind"]) => void }>({ push: () => undefined });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: Toast["kind"] = "info") => {
    const id = Date.now() + Math.random();
    setItems((l) => [...l, { id, text, kind }]);
    window.setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), kind === "error" ? 6000 : 3200);
  }, []);
  const value = useMemo(() => ({ push }), [push]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="toast-host" aria-live="polite" aria-atomic="false">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.kind !== "info" ? `toast--${t.kind}` : ""}`}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export function useToast() {
  return useContext(ToastCtx);
}

/* ---------- Copie dans le presse-papiers ---------- */
export function CopyButton({ text, label }: { text: string; label?: string }) {
  const d = useDict();
  const toast = useToast();
  const canCopy = typeof navigator !== "undefined" && Boolean(navigator.clipboard);
  if (!canCopy) return null;
  return (
    <button
      type="button"
      className="btn btn--ghost btn--sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          toast.push(`${d.actions.copied} : ${label ?? ""}`.trim(), "ok");
        } catch {
          toast.push(d.status.error, "error");
        }
      }}
      aria-label={`${d.actions.copy} ${label ?? ""}`}
    >
      <Icon name="copy" size={15} />
    </button>
  );
}

/* ---------- Téléchargement de fichier texte ---------- */
export function downloadText(filename: string, content: string, mime = "application/json") {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
