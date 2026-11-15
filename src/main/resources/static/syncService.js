// DevVault — Unified Storage & Sync Repository Facade
// Decouples storage tiers (IndexedDB, Native File System, REST API) from UI controllers

import { fsSync } from './fsSync.js?v=4.14';
import { eventBus } from './events.js?v=4.14';

class SyncService {
    constructor() {
        this.fsSync = fsSync;
        this.isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
        this._bindNetworkListeners();
    }

    _bindNetworkListeners() {
        if (typeof window !== 'undefined') {
            window.addEventListener('online', () => {
                this.isOnline = true;
                eventBus.emit('network:online');
            });
            window.addEventListener('offline', () => {
                this.isOnline = false;
                eventBus.emit('network:offline');
            });
        }
    }

    _getStorageManager() {
        return (typeof window !== 'undefined' && window.storageManager) ? window.storageManager : null;
    }

    /**
     * Load all notes from primary local storage and file system
     * @returns {Promise<Array>} Array of Note objects
     */
    async loadAllNotes() {
        const sm = this._getStorageManager();
        let notes = [];

        // 1. Load from session / IndexedDB
        if (sm) {
            try {
                notes = (await sm.loadNotes()) || [];
            } catch (err) {
                console.warn('[SyncService] Failed loading session notes:', err);
                notes = [];
            }
        }

        // 2. Merge from Native File System if linked
        if (this.fsSync && this.fsSync.isLinked()) {
            try {
                const diskNotes = await this.fsSync.readAllNotesFromDisk();
                if (diskNotes && diskNotes.length > 0) {
                    const noteMap = new Map();
                    // IndexedDB notes first
                    notes.forEach(n => noteMap.set(n.id, n));
                    // Disk notes take precedence or add new ones
                    diskNotes.forEach(dn => noteMap.set(dn.id, dn));
                    notes = Array.from(noteMap.values());
                }
            } catch (err) {
                console.warn('[SyncService] Disk sync merge error:', err);
            }
        }

        eventBus.emit('notes:loaded', notes);
        return notes;
    }

    /**
     * Save a note across all active storage tiers (IndexedDB, Disk, REST API)
     * @param {Object} note - The Note object
     * @returns {Promise<Object>} The saved Note object
     */
    async saveNote(note) {
        if (!note || !note.id) return note;

        const sm = this._getStorageManager();

        // Tier 1: Local IndexedDB / Session Storage
        if (sm) {
            try {
                await sm.saveNote(note);
            } catch (err) {
                console.warn('[SyncService] Local save failed:', err);
            }
        }

        // Tier 2: Native File System Disk Sync
        if (this.fsSync && this.fsSync.isLinked()) {
            try {
                await this.fsSync.writeNoteToDisk(note);
            } catch (err) {
                console.warn('[SyncService] Disk write skipped/failed:', err);
            }
        }

        eventBus.emit('note:saved', note);
        return note;
    }

    /**
     * Delete a note across all storage tiers
     * @param {string} noteId - ID of the note to delete
     * @param {Object} [note] - Full note object if available for disk lookup
     */
    async deleteNote(noteId, note = null) {
        if (!noteId) return;

        const sm = this._getStorageManager();

        // Tier 1: Delete from Local IndexedDB
        if (sm) {
            try {
                await sm.deleteNote(noteId);
            } catch (err) {
                console.warn('[SyncService] Local delete failed:', err);
            }
        }

        // Tier 2: Delete from Disk
        if (this.fsSync && this.fsSync.isLinked()) {
            try {
                await this.fsSync.deleteNoteFromDisk(note || { id: noteId });
            } catch (err) {
                console.warn('[SyncService] Disk delete failed:', err);
            }
        }

        eventBus.emit('note:deleted', { noteId, note });
    }

    /**
     * Purge all ephemeral session data (e.g. on clean exit)
     */
    async purgeSession() {
        const sm = this._getStorageManager();
        if (sm) {
            try {
                await sm.purgeSessionData();
            } catch (err) {
                console.warn('[SyncService] Session purge failed:', err);
            }
        }
        eventBus.emit('session:purged');
    }

    /**
     * File System Sync capability & status methods
     */
    isDiskLinked() {
        return !!(this.fsSync && this.fsSync.isLinked());
    }

    getDiskFolderName() {
        return (this.fsSync && this.fsSync.isLinked()) ? this.fsSync.getFolderName() : 'Vault';
    }

    async linkDirectory() {
        if (!this.fsSync) return false;
        return await this.fsSync.linkDirectory();
    }

    async unlinkDirectory() {
        if (!this.fsSync) return;
        await this.fsSync.unlinkDirectory();
    }
}

export const syncService = new SyncService();

if (typeof window !== 'undefined') {
    window.syncService = syncService;
}
