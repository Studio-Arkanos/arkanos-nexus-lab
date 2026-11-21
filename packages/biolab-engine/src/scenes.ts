/**
 * Schémas détaillés BioLab — construction déterministe des scènes (`bio-scene-v2`).
 *
 * Chaque fonction reçoit **les grandeurs déjà calculées** par le moteur et renvoie une suite finie
 * de trames SVG (primitives + annotations). Aucun aléatoire, aucune horloge, aucune lecture réseau :
 * la même entrée produit exactement la même scène, ce qui la rend testable.
 *
 * Mise en page commune (canvas 460 × 280) :
 *   - cadre          : (6, 6) → (454, 274)
 *   - bandeau haut   : baseline y = 26 (titre à gauche, valeurs à droite)
 *   - zone de dessin : y = 42 … 228
 *   - bandeau bas    : baseline y = 258 (légende, mesurée pour ne jamais se chevaucher)
 *
 * Toutes les coordonnées sont bornées à la zone de dessin : aucun texte ni tracé ne dépasse du cadre,
 * ce qui est vérifié par le test d'audit de mise en page.
 *
 * Cadre : schémas pédagogiques (L0/L1). Ils ne représentent ni une cellule réelle, ni un protocole,
 * ni un résultat clinique ou expérimental.
 */
import type { BioScene, BioSceneFrame, BioScenePrimitive } from "./types";

export const BIO_SCENE_MODEL_VERSION = "bio-scene-v2";

const W = 460;
const H = 280;
const MUT = "#9fb3d1";
const DIM = "#7f95b5";

const r1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
/** Largeur approchée d'un texte (police sans-serif, 0,56 em par caractère). */
const tw = (label: string, size = 9.5) => label.length * size * 0.56;

/** Palette commune aux schémas (cohérente avec la charte ARKANOS). */
export const SCENE_COLORS = {
  membrane: "#35e0ff",
  cytosol: "#123048",
  nucleus: "#9b7bff",
  enzyme: "#4de39c",
  substrate: "#ffb454",
  inhibitor: "#ff5d6c",
  dna: "#58b7ff",
  rna: "#ffb454",
  protein: "#4de39c",
  energy: "#ffd166",
  water: "#7fd4ff",
  co2: "#9fb3d1",
  oxygen: "#ff9f6e",
  glucose: "#ffd166",
  calm: "#4de39c",
  alert: "#ffb454",
  danger: "#ff5d6c",
  ink: "#eef6ff",
  grid: "#22314b",
} as const;

function txt(
  text: string,
  x: number,
  y: number,
  color: string = SCENE_COLORS.ink,
  size = 11,
  anchor: "start" | "middle" | "end" = "middle",
): BioScenePrimitive {
  return { kind: "text", text, x, y, color, size, anchor };
}

function arrow(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 2,
  opacity = 1,
): BioScenePrimitive {
  return { kind: "arrow", x1, y1, x2, y2, color, width, opacity };
}

function rect(
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  opts: { fill?: string; width?: number; rx?: number; dash?: boolean; opacity?: number } = {},
): BioScenePrimitive {
  return {
    kind: "rect",
    x,
    y,
    w,
    h,
    rx: opts.rx ?? 8,
    color,
    fill: opts.fill ?? "none",
    width: opts.width ?? 1.6,
    dash: opts.dash,
    opacity: opts.opacity,
  };
}

function circle(cx: number, cy: number, r: number, color: string, fill?: string, opacity?: number): BioScenePrimitive {
  return { kind: "circle", cx, cy, r, color, fill: fill ?? color, opacity };
}

/**
 * Bandeau de légende : largeurs mesurées, entrées écartées si elles ne tiennent pas.
 * Ainsi aucun libellé ne peut chevaucher le précédent, quelle que soit la longueur des textes.
 */
function legendBar(entries: Array<{ label: string; color: string }>, size = 9.5): BioScenePrimitive[] {
  const out: BioScenePrimitive[] = [
    {
      kind: "rect",
      x: 8,
      y: H - 40,
      w: W - 16,
      h: 26,
      rx: 7,
      color: SCENE_COLORS.grid,
      fill: "#0d1b2c",
      opacity: 0.94,
      width: 1,
    },
  ];
  const limit = W - 24;
  let x = 18;
  const baseY = H - 40 + 17;
  for (const e of entries) {
    const width = 12 + tw(e.label, size);
    if (x + width > limit) break;
    out.push(circle(x + 4, baseY - 4, 4, e.color, e.color));
    out.push(txt(e.label, x + 12, baseY, MUT, size, "start"));
    x += width + 16;
  }
  return out;
}

/** Cadre + bandeau haut + bandeau de légende : socle identique de toutes les trames. */
function frameBase(title: string, right: string, legend: Array<{ label: string; color: string }>): BioScenePrimitive[] {
  return [
    rect(6, 6, W - 12, H - 12, SCENE_COLORS.grid, { fill: "#0a1424", rx: 10, width: 1 }),
    txt(title, 20, 26, SCENE_COLORS.ink, 11, "start"),
    txt(right, W - 20, 26, MUT, 9.5, "end"),
    ...legendBar(legend),
  ];
}

/** Écarte les trames strictement identiques (animation « plate » interdite). */
function dedupe(frames: BioSceneFrame[]): BioSceneFrame[] {
  const seen = new Set<string>();
  const out: BioSceneFrame[] = [];
  for (const f of frames) {
    const key = JSON.stringify(f.primitives);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...f, index: out.length, t: out.length });
  }
  return out;
}

function scene(args: {
  kind: string;
  titleFr: string;
  captionFr: string;
  frames: BioSceneFrame[];
  legendFr: string[];
  limitationsFr: string[];
}): BioScene {
  return {
    modelVersion: BIO_SCENE_MODEL_VERSION,
    kind: args.kind,
    titleFr: args.titleFr,
    captionFr: args.captionFr,
    width: W,
    height: H,
    frames: dedupe(args.frames),
    legendFr: args.legendFr,
    limitationsFr: args.limitationsFr,
  };
}

/* ------------------------------------------------------------------ */
/* 1. Cinétique enzymatique — site actif et inhibition compétitive     */
/* ------------------------------------------------------------------ */

export function enzymeScene(args: {
  vMax: number;
  km: number;
  kmApp: number;
  inhibitorRatio: number;
  substrateAtMax: number;
  v0: number;
}): BioScene {
  const substrates = clamp(Math.round((args.substrateAtMax / Math.max(args.km, 0.1)) * 1.5), 2, 7);
  const inhibitors = clamp(Math.round(args.inhibitorRatio * 2), 0, 5);
  const legend = [
    { label: "substrat", color: SCENE_COLORS.substrate },
    ...(inhibitors > 0 ? [{ label: "inhibiteur compétitif", color: SCENE_COLORS.inhibitor }] : []),
    { label: "produit", color: SCENE_COLORS.ink },
  ];

  const enzymeShape: BioScenePrimitive[] = [
    {
      kind: "path",
      points: "M78 212 L78 118 Q78 76 124 76 L196 76 Q226 76 226 106 L226 132 Q226 152 206 152 L150 152 Q132 152 132 170 L132 212 Z",
      color: SCENE_COLORS.enzyme,
      fill: "rgba(77,227,156,0.14)",
      width: 2.4,
    },
    {
      kind: "path",
      points: "M226 106 L266 106 Q290 106 290 130 L290 148 Q290 170 266 170 L226 170",
      color: SCENE_COLORS.enzyme,
      width: 2.2,
      dash: true,
    },
    txt("enzyme (forme schématique)", 150, 236, SCENE_COLORS.enzyme, 9.5, "middle"),
    txt("site actif", 250, 236, MUT, 9, "start"),
  ];

  const head = (label: string) => frameBase(label, `v₀ = ${r1(args.v0)} µmol·L⁻¹·s⁻¹`, legend);

  const scatter = (count: number, seed: number): BioScenePrimitive[] =>
    Array.from({ length: count }, (_, i) =>
      circle(
        314 + ((i * 37 + seed * 11) % 116),
        62 + ((i * 31 + seed * 7) % 138),
        i % 3 === 0 ? 10 : 8,
        SCENE_COLORS.substrate,
        "rgba(255,180,84,0.8)",
      ),
    );

  const diamond = (cx: number, cy: number, r: number, fill: string): BioScenePrimitive => ({
    kind: "polygon",
    points: `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`,
    color: SCENE_COLORS.inhibitor,
    fill,
  });

  const frames: BioSceneFrame[] = [
    {
      index: 0,
      t: 0,
      captionFr:
        "1. Rencontre : le substrat diffuse vers l'enzyme ; un inhibiteur compétitif vise le même site actif.",
      primitives: [...head("1. Rencontre · diffusion"), ...enzymeShape, ...scatter(substrates, 1),
        ...Array.from({ length: inhibitors }, (_, i) => diamond(320 + i * 24, 76 + (i % 2) * 22, 9, "rgba(255,93,108,0.85)"))],
      annotations: [
        {
          label: "[S] et [I]",
          detail: "Les deux espèces diffusent librement ; aucune vitesse d'agitation n'est simulée.",
          x: 372,
          y: 212,
          color: SCENE_COLORS.substrate,
          order: 1,
        },
      ],
    },
    {
      index: 1,
      t: 1,
      captionFr: "2. Reconnaissance : le substrat s'emboîte dans le site actif (complémentarité de forme symbolique).",
      primitives: [
        ...head("2. Reconnaissance · complexe ES"),
        ...enzymeShape,
        circle(258, 138, 14, SCENE_COLORS.substrate, "rgba(255,180,84,0.9)"),
        arrow(312, 108, 276, 132, SCENE_COLORS.substrate, 2),
        txt("Km", 322, 104, MUT, 10, "start"),
        txt(`Km = ${r1(args.km)} mmol/L`, 322, 122, MUT, 9, "start"),
      ],
      annotations: [
        {
          label: "complexe enzyme-substrat",
          detail: "Km est la concentration de substrat qui donne la moitié de Vmax.",
          x: 258,
          y: 174,
          color: SCENE_COLORS.substrate,
          order: 2,
        },
      ],
    },
    {
      index: 2,
      t: 2,
      captionFr:
        args.inhibitorRatio > 0
          ? `3. Inhibition compétitive : l'inhibiteur occupe le site actif — Km apparent ${r1(args.kmApp)} mmol/L (Km ${r1(args.km)}).`
          : "3. Sans inhibiteur ([I]/Ki = 0) : le site actif reste libre pour le substrat suivant.",
      primitives: [
        ...head("3. Inhibition compétitive"),
        ...enzymeShape,
        ...(args.inhibitorRatio > 0
          ? [
              diamond(258, 138, 16, "rgba(255,93,108,0.9)"),
              arrow(316, 170, 282, 152, SCENE_COLORS.inhibitor, 2),
              txt("[I] dans le site", 320, 168, SCENE_COLORS.inhibitor, 9.5, "start"),
              txt(`[I]/Ki = ${r1(args.inhibitorRatio)}`, 320, 186, SCENE_COLORS.inhibitor, 9, "start"),
            ]
          : [txt("site actif libre", 258, 143, MUT, 9.5)]),
      ],
      annotations: [
        {
          label: "compétition",
          detail: "L'inhibiteur et le substrat ne peuvent pas occuper le site en même temps.",
          x: 258,
          y: 210,
          color: SCENE_COLORS.inhibitor,
          order: 3,
        },
      ],
    },
    {
      index: 3,
      t: 3,
      captionFr: `4. Catalyse et libération : v₀ = ${r1(args.v0)} µmol·L⁻¹·s⁻¹ à [S]max (Vmax = ${r1(args.vMax)}).`,
      primitives: [
        ...head("4. Catalyse · libération"),
        ...enzymeShape,
        circle(318, 96, 8, SCENE_COLORS.ink, "rgba(238,246,255,0.85)"),
        circle(348, 118, 8, SCENE_COLORS.ink, "rgba(238,246,255,0.85)"),
        circle(330, 148, 8, SCENE_COLORS.ink, "rgba(238,246,255,0.85)"),
        arrow(294, 128, 312, 102, SCENE_COLORS.ink, 2),
        arrow(294, 140, 340, 124, SCENE_COLORS.ink, 2),
        txt("produits libérés", 330, 190, MUT, 9.5, "start"),
      ],
      annotations: [
        {
          label: "catalyse",
          detail: "Le site actif est régénéré après chaque cycle : l'enzyme n'est pas consommée.",
          x: 330,
          y: 210,
          color: SCENE_COLORS.ink,
          order: 4,
        },
      ],
    },
  ];

  return scene({
    kind: "enzyme-active-site",
    titleFr: "Schéma du site actif et de l'inhibition compétitive",
    captionFr: "Quatre trames : rencontre, reconnaissance, inhibition, catalyse.",
    frames,
    legendFr: [
      "Enzyme en vert (pince à deux lobes), substrat en orange, inhibiteur compétitif en rouge.",
      "La forme est symbolique : aucune structure 3D réelle n'est représentée.",
    ],
    limitationsFr: [
      "Pas de conformation protéique réelle, pas de diffusion 3D, pas de constante cinétique mesurée.",
      "L'inhibition non compétitive, la coopérativité et la régulation allostérique ne sont pas décrites.",
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 2. Membrane & osmose                                                */
/* ------------------------------------------------------------------ */

export function membraneScene(args: {
  internal_mOsm: number;
  external_mOsm: number;
  equilibriumVolume: number;
  volumeSeries: Array<{ x: number; y: number }>;
  temperature_C: number;
}): BioScene {
  const series = args.volumeSeries.length > 0 ? args.volumeSeries : [{ x: 0, y: 1 }];
  const inward = args.equilibriumVolume > 1;
  const steps = Math.min(series.length, 6);
  const legend = [
    { label: "membrane", color: SCENE_COLORS.membrane },
    { label: "eau", color: SCENE_COLORS.water },
  ];
  const regime =
    Math.abs(args.equilibriumVolume - 1) < 0.02
      ? "isotonique"
      : args.equilibriumVolume > 1
        ? "hypotonique"
        : "hypertonique";

  const frames: BioSceneFrame[] = [];
  for (let i = 0; i < steps; i++) {
    const point = series[Math.min(i * Math.ceil(series.length / steps), series.length - 1)]!;
    const v = clamp(point.y, 0.35, 2.2);
    const rx = clamp(66 * v, 34, 112);
    const ry = clamp(46 * v, 24, 74);
    const waterCount = Math.round(clamp(Math.abs(1 - v) * 14, 2, 8));
    const insideDots = Math.round(clamp(15 * v, 4, 26));

    const primitives: BioScenePrimitive[] = [
      ...frameBase(
        `Membrane et flux d'eau · ${regime}`,
        `V/V₀ = ${r1(v)} · Π ${r1(args.internal_mOsm)} / ${r1(args.external_mOsm)} mOsm/L`,
        legend,
      ),
      // Bain externe
      rect(30, 42, 400, 178, "rgba(53,224,255,0.3)", { fill: "none", rx: 12, width: 1.6 }),
      // Membrane (bicouche schématisée par deux tracés concentriques)
      { kind: "ellipse", cx: 230, cy: 131, rx, ry, color: SCENE_COLORS.membrane, fill: "rgba(53,224,255,0.1)", width: 2.4 },
      { kind: "ellipse", cx: 230, cy: 131, rx: Math.max(rx - 5, 10), ry: Math.max(ry - 5, 8), color: "rgba(53,224,255,0.45)", fill: "none", width: 1.2 },
      txt("cytosol", 230, 135, MUT, 9.5),
    ];

    for (let k = 0; k < insideDots; k++) {
      const ang = (k / insideDots) * Math.PI * 2;
      const rr = 0.62 * Math.min(rx, ry);
      primitives.push(
        circle(230 + Math.cos(ang) * rr, 131 + Math.sin(ang) * rr * 0.92, 2.6, SCENE_COLORS.water, SCENE_COLORS.water, 0.7),
      );
    }

    for (let k = 0; k < waterCount; k++) {
      const y = 62 + ((k * 29) % 132);
      if (inward) {
        primitives.push(arrow(404, y, 230 + rx + 8, y, SCENE_COLORS.water, 1.8, 0.9));
      } else if (args.equilibriumVolume < 1) {
        primitives.push(arrow(230 - rx - 8, y, 56, y, SCENE_COLORS.water, 1.8, 0.9));
      }
    }

    primitives.push(
      txt(
        Math.abs(args.equilibriumVolume - 1) < 0.02
          ? "flux nets nuls : milieux isotoniques"
          : inward
            ? "flux net d'eau entrant → gonflement"
            : "flux net d'eau sortant → contraction",
        230,
        226,
        inward ? SCENE_COLORS.alert : args.equilibriumVolume < 1 ? SCENE_COLORS.water : SCENE_COLORS.calm,
        9.5,
      ),
    );

    frames.push({
      index: i,
      t: point.x,
      captionFr: `t = ${r1(point.x)} s · volume relatif ${r1(v)} · milieu ${regime} (Πint ${r1(args.internal_mOsm)} / Πext ${r1(args.external_mOsm)} mOsm/L).`,
      primitives,
      annotations: [
        {
          label: `milieu ${regime}`,
          detail: inward
            ? "Milieu hypotonique : l'eau entre, la cellule gonfle dans le modèle."
            : args.equilibriumVolume < 1
              ? "Milieu hypertonique : l'eau sort, la cellule se contracte dans le modèle."
              : "Milieux isotoniques : pas de variation nette de volume.",
          x: 54,
          y: 210,
          color: inward ? SCENE_COLORS.alert : SCENE_COLORS.water,
          order: i + 1,
        },
      ],
    });
  }

  return scene({
    kind: "membrane-osmosis",
    titleFr: "Schéma de la membrane et du flux d'eau",
    captionFr: "Relaxation du volume cellulaire, trame par trame.",
    frames,
    legendFr: [
      "Membrane semi-perméable idéale (cyan), eau en bleu clair, cytosol en gris.",
      "Le volume est borné par le modèle (0,35 à 2,20 V₀) : aucune lyse réelle n'est représentée.",
    ],
    limitationsFr: [
      "Pas de pompes actives, pas d'élasticité membranaire réelle, pas de turgescence mesurée.",
      "Les vitesses d'échange sont une relaxation exponentielle pédagogique, pas une mesure.",
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 3. Dogme central — transcription / traduction                       */
/* ------------------------------------------------------------------ */

export function dogmaScene(args: {
  codingDna: string;
  templateDna: string;
  mrna: string;
  codons: string[];
  aminoAcids3: string[];
  gcPercent: number;
}): BioScene {
  const shown = Math.min(args.codons.length, 9);
  const cellW = 36;
  const startX = 112;
  const legend = [
    { label: "ADN", color: SCENE_COLORS.dna },
    { label: "ARNm", color: SCENE_COLORS.rna },
    { label: "acide aminé", color: SCENE_COLORS.protein },
  ];

  const frames: BioSceneFrame[] = Array.from({ length: Math.max(shown, 1) }, (_, i) => {
    const primitives: BioScenePrimitive[] = [
      ...frameBase("Transcription puis traduction", `codon ${i + 1}/${Math.max(shown, 1)} · GC ${r1(args.gcPercent)} %`, legend),
      txt("ADN codant 5'→3'", 20, 68, SCENE_COLORS.dna, 9, "start"),
      txt("ADN matrice 3'→5'", 20, 92, "#5f86ab", 8.5, "start"),
      txt("ARNm 5'→3'", 20, 134, SCENE_COLORS.rna, 9, "start"),
    ];

    for (let k = 0; k < shown; k++) {
      const x = startX + k * cellW;
      const par = k % 2 === 0;
      primitives.push(
        rect(x, 56, cellW - 6, 18, par ? "rgba(88,183,255,0.18)" : SCENE_COLORS.grid, {
          rx: 4,
          width: 1,
        }),
      );
      primitives.push(txt(args.codingDna.slice(k * 3, k * 3 + 3) || "—", x + (cellW - 6) / 2, 69, SCENE_COLORS.ink, 8.5));
      primitives.push(
        rect(x, 82, cellW - 6, 16, SCENE_COLORS.grid, { rx: 4, width: 1, opacity: 0.8 }),
      );
      primitives.push(txt(args.templateDna.slice(k * 3, k * 3 + 3) || "—", x + (cellW - 6) / 2, 94, "#8fb0cc", 8));
      const codon = args.codons[k] ?? "—";
      primitives.push(
        rect(x, 124, cellW - 6, 18, k === i ? SCENE_COLORS.rna : "rgba(255,180,84,0.22)", {
          rx: 4,
          width: k === i ? 2.2 : 1,
          opacity: k > i ? 0.5 : 1,
        }),
      );
      primitives.push(txt(codon, x + (cellW - 6) / 2, 138, k > i ? DIM : SCENE_COLORS.ink, 8.5));
    }

    primitives.push(rect(56, 168, 132, 42, MUT, { fill: "rgba(159,179,209,0.1)", rx: 12, width: 1.4 }));
    primitives.push(txt("ribosome", 122, 194, MUT, 9.5));

    // Chaîne peptidique : un rond par acide aminé déjà lu
    const chainX = 232;
    for (let k = 0; k <= i; k++) {
      const aa = args.aminoAcids3[k] ?? "—";
      const stop = aa === "STOP";
      primitives.push(
        circle(
          chainX + k * 20,
          188,
          8,
          stop ? SCENE_COLORS.danger : SCENE_COLORS.protein,
          stop ? "rgba(255,93,108,0.85)" : "rgba(77,227,156,0.8)",
        ),
      );
    }
    primitives.push(txt(args.aminoAcids3[i] ?? "—", chainX + i * 20, 213, SCENE_COLORS.ink, 9.5));
    primitives.push(txt("chaîne peptidique →", 206, 164, MUT, 8.5, "start"));

    return {
      index: i,
      t: i,
      captionFr: `Codon ${i + 1} : ${args.codons[i] ?? "—"} → ${args.aminoAcids3[i] ?? "—"}${
        (args.aminoAcids3[i] ?? "") === "STOP" ? " (fin de traduction)" : ""
      }.`,
      primitives,
      annotations: [
        {
          label: `${args.codons[i] ?? "—"} → ${args.aminoAcids3[i] ?? "—"}`,
          detail:
            (args.aminoAcids3[i] ?? "") === "STOP"
              ? "Codon STOP : la traduction s'arrête, aucun acide aminé n'est ajouté."
              : "Correspondance stricte du code génétique standard (transl_table=1).",
          x: 296,
          y: 130,
          color: (args.aminoAcids3[i] ?? "") === "STOP" ? SCENE_COLORS.danger : SCENE_COLORS.rna,
          order: i + 1,
        },
      ],
    };
  });

  return scene({
    kind: "central-dogma",
    titleFr: "Schéma transcription → traduction",
    captionFr: "Une trame par codon lu, jusqu'au codon STOP.",
    frames,
    legendFr: [
      "Brin d'ADN en bleu, ARNm en orange, chaîne peptidique en vert.",
      "Le brin matrice est le complémentaire du brin codant ; l'ARNm remplace T par U.",
    ],
    limitationsFr: [
      "Pas de promoteur, pas d'épissage, pas de cadre de lecture alternatif, pas de repliement protéique.",
      "Aucune interprétation biologique, médicale ou pathogénique n'est possible depuis ce schéma.",
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 4. Métabolisme énergétique                                          */
/* ------------------------------------------------------------------ */

export function metabolismScene(args: {
  pathway: 0 | 1 | 2;
  glucoseMoles: number;
  atpMin: number;
  atpMax: number;
  co2: number;
  o2: number;
  lactate?: number;
  ethanol?: number;
}): BioScene {
  const title =
    args.pathway === 0 ? "Respiration aérobie" : args.pathway === 1 ? "Fermentation lactique" : "Fermentation alcoolique";
  const steps: Array<{ label: string; detail: string; atp: number; color: string }> =
    args.pathway === 0
      ? [
          { label: "Glycolyse", detail: "cytosol · 2 ATP nets, 2 NADH", atp: 2, color: SCENE_COLORS.glucose },
          { label: "Pyruvate → acétyl-CoA", detail: "matrice · 2 CO₂, 2 NADH", atp: 0, color: SCENE_COLORS.alert },
          { label: "Cycle de Krebs", detail: "matrice · 2 ATP, 6 NADH, 2 FADH₂, 4 CO₂", atp: 2, color: SCENE_COLORS.oxygen },
          { label: "Chaîne respiratoire", detail: "crête interne · ≈ 26 ATP via O₂", atp: 26, color: SCENE_COLORS.energy },
        ]
      : [
          { label: "Glycolyse", detail: "cytosol · 2 ATP nets, 2 NADH", atp: 2, color: SCENE_COLORS.glucose },
          {
            label: args.pathway === 1 ? "Réduction du pyruvate" : "Décarboxylation",
            detail: args.pathway === 1 ? "lactate formé, NAD⁺ régénéré" : "acétaldéhyde + CO₂",
            atp: 0,
            color: SCENE_COLORS.alert,
          },
          {
            label: args.pathway === 1 ? "Lactate" : "Éthanol",
            detail: args.pathway === 1 ? "produit final, pas de CO₂" : "NAD⁺ régénéré, éthanol + CO₂",
            atp: 0,
            color: SCENE_COLORS.inhibitor,
          },
        ];

  const legend = [
    { label: "glucose", color: SCENE_COLORS.glucose },
    { label: "ATP", color: SCENE_COLORS.energy },
    { label: args.pathway === 0 ? "O₂" : "produit final", color: args.pathway === 0 ? SCENE_COLORS.oxygen : SCENE_COLORS.inhibitor },
  ];
  const balance =
    args.pathway === 0
      ? `Bilan : ${r1(args.atpMin)}–${r1(args.atpMax)} ATP · ${r1(args.co2)} CO₂ · ${r1(args.o2)} O₂`
      : args.pathway === 1
        ? `Bilan : 2 ATP · ${r1(args.lactate ?? 0)} lactate · 0 CO₂`
        : `Bilan : 2 ATP · ${r1(args.ethanol ?? 0)} éthanol · ${r1(args.co2)} CO₂`;

  const frames: BioSceneFrame[] = steps.map((step, i) => {
    const primitives: BioScenePrimitive[] = [
      ...frameBase(title, `glucose ${r1(args.glucoseMoles)} mol`, legend),
    ];
    steps.forEach((s, k) => {
      const y = 48 + k * 42;
      const active = k === i;
      primitives.push(
        rect(20, y, 292, 34, active ? s.color : SCENE_COLORS.grid, {
          fill: active ? "rgba(255,255,255,0.06)" : "none",
          width: active ? 2.2 : 1.2,
          opacity: k > i ? 0.45 : 1,
        }),
      );
      primitives.push(txt(s.label, 32, y + 15, active ? s.color : MUT, 10, "start"));
      primitives.push(txt(s.detail, 32, y + 28, "#8fb0cc", 8.5, "start"));
      if (k < steps.length - 1) {
        primitives.push(arrow(56, y + 34, 56, y + 42, SCENE_COLORS.grid, 1.6, k >= i ? 0.5 : 0.9));
      }
      if (s.atp > 0 && k <= i) {
        primitives.push(txt(`${s.atp} ATP`, 428, y + 21, SCENE_COLORS.energy, 10, "end"));
      }
    });
    primitives.push(txt(balance, 20, 226, SCENE_COLORS.ink, 9.5, "start"));
    return {
      index: i,
      t: i,
      captionFr: `Étape ${i + 1}/${steps.length} — ${step.label} : ${step.detail}.`,
      primitives,
      annotations: [
        { label: step.label, detail: step.detail, x: 166, y: 236, color: step.color, order: i + 1 },
      ],
    };
  });

  return scene({
    kind: "metabolism-pathway",
    titleFr: "Schéma du chemin métabolique",
    captionFr: "Une trame par étape du bilan scolaire.",
    frames,
    legendFr: [
      "Chaque bloc représente une étape du bilan, pas une réaction enzymatique détaillée.",
      "Les ATP indiqués sont des valeurs scolaires modernes (≈ 2,5 ATP/NADH, 1,5 ATP/FADH₂).",
    ],
    limitationsFr: [
      "Pas de régulation allostérique, pas de rendement P/O variable, pas de compartimentation tissulaire.",
      "Aucune application physiologique, sportive ou nutritionnelle individuelle.",
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 5. Photosynthèse                                                    */
/* ------------------------------------------------------------------ */

export function photosynthesisScene(args: {
  light: number;
  co2: number;
  temperature_C: number;
  o2Produced: number;
  glucoseProduced: number;
  atpUsed: number;
  limitationFr: string;
  framesCount?: number;
}): BioScene {
  const n = Math.max(2, args.framesCount ?? 4);
  const photons = Math.round(clamp(args.light * 9, 1, 9));
  const co2Count = Math.round(clamp(args.co2 * 7, 1, 7));
  const legend = [
    { label: "photons", color: SCENE_COLORS.energy },
    { label: "CO₂", color: SCENE_COLORS.co2 },
    { label: "O₂", color: SCENE_COLORS.oxygen },
  ];

  const frames: BioSceneFrame[] = Array.from({ length: n }, (_, i) => {
    const progress = i / (n - 1);
    const primitives: BioScenePrimitive[] = [
      ...frameBase(
        `Photosynthèse · trame ${i + 1}/${n}`,
        `lumière ${Math.round(args.light * 100)} % · CO₂ ${Math.round(args.co2 * 100)} % · ${r1(args.temperature_C)} °C`,
        legend,
      ),
      // Enveloppe du chloroplaste
      rect(112, 44, 240, 158, "#2fd182", { fill: "rgba(47,209,130,0.07)", rx: 22, width: 2.2 }),
      txt("chloroplaste", 126, 62, "#2fd182", 9.5, "start"),
      // Thylakoïdes
      ...Array.from({ length: 4 }, (_, k) =>
        rect(132, 74 + k * 15, 96, 9, SCENE_COLORS.oxygen, { fill: "rgba(255,159,110,0.45)", rx: 4.5, width: 1 }),
      ),
      txt("thylakoïdes", 180, 142, "#c98a67", 9),
      txt("phase claire", 180, 154, "#a87254", 8),
      // Stroma
      circle(302, 150, 40, SCENE_COLORS.energy, "rgba(255,209,102,0.1)"),
      txt("stroma", 302, 145, SCENE_COLORS.energy, 9),
      txt("cycle de Calvin", 302, 160, "#d9c48a", 8.5),
      // Transfert d'énergie
      arrow(234, 122, 268, 134, SCENE_COLORS.energy, 2, 0.35 + 0.65 * progress),
      txt("ATP + NADPH", 228, 96, SCENE_COLORS.energy, 8.5, "start"),
      // Entrées : photons et CO₂
      ...Array.from({ length: photons }, (_, k) =>
        arrow(24, 60 + ((k * 13) % 52), 126, 78 + ((k * 15) % 44), SCENE_COLORS.energy, 1.6, 0.45 + args.light * 0.5),
      ),
      ...Array.from({ length: co2Count }, (_, k) =>
        circle(374 + ((k * 19) % 46), 74 + ((k * 27) % 92), 5, SCENE_COLORS.co2, "rgba(159,179,209,0.75)", 0.5 + 0.5 * progress),
      ),
      txt("CO₂", 392, 62, SCENE_COLORS.co2, 8.5),
      // Sortie O₂
      arrow(302, 190, 302, 214, SCENE_COLORS.oxygen, 2, 0.3 + 0.7 * progress),
      txt(`O₂ ${r1(args.o2Produced * progress)} mol`, 312, 224, SCENE_COLORS.oxygen, 9, "start"),
      // Bilans (colonne de gauche, hors de l'enveloppe)
      txt(`glucose ${r1(args.glucoseProduced * progress)} mol`, 20, 196, SCENE_COLORS.glucose, 9, "start"),
      txt(`ATP ${r1(args.atpUsed)} mol éq.`, 20, 210, MUT, 8.5, "start"),
      txt("H₂O + photons → O₂", 20, 224, DIM, 8, "start"),
    ];

    return {
      index: i,
      t: i,
      captionFr:
        i === 0
          ? "Phase claire : les photons excitent les pigments des thylakoïdes, l'eau fournit les électrons."
          : i === n - 1
            ? `Phase sombre : le cycle de Calvin fixe le CO₂ et produit ${r1(args.glucoseProduced)} mol de glucose (modèle).`
            : `Transfert d'énergie : ATP et NADPH alimentent la fixation du CO₂ (${Math.round(progress * 100)} %).`,
      primitives,
      annotations: [
        {
          label: "Facteur limitant",
          detail: args.limitationFr,
          x: 20,
          y: 168,
          color: SCENE_COLORS.alert,
          order: i + 1,
        },
      ],
    };
  });

  return scene({
    kind: "photosynthesis-chloroplast",
    titleFr: "Schéma du chloroplaste et de la photosynthèse",
    captionFr: "Phase claire puis cycle de Calvin, en quatre trames.",
    frames,
    legendFr: [
      "Photons en jaune, thylakoïdes en orange, stroma (cycle de Calvin) en jaune pâle.",
      "Bilans stœchiométriques scolaires : 6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂.",
    ],
    limitationsFr: [
      "Aucune mesure de flux photonique, aucune fluorescence, aucun rendement quantique réel.",
      "Le modèle ne décrit ni les photosystèmes I/II en détail, ni la photorespiration.",
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 6. Mitose                                                           */
/* ------------------------------------------------------------------ */

const PHASE_ORDER = ["prophase", "metaphase", "anaphase", "telophase", "cytocinese"];

export function mitosisScene(args: {
  phases: Array<{ id: string; label: string; detail: string; cells: number }>;
  initialCells: number;
  cycles: number;
  finalCells: number;
}): BioScene {
  const legend = [
    { label: "membrane", color: SCENE_COLORS.membrane },
    { label: "ADN condensé", color: SCENE_COLORS.dna },
    { label: "noyau", color: SCENE_COLORS.nucleus },
  ];
  const cx = 214;
  const cy = 134;
  const cellR = 66;

  // Une trame par phase (première occurrence), dans l'ordre canonique.
  const unique = PHASE_ORDER.map((id) => args.phases.find((p) => p.id === id)).filter(
    (p): p is { id: string; label: string; detail: string; cells: number } => Boolean(p),
  );

  const frames: BioSceneFrame[] = unique.map((phase, i) => {
    const primitives: BioScenePrimitive[] = [
      ...frameBase(phase.label, `${phase.cells} cellule(s) décrites`, legend),
      circle(cx, cy, cellR, SCENE_COLORS.membrane, "rgba(53,224,255,0.07)"),
      { kind: "circle", cx, cy, r: 38, color: SCENE_COLORS.nucleus, fill: "rgba(155,123,255,0.1)", width: 1.4, dash: true },
    ];

    if (phase.id === "prophase") {
      for (let k = 0; k < 4; k++) {
        primitives.push(
          rect(cx - 30 + k * 17, cy - 14 + (k % 2) * 16, 10, 20, SCENE_COLORS.dna, {
            fill: "rgba(88,183,255,0.85)",
            rx: 4,
            width: 1,
          }),
        );
      }
    } else if (phase.id === "metaphase") {
      primitives.push({ kind: "line", x1: cx, y1: cy - 44, x2: cx, y2: cy + 44, color: SCENE_COLORS.alert, width: 1.4, dash: true });
      for (let k = 0; k < 4; k++) {
        primitives.push(
          rect(cx - 22 + (k % 2) * 14, cy - 36 + k * 18, 10, 16, SCENE_COLORS.dna, {
            fill: "rgba(88,183,255,0.85)",
            rx: 3,
            width: 1,
          }),
        );
      }
    } else if (phase.id === "anaphase") {
      for (let side = -1; side <= 1; side += 2) {
        primitives.push(arrow(cx + side * 10, cy, cx + side * 46, cy, SCENE_COLORS.alert, 1.6, 0.9));
        for (let k = 0; k < 2; k++) {
          primitives.push(
            rect(cx + side * 48 - 5, cy - 18 + k * 20, 10, 16, SCENE_COLORS.dna, {
              fill: "rgba(88,183,255,0.85)",
              rx: 3,
              width: 1,
            }),
          );
        }
      }
    } else if (phase.id === "telophase") {
      primitives.push(circle(cx - 30, cy, 28, SCENE_COLORS.nucleus, "rgba(155,123,255,0.14)"));
      primitives.push(circle(cx + 30, cy, 28, SCENE_COLORS.nucleus, "rgba(155,123,255,0.14)"));
    } else {
      primitives.push({ kind: "line", x1: cx, y1: cy - cellR + 4, x2: cx, y2: cy + cellR - 4, color: SCENE_COLORS.calm, width: 2, dash: true });
      primitives.push(circle(cx - 34, cy, 30, SCENE_COLORS.membrane, "rgba(53,224,255,0.05)"));
      primitives.push(circle(cx + 34, cy, 30, SCENE_COLORS.membrane, "rgba(53,224,255,0.05)"));
    }

    primitives.push(txt(phase.detail.length > 78 ? `${phase.detail.slice(0, 76)}…` : phase.detail, 230, 222, MUT, 8.5));
    primitives.push(txt(`phase ${i + 1}/${unique.length} · ${args.cycles} cycle(s) modélisé(s)`, 20, 236, DIM, 8.5, "start"));

    return {
      index: i,
      t: i,
      captionFr: `${phase.label} — ${phase.detail}`,
      primitives,
      annotations: [
        { label: phase.label, detail: phase.detail, x: 350, y: 96, color: SCENE_COLORS.nucleus, order: i + 1 },
      ],
    };
  });

  // Trame de synthèse : population décrite après les cycles
  const dots = Math.min(args.finalCells, 32);
  const summary: BioScenePrimitive[] = [
    ...frameBase("Bilan de la population décrite", `${args.initialCells} → ${args.finalCells} cellules`, legend),
    ...Array.from({ length: dots }, (_, k) => {
      const perRow = 8;
      const col = k % perRow;
      const row = Math.floor(k / perRow);
      return circle(96 + col * 34, 84 + row * 34, 11, SCENE_COLORS.membrane, "rgba(53,224,255,0.16)");
    }),
    txt(
      `2ⁿ : ${args.initialCells} × 2^${args.cycles} = ${args.finalCells} cellule(s)`,
      230,
      228,
      SCENE_COLORS.calm,
      10,
    ),
    ...(args.finalCells > dots
      ? [txt(`(schéma limité à ${dots} cellules)`, 230, 246, DIM, 8)]
      : []),
  ];
  frames.push({
    index: frames.length,
    t: frames.length,
    captionFr: `Après ${args.cycles} cycle(s), la population décrite passe de ${args.initialCells} à ${args.finalCells} cellules (2ⁿ, sans mort cellulaire).`,
    primitives: summary,
    annotations: [
      {
        label: "croissance 2ⁿ",
        detail: "Chaque cycle double le nombre de cellules décrites : croissance exponentielle discrète.",
        x: 230,
        y: 60,
        color: SCENE_COLORS.calm,
        order: 99,
      },
    ],
  });

  return scene({
    kind: "mitosis-phases",
    titleFr: "Schéma des phases de la mitose",
    captionFr: `Cinq phases, ${args.initialCells} cellule(s) initiale(s) → ${args.finalCells} (modèle).`,
    frames,
    legendFr: [
      "Chromosomes en bleu, noyau en violet, membrane en cyan.",
      "Le compte de cellules suit 2ⁿ : chaque cycle double la population décrite.",
    ],
    limitationsFr: [
      "Aucune durée réelle, aucun contrôle du cycle (points de contrôle), aucune méiose.",
      "Le schéma ne décrit ni fuseau détaillé, ni kinétochores, ni anomalies chromosomiques.",
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 7. Dialyse / diffusion                                              */
/* ------------------------------------------------------------------ */

export function dialysisScene(args: {
  inside_mM: number;
  outside_mM: number;
  mode: string;
  modeLabel: string;
  series: Array<{ x: number; y: number; y2?: number }>;
  finalInside: number;
  finalOutside: number;
}): BioScene {
  const series = args.series.length > 0 ? args.series : [{ x: 0, y: args.inside_mM, y2: args.outside_mM }];
  const steps = Math.min(series.length, 6);
  const legend = [
    { label: "soluté", color: SCENE_COLORS.glucose },
    { label: "membrane", color: SCENE_COLORS.membrane },
  ];
  const frames: BioSceneFrame[] = [];

  for (let i = 0; i < steps; i++) {
    const idx = Math.min(i * Math.ceil(series.length / steps), series.length - 1);
    const point = series[idx]!;
    const inside = point.y;
    const outside = point.y2 ?? args.outside_mM;
    const inCount = Math.round(clamp(inside / 22, 1, 8));
    const outCount = Math.round(clamp(outside / 22, 0, 8));
    const gradient = inside - outside;

    const primitives: BioScenePrimitive[] = [
      ...frameBase(args.modeLabel, `t = ${r1(point.x)} min`, legend),
      // Bécher (bain)
      rect(34, 44, 392, 168, MUT, { rx: 12, width: 2 }),
      // Sac de dialyse
      {
        kind: "path",
        points: "M168 70 L292 70 L284 194 L176 194 Z",
        color: SCENE_COLORS.membrane,
        fill: "rgba(53,224,255,0.08)",
        width: 2,
      },

    ];

    for (let k = 0; k < inCount; k++) {
      primitives.push(
        circle(190 + ((k * 21 + i * 5) % 62), 88 + ((k * 27) % 92), 5, SCENE_COLORS.glucose, "rgba(255,209,102,0.85)"),
      );
    }
    for (let k = 0; k < outCount; k++) {
      const yL = 66 + ((k * 33 + i * 7) % 126);
      const yR = 72 + ((k * 37 + i * 9) % 120);
      primitives.push(circle(58 + ((k * 13) % 84), yL, 5, SCENE_COLORS.glucose, "rgba(255,209,102,0.5)"));
      primitives.push(circle(310 + ((k * 17) % 88), yR, 5, SCENE_COLORS.glucose, "rgba(255,209,102,0.5)"));
    }

    if (Math.abs(gradient) > 1) {
      const goingOut = gradient > 0;
      for (let k = 0; k < 3; k++) {
        const y = 92 + k * 30;
        if (goingOut) {
          primitives.push(arrow(292, y, 322, y, SCENE_COLORS.alert, 1.8, 0.85));
        } else {
          primitives.push(arrow(322, y, 292, y, SCENE_COLORS.alert, 1.8, 0.85));
        }
      }
      primitives.push(txt(goingOut ? "sortie nette du soluté" : "entrée nette du soluté", 330, 80, SCENE_COLORS.alert, 8.5, "start"));
    } else {
      primitives.push(txt("équilibre atteint", 330, 80, SCENE_COLORS.calm, 8.5, "start"));
    }
    if (args.mode === "filtration") {
      primitives.push(arrow(62, 58, 62, 116, SCENE_COLORS.water, 1.8, 0.8));
      primitives.push(txt("gradient imposé", 20, 44, SCENE_COLORS.water, 8.5, "start"));
    }

    primitives.push(txt(`sac interne ${r1(inside)} mmol/L`, 230, 60, SCENE_COLORS.glucose, 9));
    primitives.push(txt(`bain ${r1(outside)} mmol/L`, 440, 60, MUT, 9, "end"));

    frames.push({
      index: i,
      t: point.x,
      captionFr: `t = ${r1(point.x)} min · intérieur ${r1(inside)} mmol/L · bain ${r1(outside)} mmol/L${
        Math.abs(gradient) > 1 ? " — gradient encore présent" : " — équilibre"
      }.`,
      primitives,
      annotations: [
        {
          label: `gradient ${r1(Math.abs(gradient))} mmol/L`,
          detail:
            Math.abs(gradient) > 1
              ? "Le soluté diffuse du compartiment le plus concentré vers le moins concentré."
              : "Les deux compartiments ont la même concentration dans ce modèle.",
          x: 230,
          y: 232,
          color: Math.abs(gradient) > 1 ? SCENE_COLORS.alert : SCENE_COLORS.calm,
          order: i + 1,
        },
      ],
    });
  }

  return scene({
    kind: "dialysis-gradient",
    titleFr: "Schéma de la diffusion / dialyse",
    captionFr: "Rapprochement des concentrations, trame par trame.",
    frames,
    legendFr: [
      "Soluté en jaune, membrane en cyan ; les flèches indiquent le flux net.",
      "Modèle à deux compartiments, sans renouvellement du bain ni contre-pression.",
    ],
    limitationsFr: [
      "Aucun débit, aucune pression hydrostatique, aucune sélectivité membranaire réelle.",
      "Aucune application rénale, médicale ou thérapeutique.",
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 8. Potentiel d'action                                               */
/* ------------------------------------------------------------------ */

export function actionPotentialScene(args: {
  stimulus: number;
  threshold: number;
  fired: boolean;
  temperature_C: number;
  trace: Array<{ x: number; y: number }>;
  peak_mV: number;
  refractoryMs?: number;
}): BioScene {
  const plot = { x: 60, y: 52, w: 372, h: 148 };
  const yMin = -95;
  const yMax = 40;
  const trace = args.trace.length > 0 ? args.trace : [{ x: 0, y: -70 }];
  const tMax = Math.max(1, trace[trace.length - 1]!.x);
  const X = (t: number) => plot.x + (t / tMax) * plot.w;
  const Y = (mv: number) => plot.y + plot.h - ((mv - yMin) / (yMax - yMin)) * plot.h;

  const legend = [
    { label: "potentiel de membrane", color: args.fired ? SCENE_COLORS.calm : SCENE_COLORS.water },
    { label: "seuil", color: SCENE_COLORS.alert },
  ];
  const steps = Math.min(5, trace.length);
  const frames: BioSceneFrame[] = [];

  for (let i = 0; i < steps; i++) {
    // Répartition linéaire sur la trace (dernière trame = trace complète).
    const idx = Math.round((i / (steps - 1)) * (trace.length - 1));
    const shown = trace.slice(0, idx + 1);
    const now = shown[shown.length - 1]!;
    const path = shown.map((p, k) => `${k === 0 ? "M" : "L"} ${r1(X(p.x))} ${r1(Y(p.y))}`).join(" ");

    const primitives: BioScenePrimitive[] = [
      ...frameBase("Potentiel d'action · tout-ou-rien", `t = ${r1(now.x)} ms · ${r1(now.y)} mV`, legend),
      { kind: "line", x1: plot.x, y1: plot.y, x2: plot.x, y2: plot.y + plot.h, color: MUT, width: 1.4 },
      { kind: "line", x1: plot.x, y1: plot.y + plot.h, x2: plot.x + plot.w, y2: plot.y + plot.h, color: MUT, width: 1.4 },
      txt("mV", 24, 50, MUT, 9, "start"),
      txt("temps (ms)", plot.x + plot.w / 2, plot.y + plot.h + 16, MUT, 9),
      ...[-70, -55, 0, 30].map((mv) =>
        ({ kind: "line" as const, x1: plot.x, y1: Y(mv), x2: plot.x + plot.w, y2: Y(mv), color: SCENE_COLORS.grid, width: 1, dash: true }),
      ),
      ...[-70, -55, 0, 30].map((mv) => txt(String(mv), plot.x - 8, Y(mv) + 3, DIM, 8, "end")),
      { kind: "line", x1: plot.x, y1: Y(-55), x2: plot.x + plot.w, y2: Y(-55), color: SCENE_COLORS.alert, width: 1.2, dash: true },
      txt("seuil −55 mV", plot.x + plot.w, Y(-55) - 6, SCENE_COLORS.alert, 8.5, "end"),
      { kind: "path", points: path, color: args.fired ? SCENE_COLORS.calm : SCENE_COLORS.water, width: 2.6, fill: "none" },
      circle(X(now.x), Y(now.y), 4, SCENE_COLORS.ink, SCENE_COLORS.ink),
      txt(
        args.fired
          ? `stimulus ${Math.round(args.stimulus * 100)} % ≥ seuil : potentiel d'action`
          : `stimulus ${Math.round(args.stimulus * 100)} % < seuil : réponse passive`,
        20,
        234,
        args.fired ? SCENE_COLORS.calm : SCENE_COLORS.water,
        9,
        "start",
      ),
      txt(
        args.refractoryMs !== undefined
          ? `${r1(args.temperature_C)} °C · réfractaire ${r1(args.refractoryMs)} ms (modèle)`
          : `${r1(args.temperature_C)} °C`,
        440,
        234,
        MUT,
        9,
        "end",
      ),
    ];

    frames.push({
      index: i,
      t: now.x,
      captionFr: args.fired
        ? `Dépolarisation en cours : ${r1(now.y)} mV à t = ${r1(now.x)} ms (pic modèle ${r1(args.peak_mV)} mV).`
        : `Le stimulus reste sous le seuil : la membrane revient à son potentiel de repos (−70 mV).`,
      primitives,
      annotations: [
        {
          label: args.fired ? `pic ${r1(args.peak_mV)} mV` : "sous le seuil −55 mV",
          detail: args.fired
            ? "Au-delà du seuil, l'amplitude ne dépend plus de l'intensité du stimulus (tout-ou-rien)."
            : "Le stimulus est trop faible : la dépolarisation reste passive et retombe.",
          x: plot.x + 40,
          y: 40,
          color: SCENE_COLORS.alert,
          order: i + 1,
        },
      ],
    });
  }

  return scene({
    kind: "action-potential-trace",
    titleFr: "Schéma du potentiel d'action",
    captionFr: "Trace de membrane recalculée image par image.",
    frames,
    legendFr: [
      "Trace en vert si le seuil est franchi, en bleu sinon.",
      "Potentiel de repos −70 mV, seuil −55 mV, pic ≈ +30 mV (valeurs scolaires).",
    ],
    limitationsFr: [
      "Aucune conductance ionique mesurée, aucune cinétique de canaux, aucune propagation axonale.",
      "Aucune application clinique, pharmacologique ou diagnostique.",
    ],
  });
}
