"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export type MapStage = "create" | "read" | "frame" | "connect" | "edit" | "explore" | "present";
type CommitTransition = () => void;
interface MapNavigation {
  mode: MapStage;
  modeRef: RefObject<MapStage>;
  isMapRevealPending: boolean;
  transitionToMode: (nextMode: MapStage, commit?: CommitTransition) => boolean;
  revealPreparedMap: (nextMode: MapStage, commit?: CommitTransition) => void;
}

/** Owns stage timing only; the persistent Paper canvas owns the map camera. */
export function useMapNavigation(initialMode: MapStage = "create"): MapNavigation {
  const [mode, setMode] = useState<MapStage>(initialMode);
  const modeRef = useRef<MapStage>(initialMode);
  const [isMapRevealPending, setIsMapRevealPending] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);
  const frameRef = useRef<number | undefined>(undefined);

  const cancelReveal = useCallback((): void => {
    window.clearTimeout(timerRef.current);
    if (frameRef.current !== undefined) window.cancelAnimationFrame(frameRef.current);
    timerRef.current = undefined;
    frameRef.current = undefined;
  }, []);
  const transitionToMode = useCallback((nextMode: MapStage, commit?: CommitTransition): boolean => {
    cancelReveal();
    setIsMapRevealPending(false);
    modeRef.current = nextMode;
    commit?.();
    setMode(nextMode);
    return true;
  }, [cancelReveal]);
  const revealPreparedMap = useCallback((nextMode: MapStage, commit?: CommitTransition): void => {
    cancelReveal();
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      transitionToMode(nextMode, commit);
      return;
    }
    setIsMapRevealPending(true);
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = undefined;
      // Give the prepared canvas one paint opportunity before changing stage.
      // This is scheduling only; Read's old 420ms compact-panel delay is gone.
      timerRef.current = window.setTimeout(() => transitionToMode(nextMode, commit), 0);
    });
  }, [cancelReveal, transitionToMode]);
  useEffect(() => cancelReveal, [cancelReveal]);
  return { mode, modeRef, isMapRevealPending, transitionToMode, revealPreparedMap };
}
