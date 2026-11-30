"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createSavedEdition, type EditionSnapshot, type SavedEdition } from "@/features/shortcuts/services/savedEdition.ts";
import { listSavedEditions, removeSavedEdition, saveEdition } from "@/features/shortcuts/services/savedEditionStore.ts";

interface SavedEditions {
  savedEditions: SavedEdition[];
  remove: (key: string) => void;
}

/** Saves the finished edition on this device. Storage problems never block reading. */
export function useSavedEditions(current: EditionSnapshot | null, isListVisible: boolean): SavedEditions {
  const [savedEditions, setSavedEditions] = useState<SavedEdition[]>([]);
  const refresh = useCallback(() => listSavedEditions().then(setSavedEditions).catch(() => undefined), []);
  const currentRef = useRef(current);
  currentRef.current = current;
  const signature = current ? JSON.stringify([current.query, current.windowDays, current.maxArticles, current.fullTextOnly,
    current.articles.map(({ id }) => id), current.presets.length]) : "";

  useEffect(() => {
    if (!signature || !currentRef.current) return;
    saveEdition(createSavedEdition(currentRef.current)).then(refresh).catch(() => undefined);
  }, [signature, refresh]);
  useEffect(() => { if (isListVisible) void refresh(); }, [isListVisible, refresh]);

  return {
    savedEditions,
    remove: key => { removeSavedEdition(key).then(refresh).catch(() => undefined); },
  };
}
