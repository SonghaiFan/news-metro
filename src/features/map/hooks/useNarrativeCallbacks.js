import { useRef } from "react";

export function useNarrativeCallbacks({
  onFocusChange,
  onHoverChange,
  onMapRelationsChange,
  onOpenFocus,
  onReady,
  onTravelArrive,
  onViewChange,
}) {
  const onFocusChangeRef = useRef(onFocusChange);
  const onHoverChangeRef = useRef(onHoverChange);
  const onMapRelationsChangeRef = useRef(onMapRelationsChange);
  const onOpenFocusRef = useRef(onOpenFocus);
  const onReadyRef = useRef(onReady);
  const onTravelArriveRef = useRef(onTravelArrive);
  const onViewChangeRef = useRef(onViewChange);
  onFocusChangeRef.current = onFocusChange;
  onHoverChangeRef.current = onHoverChange;
  onMapRelationsChangeRef.current = onMapRelationsChange;
  onOpenFocusRef.current = onOpenFocus;
  onReadyRef.current = onReady;
  onTravelArriveRef.current = onTravelArrive;
  onViewChangeRef.current = onViewChange;
  return {
    onFocusChangeRef,
    onHoverChangeRef,
    onMapRelationsChangeRef,
    onOpenFocusRef,
    onReadyRef,
    onTravelArriveRef,
    onViewChangeRef,
  };
}
