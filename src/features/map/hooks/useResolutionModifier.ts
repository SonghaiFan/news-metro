"use client";

import { useEffect, useState } from "react";

interface ResolutionModifier {
  isOptionHeld: boolean;
  modifierLabel: string;
}

export function useResolutionModifier(isEnabled: boolean): ResolutionModifier {
  const [isOptionHeld, setIsOptionHeld] = useState(false);
  const [modifierLabel, setModifierLabel] = useState("Alt");
  useEffect(() => {
    setModifierLabel(/Mac|iPhone|iPad/.test(navigator.platform) ? "⌥" : "Alt");
  }, []);
  useEffect(() => {
    if (!isEnabled) { setIsOptionHeld(false); return; }
    const update = (event: KeyboardEvent): void => setIsOptionHeld(event.altKey);
    const reset = (): void => setIsOptionHeld(false);
    window.addEventListener("keydown", update);
    window.addEventListener("keyup", update);
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      window.removeEventListener("keydown", update);
      window.removeEventListener("keyup", update);
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [isEnabled]);
  return { isOptionHeld, modifierLabel };
}
