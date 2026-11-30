import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./styles/tokens.css";
import "./index.css";
import App from "./App";
import {
  applyThemeToDocument,
  loadSavedPalette,
  loadSavedThemeMode,
} from "./components/ThemePicker";

// Apply saved palette + Dark/Light mode synchronously before mount to prevent theme flash.
applyThemeToDocument(loadSavedPalette(), loadSavedThemeMode());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
