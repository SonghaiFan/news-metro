import { useEffect, useRef } from "react";
import { createMapRelationsSnapshot } from "@/lib/map/mapRelations";

export function useNarrativeSemanticFrame({
  appRef,
  commit,
  editableRef,
  onMapRelationsChangeRef,
  onSemanticFrameChange,
  semanticVersion,
}) {
  const previousVersionRef = useRef(semanticVersion);
  const onSemanticFrameChangeRef = useRef(onSemanticFrameChange);
  onSemanticFrameChangeRef.current = onSemanticFrameChange;
  useEffect(() => {
    const previousVersion = previousVersionRef.current;
    previousVersionRef.current = semanticVersion;
    if (previousVersion === semanticVersion || !editableRef.current) return;
    const map = appRef.current?.map;
    if (!map || !onSemanticFrameChangeRef.current?.(map)) return;
    commit();
    onMapRelationsChangeRef.current?.(createMapRelationsSnapshot(map));
  }, [semanticVersion]);
}
