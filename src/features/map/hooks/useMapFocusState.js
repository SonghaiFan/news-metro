import { useState } from "react";

export function useMapFocusState() {
  const [mapFocusRequestId, setMapFocusRequestId] = useState(0);
  const [mapFocusStationId, setMapFocusStationId] = useState(null);
  const [mapFocusShouldTravel, setMapFocusShouldTravel] = useState(false);
  const [mapFocusTravelTrackIds, setMapFocusTravelTrackIds] = useState([]);
  const [mapRelations, setMapRelations] = useState(null);
  const [linkedArticleIds, setLinkedArticleIds] = useState([]);
  const [hoveredId, setHoveredId] = useState(null);

  return {
    hoveredId,
    linkedArticleIds,
    mapFocusRequestId,
    mapFocusShouldTravel,
    mapFocusStationId,
    mapFocusTravelTrackIds,
    mapRelations,
    setHoveredId,
    setLinkedArticleIds,
    setMapFocusRequestId,
    setMapFocusShouldTravel,
    setMapFocusStationId,
    setMapFocusTravelTrackIds,
    setMapRelations,
  };
}
