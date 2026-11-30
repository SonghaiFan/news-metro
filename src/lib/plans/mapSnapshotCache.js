const CACHE_KEY = "frank-news:maps:v1";
const CACHE_VERSION = 1;
export const MAP_SNAPSHOT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SNAPSHOTS = 8;
const MAX_SERIALIZED_CHARACTERS = 4_000_000;

let memoryStorage = null;
let memoryStore = null;

function emptyStore() {
  return { version: CACHE_VERSION, entries: {} };
}

function browserStorage(storage) {
  if (storage) return storage;
  if (typeof window === "undefined") return null;
  return window.localStorage;
}

function isFresh(entry, now) {
  return Number.isFinite(entry?.cachedAt) && now - entry.cachedAt < MAP_SNAPSHOT_TTL_MS;
}

function prune(store, now) {
  return {
    version: CACHE_VERSION,
    entries: Object.fromEntries(Object.entries(store.entries ?? {})
      .filter(([, entry]) => isFresh(entry, now))
      .sort(([, first], [, second]) => second.cachedAt - first.cachedAt)
      .slice(0, MAX_SNAPSHOTS)),
  };
}

function persist(store, storage) {
  const target = browserStorage(storage);
  memoryStorage = target;
  memoryStore = store;
  if (!target) return;
  try {
    let serialized = JSON.stringify(store);
    while (serialized.length > MAX_SERIALIZED_CHARACTERS) {
      const oldest = Object.entries(store.entries)
        .sort(([, first], [, second]) => first.cachedAt - second.cachedAt)[0]?.[0];
      if (!oldest) break;
      delete store.entries[oldest];
      serialized = JSON.stringify(store);
    }
    target.setItem(CACHE_KEY, serialized);
  } catch {
    // A full or disabled localStorage must never prevent opening a map.
  }
}

function loadStore(storage, now) {
  const target = browserStorage(storage);
  if (!target) return emptyStore();
  if (target === memoryStorage && memoryStore) {
    memoryStore = prune(memoryStore, now);
    return memoryStore;
  }
  try {
    const parsed = JSON.parse(target.getItem(CACHE_KEY) ?? "null");
    memoryStorage = target;
    memoryStore = prune(parsed?.version === CACHE_VERSION ? parsed : emptyStore(), now);
    return memoryStore;
  } catch {
    memoryStorage = target;
    memoryStore = emptyStore();
    return memoryStore;
  }
}

function hashSignature(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function mapSnapshotSignature(preset, articles) {
  if (!preset?.key || !preset?.plan || !Array.isArray(articles) || !articles.length) return null;
  return JSON.stringify({
    presetKey: String(preset.key),
    plan: preset.plan,
    articleIds: articles.map(({ id }) => String(id ?? "")).filter(Boolean).sort(),
  });
}

function identity(preset, articles) {
  const signature = mapSnapshotSignature(preset, articles);
  return signature ? { signature, key: hashSignature(signature) } : null;
}

export function readCachedMapSnapshot(preset, articles, { storage, now = Date.now() } = {}) {
  const target = identity(preset, articles);
  if (!target) return null;
  const entry = loadStore(storage, now).entries[target.key];
  if (!isFresh(entry, now) || entry.signature !== target.signature || !entry.snapshot?.document) return null;
  return structuredClone(entry.snapshot);
}

export function writeCachedMapSnapshot(preset, articles, snapshot, { storage, now = Date.now() } = {}) {
  const target = identity(preset, articles);
  if (!target || !snapshot?.document) return false;
  const store = loadStore(storage, now);
  store.entries[target.key] = {
    cachedAt: now,
    signature: target.signature,
    snapshot: structuredClone(snapshot),
  };
  persist(prune(store, now), storage);
  return true;
}

export function removeCachedMapSnapshot(preset, articles, { storage, now = Date.now() } = {}) {
  const target = identity(preset, articles);
  if (!target) return false;
  const store = loadStore(storage, now);
  if (!store.entries[target.key] || store.entries[target.key].signature !== target.signature) return false;
  delete store.entries[target.key];
  persist(store, storage);
  return true;
}

export function mapDocumentSignature(document) {
  try { return JSON.stringify(document); }
  catch { return null; }
}

export function resetMapSnapshotCacheMemory() {
  memoryStorage = null;
  memoryStore = null;
}
