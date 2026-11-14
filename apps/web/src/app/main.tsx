import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/orbitron/500.css";
import "@fontsource/orbitron/700.css";
import "@fontsource/rajdhani/400.css";
import "@fontsource/rajdhani/500.css";
import "@fontsource/rajdhani/600.css";
import "@fontsource/share-tech-mono/400.css";
import "@/styles/tokens.css";
import "@/styles/base.css";
import App from "./App";

const el = document.getElementById("root");
if (!el) throw new Error("Élément racine #root introuvable.");
createRoot(el).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
