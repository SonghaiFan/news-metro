import { chromium } from "playwright-core";
import pLimit from "p-limit";

const NAVIGATION_TIMEOUT_MS = 8_000;
const resolutionLimit = pLimit(2);
let contextPromise;

async function browserContext() {
  contextPromise ??= chromium.launch({ channel: "chrome", headless: true })
    .then(async (browser) => {
      browser.on("disconnected", () => { contextPromise = null; });
      return browser.newContext({ locale: "en-AU" });
    })
    .catch((error) => {
      contextPromise = null;
      throw error;
    });
  return contextPromise;
}

export function resolveGoogleNewsUrlWithPlaywright(sourceUrl) {
  return resolutionLimit(async () => {
    const source = new URL(sourceUrl);
    if (source.protocol !== "https:" || source.hostname !== "news.google.com") {
      throw new Error("Expected a public HTTPS Google News URL.");
    }

    const context = await browserContext();
    const page = await context.newPage();
    const navigation = [];
    page.on("response", (response) => {
      if (response.request().isNavigationRequest()) {
        navigation.push({ status: response.status(), url: response.url() });
      }
    });

    try {
      await page.goto(source.href, { waitUntil: "commit", timeout: NAVIGATION_TIMEOUT_MS });
      if (new URL(page.url()).hostname === "news.google.com") {
        await page.waitForURL((url) => url.hostname !== "news.google.com", {
          waitUntil: "commit",
          timeout: NAVIGATION_TIMEOUT_MS,
        });
      }
      const url = page.url();
      const target = new URL(url);
      const blocked = target.hostname.endsWith("google.com")
        && (/\/sorry\b/.test(target.pathname) || target.hostname === "consent.google.com");
      if (blocked || target.hostname === "news.google.com") {
        throw new Error("Google News browser resolution was blocked.");
      }
      return { url, navigation };
    } finally {
      await page.close();
    }
  });
}

export async function closeGoogleNewsPlaywright() {
  const context = await contextPromise?.catch(() => null);
  const browser = context?.browser();
  await context?.close();
  await browser?.close();
  contextPromise = null;
}
