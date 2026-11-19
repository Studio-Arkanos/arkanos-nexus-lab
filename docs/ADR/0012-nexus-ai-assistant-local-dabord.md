# ADR-0012 — Phase 5 : NEXUS AI, assistant scientifique pédagogique local-d'abord

- **Statut** : acceptée
- **Date** : 2026-11-15
- **Auteurs** : Studio Arkanos / équipe NEXUS LAB

## Contexte

Le cahier des charges (§5.7) et le prompt maître (§9) définissent le module 07 (**NEXUS AI**) : expliquer des concepts à plusieurs niveaux, interpréter des résultats, déléguer tout calcul aux moteurs déterministes (sans jamais improviser de valeur dans le texte), citer les sources embarquées, reconnaître les données manquantes, appliquer les garde-fous de sécurité à toutes les requêtes en langage naturel, et fonctionner intégralement hors ligne sans service payant obligatoire.

## Décision

1. **Nouveau paquet `@nexus-lab/assistant-engine` (`packages/assistant-engine/`)** :
   - **Garde-fou unifié (`safety.ts`)** : combine les contrôles de `@nexus-lab/reaction-engine` et `@nexus-lab/biolab-engine` avec des règles dédiées refusant dès l'analyse toute demande de diagnostic médical, posologie, ordonnance, protocole opératoire, synthèse ou contournement de politique.
   - **Moteur déterministe `nexus-assistant 1.0.0` (niveau `L1`, `ScientificEngine`)** :
     - Délègue automatiquement les équations chimiques détectées à `balanceChemicalEquation` (`equation-balancer`, arithmétique rationnelle `BigInt`) et les calculs de masse molaire / composition massique à `molarMass` (`nexus-mass` / `@nexus-lab/chemistry`).
     - Recherche dans les jeux embarqués sourcés (`118` éléments PubChem, `30` molécules PubChem, `12` matériaux `CURATED_MATERIALS`, `14` réactions curées, `3` modèles cellulaires BioLab) en conservant explicitement les champs `null` / indisponibles.
     - Exploite un glossaire scientifique multi-niveaux (`discovery`, `lycee`, `superieur`) avec détection de pertinence bornée et repli explicite `out-of-scope` (« information non vérifiable sans inventer de valeur ») dès qu'aucune source embarquée ni moteur déterministe ne couvre la question.
     - Fournit une banque de questions d'entraînement sourcées (`QUIZ_BANK`) et un générateur déterministe de trames de compte rendu (`buildReportDraft`).
2. **Interface `/assistant` (`apps/web/src/features/assistant/AssistantPage.tsx`) et connecteur distant facultatif (`assistantClient.ts`)** :
   - 3 onglets opérationnels : *Assistant & Interprétation*, *Glossaire & Limites*, *Entraînement & Compte rendu* (export `.md`, copie, création de projet local et journalisation dans `labReportsStore`).
   - Connecteur rédactionnel compatible OpenAI HTTPS **désactivé par défaut**, strictement indisponible hors ligne, à clé API conservée uniquement en mémoire de session (jamais persistée sur disque), et alimenté uniquement par un contexte pré-filtré localement.
3. **Coques natives et locale anglaise** : toujours régies par [ADR-0005](0005-plateformes-natives-non-construites.md) et la feuille de route hors navigateur/SDK natif.

## Conséquences

- Les 8 modules et les 8 moteurs du cœur applicatif sont tous opérationnels et 100 % utilisables hors ligne en `0.8.0`.
- L'environnement de tests (`175/175` tests) vérifie le refus sécuritaire, l'exactitude des calculs délégués, l'aveu des limites hors périmètre et la présence d'enveloppes `CalculationMetadata` SHA-256 complètes.
