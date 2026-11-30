/** Rasterize the same DOM typography used on the page, at document resolution. */
export async function renderPresentationChrome(element: HTMLElement, width: number, height: number): Promise<HTMLImageElement> {
  const clone = element.cloneNode(true) as HTMLElement;
  const sources = [element, ...element.querySelectorAll<HTMLElement>("*")];
  const targets = [clone, ...clone.querySelectorAll<HTMLElement>("*")];
  sources.forEach((source, index) => {
    const style = getComputedStyle(source);
    for (const property of style) targets[index].style.setProperty(property, style.getPropertyValue(property));
  });
  Object.assign(clone.style, { transform: "none", position: "relative", left: "0", top: "0", margin: "0", boxShadow: "none", background: "transparent" });
  clone.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
  const markup = new XMLSerializer().serializeToString(clone);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${markup}</foreignObject></svg>`;
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("Could not render the presentation text."));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  return image;
}
