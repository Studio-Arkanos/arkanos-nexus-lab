# ADR-0018 — Physique : briques transversales d'abord, solutions analytiques plutôt qu'intégration

- **Statut** : acceptée
- **Date** : 2026-11-15
- **Version** : 0.12
- **Remplace** : rien (premier ADR du domaine physique)

## Contexte

Le brief de mise à jour majeure place un **moteur de simulation physique** parmi les huit capacités
encore absentes de NEXUS LAB. L'application couvre déjà la chimie (13 réactions, laboratoire virtuel,
RDKit L2), la cristallographie et la biologie éducative, mais **aucune grandeur physique n'existe** :
pas de notion d'unité, pas de propagation d'incertitude, aucun calcul de mouvement.

Deux questions de conception se posaient à l'ouverture du palier 4 :

1. **Quel(s) domaine(s) physique(s) ouvrir ?** Mécanique, électricité, thermodynamique, optique.
2. **Comment simuler ?** Intégrer numériquement des équations différentielles, ou résoudre
   analytiquement les cas fermés ?

Contraintes héritées du reste du projet : cible **PC Windows 8 + Opera (Chromium ≈ 109)** avec un
bundle déjà à **11 Mo** et un précache de 107 entrées ; règle du brief selon laquelle une nouvelle
capacité doit **étendre** les briques existantes, jamais les dupliquer ; exigence permanente
d'afficher hypothèses et limites avec chaque résultat.

## Décision

### 1. Ouvrir les briques transversales avant tout domaine

`dimension-v1` (dimensions SI, conversions) et `uncertainty-v1` (propagation GUM) sont écrites
**avant** la moindre expérience. Elles sont sans dépendance, sans aléatoire et sans horloge.

Raison : les quatre domaines physiques partagent exactement ces deux besoins. Ouvrir un domaine
sans elles obligerait soit à les réécrire quatre fois, soit à faire des calculs sans unités ni
incertitudes — c'est-à-dire à produire des nombres qui *ressemblent* à de la physique. En les posant
d'abord, électricité, thermodynamique et optique n'auront plus qu'à décrire leurs formules.

Corollaire assumé : **un seul domaine est livré** en 0.12 (la mécanique). Un domaine complet et
honnête vaut mieux que quatre domaines à moitié faits, et le palier suivant reprendra l'ouvrage sans
dette technique.

### 2. Résoudre analytiquement, ne pas intégrer

Les trois expériences de mécanique sont des cas **fermés**, à solution exacte. Aucune n'intègre
d'équation différentielle par pas de temps.

Trois raisons, dans l'ordre d'importance :

1. **Vérifiabilité.** Un élève peut refaire `T = 2π√(L/g)` à la main et retrouver 2,0061 s pour
   `L = 1 m`. Il ne peut pas refaire une intégration RK4 à 10⁴ pas. Un outil pédagogique dont on ne
   peut pas vérifier le résultat enseigne la confiance aveugle, pas la physique.
2. **Reproductibilité.** Un intégrateur dépend du pas, de l'ordre, et de l'accumulation flottante :
   deux machines peuvent diverger. Les solutions analytiques sont identiques au bit près, ce qui
   rend les tests de non-régression possibles (et ils ont trouvé un vrai défaut, voir plus bas).
3. **Coût machine.** L'intégration est la seule partie coûteuse en CPU. Sur un poste modeste,
   quelques multiplications valent mieux qu'une boucle de 10⁴ itérations à chaque déplacement de
   curseur. Aucun Web Worker n'a donc été nécessaire pour ce moteur, contrairement à RDKit ou au
   labo de chimie.

L'échantillonnage des trajectoires (40 pas fixes) sert **uniquement au tracé** : il ne participe pas
au calcul des grandeurs affichées.

### 3. La gravité est un paramètre, pas une constante

`g` est saisissable (1,62 m/s² Lune … 24,79 m/s² Jupiter) avec son incertitude, et cette incertitude
est propagée jusqu'au résultat. Coder `9,81` en dur aurait rendu le module incapable de simuler un
autre astre et, surtout, aurait laissé croire que la gravité est connue exactement — ce qui est faux
au niveau de précision où les incertitudes de hauteur et de longueur sont traitées.

### 4. Refuser plutôt que deviner

- Une conversion entre dimensions différentes **lève une erreur** et le message du moteur est affiché
  tel quel ; l'interface ne remplace jamais un refus par un tiret muet.
- Une entrée hors domaine (angle ≥ 90°, longueur nulle, hauteur négative) est **rejetée** avec un
  message nommant la grandeur fautive.
- L'écart du modèle linéarisé du pendule (`θ₀²/16`) est **calculé et affiché**, avec un avertissement
  au-delà de 15° : la valeur est présentée comme une borne inférieure, pas comme la période exacte.

### 5. Pas de nouvelle dépendance

Aucune bibliothèque de physique, de graphiques ou d'unités n'a été ajoutée. Les tracés sont du SVG
pur, sur le modèle de `LabCharts.tsx`. L'impact mesuré sur le bundle est de **+39 Kio** et
**+2 entrées** de précache.

## Conséquences

### Positives

- Les tests de non-régression ont immédiatement trouvé un défaut réel : la période du pendule était
  divisée par π, parce que `propagateUnary` avait reçu une fonction de transformation au lieu d'une
  dérivée. Sans référence analytique indépendante, ce bug serait resté invisible (le résultat
  « ressemblait » à une période).
- Les prochains domaines physiques n'auront aucune brique à réécrire.
- Les résultats sont vérifiables à la main ; les limites sont affichées, pas dissimulées.
- Aucun coût perceptible sur la cible matérielle modeste : pas de WebGL, pas d'animation, pas de
  boucle de rendu.

### Négatives / dettes assumées

- **Un seul domaine livré.** L'électricité, la thermodynamique et l'optique restent absentes ; la
  page Physique porte une seule expérience par type, pas un atelier de construction libre.
- **Le modèle linéarisé du pendule n'est pas corrigé.** On affiche l'erreur au lieu de la calculer
  exactement (intégrale elliptique) : c'est cohérent avec la règle « refuser plutôt que deviner »,
  mais un utilisateur qui veut la période exacte à 40° ne l'obtient pas.
- **L'amplitude du pendule n'est pas propagée** dans l'incertitude, alors que la théorie linéarisée
  en dépend. C'est déclaré dans l'interface.
- **Rien n'est vérifié sur le PC réel du fondateur.** Aucun navigateur n'est disponible dans
  l'environnement de développement ; l'analyse de coût (SVG statique) est un raisonnement, pas une
  mesure.

## Alternatives écartées

| Alternative | Pourquoi écartée |
| --- | --- |
| Intégration numérique (RK4) dès 0.12 | Résultats dépendants du pas, invérifiables à la main, coût CPU inutile sur la cible |
| Ouvrir 4 domaines en parallèle | Quatre implémentations partielles sans briques communes, donc quatre fois la dette |
| Ajouter `mathjs` / une librairie d'unités | +150 à 600 Kio pour un besoin couvert par 250 lignes sans dépendance, sur un bundle déjà à 11 Mo |
| Coder `g = 9,81` en constante | Empêche de simuler un autre astre et suggère à tort une gravité connue exactement |
| Utiliser `toFixed` pour l'affichage des incertitudes | Biais binaire : sous-annonce l'erreur sur certaines valeurs, ce qui est scientifiquement fautif |
| Moteur en Web Worker | Calcul analytique de quelques multiplications : le transfert de messages coûterait plus cher que le calcul |

## Références

- `packages/physics-engine/src/units/dimensions.ts` — `dimension-v1`
- `packages/physics-engine/src/units/uncertainty.ts` — `uncertainty-v1`
- `packages/physics-engine/src/mechanics/mechanicsEngine.ts` — `physics-mechanics 1.0.0`
- `packages/physics-engine/src/unites.test.ts`, `mechanics.test.ts` — références analytiques
- `docs/SCIENTIFIC_MODELS.md` §11 quinquies — description des modèles
- [ADR-0002](0002-moteurs-deterministes-et-metadonnees.md) — moteurs déterministes et métadonnées
