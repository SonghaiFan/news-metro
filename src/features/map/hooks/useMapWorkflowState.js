import { useCallback, useRef, useState } from "react";

export function useMapWorkflowState(initialPresets = []) {
  const [mapToolbarHost, setMapToolbarHost] = useState(null);
  const [isMapWorkflowBusy, setIsMapWorkflowBusy] = useState(false);
  const [mapWork, setMapWork] = useState(null);
  const [presetSource, setPresetSource] = useState(null);
  const [generatedPresets, setGeneratedPresets] = useState(() => [...initialPresets]);
  const [isPlanPending, setIsPlanPending] = useState(false);
  const [planActivity, setPlanActivity] = useState([]);
  const [planError, setPlanError] = useState(null);
  const [mapPreviewByPresetKey, setMapPreviewByPresetKey] = useState({});
  const [suggestionRetry, setSuggestionRetry] = useState(0);
  const mapWorkKindRef = useRef("frame");
  const previousSchemaChoiceRef = useRef(null);
  const activeMapSnapshotRef = useRef(null);
  const saveMapPreview = useCallback((image) => {
    if (!presetSource?.key || !image?.dataUrl) return;
    setMapPreviewByPresetKey((current) => ({
      ...current,
      [presetSource.key]: image.dataUrl,
    }));
  }, [presetSource?.key]);

  return {
    activeMapSnapshotRef,
    generatedPresets,
    isMapWorkflowBusy,
    isPlanPending,
    mapToolbarHost,
    mapPreviewByPresetKey,
    mapWork,
    mapWorkKindRef,
    planError,
    planActivity,
    presetSource,
    previousSchemaChoiceRef,
    saveMapPreview,
    setGeneratedPresets,
    setIsMapWorkflowBusy,
    setIsPlanPending,
    setMapToolbarHost,
    setMapWork,
    setPlanError,
    setPlanActivity,
    setPresetSource,
    setSuggestionRetry,
    suggestionRetry,
  };
}
