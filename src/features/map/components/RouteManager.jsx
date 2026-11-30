import { ManagedItem, ManagerIcon } from "@/client/shared/ManagedItem";

export function RouteManager({
  isBusy,
  onDeleteRoute,
  onEditStops,
  onToggleAllVisibility,
  onToggleRouteVisibility,
  routes,
  visibleCount,
}) {
  return <section className="route-manager" aria-label="Routes">
    <div className="route-manager-heading flex items-center py-3">
      <span className="route-list-count border-0 p-0 font-sans text-xs font-medium text-muted" aria-label={`${visibleCount} of ${routes.length} routes visible`}>
        {visibleCount === routes.length
          ? `${routes.length} ${routes.length === 1 ? "route" : "routes"}`
          : `${visibleCount} of ${routes.length} shown`}
      </span>
      {routes.length ? <div className="scope-route-visibility ml-auto p-0 [&>button]:grid [&>button]:size-8 [&>button]:place-items-center [&>button]:border-0 [&>button]:bg-transparent [&>button]:p-1 pointer-coarse:[&>button]:size-11">
        <button type="button" aria-label={visibleCount ? "Hide all routes in scope" : "Show all routes in scope"} title={visibleCount ? "Hide all routes in scope" : "Show all routes in scope"} onClick={onToggleAllVisibility}>
          <ManagerIcon name="visibility" />
        </button>
      </div> : null}
    </div>
    <div className="route-manager-list managed-route-list p-0">
      {routes.map((route) => <ManagedItem
        key={route.id}
        title={route.label}
        color={route.hidden ? "#bbb" : route.color}
        description={`${route.stationCount} stops${route.hidden ? " · Hidden" : ""}`}
        disabled={isBusy}
        onSelect={() => onEditStops(route)}
        actions={[
          { label: "Edit stops", onClick: () => onEditStops(route) },
          { label: route.hidden ? "Show route" : "Hide route", icon: "visibility", onClick: () => onToggleRouteVisibility(route) },
          { label: "Delete route", icon: "delete", destructive: true, onClick: () => onDeleteRoute(route) },
        ]}
      />)}
    </div>
    {!routes.length ? <p className="route-manager-empty">No routes yet. Find one automatically or add one manually.</p> : null}
  </section>;
}
