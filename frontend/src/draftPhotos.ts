/*
 * Photos picked in the "Add business" wizard, kept on this device (IndexedDB)
 * so a refresh does not lose them. They never leave the device until the owner
 * submits, and are cleared after submitting or discarding the draft.
 */
const DB = "mysobo-drafts";
const STORE = "photos";

function open(): Promise<IDBDatabase | null> {
  if (!("indexedDB" in window)) return Promise.resolve(null);
  return new Promise((resolve) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

type Stored = { name: string; type: string; blob: Blob }[];

export async function saveDraftPhotos(key: string, files: File[]) {
  const db = await open();
  if (!db) return;
  const value: Stored = files.map((file) => ({ name: file.name, type: file.type, blob: file }));
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, "readwrite");
    if (value.length) tx.objectStore(STORE).put(value, key);
    else tx.objectStore(STORE).delete(key);
    tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
  });
  db.close();
}

export async function loadDraftPhotos(key: string): Promise<File[]> {
  const db = await open();
  if (!db) return [];
  const value = await new Promise<Stored | undefined>((resolve) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
    request.onsuccess = () => resolve(request.result as Stored | undefined);
    request.onerror = () => resolve(undefined);
  });
  db.close();
  return (value ?? []).map((item) => new File([item.blob], item.name, { type: item.type }));
}

export async function clearDraftPhotos(key: string) {
  await saveDraftPhotos(key, []);
}
