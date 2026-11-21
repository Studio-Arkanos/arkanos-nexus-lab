/**
 * @nexus-lab/physics-engine — physique pour NEXUS LAB.
 *
 * Briques :
 * - `units/dimensions.ts` — grandeurs dimensionnées et conversions (`dimension-v1`) ;
 * - `units/uncertainty.ts` — propagation des incertitudes (`uncertainty-v1`) ;
 * - `mechanics/` — expériences de mécanique (`physics-mechanics`).
 *
 * Aucune dépendance d'exécution hors workspace ; aucun aléatoire, aucune horloge.
 */
export * from "./units/dimensions";
export * from "./units/uncertainty";
export * from "./mechanics/mechanicsEngine";
export * from "./study/studyPath";
