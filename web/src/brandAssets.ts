/**
 * Centralized visual asset references for the Invictus Link Web Workspace.
 * Source of truth: assets/manifest.json & assets/manifest.ts
 */
export const WEB_BRAND_ASSETS = {
  favicon: {
    assetId: "app-icon-link",
    src: "./favicon.svg",
  },
  appIcon: {
    assetId: "app-icon-link",
    src: "./brand/icon-link.png",
  },
  welcomeBackdrop: {
    dark: {
      assetId: "bg-meridian-horizon-dark",
      src: "./brand/welcome-dark.webp",
    },
    light: {
      assetId: "bg-meridian-atelier-light",
      src: "./brand/welcome-light.webp",
    },
  },
  emptyWorkspace: {
    dark: {
      assetId: "ill-workspace-ready-dark",
      src: "./brand/empty-workspace-dark.webp",
    },
    light: {
      assetId: "ill-workspace-ready-light",
      src: "./brand/empty-workspace-light.webp",
    },
  },
} as const;
