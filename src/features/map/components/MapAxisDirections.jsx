export function MapAxisDirections({ labels, verticalTime }) {
  if (!labels.length) return null;
  return <div className={`map-axis-directions${verticalTime ? " is-vertical" : ""}`}>
    <div className="map-axis-direction map-axis-direction-high">
      <span aria-hidden="true">{labels[0].label}<i>{verticalTime ? "→" : "↑"}</i></span>
    </div>
    <div className="map-axis-direction map-axis-direction-low">
      <span aria-hidden="true">{labels.at(-1).label}<i>{verticalTime ? "←" : "↓"}</i></span>
    </div>
  </div>;
}
