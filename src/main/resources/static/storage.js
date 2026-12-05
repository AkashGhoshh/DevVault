// DevVault — Ephemeral Session Storage & Zero-Footprint Exit Purger
// Safeguards notes in active session memory (IndexedDB) during editing & F5 refreshes
// Completely purges all data on clean exit if user chooses "Do Not Save"

const EPHEMERAL_DB_NAME = 'devvault_ephemeral_db';
const EPHEMERAL_STORE_NAME = 'session_notes';
const LEGACY_STORAGE_KEY = 'dumpyard_notes';

class StorageManager {
    constructor() {
        this.dbPromise = this.initIndexedDB();
    }

    async initIndexedDB() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open(EPHEMERAL_DB_NAME, 1);
            req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(EPHEMERAL_STORE_NAME)) {
                    db.createObjectStore(EPHEMERAL_STORE_NAME, { keyPath: 'id' });
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => {
                console.warn('[StorageManager] IndexedDB fallback to sessionStorage:', req.error);
                resolve(null);
            };
        });
    }

    async loadNotes() {
        try {
            const db = await this.dbPromise;
            if (db) {
                return new Promise((resolve) => {
                    const tx = db.transaction(EPHEMERAL_STORE_NAME, 'readonly');
                    const store = tx.objectStore(EPHEMERAL_STORE_NAME);
                    const req = store.getAll();
                    req.onsuccess = () => {
                        const notes = req.result || [];
                        if (notes.length > 0) {
                            resolve(notes);
                        } else {
                            // Check legacy localStorage or sessionStorage for migration
                            try {
                                const legacy = localStorage.getItem(LEGACY_STORAGE_KEY) || sessionStorage.getItem(LEGACY_STORAGE_KEY);
                                const parsed = legacy ? JSON.parse(legacy) : [];
                                resolve(Array.isArray(parsed) ? parsed : []);
                            } catch (parseErr) {
                                console.warn('[StorageManager] Ignoring corrupt legacy notes:', parseErr);
                                resolve([]);
                            }
                        }
                    };
                    req.onerror = () => resolve([]);
                });
            }

            // Fallback to sessionStorage (session-scoped)
            const sessionData = sessionStorage.getItem(LEGACY_STORAGE_KEY);
            if (sessionData) {
                const parsed = JSON.parse(sessionData);
                return Array.isArray(parsed) ? parsed : [];
            }

            const localData = localStorage.getItem(LEGACY_STORAGE_KEY);
            const parsedLocal = localData ? JSON.parse(localData) : [];
            return Array.isArray(parsedLocal) ? parsedLocal : [];
        } catch (e) {
            console.error('[StorageManager] Failed to load notes:', e);
            return [];
        }
    }

    async saveNote(noteObj) {
        if (!noteObj || !noteObj.id) return;
        try {
            const db = await this.dbPromise;
            if (db) {
                return new Promise((resolve) => {
                    const tx = db.transaction(EPHEMERAL_STORE_NAME, 'readwrite');
                    const store = tx.objectStore(EPHEMERAL_STORE_NAME);
                    store.put(noteObj);
                    tx.oncomplete = () => resolve();
                    tx.onerror = () => { console.warn('[StorageManager] Save failed:', tx.error); resolve(); };
                    tx.onabort = () => { console.warn('[StorageManager] Save aborted:', tx.error); resolve(); };
                });
            }

            // Fallback to sessionStorage
            const notes = await this.loadNotes();
            const index = notes.findIndex(n => String(n.id) === String(noteObj.id));
            if (index > -1) notes[index] = noteObj;
            else notes.push(noteObj);
            sessionStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(notes));
        } catch (e) {
            console.error('[StorageManager] Failed to save note:', e);
        }
    }

    async deleteNote(id) {
        try {
            const db = await this.dbPromise;
            if (db) {
                return new Promise((resolve) => {
                    const tx = db.transaction(EPHEMERAL_STORE_NAME, 'readwrite');
                    const store = tx.objectStore(EPHEMERAL_STORE_NAME);
                    store.delete(String(id));
                    store.delete(Number(id));
                    tx.oncomplete = () => resolve();
                    tx.onerror = () => resolve();
                });
            }

            let notes = await this.loadNotes();
            notes = notes.filter(n => String(n.id) !== String(id));
            sessionStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(notes));
        } catch (e) {
            console.error('[StorageManager] Failed to delete note:', e);
        }
    }

    // Zero-Footprint Exit Purger
    // Called when user selects "Do Not Save" or explicitly resets the workspace
    async purgeSessionData() {
        try {
            const db = await this.dbPromise;
            if (db) {
                await new Promise((resolve) => {
                    const tx = db.transaction(EPHEMERAL_STORE_NAME, 'readwrite');
                    const store = tx.objectStore(EPHEMERAL_STORE_NAME);
                    store.clear();
                    tx.oncomplete = () => resolve();
                    tx.onerror = () => resolve();
                });
            }

            sessionStorage.removeItem(LEGACY_STORAGE_KEY);
            localStorage.removeItem(LEGACY_STORAGE_KEY);
            console.log('[StorageManager] Session purged. Zero data retained in browser.');
        } catch (e) {
            console.warn('[StorageManager] Session purge notice:', e);
        }
    }
}

const storageManager = new StorageManager();
window.storageManager = storageManager;
export { storageManager, StorageManager };
