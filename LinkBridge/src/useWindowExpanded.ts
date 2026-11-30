import { useEffect, useState } from "react";

export interface WindowLayoutState {
  /** True when wide enough (>= 800px) for the 2-column Desktop Command Hub. */
  expanded: boolean;
  /** True only when maximized or fullscreen (triggers the twinkling starfield + constellation tagline). */
  fullscreen: boolean;
}

function readWindowLayout(): WindowLayoutState {
  if (typeof window === "undefined") {
    return { expanded: false, fullscreen: false };
  }
  const margin = 40;
  const maximized =
    window.outerWidth >= window.screen.availWidth - margin &&
    window.outerHeight >= window.screen.availHeight - margin;
  const isFullscreen = Boolean(document.fullscreenElement);
  return {
    expanded: window.innerWidth >= 800,
    fullscreen: maximized || isFullscreen,
  };
}

export function useWindowExpanded(): WindowLayoutState {
  const [layout, setLayout] = useState<WindowLayoutState>(() => readWindowLayout());

  useEffect(() => {
    const check = () => setLayout(readWindowLayout());
    check();
    window.addEventListener("resize", check);
    document.addEventListener("fullscreenchange", check);
    return () => {
      window.removeEventListener("resize", check);
      document.removeEventListener("fullscreenchange", check);
    };
  }, []);

  return layout;
}
