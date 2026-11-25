/**
 * Tests du catalogue de l'Atlas biologique (`biolab-atlas-v1`).
 *
 * Trois familles, par ordre d'importance :
 * 1. **Intégrité de la provenance** — aucune ressource sans licence vérifiée, sans auteur, sans URL
 *    de source. C'est l'exigence centrale du brief : une illustration mal créditée est un problème
 *    juridique, pas un détail d'affichage.
 * 2. **Sécurité** — le nettoyage SVG doit réellement retirer scripts et gestionnaires d'événements.
 * 3. **Fonctionnement** — chargement des fichiers réels, recherche, filtres.
 */
import { describe, expect, it } from "vitest";
import {
  ATLAS_LICENSES,
  ATLAS_PENDING,
  ATLAS_RESOURCES,
  atlasLicense,
  atlasResource,
  atlasTotalBytes,
  isRedistributable,
  loadAtlasSvg,
  normalizeAtlasText,
  resourcesForStructure,
  sanitizeSvg,
  searchAtlas,
} from "./atlasCatalog";

describe("atlas — intégrité de la provenance", () => {
  it("déclare des ressources et une licence pour chacune, sans licence orpheline", () => {
    expect(ATLAS_RESOURCES.length).toBeGreaterThan(0);
    expect(ATLAS_LICENSES.length).toBeGreaterThan(0);
    // Une licence redistribuable déclarée mais portée par aucune ressource est du bruit dans le
    // filtre de l'interface. Les licences restrictives (non commerciales, tous droits réservés)
    // font exception : elles existent comme vocabulaire pour qualifier les sources écartées.
    for (const lic of ATLAS_LICENSES) {
      if (!lic.commercialUseAllowed) continue;
      expect(
        ATLAS_RESOURCES.some((r) => r.licenseId === lic.id),
        `licence redistribuable déclarée sans ressource : ${lic.id}`,
      ).toBe(true);
    }
  });

  it("chaque ressource a une licence connue, un auteur, une source et une date de vérification", () => {
    for (const r of ATLAS_RESOURCES) {
      expect(atlasLicense(r.licenseId), `licence inconnue pour ${r.id}`).not.toBeNull();
      expect(r.author.length).toBeGreaterThan(0);
      expect(r.sourceUrl.startsWith("https://")).toBe(true);
      expect(r.licenseVerifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      // La méthode de vérification doit être décrite : « vérifié » sans dire comment ne vaut rien.
      expect(r.licenseVerifiedHow.length).toBeGreaterThan(40);
      // L'attribution doit nommer l'auteur réel ET la source : « via BioIcons » ne suffit pas,
      // c'est Servier ou SwissBioPics qui doivent être crédités.
      const authorKey = (r.author.split("—")[0] ?? r.author).trim().slice(0, 10);
      expect(r.attribution).toContain(authorKey);
      expect(r.attribution.length).toBeGreaterThan(20);
    }
  });

  it("aucune ressource embarquée n'est en attente ou restreinte", () => {
    for (const r of ATLAS_RESOURCES) {
      expect(r.validationStatus).toBe("verified");
      expect(isRedistributable(r), `${r.id} ne devrait pas être redistribuable`).toBe(true);
    }
  });

  it("les ressources non intégrées sont documentées avec une raison, jamais silencieusement omises", () => {
    expect(ATLAS_PENDING.length).toBeGreaterThan(0);
    for (const p of ATLAS_PENDING) {
      expect(p.reasonFr.length).toBeGreaterThan(50);
      expect(p.nextStepFr.length).toBeGreaterThan(30);
      expect(p.sourceUrl.startsWith("https://")).toBe(true);
    }
  });

  it("aucune ressource en attente n'apparaît dans le catalogue redistribuable", () => {
    const pendingIds = new Set(ATLAS_PENDING.map((p) => p.id));
    for (const r of ATLAS_RESOURCES) expect(pendingIds.has(r.id)).toBe(false);
  });

  it("les identifiants sont uniques dans les deux listes", () => {
    expect(new Set(ATLAS_RESOURCES.map((r) => r.id)).size).toBe(ATLAS_RESOURCES.length);
    expect(new Set(ATLAS_PENDING.map((p) => p.id)).size).toBe(ATLAS_PENDING.length);
  });

  it("ne prétend jamais qu'un fichier est vérifié sans taille ni format", () => {
    for (const r of ATLAS_RESOURCES) {
      expect(r.bytes).toBeGreaterThan(0);
      expect(r.format).toBe("SVG");
      // Le viewBox est nécessaire pour un rendu correct : son absence serait un défaut d'intégration.
      expect(r.viewBox).toMatch(/^[\d.\s-]+$/);
    }
  });
});

describe("atlas — sécurité du rendu SVG", () => {
  it("retire les balises script", () => {
    const { svg, removed } = sanitizeSvg('<svg><script>alert(1)</script><circle r="1"/></svg>');
    expect(svg).not.toContain("<script");
    expect(svg).not.toContain("alert(1)");
    expect(removed).toBeGreaterThan(0);
  });

  it("retire les gestionnaires d'événements, quelle que soit la casse ou les quotes", () => {
    const { svg } = sanitizeSvg('<svg><rect ONLOAD="x()" onclick=\'y()\'/><g onMouseOver="z()"/></svg>');
    expect(svg).not.toMatch(/onload/i);
    expect(svg).not.toMatch(/onclick/i);
    expect(svg).not.toMatch(/onmouseover/i);
  });

  it("retire les références externes et les URI javascript", () => {
    const { svg } = sanitizeSvg(
      '<svg><image href="https://exemple.test/x.png"/><use xlink:href="javascript:alert(1)"/></svg>',
    );
    expect(svg).not.toContain("https://exemple.test");
    expect(svg).not.toContain("javascript:");
  });

  it("retire foreignObject, ENTITY et DOCTYPE", () => {
    const { svg } = sanitizeSvg(
      '<!DOCTYPE svg><svg><!ENTITY x "y"><foreignObject><div>x</div></foreignObject></svg>',
    );
    expect(svg).not.toContain("<!DOCTYPE");
    expect(svg).not.toContain("<!ENTITY");
    expect(svg).not.toContain("foreignObject");
  });

  it("laisse intact un SVG légitime", () => {
    const clean = '<svg viewBox="0 0 10 10"><path d="M0 0 L10 10" fill="#fff"/></svg>';
    const { svg, removed } = sanitizeSvg(clean);
    expect(svg).toBe(clean);
    expect(removed).toBe(0);
  });
});

describe("atlas — chargement et recherche", () => {
  it("charge réellement le contenu d'une ressource vérifiée et le nettoie", async () => {
    const raw = await loadAtlasSvg("bioicons-mitochondria");
    expect(raw).not.toBeNull();
    expect(raw!.length).toBeGreaterThan(500);
    expect(raw).toContain("<svg");
    // Le fichier réel ne contient aucun motif dangereux. Le nettoyage retire seulement le
    // commentaire d'export laissé par Inkscape (« Created with Inkscape »), ce qui est attendu :
    // il ne reste ni script, ni gestionnaire d'événement, ni référence externe.
    const { svg } = sanitizeSvg(raw!);
    expect(svg).toContain("<svg");
    expect(svg).not.toMatch(/<script/i);
    expect(svg).not.toMatch(/\son[a-z]+\s*=/i);
    expect(svg).not.toContain("javascript:");
  });

  it("renvoie null pour une ressource inconnue, sans lever d'exception", async () => {
    await expect(loadAtlasSvg("ressource-qui-nexiste-pas")).resolves.toBeNull();
  });

  it("rattache les ressources aux organites du modèle cellulaire", () => {
    expect(resourcesForStructure("mitochondria").map((r) => r.id)).toContain("bioicons-mitochondria");
    expect(resourcesForStructure("organite-imaginaire")).toEqual([]);
  });

  it("recherche par texte, sans tenir compte des accents ni de la casse", () => {
    expect(searchAtlas({ text: "RETICULUM" }).map((r) => r.id)).toContain("bioicons-endoplasmic-reticulum");
    expect(searchAtlas({ text: "réticulum" })).toHaveLength(searchAtlas({ text: "RETICULUM" }).length);
    expect(searchAtlas({ text: "jaiganesh" }).length).toBeGreaterThanOrEqual(4);
  });

  it("filtre par type de ressource et par licence", () => {
    // Aucune ressource 3D n'est encore intégrée : c'est une limite connue, pas une propriété à
    // conserver. Le test vérifie que le filtre fonctionne, pas que le catalogue reste figé.
    expect(searchAtlas({ resourceType: "model_3d" })).toEqual([]);
    expect(searchAtlas({ resourceType: "diagram_2d" }).length).toBe(ATLAS_RESOURCES.length);

    // Chaque licence déclarée doit correspondre exactement aux ressources qui la portent :
    // c'est ce qui garantit qu'un filtre ne mélange pas CC0 et CC BY.
    for (const lic of ATLAS_LICENSES) {
      const filtered = searchAtlas({ licenseId: lic.id });
      expect(filtered.length).toBe(ATLAS_RESOURCES.filter((r) => r.licenseId === lic.id).length);
    }
    expect(searchAtlas({ licenseId: "cc-by-3.0" }).length).toBeGreaterThan(0);
    expect(searchAtlas({ licenseId: "cc0-1.0" }).length).toBeGreaterThan(0);
  });

  it("toute licence à attribution obligatoire impose une chaîne d'attribution complète", () => {
    // C'est la contrepartie concrète de CC BY : le crédit n'est pas décoratif, c'est la condition
    // d'usage. Une ressource CC BY sans auteur ou sans crédit affichable est un manquement juridique.
    for (const r of ATLAS_RESOURCES) {
      const lic = atlasLicense(r.licenseId);
      expect(lic).not.toBeNull();
      if (!lic) continue;
      if (lic.attributionRequired) {
        expect(r.attribution.trim().length).toBeGreaterThan(0);
        expect(r.author.trim().length).toBeGreaterThan(0);
        expect(r.licenseUrl).toBeTruthy();
        // La source doit être citable : sans URL, l'attribution est invérifiable.
        expect(r.sourceUrl).toMatch(/^https:\/\//);
      }
    }
  });

  it("chaque ressource intégrée cite une source et une licence réellement déclarées", () => {
    for (const r of ATLAS_RESOURCES) {
      expect(ATLAS_LICENSES.some((l) => l.id === r.licenseId)).toBe(true);
      expect(r.sourceName.trim().length).toBeGreaterThan(0);
      expect(r.licenseVerifiedHow.trim().length).toBeGreaterThan(0);
      expect(r.licenseVerifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("normalise accents et espaces", () => {
    expect(normalizeAtlasText("  Réticulum  ")).toBe("reticulum");
    expect(normalizeAtlasText("MITOCHONDRIE")).toBe("mitochondrie");
  });

  it("expose des accesseurs qui renvoient null plutôt que de lever une erreur", () => {
    expect(atlasResource("inconnu")).toBeNull();
    expect(atlasLicense("cc0-1.0")?.attributionRequired).toBe(false);
    expect(atlasTotalBytes()).toBeGreaterThan(0);
  });
});
