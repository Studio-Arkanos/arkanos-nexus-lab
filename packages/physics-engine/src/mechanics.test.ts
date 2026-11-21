/**
 * Moteur `physics-mechanics 1.0.0` — vérifié contre des résultats **analytiques connus**.
 *
 * Les valeurs de référence sont calculées à la main dans les commentaires, de façon à ce qu'un
 * lecteur puisse refaire le calcul sans faire confiance au code.
 */
import { describe, expect, it } from "vitest";
import { isCompleteMetadata } from "@nexus-lab/simulation-contracts";
import { createMechanicsEngine, MECHANICS_ENGINE_ID, MECHANICS_ENGINE_VERSION } from "./mechanics/mechanicsEngine";

const engine = createMechanicsEngine();
const G = { value: 9.81, uncertainty: 0 };

describe("physics-mechanics — chute libre", () => {
  it("calcule la durée et la vitesse d'impact d'une chute de 20 m", async () => {
    // t = √(2h/g) = √(40/9,81) = √4,0775 = 2,0188 s
    // v = √(2gh) = √392,4 = 19,809 m/s
    const res = await engine.run({ experiment: "free-fall", height: 20, gravity: G });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.output.duration!.value).toBeCloseTo(2.0188, 3);
    expect(res.value.output.impactSpeed!.value).toBeCloseTo(19.809, 2);
    expect(res.value.experimentLabel).toContain("Chute libre");
  });

  it("vérifie la cohérence : v² = 2gh et t = v/g", async () => {
    // Deux formules indépendantes doivent concorder : c'est un contrôle croisé, pas une redondance.
    const h = 5;
    const res = await engine.run({ experiment: "free-fall", height: h, gravity: G });
    if (!res.ok) throw new Error(res.error);
    const t = res.value.output.duration!.value;
    const v = res.value.output.impactSpeed!.value;
    expect(v ** 2).toBeCloseTo(2 * 9.81 * h, 6);
    expect(v / 9.81).toBeCloseTo(t, 6);
  });

  it("tient compte d'une vitesse initiale vers le haut", async () => {
    // v0 = +5 m/s depuis 20 m : t = (−5 + √(25 + 392,4))/9,81 = (−5 + 20,43)/9,81 = 1,573 s
    const res = await engine.run({ experiment: "free-fall", height: 20, initialSpeed: 5, gravity: G });
    if (!res.ok) throw new Error(res.error);
    expect(res.value.output.duration!.value).toBeCloseTo(1.5729, 3);
  });

  it("propage l'incertitude de la hauteur jusqu'à la durée", async () => {
    // ∂t/∂h = 1/√(2gh). À h = 20 m : √392,4 = 19,809 → ∂t/∂h = 0,05048 s/m
    // u(h) = 0,1 m → u(t) = 0,00505 s
    const res = await engine.run({
      experiment: "free-fall",
      height: 20,
      heightUncertainty: 0.1,
      gravity: G,
    });
    if (!res.ok) throw new Error(res.error);
    expect(res.value.output.duration!.uncertainty).toBeCloseTo(0.005048, 5);
  });

  it("produit une trajectoire monotone de 41 points partant de la hauteur initiale", async () => {
    const res = await engine.run({ experiment: "free-fall", height: 10, gravity: G });
    if (!res.ok) throw new Error(res.error);
    const traj = res.value.trajectory;
    expect(traj).toHaveLength(41);
    expect(traj[0]!.y).toBeCloseTo(10, 9);
    expect(traj[40]!.y).toBeCloseTo(0, 9);
    for (let i = 1; i < traj.length; i++) expect(traj[i]!.y).toBeLessThanOrEqual(traj[i - 1]!.y);
  });
});

describe("physics-mechanics — tir balistique", () => {
  it("calcule la portée, la hauteur maximale et la durée de vol à 45°", async () => {
    // v = 20 m/s à 45° : portée = v²/g = 400/9,81 = 40,774 m
    // hauteur = v²sin²θ/(2g) = 400×0,5/19,62 = 10,194 m
    // durée = 2v sinθ/g = 2×20×0,7071/9,81 = 2,883 s
    const res = await engine.run({ experiment: "projectile", launchSpeed: 20, launchAngleDeg: 45, gravity: G });
    if (!res.ok) throw new Error(res.error);
    expect(res.value.output.range!.value).toBeCloseTo(40.774, 2);
    expect(res.value.output.maxHeight!.value).toBeCloseTo(10.194, 2);
    expect(res.value.output.flightTime!.value).toBeCloseTo(2.8834, 3);
  });

  it("retrouve la propriété d'angle complémentaire : 30° et 60° donnent la même portée", async () => {
    // Portée = v²sin(2θ)/g, et sin(60°) = sin(120°) : propriété classique du tir balistique.
    const a = await engine.run({ experiment: "projectile", launchSpeed: 15, launchAngleDeg: 30, gravity: G });
    const b = await engine.run({ experiment: "projectile", launchSpeed: 15, launchAngleDeg: 60, gravity: G });
    if (!a.ok || !b.ok) throw new Error("échec");
    expect(a.value.output.range!.value).toBeCloseTo(b.value.output.range!.value, 9);
    // … mais les hauteurs maximales diffèrent nettement.
    expect(b.value.output.maxHeight!.value).toBeGreaterThan(a.value.output.maxHeight!.value * 2.9);
  });

  it("avertit quand l'angle est trop rasant pour être fiable", async () => {
    const res = await engine.run({ experiment: "projectile", launchSpeed: 20, launchAngleDeg: 3, gravity: G });
    if (!res.ok) throw new Error(res.error);
    expect(res.metadata.warnings.join(" ")).toContain("Angle de tir inférieur à 5°");
  });

  it("refuse un angle hors domaine", () => {
    expect(engine.validateInput({ experiment: "projectile", launchSpeed: 10, launchAngleDeg: 90 }).valid).toBe(false);
    expect(engine.validateInput({ experiment: "projectile", launchSpeed: 10, launchAngleDeg: -5 }).valid).toBe(false);
    expect(engine.validateInput({ experiment: "projectile", launchSpeed: 0, launchAngleDeg: 45 }).valid).toBe(false);
  });
});

describe("physics-mechanics — pendule simple", () => {
  it("calcule la période d'un pendule d'un mètre", async () => {
    // T = 2π√(L/g) = 2π√(1/9,81) = 2π×0,31928 = 2,0061 s
    const res = await engine.run({ experiment: "pendulum", length: 1, amplitudeDeg: 5, gravity: G });
    if (!res.ok) throw new Error(res.error);
    expect(res.value.output.period!.value).toBeCloseTo(2.0061, 3);
    expect(res.value.output.frequency!.value).toBeCloseTo(0.4985, 3);
  });

  it("vérifie la loi d'isochronisme approché : la masse n'intervient pas, seule la longueur", async () => {
    // Doubler la longueur multiplie la période par √2.
    const l1 = await engine.run({ experiment: "pendulum", length: 1, amplitudeDeg: 5, gravity: G });
    const l2 = await engine.run({ experiment: "pendulum", length: 2, amplitudeDeg: 5, gravity: G });
    if (!l1.ok || !l2.ok) throw new Error("échec");
    expect(l2.value.output.period!.value / l1.value.output.period!.value).toBeCloseTo(Math.SQRT2, 9);
  });

  it("avertit que le modèle linéarisé sous-estime la période au-delà de 15°", async () => {
    // À 30° : θ₀²/16 = (0,5236)²/16 = 0,01714 → 1,71 % d'erreur.
    const res = await engine.run({ experiment: "pendulum", length: 1, amplitudeDeg: 30, gravity: G });
    if (!res.ok) throw new Error(res.error);
    expect(res.value.pendulumLinearizationError).toBeCloseTo(0.01714, 4);
    expect(res.metadata.warnings.join(" ")).toContain("petits angles");
  });

  it("n'émet pas d'avertissement sous 15° où l'approximation est excellente", async () => {
    const res = await engine.run({ experiment: "pendulum", length: 1, amplitudeDeg: 10, gravity: G });
    if (!res.ok) throw new Error(res.error);
    expect(res.metadata.warnings.join(" ")).not.toContain("petits angles");
    // À 10°, l'erreur est de 0,19 % — négligeable.
    expect(res.value.pendulumLinearizationError).toBeLessThan(0.002);
  });

  it("propage l'incertitude de la longueur : u(T)/T = ½·u(L)/L", async () => {
    // u(L) = 0,01 m sur L = 1 m → u(T)/T = 0,5 % → u(T) = 0,01 s pour T ≈ 2,006 s
    const res = await engine.run({
      experiment: "pendulum",
      length: 1,
      lengthUncertainty: 0.01,
      amplitudeDeg: 5,
      gravity: G,
    });
    if (!res.ok) throw new Error(res.error);
    const relative = res.value.output.period!.uncertainty / res.value.output.period!.value;
    expect(relative).toBeCloseTo(0.005, 6);
  });
});

describe("physics-mechanics — contrat de moteur", () => {
  it("déclare son identité et son niveau", async () => {
    expect(engine.id).toBe(MECHANICS_ENGINE_ID);
    expect(engine.version).toBe(MECHANICS_ENGINE_VERSION);
    expect(engine.modelLevel).toBe("L1");
    expect(await engine.isAvailable()).toBe(true);
  });

  it("refuse une entrée invalide avec un message explicite, sans calculer", async () => {
    const res = await engine.run({ experiment: "free-fall", height: -5, gravity: G });
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error).toContain("hauteur");
    expect(res.metadata.status).toBe("error");
  });

  it("refuse une expérience inconnue", () => {
    const v = engine.validateInput({ experiment: "teleportation" });
    expect(v.valid).toBe(false);
    expect(v.issues[0]!.message).toContain("Expérience inconnue");
  });

  it("produit des métadonnées complètes et honnêtes", async () => {
    const res = await engine.run({ experiment: "free-fall", height: 10, gravity: G });
    if (!res.ok) throw new Error(res.error);
    expect(isCompleteMetadata(res.metadata)).toBe(true);
    expect(res.metadata.status).toBe("completed");
    expect(res.metadata.inputHash).toMatch(/^[0-9a-f]{64}$|^sha256-unavailable$/);
    expect(res.metadata.units).toMatchObject({ duration: "s", impactSpeed: "m/s" });
    expect(res.metadata.assumptions.length).toBeGreaterThan(0);
    expect(res.metadata.limitations.join(" ")).toContain("frottement");
  });

  it("est déterministe : deux exécutions donnent le même résultat physique", async () => {
    // Seuls `calculationId`, `createdAt` et `durationMs` varient — le résultat, lui, doit être identique.
    const a = await engine.run({ experiment: "projectile", launchSpeed: 12, launchAngleDeg: 35, gravity: G });
    const b = await engine.run({ experiment: "projectile", launchSpeed: 12, launchAngleDeg: 35, gravity: G });
    if (!a.ok || !b.ok) throw new Error("échec");
    expect(a.value.output.range!.value).toBe(b.value.output.range!.value);
    expect(a.value.trajectory).toEqual(b.value.trajectory);
    expect(a.metadata.inputHash).toBe(b.metadata.inputHash);
  });
});
