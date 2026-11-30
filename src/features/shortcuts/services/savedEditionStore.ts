import { editionsToDrop, type SavedEdition } from "@/features/shortcuts/services/savedEdition.ts";

const DATABASE = "news-metro";
const STORE = "editions";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "key" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<Result>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<Result>): Promise<Result> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  } finally { database.close(); }
}

export async function listSavedEditions(): Promise<SavedEdition[]> {
  const editions = await run<SavedEdition[]>("readonly", store => store.getAll());
  return editions.sort((first, second) => second.savedAt - first.savedAt);
}

export async function saveEdition(edition: SavedEdition): Promise<void> {
  await run("readwrite", store => store.put(edition));
  for (const key of editionsToDrop(await listSavedEditions())) await removeSavedEdition(key);
}

export async function removeSavedEdition(key: string): Promise<void> {
  await run("readwrite", store => store.delete(key));
}
