"use client";

import { InspectorFooter } from "@/client/shared/InspectorPanel";
import type { ReactElement, ReactNode, Ref } from "react";
import { useRouteFinder } from "@/features/routes/hooks/useRouteFinder";
import type { RouteRequest } from "@/features/routes/types";
import { ManagerIcon } from '@/client/shared/ManagedItem';
import { journeyGateNote } from '@/lib/workflow/stageGuidance';
import { NOTE, PRIMARY_ACTION, TEXT_INPUT, ICON_ACTION } from '@/components/ui';

interface ConnectStageControlsProps {
  scopeControl?: ReactNode;
  surface: string;
  manualRouteMode?: boolean;
  routeManagerHostRef?: Ref<HTMLDivElement>;
  trackCount?: number;
  busy?: boolean;
  onFindRoute: (request: RouteRequest) => void;
  onCustom: () => void;
  onFinishEdit: () => void;
}

export function ConnectStageControls({ scopeControl = null, surface, manualRouteMode: isManualRouteMode = false, routeManagerHostRef = null,
  trackCount = 0, busy: isBusy = false, onFindRoute, onCustom, onFinishEdit }: ConnectStageControlsProps): ReactElement {
  const isDrawing = surface === "edit" && isManualRouteMode;
  const { availableFinders, selectedFinderId, selectedFinder, errorMessage, isUnavailable,
    selectFinder, retry, findRoute } = useRouteFinder(onFindRoute);
  return <div className="flex min-h-full flex-col">

    <div className="connect-scope-tree mx-4 flex-1 [&>.scope-picker]:pt-1.5 [&>.scope-picker]:pb-2.5">
      {scopeControl}
      <div className="connect-scope-routes mb-2">
        {isDrawing ? <p className={`${NOTE} py-3`}>Click stops in order. Backspace undoes; Enter saves.</p> : <>
          <div className="route-finder-controls pb-3">
            <label className="route-finder-choice grid gap-1.5 text-xs text-muted">Path finder
              <select className={TEXT_INPUT} aria-label="Path finder" value={selectedFinderId} disabled={isBusy || isUnavailable} title={selectedFinder?.description} onChange={selectFinder}>
                {!availableFinders.length ? <option value="">Loading…</option> : availableFinders.map(finder => <option key={finder.id} value={finder.id}>{finder.label}</option>)}
              </select>
            </label>
            <div className="route-create-actions mt-2 flex gap-2">
              <button type="button" className="route-find-button flex min-h-9 flex-1 items-center justify-center gap-3 rounded-[3px] border-0 bg-control px-3 py-2 text-[13px] font-semibold text-ink disabled:opacity-40 pointer-coarse:min-h-11" disabled={isBusy || isUnavailable} onClick={findRoute}>Find route <span aria-hidden="true">→</span></button>
              <button type="button" className={`route-draw-button ${ICON_ACTION} bg-control`} disabled={isBusy} aria-label="Draw route" title="Draw route on map" onClick={onCustom}><ManagerIcon name="edit" /></button>
            </div>
            {errorMessage ? <p role="alert" className={NOTE}>{errorMessage} <button type="button" onClick={retry}>Retry</button></p> : null}
          </div>
          <div className="route-manager-slot" ref={routeManagerHostRef} />
        </>}
      </div>
    </div>
    <InspectorFooter>
      <button className={PRIMARY_ACTION} type="button" disabled={!trackCount || isBusy} onClick={onFinishEdit}>Explore map <span aria-hidden="true">→</span></button>
      {!trackCount ? <small className={NOTE}>{journeyGateNote(trackCount)}</small> : null}
    </InspectorFooter>
  </div>;
}
