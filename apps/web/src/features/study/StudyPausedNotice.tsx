/**
 * Écran affiché à la place des parcours guidés quand le mode Étude est **volontairement en pause**.
 *
 * Pourquoi un écran et pas une redirection silencieuse : si l'accès disparaît sans explication, un
 * utilisateur qui avait un lien direct conclut à une panne. Ici, il lit que la fonction existe
 * toujours, qu'elle fonctionne, et qu'elle a été mise en pause par décision — ce qui est la vérité.
 *
 * Aucun code des parcours n'est touché : `StudyPage` reste intact et réutilisable tel quel le jour
 * où le statut repasse en « available ».
 */
import { Link } from "react-router-dom";
import { Icon } from "@/components/Icon";
import { Panel } from "@/components/ui";
import { useDict } from "@/i18n";

export function StudyPausedNotice() {
  const d = useDict();
  const s = d.study.paused;

  return (
    <div className="stack">
      <div className="kicker">{d.nav.study}</div>
      <Panel title={s.title} className="stack">
        <p style={{ margin: 0 }}>{s.intro}</p>

        <div className="stack" style={{ gap: 6 }}>
          <div className="kicker">{s.whyTitle}</div>
          <p className="mut" style={{ margin: 0 }}>
            {s.why}
          </p>
        </div>

        <div className="stack" style={{ gap: 6 }}>
          <div className="kicker">{s.keepTitle}</div>
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
            <li>{s.keep1}</li>
            <li>{s.keep2}</li>
            <li>{s.keep3}</li>
            <li>{s.keep4}</li>
          </ul>
        </div>

        <div className="stack" style={{ gap: 6 }}>
          <div className="kicker">{s.whatTitle}</div>
          <p className="mut small" style={{ margin: 0 }}>
            {s.what}
          </p>
        </div>

        <div className="row" style={{ marginTop: 4 }}>
          <Link to="/" className="btn btn--primary">
            <Icon name="home" size={15} /> {s.backHome}
          </Link>
        </div>
      </Panel>
    </div>
  );
}

export default StudyPausedNotice;
