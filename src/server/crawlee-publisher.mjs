import pLimit from "p-limit";

let poolPromise;

const NAVIGATION_TIMEOUT_MS = 10_000;
const browserLimit = pLimit(2);

async function browserPool() {
  poolPromise ??= Promise.all([
    import("@crawlee/browser-pool"),
    import("playwright-core"),
  ]).then(([{ BrowserPool, PlaywrightPlugin }, { chromium }]) => new BrowserPool({
    browserPlugins: [new PlaywrightPlugin(chromium, {
      launchOptions: { channel: "chrome", headless: true },
    })],
    maxOpenPagesPerBrowser: 2,
    retireBrowserAfterPageCount: 20,
    retireInactiveBrowserAfterSecs: 30,
    closeInactiveBrowserAfterSecs: 60,
    useFingerprints: true,
  })).catch((error) => {
    poolPromise = null;
    throw error;
  });
  return poolPromise;
}

export function fetchPublisherPageWithCrawlee(rawUrl, { validateUrl } = {}) {
  return browserLimit(async () => {
    const pool = await browserPool();
    const page = await pool.newPage();
    try {
      await page.route("**/*", async (route) => {
        const request = route.request();
        if ((request.isNavigationRequest() && request.frame() === page.mainFrame())
          || request.resourceType() === "stylesheet") {
          await validateUrl?.(request.url());
          await route.continue();
        } else {
          await route.abort();
        }
      });
      const response = await page.goto(rawUrl, {
        waitUntil: "domcontentloaded",
        timeout: NAVIGATION_TIMEOUT_MS,
      });
      if (!response?.ok()) {
        throw new Error(`Crawlee publisher request failed (${response?.status() ?? "no response"}).`);
      }
      await page.evaluate(() => {
        document.querySelectorAll("img").forEach((image) => {
          const { width, height } = image.getBoundingClientRect();
          if (width > 0) image.setAttribute("data-reader-width", String(Math.round(width)));
          if (height > 0) image.setAttribute("data-reader-height", String(Math.round(height)));
        });
      });
      return { html: await page.content(), url: page.url() };
    } finally {
      await page.close();
    }
  });
}

export async function closeCrawleePublisherPool() {
  const pool = await poolPromise?.catch(() => null);
  await pool?.destroy();
  poolPromise = null;
}
