import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Notice } from "@/components/ui";
import { useDict } from "@/i18n";
import { BioAtlasTab } from "./BioAtlasTab";
import { BioSimulationsTab } from "./BioSimulationsTab";
import "./biolab.css";

export default function BioLabPage() {
  const d = useDict();
  const b = d.biolab;
  const [tab, setTab] = useState<"atlas" | "simulations">("atlas");

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">{b.kicker}</div>
          <h1>{b.title}</h1>
          <p>{b.subtitle}</p>
        </div>
        <Badge tone="ok">{d.status.available}</Badge>
      </header>

      <div style={{ marginBottom: 14 }}>
        <Notice kind="warn">{b.safetyBanner}</Notice>
      </div>

      <div className="bio-tabs" role="tablist" aria-label={b.title}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "atlas"}
          className="bio-tab"
          onClick={() => setTab("atlas")}
        >
          <Icon name="dna" size={17} /> {b.tabAtlas}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "simulations"}
          className="bio-tab"
          onClick={() => setTab("simulations")}
        >
          <Icon name="flask" size={17} /> {b.tabSimulations}
        </button>
      </div>

      {tab === "atlas" ? <BioAtlasTab /> : <BioSimulationsTab />}
    </div>
  );
}
