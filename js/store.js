// تخزين الصندوق المشفّر في IndexedDB. لا شيء يُحفظ بلا تشفير.
const DB = 'empire', ST = 'kv';
function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function get(k) {
  const db = await open();
  return new Promise((res, rej) => {
    const q = db.transaction(ST).objectStore(ST).get(k);
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  });
}
export async function put(k, v) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(ST, 'readwrite'); t.objectStore(ST).put(v, k);
    t.oncomplete = () => res(); t.onerror = () => rej(t.error);
  });
}
