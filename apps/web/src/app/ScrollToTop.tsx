import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { titleFor } from "./routeMeta";

/**
 * Défilement et focus à chaque changement de page.
 *
 * ## Le défaut corrigé
 *
 * L'implémentation précédente appelait `window.scrollTo(0, 0)` à chaque navigation. Deux
 * conséquences fâcheuses :
 *
 * 1. **Le bouton « Précédent » ramenait en haut de page.** Un utilisateur qui quitte une longue liste
 *    après avoir défilé, puis revient, perdait sa position. C'est le comportement le plus détesté
 *    d'une application web, et le corriger ne coûte rien.
 * 2. **Le focus restait sur le lien de navigation.** Au clavier, appuyer sur Entrée pour suivre un
 *    lien puis arriver sur la page suivante sans que le focus bouge oblige à re-tabuler depuis le
 *    menu. Un lecteur d'écran annonce alors un contenu dont le point de départ est faux.
 *
 * ## Ce qui est fait
 *
 * - Restauration du défilement en navigation arrière/avant (`POP`), remise à zéro sinon.
 * - Focus déplacé sur le conteneur `<main>` à chaque navigation, sans le faire défiler (le focus
 *   programme `preventScroll` évite d'annuler la restauration de position).
 * - Titre du document mis à jour : c'est ce qui rend les onglets utilisables et donne aux
 *   lecteurs d'écran un repère à chaque page.
 */
export function ScrollToTop() {
  const { pathname, key } = useLocation();
  const navType = useNavigationType();
  /** Positions mémorisées par clé d'historique — suffisant pour une session, sans stockage. */
  const positions = useRef(new Map<string, number>());

  // Sauvegarde de la position avant de quitter la page courante.
  useEffect(() => {
    const save = () => positions.current.set(key, window.scrollY);
    window.addEventListener("scroll", save, { passive: true });
    return () => {
      save();
      window.removeEventListener("scroll", save);
    };
  }, [key]);

  useEffect(() => {
    document.title = titleFor(pathname);
  }, [pathname]);

  useLayoutEffect(() => {
    // `useLayoutEffect` plutôt que `useEffect` : sans cela, l'utilisateur voit brièvement la page
    // nouvelle positionnée à l'ancienne hauteur, puis un saut. Le flash est court mais visible.
    if (navType === "POP") {
      const saved = positions.current.get(key);
      if (saved !== undefined) {
        window.scrollTo({ top: saved });
        return;
      }
    }
    window.scrollTo({ top: 0 });
  }, [pathname, key, navType]);

  useEffect(() => {
    // Le focus est posé après la peinture, une seule fois par navigation.
    const main = document.getElementById("main");
    if (!main) return;
    const active = document.activeElement;
    // On ne vole pas le focus si l'utilisateur est déjà dans un champ (recherche, formulaire) :
    // déplacer le focus pendant une saisie est plus déroutant que l'absence de repère.
    if (active instanceof HTMLElement && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable)) {
      return;
    }
    main.focus({ preventScroll: true });
  }, [pathname]);

  return null;
}
