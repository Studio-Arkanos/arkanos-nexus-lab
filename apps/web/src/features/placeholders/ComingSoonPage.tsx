import { Link } from "react-router-dom";
import { Badge, Notice, Panel } from "@/components/ui";
import { useDict } from "@/i18n";

type ModuleKey = "simulations" | "materials" | "biolab" | "assistant";

/**
 * Page « À venir » : aucun bouton factice, aucune donnée simulée.
 * Décrit honnêtement ce qui est prévu et renvoie vers les modules opérationnels.
 */
export default function ComingSoonPage({ module }: { module: ModuleKey }) {
  const d = useDict();
  const m = d.placeholders[module];
  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">{m.phase}</div>
          <h1>{m.title}</h1>
          <p>{m.lead}</p>
        </div>
        <Badge tone="am">{d.status.unavailable}</Badge>
      </header>
      <Notice kind="warn">{d.placeholders.disclaimer}</Notice>
      <div style={{ marginTop: 14 }}>
        <Panel title={`${d.status.comingSoon} — ${m.phase}`}>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {m.planned.map((p) => (
              <li key={p} style={{ marginBottom: 6 }}>
                {p}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <div className="row" style={{ marginTop: 14 }}>
        <Link to="/elements" className="btn">
          {d.nav.elements}
        </Link>
        <Link to="/molecules" className="btn">
          {d.nav.molecules}
        </Link>
        <Link to="/projets" className="btn">
          {d.projects.title}
        </Link>
      </div>
    </div>
  );
}
