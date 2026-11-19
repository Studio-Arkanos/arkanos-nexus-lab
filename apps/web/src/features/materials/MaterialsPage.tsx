import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge } from "@/components/ui";
import { useDict } from "@/i18n";
import { CrystalLatticeTab } from "./CrystalLatticeTab";
import { MaterialsCatalogTab } from "./MaterialsCatalogTab";
import "./materials.css";

export default function MaterialsPage() {
  const d = useDict();
  const m = d.materials;
  const [tab, setTab] = useState<"catalog" | "lattice">("catalog");
  const [presetMaterialId, setPresetMaterialId] = useState<string | null>(null);

  const handleExploreLattice = (materialId: string) => {
    setPresetMaterialId(materialId);
    setTab("lattice");
  };

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">{m.kicker}</div>
          <h1>{m.title}</h1>
          <p>{m.subtitle}</p>
        </div>
        <Badge tone="ok">{d.status.available}</Badge>
      </header>

      <div className="mat-tabs" role="tablist" aria-label={m.title}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "catalog"}
          className="mat-tab"
          onClick={() => setTab("catalog")}
        >
          <Icon name="book" size={17} /> {m.tabCatalog}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "lattice"}
          className="mat-tab"
          onClick={() => setTab("lattice")}
        >
          <Icon name="cube" size={17} /> {m.tabLattice}
        </button>
      </div>

      {tab === "catalog" ? (
        <MaterialsCatalogTab onExploreLattice={handleExploreLattice} />
      ) : (
        <CrystalLatticeTab presetMaterialId={presetMaterialId} />
      )}
    </div>
  );
}
