/**
 * Programme de chimie — Seconde.
 *
 * Une seule leçon est rédigée en entier pour l'instant : « la mole ». C'est un choix assumé (voir
 * `docs/AUDIT_ETUDE_PHASE0.md` §9) : valider la chaîne complète — contenu, formule, exercice corrigé
 * par le moteur réel, progression — avant d'en écrire trente autres.
 *
 * Le contenu scientifique suit le programme de chimie de Seconde sur un référentiel international
 * adapté. Les valeurs de masses molaires ne sont **jamais** écrites ici : elles sont calculées par
 * `@nexus-lab/chemistry` à l'exécution, à partir des masses atomiques du jeu de données périodique.
 */
import type { Domain } from "../types";

export const domaineQuantiteMatiere: Domain = {
  id: "quantite-matiere",
  grade: "seconde",
  subject: "chimie",
  title: "Quantité de matière",
  goal:
    "Savoir compter des entités chimiques (atomes, molécules, ions) avec une unité adaptée, et relier une masse pesée sur une balance à un nombre de moles.",
  order: 3,
  chapters: [
    {
      id: "la-mole",
      domainId: "quantite-matiere",
      title: "La mole et la masse molaire",
      prerequisites: ["Masse atomique", "Formule brute d'une molécule", "Proportionnalité"],
      order: 1,
      lessons: [
        {
          id: "mole-definition",
          chapterId: "la-mole",
          title: "Pourquoi les chimistes comptent en moles",
          hook:
            "Une cuillère d'eau contient plus de molécules que d'étoiles dans l'univers observable. Comment compter ce qu'on ne peut pas voir ?",
          minutes: 20,
          order: 1,
          tool: {
            route: "/molecules",
            query: { q: "H2O" },
            label: "Ouvrir la fiche de l'eau",
          },
          sections: [
            {
              id: "le-probleme",
              title: "1. Le problème du comptage",
              body: {
                college:
                  "Tu ne peux pas compter les molécules d'eau une par une : elles sont trop petites et trop nombreuses. Alors les chimistes font comme un épicier : ils pèsent. Mais au lieu de compter en grammes, ils comptent en « paquets ». Un paquet de molécules, c'est une mole.",
                lycee:
                  "Une mole est la quantité de matière d'un système contenant exactement 6,022 140 76 × 10²³ entités (atomes, molécules, ions, électrons). Ce nombre, la constante d'Avogadro N_A, s'exprime en mol⁻¹. C'est une constante de proportionnalité, pas une approximation : elle a été fixée par convention en 2019.",
                adulte:
                  "La mole est l'unité de quantité de matière du Système international, définie depuis 2019 par la constante d'Avogadro. Le choix de ce nombre n'est pas arbitraire : il correspond au nombre d'atomes de carbone 12 dans 12 g de carbone 12. Avant 2019, la mole était définie par la masse du carbone 12 ; désormais, c'est la constante qui est fixée et la masse qui en découle.",
              },
              formula: "N_A = 6,022 × 10²³ mol⁻¹",
              formulaLegend: [
                "N_A : constante d'Avogadro, nombre d'entités par mole",
                "L'exposant 23 indique le nombre de zéros : 602 200 000 000 000 000 000 000",
              ],
            },
            {
              id: "la-formule",
              title: "2. Relier le nombre de moles au nombre d'entités",
              body: {
                college:
                  "Si une mole contient toujours 6,022 × 10²³ molécules, alors deux moles en contiennent deux fois plus. C'est une simple multiplication. Le nombre de molécules, c'est le nombre de moles multiplié par le contenu d'un paquet.",
                lycee:
                  "La quantité de matière n (en mol) et le nombre d'entités N sont reliés par N = n × N_A. Réciproquement, n = N / N_A. Ces deux formes sont équivalentes : c'est la même relation lue dans les deux sens.",
                adulte:
                  "Cette relation est une proportionnalité directe, ce qui la rend très commode : doubler la quantité de matière double le nombre d'entités, quelle que soit la substance. C'est exactement ce qui permet de traiter une réaction chimique avec des coefficients entiers.",
              },
              formula: "N = n × N_A",
              formulaLegend: [
                "N : nombre d'entités (sans unité)",
                "n : quantité de matière (mol)",
                "N_A : constante d'Avogadro (mol⁻¹)",
              ],
            },
            {
              id: "masse-molaire",
              title: "3. De la mole à la balance : la masse molaire",
              body: {
                college:
                  "Sur une balance, on lit des grammes, pas des moles. Il faut donc une passerelle entre les deux : la masse molaire. Elle dit combien pèse une mole de la substance. Pour une molécule, on additionne les masses atomiques de ses atomes.",
                lycee:
                  "La masse molaire M d'une molécule est la somme des masses molaires atomiques de ses éléments, pondérées par leurs nombres d'atomes dans la formule. Elle s'exprime en g·mol⁻¹. On relie alors masse, masse molaire et quantité de matière par n = m / M.",
                adulte:
                  "La masse molaire moléculaire se calcule à partir des masses atomiques standard (tableau périodique). Attention à la nuance : la masse molaire d'un échantillon réel peut différer légèrement de la valeur calculée, car les masses atomiques standard sont des moyennes pondérées par l'abondance isotopique naturelle. Pour le carbone, 12,011 g·mol⁻¹ tient compte du ¹³C présent dans tout échantillon naturel.",
              },
              formula: "n = m / M",
              formulaLegend: [
                "n : quantité de matière (mol)",
                "m : masse de l'échantillon (g)",
                "M : masse molaire (g·mol⁻¹)",
              ],
            },
          ],
          exercises: [
            {
              id: "masse-molaire-eau",
              kind: "molar-mass",
              prompt:
                "Calculez la masse molaire de l'eau, de formule H₂O. Donnez le résultat en g·mol⁻¹, arrondi au centième.",
              input: { kind: "molar-mass", formula: "H2O" },
              tolerance: 0.01,
              unit: "g/mol",
              hint:
                "Additionnez la masse molaire de deux atomes d'hydrogène et d'un atome d'oxygène. Les valeurs sont dans la fiche de chaque élément.",
              method:
                "M(H₂O) = 2 × M(H) + 1 × M(O). Attention : la formule H₂O signifie deux atomes d'hydrogène, pas un.",
            },
            {
              id: "mole-depuis-masse-eau",
              kind: "mole-from-mass",
              prompt:
                "On pèse 18,0 g d'eau (M = 18,015 g·mol⁻¹). Quelle quantité de matière cela représente-t-il ? Résultat en mol, arrondi au millième.",
              input: { kind: "mole-from-mass", formula: "H2O", massG: 18.0 },
              tolerance: 0.02,
              unit: "mol",
              hint: "Utilisez n = m / M. La masse est divisée par la masse molaire.",
              method:
                "n = m / M = 18,0 / 18,015. Le résultat est logiquement très proche de 1 mol : 18,0 g est presque exactement une mole d'eau.",
            },
            {
              id: "masse-depuis-mole-sel",
              kind: "mass-from-mole",
              prompt:
                "Quelle masse faut-il peser pour obtenir 0,250 mol de chlorure de sodium (NaCl) ? Résultat en g, arrondi au dixième.",
              input: { kind: "mass-from-mole", formula: "NaCl", moles: 0.25 },
              tolerance: 0.02,
              unit: "g",
              hint: "La relation n = m / M se réécrit m = n × M. Un quart de mole pèse un quart de la masse molaire.",
              method:
                "m = n × M = 0,250 × M(NaCl). M(NaCl) = M(Na) + M(Cl).",
            },
          ],
          references: [
            {
              label:
                "BIPM — Système international d'unités, 9e édition (2019), définition de la mole",
              url: "https://www.bipm.org/fr/publications/si-brochure",
              kind: "institution",
            },
            {
              label: "IUPAC — masse atomique standard et constante d'Avogadro",
              url: "https://iupac.org/",
              kind: "institution",
            },
            {
              label:
                "Masses atomiques du jeu de données embarqué (`scientific-data/periodic-table/elements.json`)",
              url: null,
              kind: "dataset",
            },
          ],
        },
      ],
    },
  ],
};
