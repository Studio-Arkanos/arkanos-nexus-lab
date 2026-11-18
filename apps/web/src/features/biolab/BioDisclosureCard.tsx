import type { BioModelDisclosure } from "@nexus-lab/biolab-engine";
import { Badge } from "@/components/ui";
import { useDict } from "@/i18n";

/**
 * Fiche normalisée de transparence imposée sur chaque modèle BioLab (prompt maître §7.4).
 */
export function BioDisclosureCard({ disclosure }: { disclosure: BioModelDisclosure }) {
  const d = useDict();
  const t = d.biolab.disclosure;

  return (
    <div className="bio-disclosure small">
      <div className="row between" style={{ flexWrap: "wrap", gap: 6 }}>
        <span className="kicker" style={{ margin: 0 }}>{t.heading}</span>
        <Badge tone="vio">{disclosure.abstractionLevel}</Badge>
      </div>
      <div>
        <strong>{t.phenomenon} :</strong> {disclosure.phenomenon}
      </div>
      <div>
        <strong>{t.represented} :</strong> {disclosure.representedVariables.join(" · ")}
      </div>
      <div>
        <strong>{t.ignored} :</strong> {disclosure.ignoredVariables.join(" · ")}
      </div>
      <div>
        <strong>{t.dataUsed} :</strong> {disclosure.dataUsed}
      </div>
      <div>
        <strong>{t.limits} :</strong>
        <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
          {disclosure.validityLimits.map((lim) => (
            <li key={lim}>{lim}</li>
          ))}
        </ul>
      </div>
      <div className="mut">
        <strong>{t.illustrationVsPrediction} :</strong> {disclosure.illustrationVsPrediction}
      </div>
    </div>
  );
}
