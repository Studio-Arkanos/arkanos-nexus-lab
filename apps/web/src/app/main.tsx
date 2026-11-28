import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
/* Polices de la charte, embarquées et **sous-ensemblées au latin**.
 *
 * Les imports génériques `@fontsource/<police>/400.css` sont tentants, mais chaque fichier
 * déclare trois
 * sous-ensembles — devanagari, latin-ext, latin — et le plugin de build les copie tous les trois
 * dans le bundle : **227 Kio de devanagari**
 * pour une application entièrement francophone, soit 67 % du poids des polices.
 *
 * On importe donc les fichiers `latin-*.css` explicitement. Mesure du build : 335 Kio → 71 Kio.
 * Les accents français (é, è, ç, œ) et les guillemets sont dans la plage `latin`, vérifié glyphe
 * par glyphe ; seuls les exposants (₂), absents des sources Google, basculent sur la police système.
 *
 * Les poids sont réduits à ceux **réellement demandés** par les feuilles de style, mesurés et non
 * supposés : Orbitron 500/700 (titres), Rajdhani **600** (19 sélecteurs : boutons, libellés, titres)
 * et 700 (9 sélecteurs + 109 balises <strong>). Rajdhani 400 et 500 ne sont utilisés nulle part ;
 * les charger produirait du poids mort. Charger 600 sans 700 donnerait un faux-gras sur les <strong>. */
import "@fontsource/orbitron/latin-500.css";
import "@fontsource/orbitron/latin-700.css";
import "@fontsource/rajdhani/latin-600.css";
import "@fontsource/rajdhani/latin-700.css";
import "@fontsource/share-tech-mono/latin-400.css";
import "@/styles/tokens.css";
import "@/styles/base.css";
import App from "./App";

const el = document.getElementById("root");
if (!el) throw new Error("Élément racine #root introuvable.");
createRoot(el).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
