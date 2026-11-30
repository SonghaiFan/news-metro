export function cameraStage(surface) {
  return surface === "edit" ? "connect" : surface;
}

export function isViewportCrop(frame) {
  return !frame || (frame.left <= 0.001 && frame.top <= 0.001
    && frame.right >= 0.999 && frame.bottom >= 0.999);
}
