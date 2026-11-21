/**
 * `projection-2d-v1` — projection orthographique déterministe d'une structure 3D.
 *
 * Le point de ces tests est de garantir trois propriétés dont dépend l'affichage :
 * 1. la projection ne modifie **aucune** distance entre atomes (transformation isométrique) ;
 * 2. elle est **déterministe** (même entrée → même sortie, aucun aléatoire) ;
 * 3. elle **révèle** les recouvrements au lieu de les masquer, pour que l'interface puisse le dire.
 */
import { describe, expect, it } from "vitest";
import { chooseView, collisions, project2d, PROJECTION_VIEWS } from "./projection2d";

const CUBE = [
  { x: 0, y: 0, z: 0 },
  { x: 1, y: 0, z: 0 },
  { x: 0, y: 1, z: 0 },
  { x: 1, y: 1, z: 0 },
  { x: 0, y: 0, z: 1 },
  { x: 1, y: 0, z: 1 },
  { x: 0, y: 1, z: 1 },
  { x: 1, y: 1, z: 1 },
];

/** Structure plane : toutes les coordonnées z valent 0, comme un SDF 2D. */
const PLANAR = [
  { x: 0, y: 0, z: 0 },
  { x: 1, y: 0, z: 0 },
  { x: 0.5, y: 0.86, z: 0 },
];

describe("projection-2d-v1", () => {
  it("préserve les distances entre atomes (transformation isométrique)", () => {
    // Toute projection orthographique est une isométrie : si elle ne l'était pas, elle
    // inventerait une géométrie, ce que l'application s'interdit.
    const d3 = (a: typeof CUBE[number], b: typeof CUBE[number]) =>
      Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    for (const view of ["xy", "xz", "yz", "-xy", "-xz", "-yz"] as const) {
      const r = project2d(CUBE, view);
      // Dans une projection orthographique la distance 3D n'est évidemment pas conservée à
      // l'écran ; ce qui est garanti, c'est que la profondeur restitue exactement l'écart.
      for (let i = 0; i < CUBE.length; i++) {
        for (let j = 0; j < CUBE.length; j++) {
          const a = CUBE[i]!;
          const b = CUBE[j]!;
          const p = r.points[i]!;
          const q = r.points[j]!;
          const d2 = Math.hypot(p.x - q.x, p.y - q.y);
          const depthDiff = Math.abs(p.depth - q.depth);
          const original = d3(a, b);
          // Théorème de Pythagore : d² + Δprofondeur² = distance 3D² (aux arrondis près).
          expect(Math.hypot(d2, depthDiff)).toBeCloseTo(original, 10);
        }
      }
    }
  });

  it("est déterministe : deux appels donnent exactement le même résultat", () => {
    const a = project2d(CUBE, "auto");
    const b = project2d(CUBE, "auto");
    expect(a.view).toBe(b.view);
    expect(a.points).toEqual(b.points);
    expect(a.drawOrder).toEqual(b.drawOrder);
  });

  it("choisit un point de vue qui sépare les atomes et étale la structure", () => {
    // Une structure allongée selon z ne doit pas être projetée selon z (elle serait un point).
    const stick = [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 10 },
      { x: 0, y: 0, z: 20 },
    ];
    const view = chooseView(stick);
    expect(view).not.toBe("xy"); // selon z, tout se superposerait
    // Les vues axiales réduisent la tige à un segment (aire nulle) ; la vue oblique, elle,
    // occupe réellement les deux directions de l'écran.
    expect(view).toBe("iso");
  });

  it("préfère la vue oblique pour un empilement périodique (maille cristalline de 3 × 3 × 3)", () => {
    // Reproduction minimale d'une maille type halite : 3 positions par axe. Vue selon un axe
    // cartésien, 9 atomes se superposent (3 × 3) ; la vue oblique les sépare tous. C'est le
    // défaut constaté sur la maille NaCl réelle de la fiche bibliothèque (27 atomes écrasés).
    const lattice: Array<{ x: number; y: number; z: number }> = [];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < 3; k++) lattice.push({ x: i * 2.82, y: j * 2.82, z: k * 2.82 });
      }
    }
    expect(chooseView(lattice)).toBe("iso");
    const auto = project2d(lattice, "auto");
    expect(auto.view).toBe("iso");
    // Les trois vues axiales écrasent la structure ; l'oblique la rend lisible.
    for (const axial of ["xy", "xz", "yz"] as const) {
      const r = project2d(lattice, axial);
      expect(collisions(r.points).length).toBeGreaterThan(0);
    }
    expect(collisions(auto.points)).toHaveLength(0);
  });

  it("la vue oblique est une rotation, pas une déformation", () => {
    // Une rotation préserve les distances : vérifié par Pythagore entre distance projetée et
    // écart de profondeur, comme pour les vues axiales.
    const r = project2d(CUBE, "iso");
    for (let i = 0; i < CUBE.length; i++) {
      for (let j = 0; j < CUBE.length; j++) {
        const a = CUBE[i]!;
        const b = CUBE[j]!;
        const d3 = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        const p = r.points[i]!;
        const q = r.points[j]!;
        const d2 = Math.hypot(p.x - q.x, p.y - q.y);
        const dz = Math.abs(p.depth - q.depth);
        expect(Math.hypot(d2, dz)).toBeCloseTo(d3, 10);
      }
    }
  });

  it("identifie une structure réellement plane et ne signale pas de fausse profondeur", () => {
    const r = project2d(PLANAR, "auto");
    expect(r.isVolumetric).toBe(false);
    expect(r.depthSpan).toBe(0);
  });

  it("signale la profondeur d'une structure volumique", () => {
    const r = project2d(CUBE, "xy");
    expect(r.isVolumetric).toBe(true);
    expect(r.depthSpan).toBeCloseTo(1, 12);
  });

  it("trie l'ordre de dessin du plus lointain au plus proche", () => {
    const r = project2d(CUBE, "xy");
    // En vue XY, la profondeur est z : les atomes de z = 0 sont dessinés avant ceux de z = 1.
    const depths = r.drawOrder.map((i) => r.points[i]!.depth);
    expect(depths).toEqual([...depths].sort((a, b) => a - b));
  });

  it("révèle les atomes qui se superposent à l'écran au lieu de les masquer", () => {
    // Deux atomes à la même position (x, y) mais à des profondeurs différentes : chimiquement
    // distincts, indiscernables en projection. C'est exactement le défaut qu'on veut rendre visible.
    const stacked = [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 5 },
      { x: 4, y: 0, z: 0 },
    ];
    const r = project2d(stacked, "xy");
    const groups = collisions(r.points);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toEqual([0, 1]);
  });

  it("ne signale aucun recouvrement pour une structure bien étalée", () => {
    const r = project2d(PLANAR, "auto");
    expect(collisions(r.points)).toHaveLength(0);
  });

  it("accepte une structure vide sans planter", () => {
    const r = project2d([], "auto");
    expect(r.points).toHaveLength(0);
    expect(r.drawOrder).toHaveLength(0);
    expect(r.view).toBe("xy");
    expect(collisions([])).toHaveLength(0);
  });

  it("expose les huit points de vue attendus par l'interface", () => {
    expect(PROJECTION_VIEWS).toEqual(["auto", "xy", "xz", "yz", "-xy", "-xz", "-yz", "iso"]);
  });
});
