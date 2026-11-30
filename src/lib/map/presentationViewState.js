/** Transient projection shared by the camera, compositor and exporter.
 * Keyed by canvas so it cannot leak between independent map instances.
 * This is viewing state; it never replaces the committed frame/document.
 */
const presentations = new WeakMap();

export function readPresentationView(canvas) {
  return canvas ? presentations.get(canvas) ?? null : null;
}

export function setPresentationView(canvas, snapshot) {
  if (!canvas) return;
  if (snapshot) presentations.set(canvas, snapshot);
  else presentations.delete(canvas);
}
