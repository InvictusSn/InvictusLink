/// <reference types="vite/client" />

import type { BridgeApi } from "../electron/preload";

declare global {
  interface Window {
    bridgeApi: BridgeApi;
  }
}

export {};
