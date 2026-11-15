// DevVault — Native File System Access API & Universal Fallback Driver
// Provides 1:1 real-time disk sync in Chrome/Chromium/Edge/Brave,
// and graceful webkitdirectory session mirroring in Firefox/Safari.

const FS_DB_NAME = 'devvault_fssync_db';
const FS_STORE_NAME = 'handles';
const FS_HANDLE_KEY = 'root_dir_handle';

class FileSystemSyncManager {
    constructor() {
        this.dirHandle = null;
        this.folderName = null;
        this.isReady = false;
        this.isFallbackMode = false;
        this.fallbackNotes = [];
        this.listeners = new Set();
        this.fileMap = new Map(); // noteId -> { folder, filename }
    }

    // -----------------------------------------------------
    // Capability Check & Initialization
    // -----------------------------------------------------
    isSupported() {
        return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
    }

    getMode() {
        if (this.dirHandle) return 'native';
        if (this.isFallbackMode) return 'fallback';
        return 'unlinked';
    }

    async init() {
        if (!this.isSupported()) return false;
        try {
            const handle = await this.getStoredHandle();
            if (handle) {
                const status = await handle.queryPermission({ mode: 'readwrite' });
                if (status === 'granted') {
                    this.dirHandle = handle;
                    this.folderName = handle.name;
                    this.isReady = true;
                    this.isFallbackMode = false;
                    this.notifyChange();
                    return true;
                }
            }
        } catch (err) {
            console.warn('[fsSync] Stored handle restore skipped:', err);
        }
        return false;
    }

    subscribe(callback) {
        this.listeners.add(callback);
        return () => this.listeners.delete(callback);
    }

    notifyChange() {
        const state = {
            isLinked: this.isLinked(),
            folderName: this.getFolderName(),
            mode: this.getMode()
        };
        this.listeners.forEach(cb => {
            try { cb(state); } catch(e) {}
        });
    }

    isLinked() {
        return Boolean(this.isReady && (this.dirHandle || this.isFallbackMode));
    }

    getFolderName() {
        return this.folderName || 'Unlinked';
    }

    // -----------------------------------------------------
    // IndexedDB Handle Storage (Chromium)
    // -----------------------------------------------------
    async openDb() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open(FS_DB_NAME, 1);
            req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(FS_STORE_NAME)) {
                    db.createObjectStore(FS_STORE_NAME);
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    async getStoredHandle() {
        const db = await this.openDb();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(FS_STORE_NAME, 'readonly');
            const store = tx.objectStore(FS_STORE_NAME);
            const req = store.get(FS_HANDLE_KEY);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        });
    }

    async storeHandle(handle) {
        const db = await this.openDb();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(FS_STORE_NAME, 'readwrite');
            const store = tx.objectStore(FS_STORE_NAME);
            const req = store.put(handle, FS_HANDLE_KEY);
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
        });
    }

    async clearStoredHandle() {
        const db = await this.openDb();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(FS_STORE_NAME, 'readwrite');
            const store = tx.objectStore(FS_STORE_NAME);
            const req = store.delete(FS_HANDLE_KEY);
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
        });
    }

    // -----------------------------------------------------
    // Folder Connection (Native Chromium + Universal Fallback)
    // -----------------------------------------------------
    async selectFolder() {
        // 1. Try Native File System Access API if supported
        if (this.isSupported()) {
            try {
                const handle = await window.showDirectoryPicker({
                    mode: 'readwrite',
                    startIn: 'documents'
                });

                if (!handle) return null;

                try {
                    const permission = await handle.queryPermission({ mode: 'readwrite' });
                    if (permission === 'denied') {
                        throw new Error('Read & write permission to the selected folder was denied.');
                    }
                } catch (pErr) {
                    console.warn('[fsSync] queryPermission check skipped:', pErr);
                }

                this.dirHandle = handle;
                this.folderName = handle.name;
                this.isReady = true;
                this.isFallbackMode = false;
                this.fallbackNotes = [];

                await this.storeHandle(handle);
                this.notifyChange();
                return this.folderName;
            } catch (err) {
                if (err.name === 'AbortError') {
                    return null; // User explicitly cancelled dialog
                }
                console.warn('[fsSync] Native directory picker not usable, falling back:', err);
            }
        }

        // 2. Universal Fallback (Firefox, Safari, insecure context, mobile)
        return await this.selectFolderFallback();
    }

    async selectFolderFallback() {
        return new Promise((resolve) => {
            const input = document.createElement('input');
            input.type = 'file';
            input.webkitdirectory = true;
            input.setAttribute('directory', '');
            input.setAttribute('mozdirectory', '');
            input.multiple = true;
            input.style.position = 'fixed';
            input.style.left = '-9999px';
            input.style.opacity = '0';

            input.onchange = async (e) => {
                const files = Array.from(e.target.files || []);
                if (files.length === 0) {
                    resolve(null);
                    return;
                }

                // Determine root folder name from relative path
                const firstRelPath = files[0].webkitRelativePath || files[0].name;
                const pathParts = firstRelPath.split('/');
                const rootName = pathParts.length > 1 ? pathParts[0] : 'Imported Folder';

                const loaded = [];
                for (const file of files) {
                    const isSupported = /\.(md|markdown|txt|text)$/i.test(file.name);
                    if (!isSupported) continue;

                    // Skip hidden files and common ignore folders
                    const rel = file.webkitRelativePath || file.name;
                    if (rel.split('/').some(part => part.startsWith('.') || part === 'node_modules')) {
                        continue;
                    }

                    try {
                        const text = await file.text();
                        const { frontmatter, content } = this.parseFrontmatter(text);

                        // Calculate relative subfolder
                        const relParts = rel.split('/');
                        let noteFolder = '';
                        if (relParts.length > 2) {
                            noteFolder = relParts.slice(1, -1).join('/');
                        } else {
                            noteFolder = frontmatter.folder || '';
                        }

                        // Generate deterministic stable ID
                        const stableId = frontmatter.id || ('file_' + btoa(unescape(encodeURIComponent(rel))).replace(/[^a-zA-Z0-9]/g, '_'));
                        const title = frontmatter.title || file.name.replace(/\.[^.]+$/, '').replace(/-/g, ' ');

                        loaded.push({
                            id: stableId,
                            cloudId: null,
                            parentId: null,
                            title: title,
                            content: content,
                            tags: Array.isArray(frontmatter.tags) ? frontmatter.tags.join(', ') : (frontmatter.tags || ''),
                            isPinned: Boolean(frontmatter.pinned),
                            folder: noteFolder,
                            updatedAt: frontmatter.updatedAt ? new Date(frontmatter.updatedAt).getTime() : file.lastModified,
                            isExpanded: true
                        });
                    } catch (readErr) {
                        console.warn(`[fsSync] Error reading fallback file ${file.name}:`, readErr);
                    }
                }

                this.folderName = rootName;
                this.isReady = true;
                this.isFallbackMode = true;
                this.fallbackNotes = loaded;
                this.dirHandle = null;

                this.notifyChange();
                resolve(rootName);
            };

            input.oncancel = () => resolve(null);
            document.body.appendChild(input);
            input.click();
            setTimeout(() => {
                if (input.parentNode) document.body.removeChild(input);
            }, 1000);
        });
    }

    async disconnectFolder() {
        this.dirHandle = null;
        this.folderName = null;
        this.isReady = false;
        this.isFallbackMode = false;
        this.fallbackNotes = [];
        this.fileMap.clear();
        await this.clearStoredHandle();
        this.notifyChange();
    }

    // -----------------------------------------------------
    // File Sanitization & Serialization
    // -----------------------------------------------------
    sanitizeFilename(title, existingFilenames = new Set()) {
        const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

        let base = (title || 'untitled')
            .trim()
            .toLowerCase()
            .replace(/[\\/:*?"<>|]/g, '-')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-+|-+$/g, '');

        if (!base) base = 'untitled';

        if (WINDOWS_RESERVED.test(base)) {
            base = '_' + base;
        }

        if (base.length > 60) {
            base = base.substring(0, 60).replace(/-+$/, '');
        }

        let filename = `${base}.md`;
        let counter = 1;
        while (existingFilenames.has(filename.toLowerCase())) {
            filename = `${base}-${counter}.md`;
            counter++;
        }

        return filename;
    }

    serializeToMarkdown(note) {
        const id = note.id || ('note_' + Math.random().toString(36).substr(2, 9));
        const title = (note.title || 'Untitled Note').replace(/"/g, '\\"');
        const folder = (note.folder || '').replace(/"/g, '\\"');
        const isPinned = Boolean(note.isPinned);
        const updatedAt = new Date(note.updatedAt || Date.now()).toISOString();

        let tagArray = [];
        if (Array.isArray(note.tags)) {
            tagArray = note.tags;
        } else if (typeof note.tags === 'string' && note.tags.trim()) {
            tagArray = note.tags.split(',').map(t => t.trim().replace(/^#/, '')).filter(Boolean);
        }
        const tagsFormatted = tagArray.length > 0 ? `[${tagArray.map(t => `"${t}"`).join(', ')}]` : '[]';

        const frontmatter = [
            '---',
            `id: "${id}"`,
            `title: "${title}"`,
            `folder: "${folder}"`,
            `tags: ${tagsFormatted}`,
            `pinned: ${isPinned}`,
            `updatedAt: "${updatedAt}"`,
            '---',
            '',
            note.content || ''
        ].join('\n');

        return frontmatter;
    }

    parseFrontmatter(rawText) {
        if (!rawText.startsWith('---')) {
            return { frontmatter: {}, content: rawText };
        }

        const match = rawText.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
        if (!match) {
            return { frontmatter: {}, content: rawText };
        }

        const yamlBlock = match[1];
        const content = match[2];
        const fm = {};

        yamlBlock.split('\n').forEach(line => {
            const sepIdx = line.indexOf(':');
            if (sepIdx > -1) {
                const key = line.slice(0, sepIdx).trim();
                let val = line.slice(sepIdx + 1).trim();

                if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                    val = val.slice(1, -1);
                }

                if (val === 'true') val = true;
                else if (val === 'false') val = false;
                else if (val.startsWith('[') && val.endsWith(']')) {
                    const inner = val.slice(1, -1).trim();
                    val = inner ? inner.split(',').map(s => s.trim().replace(/^["']|["']$/g, '')) : [];
                }

                fm[key] = val;
            }
        });

        return { frontmatter: fm, content };
    }

    // -----------------------------------------------------
    // Disk Operations: Read, Write, Delete
    // -----------------------------------------------------
    async getFolderHandle(folderName, create = false) {
        if (!this.dirHandle) throw new Error('No directory connected');
        if (!folderName || folderName === 'Standalone' || folderName === 'General') {
            return this.dirHandle;
        }
        return await this.dirHandle.getDirectoryHandle(folderName, { create });
    }

    async writeNoteToDisk(note) {
        if (!this.isLinked()) return null;

        // In fallback mode (Firefox), update in-memory fallback list
        if (this.isFallbackMode) {
            const idx = this.fallbackNotes.findIndex(n => n.id === note.id);
            if (idx > -1) this.fallbackNotes[idx] = { ...note };
            else this.fallbackNotes.push({ ...note });
            return `virtual://${note.folder || 'root'}/${this.sanitizeFilename(note.title)}`;
        }

        try {
            const targetFolder = (note.folder && note.folder !== 'Standalone' && note.folder !== 'General') ? note.folder : '';
            const folderHandle = await this.getFolderHandle(targetFolder, true);

            let filename;
            const existingEntry = this.fileMap.get(note.id);
            if (existingEntry && existingEntry.folder === targetFolder) {
                filename = existingEntry.filename;
            } else {
                filename = this.sanitizeFilename(note.title);
            }

            const fileHandle = await folderHandle.getFileHandle(filename, { create: true });
            const writable = await fileHandle.createWritable({ keepExistingData: false });
            const rawMarkdown = this.serializeToMarkdown(note);
            await writable.write(rawMarkdown);
            await writable.close();

            if (existingEntry && (existingEntry.folder !== targetFolder || existingEntry.filename !== filename)) {
                try {
                    const oldFolderHandle = await this.getFolderHandle(existingEntry.folder, false);
                    await oldFolderHandle.removeEntry(existingEntry.filename);
                } catch (delErr) {
                    console.warn('[fsSync] Old file cleanup skipped:', delErr);
                }
            }

            this.fileMap.set(note.id, { folder: targetFolder, filename });
            return `${targetFolder ? targetFolder + '/' : ''}${filename}`;
        } catch (err) {
            console.error('[fsSync] Failed to write note to disk:', err);
            throw err;
        }
    }

    async deleteNoteFromDisk(note) {
        if (!this.isLinked()) return;

        if (this.isFallbackMode) {
            this.fallbackNotes = this.fallbackNotes.filter(n => n.id !== note.id);
            return;
        }

        try {
            const targetFolder = (note.folder && note.folder !== 'Standalone' && note.folder !== 'General') ? note.folder : '';
            const existingEntry = this.fileMap.get(note.id);
            const filename = existingEntry ? existingEntry.filename : this.sanitizeFilename(note.title);

            const folderHandle = await this.getFolderHandle(targetFolder, false);
            await folderHandle.removeEntry(filename);
            this.fileMap.delete(note.id);
        } catch (err) {
            console.warn('[fsSync] File deletion on disk skipped:', err);
        }
    }

    async readAllNotesFromDisk() {
        if (!this.isLinked()) return [];

        // Return fallback notes if in Firefox fallback mode
        if (this.isFallbackMode) {
            return this.fallbackNotes || [];
        }

        const loadedNotes = [];
        this.fileMap.clear();

        const processFile = async (fileHandle, folderName = '') => {
            const isSupported = /\.(md|markdown|txt|text)$/i.test(fileHandle.name);
            if (!isSupported) return;

            try {
                const file = await fileHandle.getFile();
                const text = await file.text();
                const { frontmatter, content } = this.parseFrontmatter(text);

                // Deterministic stable ID based on relative path
                const relPath = (folderName ? folderName + '/' : '') + fileHandle.name;
                const noteId = frontmatter.id || ('file_' + btoa(unescape(encodeURIComponent(relPath))).replace(/[^a-zA-Z0-9]/g, '_'));
                const noteTitle = frontmatter.title || fileHandle.name.replace(/\.[^.]+$/, '').replace(/-/g, ' ');
                const noteFolder = folderName || frontmatter.folder || '';
                const isPinned = Boolean(frontmatter.pinned);
                const tags = Array.isArray(frontmatter.tags) ? frontmatter.tags.join(', ') : (frontmatter.tags || '');
                const updatedAt = frontmatter.updatedAt ? new Date(frontmatter.updatedAt).getTime() : file.lastModified;

                const note = {
                    id: noteId,
                    cloudId: null,
                    parentId: null,
                    title: noteTitle,
                    content: content,
                    tags: tags,
                    isPinned: isPinned,
                    folder: noteFolder,
                    updatedAt: updatedAt,
                    isExpanded: true
                };

                loadedNotes.push(note);
                this.fileMap.set(noteId, { folder: noteFolder, filename: fileHandle.name });
            } catch (readErr) {
                console.warn(`[fsSync] Error reading file ${fileHandle.name}:`, readErr);
            }
        };

        const getEntries = async (dirHandle) => {
            const list = [];
            try {
                if (typeof dirHandle.values === 'function') {
                    for await (const h of dirHandle.values()) {
                        list.push(h);
                    }
                } else if (typeof dirHandle[Symbol.asyncIterator] === 'function') {
                    for await (const item of dirHandle) {
                        const h = Array.isArray(item) ? item[1] : item;
                        list.push(h);
                    }
                } else if (typeof dirHandle.entries === 'function') {
                    for await (const [name, h] of dirHandle.entries()) {
                        list.push(h);
                    }
                }
            } catch (iterErr) {
                console.warn('[fsSync] Directory iterator error:', iterErr);
            }
            return list;
        };

        // Scan root directory
        const rootEntries = await getEntries(this.dirHandle);
        for (const handle of rootEntries) {
            if (handle.name.startsWith('.') || handle.name === 'attachments' || handle.name === 'node_modules') {
                continue;
            }

            if (handle.kind === 'file') {
                await processFile(handle, ''); // Root note
            } else if (handle.kind === 'directory') {
                const subEntries = await getEntries(handle);
                for (const subHandle of subEntries) {
                    if (subHandle.kind === 'file') {
                        await processFile(subHandle, handle.name);
                    }
                }
            }
        }

        console.log(`[fsSync] Scanned disk: found ${loadedNotes.length} notes`);
        return loadedNotes;
    }

    async saveAllNotes(notesList) {
        if (!this.isLinked()) return 0;
        let count = 0;
        for (const note of notesList) {
            try {
                await this.writeNoteToDisk(note);
                count++;
            } catch (err) {
                console.error(`[fsSync] Failed to save note ${note.title}:`, err);
            }
        }
        return count;
    }
}

export const fsSync = new FileSystemSyncManager();
window.fsSync = fsSync;
