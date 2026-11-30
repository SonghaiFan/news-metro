import { useEffect, useState } from "react";
import {
  metroFrameViewportScreenRect,
  subscribeMetroViewChange,
} from "@/lib/map/metroflowView";

function sameRect(first, second) {
  if (!first || !second) return first === second;
  return ["left", "top", "width", "height"].every(
    (key) => Math.abs(first[key] - second[key]) < 0.1,
  );
}

/** A project-space frame rendered in DOM space so its label stays crisp. */
export function FixedFrameViewport() {
  const [rect, setRect] = useState(null);

  useEffect(() => {
    const update = () => {
      const next = metroFrameViewportScreenRect();
      setRect((current) => sameRect(current, next) ? current : next);
    };
    update();
    return subscribeMetroViewChange(update);
  }, []);

  return <div
    className="fixed-frame-viewport"
    aria-hidden="true"
    hidden={!rect}
    style={rect ? {
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
    } : undefined}
  >
    <span>Frame fixed</span>
  </div>;
}
