import { useState } from "react";

export function useRouteEditorState() {
  const [customTrackRequest, setCustomTrackRequest] = useState(0);
  const [findRouteRequest, setFindRouteRequest] = useState(0);
  const [trackCount, setTrackCount] = useState(0);
  const [draftStopCount, setDraftStopCount] = useState(0);
  const [routeManagerHost, setRouteManagerHost] = useState(null);

  return {
    customTrackRequest,
    draftStopCount,
    findRouteRequest,
    routeManagerHost,
    setCustomTrackRequest,
    setDraftStopCount,
    setFindRouteRequest,
    setRouteManagerHost,
    setTrackCount,
    trackCount,
  };
}
