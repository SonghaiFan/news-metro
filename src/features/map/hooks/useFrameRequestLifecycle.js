import { useCallback, useEffect, useRef, useState } from "react";

/** Applies external frame/reset/edit requests exactly once. */
export function useFrameRequestLifecycle({
  articleSetKey,
  beginCustomTrackRequest,
  commitPathModel,
  currentPathModel,
  discardFrameEditRequest,
  dismissToast,
  editSharedFrame,
  editingScopeKey,
  latestPathModelRef,
  mapViewRef,
  onFrameEditDiscarded,
  onFrameRestored,
  rememberMapView,
  renderSurface,
  resetFrameRequest,
  restoreFrameRequest,
  setAddingTrack,
  setAsideModelRef,
  setMapEditable,
  setPathModel,
  templateRequest,
  verticalTime,
}) {
  const preparedTemplateRequestRef = useRef(null);
  const [editorResetVersion, setEditorResetVersion] = useState(0);
  const discardCameraRef = useRef(null);
  const resetToPreview = useCallback(() => {
    dismissToast("route-workflow");
    commitPathModel(null, { record: false });
    setMapEditable(true);
    setAddingTrack(true);
  }, [commitPathModel, dismissToast, setAddingTrack, setMapEditable]);

  const resetFrameRequestRef = useRef(resetFrameRequest);
  useEffect(() => {
    if (!resetFrameRequest || resetFrameRequestRef.current === resetFrameRequest) return;
    resetFrameRequestRef.current = resetFrameRequest;
    preparedTemplateRequestRef.current = null;
    mapViewRef.current = { articleSetKey, verticalTime, view: null };
    setAsideModelRef.current = latestPathModelRef.current?.frameDocument
      ? latestPathModelRef.current
      : null;
    resetToPreview();
  }, [articleSetKey, latestPathModelRef, mapViewRef, resetFrameRequest, resetToPreview,
    setAsideModelRef, verticalTime]);

  const restoreFrameRequestRef = useRef(restoreFrameRequest);
  useEffect(() => {
    if (!restoreFrameRequest || restoreFrameRequestRef.current === restoreFrameRequest) return;
    restoreFrameRequestRef.current = restoreFrameRequest;
    const model = setAsideModelRef.current;
    setAsideModelRef.current = null;
    if (!model || model.articleSetKey !== articleSetKey) return;
    dismissToast("route-workflow");
    rememberMapView(model.view);
    setPathModel(model);
    setMapEditable(false);
    setAddingTrack(false);
    onFrameRestored?.({ trackCount: model.tracks.length });
  }, [articleSetKey, dismissToast, onFrameRestored, rememberMapView, restoreFrameRequest,
    setAddingTrack, setAsideModelRef, setMapEditable, setPathModel]);

  useEffect(() => { discardCameraRef.current = null; }, [
    articleSetKey, editingScopeKey, editSharedFrame, renderSurface,
  ]);
  const discardRequestRef = useRef(discardFrameEditRequest);
  useEffect(() => {
    if (!discardFrameEditRequest || discardRequestRef.current === discardFrameEditRequest) return;
    discardRequestRef.current = discardFrameEditRequest;
    preparedTemplateRequestRef.current = null;
    discardCameraRef.current = mapViewRef.current.view;
    setEditorResetVersion((version) => version + 1);
    setMapEditable(false);
    setAddingTrack(false);
    onFrameEditDiscarded?.();
  }, [currentPathModel?.view, discardFrameEditRequest, mapViewRef, onFrameEditDiscarded,
    setAddingTrack, setMapEditable]);

  const preparedTemplateRequestKey = templateRequest && !templateRequest.cacheHit
    ? `${articleSetKey}:${templateRequest.requestKey}`
    : null;
  useEffect(() => {
    if (!preparedTemplateRequestKey
      || preparedTemplateRequestRef.current === preparedTemplateRequestKey) return;
    preparedTemplateRequestRef.current = preparedTemplateRequestKey;
    setMapEditable(false);
    setAddingTrack(true);
  }, [preparedTemplateRequestKey, setAddingTrack, setMapEditable]);

  const customTrackRequestRef = useRef(beginCustomTrackRequest);
  useEffect(() => {
    if (!beginCustomTrackRequest || customTrackRequestRef.current === beginCustomTrackRequest) return;
    customTrackRequestRef.current = beginCustomTrackRequest;
    dismissToast("route-workflow");
    setMapEditable(true);
    setAddingTrack(true);
  }, [beginCustomTrackRequest, dismissToast, setAddingTrack, setMapEditable]);

  return { discardCameraRef, editorResetVersion, preparedTemplateRequestKey };
}
