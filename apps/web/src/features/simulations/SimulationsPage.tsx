import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge } from "@/components/ui";
import { useDict } from "@/i18n";
import { ReactionEngineTab } from "./ReactionEngineTab";
import { VirtualLabTab } from "./VirtualLabTab";
import "./simulations.css";

export default function SimulationsPage() {
  const d = useDict();
  const s = d.simulations;
  const [tab, setTab] = useState<"reactions" | "virtual-lab">("reactions");

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">{s.kicker}</div>
          <h1>{s.title}</h1>
          <p>{s.subtitle}</p>
        </div>
        <Badge tone="ok">{d.status.available}</Badge>
      </header>

      <div className="sim-tabs" role="tablist" aria-label={s.title}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "reactions"}
          className="sim-tab"
          onClick={() => setTab("reactions")}
        >
          <Icon name="flask" size={17} /> {s.tabReactions}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "virtual-lab"}
          className="sim-tab"
          onClick={() => setTab("virtual-lab")}
        >
          <Icon name="ruler" size={17} /> {s.tabVirtualLab}
        </button>
      </div>

      {tab === "reactions" ? <ReactionEngineTab /> : <VirtualLabTab />}
    </div>
  );
}
