import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge } from "@/components/ui";
import { useDict } from "@/i18n";
import { PhysicsMechanicsTab } from "./PhysicsMechanicsTab";
import { PhysicsUnitsTab } from "./PhysicsUnitsTab";
import "./physics.css";

export default function PhysicsPage() {
  const d = useDict();
  const p = d.physics;
  const [tab, setTab] = useState<"mechanics" | "units">("mechanics");

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">{p.kicker}</div>
          <h1>{p.title}</h1>
          <p>{p.subtitle}</p>
        </div>
        <Badge tone="ok">{d.status.available}</Badge>
      </header>

      <div className="phy-tabs" role="tablist" aria-label={p.title}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "mechanics"}
          className="phy-tab"
          onClick={() => setTab("mechanics")}
        >
          <Icon name="flask" size={17} /> {p.tabMechanics}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "units"}
          className="phy-tab"
          onClick={() => setTab("units")}
        >
          <Icon name="ruler" size={17} /> {p.tabUnits}
        </button>
      </div>

      {tab === "mechanics" ? <PhysicsMechanicsTab /> : <PhysicsUnitsTab />}
    </div>
  );
}
