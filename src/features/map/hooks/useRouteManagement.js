import { useMemo } from "react";

/** Owns route-manager commands and confirmation flows. */
export function useRouteManagement({
  activePathModel,
  commitPathModel,
  confirm,
  currentPathModel,
  deleteRoute,
  editingScopeKey,
  onRouteDrawRequest,
  rebuildMapWithRoutes,
  setAddingTrack,
  setRedrawingRoute,
  toast,
  toggleRouteVisibility,
}) {
  const managedRoutes = useMemo(() => activePathModel?.tracks.filter((route) =>
    !editingScopeKey || route.sourceFrameKey === editingScopeKey
  ) ?? [], [activePathModel, editingScopeKey]);
  const visibleCount = managedRoutes.filter((route) => !route.hidden).length;

  const requestDeleteRoute = async (route) => {
    const accepted = await confirm({
      title: `Delete ${route.label}?`,
      message: "This removes only this route. The stations and other routes will stay on the map.",
      confirmLabel: "Delete route",
    });
    if (!accepted) return;
    deleteRoute(route.id);
    toast(`${route.label} deleted.`, { tone: "success" });
  };
  const requestClearRoutes = async () => {
    const accepted = await confirm({
      title: editingScopeKey ? "Clear this scope’s routes?" : "Clear all routes?",
      message: editingScopeKey
        ? "Only routes in the selected scope will be removed. Other scopes stay unchanged."
        : "Every route will be removed. Your framed stations will remain available for planning again.",
      confirmLabel: "Clear routes",
    });
    if (!accepted) return;
    if (editingScopeKey) {
      commitPathModel((current) => rebuildMapWithRoutes(
        current,
        current.tracks.filter((route) => route.sourceFrameKey !== editingScopeKey),
      ));
    } else {
      commitPathModel(null);
    }
    toast(editingScopeKey ? "Scope routes cleared." : "All routes cleared.", { tone: "success" });
  };
  const requestResetMap = async () => {
    const accepted = await confirm({
      title: "Reset this map?",
      message: "The custom route edits will be removed and the map will return to its framed stations.",
      confirmLabel: "Reset map",
    });
    if (!accepted) return;
    commitPathModel(null);
    toast("Map reset to the framed stations.", { tone: "success" });
  };
  const editRouteStops = (route) => {
    const track = currentPathModel.frameDocument.frame.tracks.find(
      (candidate) => candidate.id === route.id,
    );
    setRedrawingRoute({
      ...track,
      key: track.sourceFrameKey
        ? track.key.slice(track.sourceFrameKey.length + 1)
        : track.key,
    });
    setAddingTrack(true);
    onRouteDrawRequest?.();
  };
  const toggleAllVisibility = () => commitPathModel((current) => rebuildMapWithRoutes(
    current,
    current.tracks.map((route) => !editingScopeKey || route.sourceFrameKey === editingScopeKey
      ? { ...route, hidden: visibleCount > 0 }
      : route),
  ));

  return {
    editRouteStops,
    managedRoutes,
    requestClearRoutes,
    requestDeleteRoute,
    requestResetMap,
    toggleAllVisibility,
    toggleRouteVisibility,
    visibleCount,
  };
}
