import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import manifestIndex from "@data/manifests/index.json";
import elementsManifest from "@data/manifests/periodic-table.manifest.json";
import compoundsManifest from "@data/manifests/reference-compounds.manifest.json";
import { elementRepository } from "@/scientific/elementRepository";
import { moleculeRepository } from "@/scientific/moleculeRepository";

const DATA_DIR = resolve(__dirname, "../../../../scientific-data");

describe("manifestes des jeux de données (cahier des charges §9.4, §14)", () => {
  it("l'index liste les deux jeux de données embarqués avec les bons identifiants et effectifs", () => {
    const ids = manifestIndex.datasets.map((d) => d.datasetId).sort();
    expect(ids).toEqual([elementRepository.dataset.datasetId, moleculeRepository.index.datasetId].sort());
    expect(manifestIndex.datasets.find((d) => d.kind === "periodic-table")?.recordCount).toBe(elementRepository.all().length);
    expect(manifestIndex.datasets.find((d) => d.kind === "reference-compounds")?.recordCount).toBe(moleculeRepository.all().length);
  });

  it("chaque manifeste déclare source, licence, transformations et état de vérification", () => {
    for (const m of [elementsManifest, compoundsManifest]) {
      expect(m.source.provider).toContain("PubChem");
      expect(m.source.license.length).toBeGreaterThan(0);
      expect(m.transformations.length).toBeGreaterThan(0);
      expect(m.verification.status).toBe("automated-checks");
      expect(m.datasetVersion).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("les empreintes SHA-256 des fichiers correspondent aux fichiers présents (manifestes à jour)", () => {
    for (const f of [...elementsManifest.files, ...compoundsManifest.files]) {
      const buf = readFileSync(resolve(DATA_DIR, f.path));
      expect(createHash("sha256").update(buf).digest("hex"), f.path).toBe(f.sha256);
      expect(buf.length, f.path).toBe(f.bytes);
    }
  });

  it("les fiches sans conformère 3D PubChem sont celles annoncées, et toutes ont une structure 3D (construite au besoin)", () => {
    const all = moleculeRepository.all();
    const withoutConformer = all.filter((m) => (m.sdf3dOrigin ?? "pubchem-conformer") !== "pubchem-conformer").map((m) => m.id);
    expect(withoutConformer.sort()).toEqual([...compoundsManifest.recordsWithout3dConformer].sort());
    expect(all.every((m) => m.has3d)).toBe(true);
    expect(all.filter((m) => m.sdf3dOrigin === "pubchem-conformer").length).toBe(compoundsManifest.recordsWith3dConformer);
  });
});
