import { useState } from "react";
import type { CalculationMetadata } from "@nexus-lab/simulation-contracts";
import { usePreferences } from "@/app/PreferencesContext";
import { useDict } from "@/i18n";
import { Badge } from "./ui";

/**
 * Bloc « méthode et limites » accompagnant tout résultat de calcul
 * (cahier des charges §0.2 et §6.1) : moteur, version, niveau, méthode,
 * hypothèses, limites, avertissements, empreinte d'entrée, durée.
 *
 * **Mode Étude (0.13)** : ce bloc est le principal réservoir de jargon de l'application
 * (« nexus-mass 1.1.0 », « L1 », « sha256 »). En mode Étude il est **replié par défaut, en une ligne,
 * et reformulé** : on garde ce qui aide à comprendre (les limites, les avertissements) et on masque
 * ce qui n'a de sens que pour un développeur (empreinte, durée d'exécution, identifiant de moteur).
 * Rien n'est supprimé du document pour autant : la traçabilité complète reste accessible d'un clic,
 * parce qu'elle est une exigence du cahier des charges, pas un ornement.
 */
export function CalculationMeta({ meta, defaultOpen = false }: { meta: CalculationMetadata; defaultOpen?: boolean }) {
  const d = useDict();
  const { prefs } = usePreferences();
  const [open, setOpen] = useState(defaultOpen);
  const study = prefs.studyMode;
  const t = d.calculation;
  return (
    <div className="calc-meta">
      {meta.warnings.length > 0 && (
        <ul className="calc-meta__warnings small" aria-label={t.warnings}>
          {meta.warnings.map((w) => (
            <li key={w}>⚠ {w}</li>
          ))}
        </ul>
      )}
      <button type="button" className="btn btn--sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? t.hide : study ? t.showStudy : t.show}
      </button>
      {open && (
        <dl className="calc-meta__list small">
          {/* En mode Étude, le nom du moteur et son niveau de modèle ne veulent rien dire pour
              l'utilisateur : on affiche ce qu'il fait, pas comment il s'appelle. */}
          {study ? (
            <>
              <dt>{t.simpleMethod}</dt>
              <dd>{meta.method}</dd>
            </>
          ) : (
            <>
              <dt>{t.engine}</dt>
              <dd className="mono">
                {meta.engine} v{meta.engineVersion} <Badge tone="cy">{meta.modelLevel}</Badge>{" "}
                {d.levels[meta.modelLevel]}
              </dd>
              <dt>{t.method}</dt>
              <dd>{meta.method}</dd>
              <dt>{t.units}</dt>
              <dd className="mono">
                {Object.entries(meta.units)
                  .map(([k, v]) => `${k} : ${v}`)
                  .join(" · ") || "—"}
              </dd>
            </>
          )}
          <dt>{t.assumptions}</dt>
          <dd>
            <ul>
              {meta.assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </dd>
          <dt>{t.limitations}</dt>
          <dd>
            <ul>
              {meta.limitations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </dd>
          {!study && (
            <>
              <dt>{t.trace}</dt>
              <dd className="mono" style={{ wordBreak: "break-all" }}>
                {t.status} {meta.status} · {meta.durationMs} ms · {meta.createdAt}
                <br />
                sha256 {meta.inputHash}
              </dd>
            </>
          )}
        </dl>
      )}
    </div>
  );
}
