/** Move a world camera with its surrounding page without changing page-local geometry. */
export function cameraFollowingPage(camera, viewSize, previous, next) {
  const ratio = next.width / previous.width;
  const oldOrigin = { x: previous.left, y: previous.top };
  const newOrigin = { x: next.left, y: next.top };
  const midpoint = { x: viewSize.width / 2, y: viewSize.height / 2 };
  return {
    zoom: camera.zoom * ratio,
    center: {
      x: camera.center.x + (oldOrigin.x + (midpoint.x - newOrigin.x) / ratio - midpoint.x) / camera.zoom,
      y: camera.center.y + (oldOrigin.y + (midpoint.y - newOrigin.y) / ratio - midpoint.y) / camera.zoom,
    },
  };
}

export const PRESENTATION_FORMATS = {
  square: { width: 1000, height: 1000 },
  portrait: { width: 1000, height: 1250 },
  landscape: { width: 1600, height: 1000 },
};
