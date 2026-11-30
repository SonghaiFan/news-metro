import { useCallback, useRef, useState } from "react";
import { DEFAULT_FRAME_AXIS } from "@/lib/context/frameAxisDefinition";

const EMPTY_FRAME_STATE = {
  articleIds: [],
  articleCount: 0,
  stationCount: 0,
  visibleArticleCount: 0,
  visibleStationCount: 0,
  viewXStartMs: null,
  viewXEndMs: null,
  viewYMin: null,
  viewYMax: null,
  resolutionZoom: 1,
};

export function useFrameEditorState({ mode }) {
  const [exploreFrameState, setExploreFrameState] = useState(() => ({ ...EMPTY_FRAME_STATE }));
  const [frameCommitRequest, setFrameCommitRequest] = useState(null);
  const [frameAxisDraft, setFrameAxisDraft] = useState(() => ({ ...DEFAULT_FRAME_AXIS }));
  const [appliedFrameAxis, setAppliedFrameAxis] = useState(null);
  const [frameAxisArticleIds, setFrameAxisArticleIds] = useState({
    upper: null,
    lower: null,
  });
  const [frameAxisPickPole, setFrameAxisPickPole] = useState(null);
  const [isSemanticPositionEnabled, setIsSemanticPositionEnabled] = useState(true);
  const [isFrameAxisLoading, setIsFrameAxisLoading] = useState(false);
  const [isFrameLocked, setIsFrameLocked] = useState(false);
  const [isFrameDirty, setIsFrameDirty] = useState(false);
  const [discardFrameEditRequest, setDiscardFrameEditRequest] = useState(0);
  const [isResolutionZoomEnabled, setIsResolutionZoomEnabled] = useState(false);
  const [resolutionRequest, setResolutionRequest] = useState(null);
  const [resolutionEditVersion, setResolutionEditVersion] = useState(0);

  const frameDirtyRef = useRef(false);
  const committedFrameSnapshotRef = useRef(null);
  const semanticPositionSnapshotRef = useRef(null);
  const frameReturnModeRef = useRef("explore");
  const acceptsFrameStateRef = useRef(false);

  frameDirtyRef.current = isFrameDirty;
  acceptsFrameStateRef.current = mode === "frame"
    && !frameCommitRequest
    && (!isFrameLocked || frameDirtyRef.current);

  const handleFrameStateChange = useCallback((nextFrameState) => {
    if (acceptsFrameStateRef.current) setExploreFrameState(nextFrameState);
  }, []);

  const markFrameDirty = useCallback(() => {
    if (mode !== "frame" || frameCommitRequest) return;
    frameDirtyRef.current = true;
    acceptsFrameStateRef.current = true;
    setIsFrameDirty(true);
    setIsFrameLocked(false);
  }, [frameCommitRequest, mode]);

  return {
    appliedFrameAxis,
    committedFrameSnapshotRef,
    discardFrameEditRequest,
    exploreFrameState,
    frameAxisArticleIds,
    frameAxisDraft,
    frameAxisPickPole,
    frameCommitRequest,
    frameDirtyRef,
    frameReturnModeRef,
    handleFrameStateChange,
    isFrameAxisLoading,
    isFrameDirty,
    isFrameLocked,
    isResolutionZoomEnabled,
    isSemanticPositionEnabled,
    markFrameDirty,
    resolutionEditVersion,
    resolutionRequest,
    semanticPositionSnapshotRef,
    setAppliedFrameAxis,
    setDiscardFrameEditRequest,
    setExploreFrameState,
    setFrameAxisArticleIds,
    setFrameAxisDraft,
    setFrameAxisPickPole,
    setFrameCommitRequest,
    setIsFrameAxisLoading,
    setIsFrameDirty,
    setIsFrameLocked,
    setIsResolutionZoomEnabled,
    setIsSemanticPositionEnabled,
    setResolutionEditVersion,
    setResolutionRequest,
  };
}
