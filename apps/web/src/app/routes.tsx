import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Loading } from "@/components/ui";

const HomePage = lazy(() => import("@/features/home/HomePage"));
const PeriodicTablePage = lazy(() => import("@/features/atoms/PeriodicTablePage"));
const ElementDetailPage = lazy(() => import("@/features/atoms/ElementDetailPage"));
const ElementComparePage = lazy(() => import("@/features/atoms/ElementComparePage"));
const MoleculeLibraryPage = lazy(() => import("@/features/molecules/MoleculeLibraryPage"));
const MoleculeStudioPage = lazy(() => import("@/features/molecules/MoleculeStudioPage"));
const MoleculeDetailPage = lazy(() => import("@/features/molecules/MoleculeDetailPage"));
const ProjectsPage = lazy(() => import("@/features/projects/ProjectsPage"));
const ProjectDetailPage = lazy(() => import("@/features/projects/ProjectDetailPage"));
const LibraryPage = lazy(() => import("@/features/library/LibraryPage"));
const SettingsPage = lazy(() => import("@/features/settings/SettingsPage"));
const SimulationsPage = lazy(() => import("@/features/simulations/SimulationsPage"));
const MaterialsPage = lazy(() => import("@/features/materials/MaterialsPage"));
const LabPage = lazy(() => import("@/features/lab/LabPage"));
const BioLabPage = lazy(() => import("@/features/biolab/BioLabPage"));
const AssistantPage = lazy(() => import("@/features/assistant/AssistantPage"));
const PhysicsPage = lazy(() => import("@/features/physics/PhysicsPage"));
// Étude : programme de chimie (nouveau contenu) et parcours guidés historiques (`StudyPage`).
// La pause avait démonté les parcours ; ils sont remontés sous /etude/parcours pour ne rien perdre.
// Le fichier reste en place, intact, pour une réactivation par simple changement de statut.
const StudyCurriculumPage = lazy(() => import("@/features/study/StudyCurriculumPage"));
const StudyLessonPage = lazy(() => import("@/features/study/StudyLessonPage"));
const StudyPage = lazy(() => import("@/features/study/StudyPage"));
const ComingSoonPage = lazy(() => import("@/features/placeholders/ComingSoonPage"));
const NotFoundPage = lazy(() => import("@/features/placeholders/NotFoundPage"));

export function AppRoutes() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/elements" element={<PeriodicTablePage />} />
        <Route path="/elements/comparer" element={<ElementComparePage />} />
        <Route path="/elements/:z" element={<ElementDetailPage />} />
        <Route path="/molecules" element={<MoleculeLibraryPage />} />
        <Route path="/molecules/atelier" element={<MoleculeStudioPage />} />
        <Route path="/molecules/:id" element={<MoleculeDetailPage />} />
        <Route path="/bibliotheque" element={<LibraryPage />} />
        <Route path="/projets" element={<ProjectsPage />} />
        <Route path="/projets/:id" element={<ProjectDetailPage />} />
        <Route path="/parametres" element={<SettingsPage />} />
        <Route path="/simulations" element={<SimulationsPage />} />
        <Route path="/materiaux" element={<MaterialsPage />} />
        <Route path="/labo" element={<LabPage />} />
        <Route path="/biolab" element={<BioLabPage />} />
        <Route path="/physique" element={<PhysicsPage />} />
        {/* Mode Étude en pause (MODULES.status === "paused") : les trois anciennes routes affichent
            une explication au lieu des parcours. Aucun lien du menu ne pointe plus ici ; on garde les
            routes pour que les adresses directes ne finissent pas en 404 silencieuse. */}
        <Route path="/etude" element={<StudyCurriculumPage />} />
        <Route path="/etude/lecon/:lessonId" element={<StudyLessonPage />} />
        <Route path="/etude/parcours" element={<StudyPage />} />
        <Route path="/etude/parcours/:pathId" element={<StudyPage />} />
        <Route path="/etude/parcours/:pathId/:stepIndex" element={<StudyPage />} />
        <Route path="/assistant" element={<AssistantPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
export { ComingSoonPage };
