// DevVault — Main Application Controller & Orchestrator
// Linear & Raycast Tech-Noir Architecture & Dark/Light Theming
// Impeccable Craft & UI-UX Pro Max Design System

import { setupEditor, setEditorContent, getEditorContent, focusEditor, updateEditorTheme, applyFormatting, openFindReplace, closeFindReplace, showPreviewSelectionBubble, hidePreviewSelectionBubble, syncPreviewSelectionToEditor } from './editor.js?v=4.27';
import { renderPreview, renderPendingMermaids, copyToClipboard, toggleBlockView } from './markdown.js?v=4.27';
import { initSidebar, renderSidebar, clearSearch, getSelectedTag, setSelectedTag } from './sidebar.js?v=4.27';
import { showDialog, initDiagramModal, closeDiagramModal, openSettingsModal, closeSettingsModal, initSettingsModal, applyEditorTypography } from './modals.js?v=4.27';
import { fsSync } from './fsSync.js?v=4.27';
import { exporter } from './exporter.js?v=4.27';
import { syncService } from './syncService.js?v=4.27';
import { eventBus } from './events.js?v=4.27';
import { showToast } from './toast.js?v=4.27';
import { openTrash } from './trash.js?v=4.27';
import { initCommandPalette } from './palette.js?v=4.27';
import { initShortcuts, openCheatsheet } from './shortcuts.js?v=4.27';
import { initMoreMenu } from './moremenu.js?v=4.27';
import { toggleFocusMode, noteViewModeChanged } from './focus.js?v=4.27';

// Global accessibility for modals & settings
window.openSettingsModal = openSettingsModal;
window.renderNotePreviewImmediate = () => {
    const previewContainer = document.getElementById('preview-container');
    if (previewContainer) {
        renderPreview(getEditorContent(), previewContainer);
    }
};
window.closeSettingsModal = closeSettingsModal;

// State Management
let notes = [];
window.getNoteCount = () => notes.length;
window.getNotes = () => notes;
window.getCurrentNoteId = () => currentNoteId;
let currentNoteId = null;
let saveTimeout = null;
let renderTimeout = null;
let hasUnsavedChanges = false;
let customFolders = ['General'];
let currentLayoutMode = 'split';

function generateId() {
    return 'note_' + Math.random().toString(36).substr(2, 9);
}

// -----------------------------------------------------
// Theme Management (Dark / Light)
// -----------------------------------------------------
export function getSavedTheme() {
    return localStorage.getItem('devvault_theme') || 'dark';
}

function syncMermaidThemeAndPreview(isDark) {
    if (window.mermaid) {
        try {
            window.mermaid.initialize({ startOnLoad: false, theme: isDark ? 'dark' : 'default', securityLevel: 'strict' });
        } catch (e) {
            // ignore if mermaid not ready
        }
    }

    const activeNote = notes.find(n => n.id === currentNoteId);
    if (activeNote) {
        const previewContainer = document.getElementById('preview-container');
        if (previewContainer) {
            const editorMounted = !!document.querySelector('#editor-container .cm-editor');
            const content = editorMounted ? getEditorContent() : activeNote.content;
            renderPreview(content, previewContainer);
        }
    }
}

export function setTheme(theme) {
    const isDark = theme === 'dark';
    const themeIcon = document.getElementById('themeIcon');

    if (isDark) {
        document.documentElement.classList.add('dark');
        if (themeIcon) {
            themeIcon.className = 'fa-solid fa-moon text-indigo-400 w-4 text-center';
        }
    } else {
        document.documentElement.classList.remove('dark');
        if (themeIcon) {
            themeIcon.className = 'fa-solid fa-sun text-amber-500 w-4 text-center';
        }
    }

    localStorage.setItem('devvault_theme', isDark ? 'dark' : 'light');

    updateEditorTheme(isDark);
    syncMermaidThemeAndPreview(isDark);

    eventBus.emit('theme:changed', { theme: isDark ? 'dark' : 'light', isDark });
}

export function toggleTheme() {
    const currentTheme = getSavedTheme();
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
}
window.toggleTheme = toggleTheme;

// -----------------------------------------------------
// Gamma Color Grading (Cosmos, Emerald, Ember, Nordic, Editorial)
// -----------------------------------------------------
const COLOR_GRADES = {
    cosmos: { name: 'Cosmos', dot: '#6366f1' },
    emerald: { name: 'Emerald', dot: '#10b981' },
    ember: { name: 'Ember', dot: '#f97316' },
    nordic: { name: 'Nordic', dot: '#06b6d4' },
    editorial: { name: 'Editorial', dot: '#e4e4e7' }
};

export function getSavedColorGrade() {
    return localStorage.getItem('devvault_color_grade') || 'cosmos';
}

export function setColorGrade(grade) {
    if (!COLOR_GRADES[grade]) grade = 'cosmos';

    document.documentElement.setAttribute('data-color-grade', grade);
    localStorage.setItem('devvault_color_grade', grade);

    // Update checkmark indicators in the popover
    document.querySelectorAll('#paletteOptionList [data-grade]').forEach(btn => {
        const isCurrent = btn.getAttribute('data-grade') === grade;
        const check = btn.querySelector('.grade-check');
        if (check) {
            if (isCurrent) check.classList.remove('hidden');
            else check.classList.add('hidden');
        }
    });

    // Re-render Mermaid diagrams if preview is mounted
    if (window.mermaid || document.querySelector('#preview-container .mermaid')) {
        syncMermaidThemeAndPreview(document.documentElement.classList.contains('dark'));
    }
}
window.setColorGrade = setColorGrade;

// -----------------------------------------------------
// Storage & API Sync
// -----------------------------------------------------
function loadCustomFolders() {
    try {
        const stored = localStorage.getItem('devvault_folders');
        if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) {
                customFolders = Array.from(new Set(['General', ...parsed]));
                return;
            }
        }
    } catch (e) {
        console.warn("Could not load custom folders from localStorage", e);
    }
    customFolders = ['General'];
}

function saveCustomFolders() {
    try {
        localStorage.setItem('devvault_folders', JSON.stringify(customFolders));
    } catch (e) {
        console.warn("Could not save custom folders", e);
    }
}

export function getAllFolders() {
    const set = new Set(customFolders);
    notes.forEach(n => {
        if (n.folder && n.folder.trim() && n.folder.trim() !== 'Standalone') {
            set.add(n.folder.trim());
        }
    });
    set.add('General');

    return Array.from(set).sort((a, b) => {
        if (a === 'General') return -1;
        if (b === 'General') return 1;
        return a.localeCompare(b);
    });
}

async function loadNotes() {
    loadCustomFolders();

    try {
        const urlParams = new URLSearchParams(window.location.search);
        const currentPasteId = urlParams.get('id') || null;

        // 1. Fetch server pastes from backend database (production readiness)
        let serverPastes = [];
        try {
            const res = await fetch('/api/pastes');
            if (res.ok) {
                const data = await res.json();
                if (Array.isArray(data)) {
                    serverPastes = data.map(p => ({
                        id: String(p.id),
                        cloudId: p.id,
                        parentId: null,
                        title: p.title || 'Untitled Note',
                        content: p.content || '',
                        tags: p.tags || '',
                        isPinned: Boolean(p.isPinned),
                        folder: p.folder || 'General',
                        updatedAt: p.updatedAt ? new Date(p.updatedAt).getTime() : (p.createdAt ? new Date(p.createdAt).getTime() : Date.now()),
                        isExpanded: true
                    }));
                }
            }
        } catch (err) {
            console.warn("Server API not reachable, falling back to local storage cache", err);
        }

        // 2. Load locally cached notes & disk notes via unified syncService
        let localNotes = [];
        try {
            const loaded = await syncService.loadAllNotes();
            if (Array.isArray(loaded)) {
                localNotes = loaded.map(n => ({
                    ...n,
                    id: String(n.id),
                    cloudId: n.cloudId || (typeof n.id === 'number' || !isNaN(Number(n.id)) ? Number(n.id) : null),
                    folder: n.folder || 'General',
                    tags: n.tags || '',
                    isPinned: Boolean(n.isPinned)
                }));
            }
        } catch (err) {
            console.warn("[loadNotes] Could not load local/disk notes via syncService:", err);
        }

        // 3. Seamlessly merge server notes and local notes
        const mergedNotesMap = new Map();

        // Server database is source of truth for persistent notes
        serverPastes.forEach(sp => {
            mergedNotesMap.set(String(sp.cloudId), sp);
        });

        // Overlay local drafts or add local-only notes
        localNotes.forEach(ln => {
            const key = ln.cloudId ? String(ln.cloudId) : String(ln.id);
            if (mergedNotesMap.has(key)) {
                const existing = mergedNotesMap.get(key);
                if ((ln.updatedAt || 0) > (existing.updatedAt || 0)) {
                    mergedNotesMap.set(key, { ...existing, ...ln });
                }
            } else {
                mergedNotesMap.set(key, ln);
            }
        });

        notes = Array.from(mergedNotesMap.values());

        // 4. Handle direct note navigation (?id=...)
        if (currentPasteId) {
            let directNote = notes.find(n => String(n.id) === String(currentPasteId) || String(n.cloudId) === String(currentPasteId));
            if (!directNote) {
                try {
                    const res = await fetch(`/api/pastes/${encodeURIComponent(currentPasteId)}`);
                    if (res.ok) {
                        const data = await res.json();
                        directNote = {
                            id: String(data.id),
                            cloudId: data.id,
                            parentId: null,
                            title: data.title || 'Untitled Note',
                            content: data.content || '',
                            tags: data.tags || '',
                            isPinned: Boolean(data.isPinned),
                            folder: data.folder || 'General',
                            updatedAt: Date.now(),
                            isExpanded: true
                        };
                        notes.unshift(directNote);
                    }
                } catch(e) {}
            }
            if (directNote) {
                currentNoteId = String(directNote.id);
            }
        }

        // 5. If no notes exist anywhere (first run on fresh DB), create starter note
        if (notes.length === 0) {
            const starterNote = {
                id: generateId(),
                parentId: null,
                title: 'Welcome to DevVault',
                content: `# Welcome to DevVault 🚀\n\nYour production-grade developer notebook with **Antigravity Slash Commands (/)**, **Dual Synchronized Scrolling**, and **Obsidian + Notion aesthetics**.\n\n> [!TIP] Slash Commands Ready\n> Press **/** anywhere in the editor to open the interactive Skills & Blocks menu (Mermaid diagrams, interactive HTML, JSON, XML, KaTeX Math, Code snippets, Tables, and Callouts)!\n\n### Interactive Render Blocks Demo\n\n\`\`\`mermaid\nflowchart TD\n    A[Type / in Editor] --> B{Select Block}\n    B -->|Mermaid| C[Live Flowchart]\n    B -->|KaTeX| D[Math Formula]\n    B -->|Interactive HTML| E[Live Component]\n\`\`\`\n\n### Mathematics Example\n$$\nf(x) = \\int_{-\\infty}^{\\infty} e^{-x^2} dx = \\sqrt{\\pi}\n$$\n\n\`\`\`javascript\nconsole.log("DevVault is production ready!");\n\`\`\``,
                tags: 'welcome,skills,features',
                isPinned: true,
                folder: 'General',
                updatedAt: Date.now(),
                isExpanded: true
            };
            notes.push(starterNote);
            await syncService.saveNote(starterNote);

            try {
                const res = await fetch('/api/pastes', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        title: starterNote.title,
                        content: starterNote.content,
                        tags: starterNote.tags,
                        isPinned: starterNote.isPinned,
                        folder: starterNote.folder
                    })
                });
                if (res.ok) {
                    const data = await res.json();
                    // Re-key under the server id and drop the temporary local record,
                    // otherwise the next load sees it as a second, local-only note.
                    const tempId = starterNote.id;
                    starterNote.cloudId = data.id;
                    starterNote.id = String(data.id);
                    await syncService.deleteNote(tempId, { ...starterNote, id: tempId });
                    await syncService.saveNote(starterNote);
                }
            } catch (e) {}
        }

        // Cache notes locally, skipping ones identical to the copy we just loaded
        // (avoids re-writing every IndexedDB record and disk file on every page load)
        const noteKey = (n) => n.cloudId ? String(n.cloudId) : String(n.id);
        const localByKey = new Map(localNotes.map(ln => [noteKey(ln), ln]));
        for (const n of notes) {
            const l = localByKey.get(noteKey(n));
            const unchanged = l && String(l.id) === String(n.id) && l.content === n.content &&
                l.title === n.title && l.tags === n.tags && l.folder === n.folder &&
                !!l.isPinned === !!n.isPinned && l.updatedAt === n.updatedAt;
            if (!unchanged) await syncService.saveNote(n);
        }

        if (!currentNoteId && notes.length > 0) {
            currentNoteId = String(notes[0].id);
        }
    } catch (e) {
        console.error("Failed to load notes", e);
    }
}

// Server-side limits (must match the @Size constraints on the DTOs)
const MAX_FIELD_LEN = 255;
const MAX_CONTENT_LEN = 5_000_000;

function setSyncBadge(state, detail = '') {
    const badge = document.getElementById('syncStatusBadge');
    if (!badge) return;
    const variants = {
        saving: ['bg-amber-400 animate-pulse', 'Saving...'],
        synced: ['bg-emerald-400', 'Synced'],
        warn: ['bg-rose-400', detail || 'Not synced to server']
    };
    const [dotClass, label] = variants[state] || variants.synced;
    badge.innerHTML = '';
    badge.dataset.state = variants[state] ? state : 'synced';
    const dot = document.createElement('span');
    dot.className = `w-1.5 h-1.5 rounded-full ${dotClass}`;
    const text = document.createElement('span');
    text.textContent = label;
    badge.append(dot, text);
    badge.title = state === 'warn' ? 'Your note is saved in this browser but the server did not accept the update.' : '';
}

// Wait for any queued/in-flight server sync of a note (used before deleting it)
async function drainSync(note) {
    const pending = note && cloudSyncQueues.get(note.id);
    if (pending) await pending.catch(() => {});
}

// Serialize server syncs per note so rapid saves can't create duplicate server records
const cloudSyncQueues = new Map();

function saveNoteContent(id, content) {
    const prev = cloudSyncQueues.get(id) || Promise.resolve();
    const next = prev.catch(() => {}).then(() => saveNoteContentNow(id, content));
    cloudSyncQueues.set(id, next);
    const cleanup = () => { if (cloudSyncQueues.get(id) === next) cloudSyncQueues.delete(id); };
    next.then(cleanup, cleanup);
    return next;
}

async function saveNoteContentNow(id, content) {
    const note = notes.find(n => n.id === id);
    if (!note) return true;
    let serverOk = true;

    note.content = content;
    note.updatedAt = Date.now();

    // Auto-update title if it's untitled
    const firstLine = content.split('\n')[0].replace(/^#+\s*/, '').trim();
    let titleChanged = false;
    if (firstLine && (note.title === 'Untitled Note' || note.title === 'Welcome to DevVault')) {
        const newTitle = firstLine.substring(0, 40);
        if (note.title !== newTitle) {
            note.title = newTitle;
            titleChanged = true;
            const titleInput = document.getElementById('noteTitleInput');
            if (titleInput && note.id === currentNoteId) {
                titleInput.value = note.title;
            }
        }
    }

    await syncService.saveNote(note);

    // The note may have been deleted while we awaited local storage: don't resurrect it
    if (!notes.includes(note)) {
        await syncService.deleteNote(note.id, note);
        return true;
    }

    // Sync to backend if cloud-linked or newly saved
    try {
        const payload = {
            title: (note.title || '').slice(0, MAX_FIELD_LEN),
            content,
            tags: (note.tags || '').slice(0, MAX_FIELD_LEN),
            isPinned: !!note.isPinned,
            folder: (note.folder || 'General').slice(0, MAX_FIELD_LEN)
        };

        if (content.length > MAX_CONTENT_LEN) {
            setSyncBadge('warn', 'Too large to sync');
            console.warn(`Note exceeds ${MAX_CONTENT_LEN} characters; kept locally only.`);
            return false;
        }

        const createOnServer = async () => {
            const res = await fetch('/api/pastes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                const data = await res.json();
                if (!notes.includes(note)) {
                    // Deleted while the create was in flight: remove the orphan we just made
                    await fetch(`/api/pastes/${encodeURIComponent(data.id)}`, { method: 'DELETE' }).catch(() => {});
                    return;
                }
                note.cloudId = data.id;
                await syncService.saveNote(note);
                window.history.replaceState({}, '', `?id=${data.id}`);
                titleChanged = true;
            } else {
                serverOk = false;
                console.warn(`Server rejected note create: ${res.status}`);
            }
        };

        if (!note.cloudId) {
            await createOnServer();
        } else {
            const res = await fetch(`/api/pastes/${encodeURIComponent(note.cloudId)}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.status === 404) {
                // Only re-create if the record is confirmed gone (a stray 404 from a proxy or a
                // stale id must not spawn duplicates)
                const probe = await fetch(`/api/pastes/${encodeURIComponent(note.cloudId)}`);
                if (probe.status === 404 && notes.includes(note)) {
                    note.cloudId = null;
                    await createOnServer();
                } else {
                    serverOk = false;
                }
            } else if (res.status === 409) {
                // Another tab/device saved this note first. Keep their version as a separate note,
                // then save ours on top, so neither side's text is lost.
                try {
                    const latestRes = await fetch(`/api/pastes/${encodeURIComponent(note.cloudId)}`);
                    if (latestRes.ok) {
                        const latest = await latestRes.json();
                        if (latest.content !== content) {
                            await fetch('/api/pastes', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    title: `${(latest.title || 'Untitled Note').slice(0, MAX_FIELD_LEN - 14)} (other edit)`,
                                    content: latest.content || '',
                                    tags: latest.tags || '',
                                    isPinned: false,
                                    folder: latest.folder || 'General'
                                })
                            });
                        }
                        const retry = await fetch(`/api/pastes/${encodeURIComponent(note.cloudId)}`, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(payload)
                        });
                        if (!retry.ok) serverOk = false;
                        else showToast({ type: 'warning', message: 'This note was edited elsewhere. The other version was kept as "(other edit)".' });
                    } else {
                        serverOk = false;
                    }
                } catch (err) {
                    serverOk = false;
                    console.warn('Conflict resolution failed', err);
                }
            } else if (!res.ok) {
                serverOk = false;
                console.warn(`Server rejected note update: ${res.status}`);
            }
        }
    } catch (e) {
        serverOk = false;
        console.warn("Backend sync failed; local copy saved.", e);
    }

    // Only re-render sidebar when title or new cloud note changes, preventing typing DOM jitter
    if (titleChanged) {
        renderSidebar(notes, currentNoteId, '', customFolders);
    }
    return serverOk;
}

async function saveNoteState(note) {
    note.updatedAt = Date.now();
    await syncService.saveNote(note);

    if (note.cloudId) {
        try {
            await fetch(`/api/pastes/${note.cloudId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: note.title,
                    content: note.content,
                    tags: note.tags || '',
                    isPinned: Boolean(note.isPinned),
                    folder: note.folder || 'General'
                })
            });
        } catch (e) {
            console.warn("Could not sync note state to cloud", e);
        }
    }

    renderSidebar(notes, currentNoteId, '', customFolders);
}

// -----------------------------------------------------
// Folder Management & Create Item Modal Controller
// -----------------------------------------------------
let activeCreateNoteFolder = 'Standalone';

export function openCreateItemModal(defaultTab = 'note', preselectedFolder = 'Standalone') {
    const overlay = document.getElementById('createItemOverlay');
    const modal = document.getElementById('createItemModal');
    const noteForm = document.getElementById('createNoteForm');
    const folderForm = document.getElementById('createFolderForm');
    const tabNoteBtn = document.getElementById('tabCreateNoteBtn');
    const tabFolderBtn = document.getElementById('tabCreateFolderBtn');
    const noteTitleInput = document.getElementById('createNoteTitleInput');
    const folderNameInput = document.getElementById('createFolderNameInput');

    if (!overlay || !modal) return;

    activeCreateNoteFolder = (preselectedFolder && preselectedFolder !== 'Standalone') ? preselectedFolder : 'Standalone';

    if (noteTitleInput) noteTitleInput.value = '';
    if (folderNameInput) folderNameInput.value = '';

    function switchTab(tab) {
        if (tab === 'note') {
            tabNoteBtn.className = 'flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-indigo-600 text-white font-semibold transition-all shadow-sm cursor-pointer';
            tabFolderBtn.className = 'flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-content-secondary hover:text-content-primary transition-all cursor-pointer';
            noteForm.classList.remove('hidden');
            folderForm.classList.add('hidden');
            setTimeout(() => noteTitleInput && noteTitleInput.focus(), 60);
        } else {
            tabFolderBtn.className = 'flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-indigo-600 text-white font-semibold transition-all shadow-sm cursor-pointer';
            tabNoteBtn.className = 'flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-content-secondary hover:text-content-primary transition-all cursor-pointer';
            folderForm.classList.remove('hidden');
            noteForm.classList.add('hidden');
            setTimeout(() => folderNameInput && folderNameInput.focus(), 60);
        }
    }

    tabNoteBtn.onclick = () => switchTab('note');
    tabFolderBtn.onclick = () => switchTab('folder');

    switchTab(defaultTab);

    overlay.classList.remove('hidden');
    setTimeout(() => {
        overlay.classList.remove('opacity-0');
        modal.classList.remove('scale-95');
    }, 10);
}
window.openCreateItemModal = openCreateItemModal;

export function closeCreateItemModal() {
    const overlay = document.getElementById('createItemOverlay');
    const modal = document.getElementById('createItemModal');
    if (!overlay || !modal) return;
    overlay.classList.add('opacity-0');
    modal.classList.add('scale-95');
    setTimeout(() => {
        overlay.classList.add('hidden');
    }, 200);
}
window.closeCreateItemModal = closeCreateItemModal;

function initCreateItemModalWiring() {
    const overlay = document.getElementById('createItemOverlay');
    const closeBtn = document.getElementById('closeCreateItemBtn');
    const cancelNoteBtn = document.getElementById('cancelCreateNoteBtn');
    const cancelFolderBtn = document.getElementById('cancelCreateFolderBtn');
    const noteForm = document.getElementById('createNoteForm');
    const folderForm = document.getElementById('createFolderForm');
    const noteTitleInput = document.getElementById('createNoteTitleInput');
    const folderNameInput = document.getElementById('createFolderNameInput');

    if (closeBtn) closeBtn.onclick = closeCreateItemModal;
    if (cancelNoteBtn) cancelNoteBtn.onclick = closeCreateItemModal;
    if (cancelFolderBtn) cancelFolderBtn.onclick = closeCreateItemModal;

    if (overlay) {
        overlay.onclick = (e) => {
            if (e.target === overlay) closeCreateItemModal();
        };
    }

    if (noteForm) {
        noteForm.onsubmit = async (e) => {
            e.preventDefault();
            const title = (noteTitleInput.value || '').trim() || 'Untitled Note';
            closeCreateItemModal();
            await createNewNote(activeCreateNoteFolder, title);
        };
    }

    if (folderForm) {
        folderForm.onsubmit = async (e) => {
            e.preventDefault();
            const newFolderName = (folderNameInput.value || '').trim();
            if (!newFolderName) return;

            if (!customFolders.includes(newFolderName)) {
                customFolders.push(newFolderName);
                saveCustomFolders();
            }

            closeCreateItemModal();
            await createNewNote(newFolderName, 'Untitled Note');
        };
    }
}

export async function createNewFolder(folderName = null) {
    if (!folderName) {
        openCreateItemModal('folder');
        return;
    }
    const trimmed = folderName.trim();
    if (!trimmed) return;
    if (!customFolders.includes(trimmed)) {
        customFolders.push(trimmed);
        saveCustomFolders();
    }
    await createNewNote(trimmed, 'Untitled Note');
}
window.createNewFolder = createNewFolder;

export async function deleteFolder(folderName) {
    if (folderName === 'General' || folderName === 'Standalone') return;
    const folderNotes = notes.filter(n => n.folder === folderName);
    let trashedInFolder = [];

    if (folderNotes.length > 0) {
        const noteTitles = folderNotes.map(n => `"${n.title}"`).slice(0, 3).join(', ');
        const extra = folderNotes.length > 3 ? ` and ${folderNotes.length - 3} more` : '';

        const confirmed = await showDialog({
            title: `Delete Folder "${folderName}"?`,
            type: 'danger',
            itemName: folderName,
            itemType: 'Folder',
            itemDetails: `${folderNotes.length} note${folderNotes.length === 1 ? '' : 's'} inside: ${noteTitles}${extra}`,
            message: 'The folder and its notes will be moved to Trash. You can restore them for 30 days.',
            confirmText: 'Move to Trash'
        });
        if (!confirmed) return;

        if (folderNotes.some(n => n.id === currentNoteId)) discardPendingSave();
        for (const note of folderNotes) {
            await drainSync(note);
            notes = notes.filter(n => n !== note);
            await syncService.deleteNote(note.id, note);
            await deleteFromServer(note);
        }
        notes = notes.filter(n => n.folder !== folderName);
        trashedInFolder = folderNotes;
    } else {
        const confirmed = await showDialog({
            title: `Delete Empty Folder?`,
            type: 'danger',
            itemName: folderName,
            itemType: 'Folder',
            itemDetails: 'Empty directory (0 notes)',
            message: 'Remove this empty folder directory.',
            confirmText: 'Delete Folder'
        });
        if (!confirmed) return;
    }

    customFolders = customFolders.filter(f => f !== folderName);
    saveCustomFolders();

    if (!notes.some(n => n.id === currentNoteId)) {
        if (notes.length > 0) {
            await activateNote(String(notes[0].id));
        } else {
            currentNoteId = null;
            await createNewNote('General');
        }
    }

    renderSidebar(notes, currentNoteId, '', customFolders);

    if (trashedInFolder.length > 0) {
        showToast({
            message: `Folder “${folderName}” and ${trashedInFolder.length} note${trashedInFolder.length === 1 ? '' : 's'} moved to Trash`,
            type: 'trash',
            actionLabel: 'Undo',
            onAction: () => restoreDeletedNotes(trashedInFolder, { folderToRestore: folderName })
        });
    }
}
window.deleteFolder = deleteFolder;

export async function moveNoteToFolder(noteId, targetFolder) {
    const note = notes.find(n => n.id === noteId);
    if (!note) return;

    const normalizedFolder = (targetFolder === 'Standalone' || !targetFolder) ? 'Standalone' : targetFolder.trim();
    if (note.folder === normalizedFolder) return;

    note.folder = normalizedFolder;
    note.updatedAt = Date.now();
    await syncService.saveNote(note);

    if (note.cloudId) {
        try {
            await fetch(`/api/pastes/${note.cloudId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: note.title,
                    content: note.content,
                    tags: note.tags || '',
                    isPinned: !!note.isPinned,
                    folder: note.folder
                })
            });
        } catch (err) {
            console.warn("Failed to sync folder move to server", err);
        }
    }

    renderSidebar(notes, currentNoteId, '', customFolders);
}
window.moveNoteToFolder = moveNoteToFolder;

// -----------------------------------------------------
// Note Actions & State Management
// -----------------------------------------------------
let isCreatingNote = false;

export async function flushPendingSave() {
    if (saveTimeout) {
        clearTimeout(saveTimeout);
        saveTimeout = null;
    }
    if (hasUnsavedChanges && currentNoteId) {
        const activeNote = notes.find(n => n.id === currentNoteId);
        if (activeNote) {
            const currentContent = getEditorContent();
            const synced = await saveNoteContent(currentNoteId, currentContent);
            hasUnsavedChanges = false;
            setSyncBadge(synced === false ? 'warn' : 'synced');
            return;
        }
        hasUnsavedChanges = false;
        setSyncBadge('synced');
    }
}

export async function createNewNote(targetFolder = null, initialTitle = null) {
    if (isCreatingNote) return;
    isCreatingNote = true;

    try {
        await flushPendingSave();

        const activeNote = notes.find(n => n.id === currentNoteId);
        let assignedFolder = 'Standalone';
        if (targetFolder !== null && targetFolder !== undefined) {
            assignedFolder = targetFolder;
        } else if (activeNote && activeNote.folder) {
            assignedFolder = activeNote.folder;
        }

        const newNote = {
            id: generateId(),
            parentId: null,
            title: (initialTitle || '').trim() || 'Untitled Note',
            content: '',
            tags: '',
            isPinned: false,
            folder: assignedFolder,
            updatedAt: Date.now(),
            isExpanded: true
        };

        try {
            const res = await fetch('/api/pastes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: newNote.title,
                    content: newNote.content,
                    tags: newNote.tags,
                    isPinned: newNote.isPinned,
                    folder: newNote.folder
                })
            });
            if (res.ok) {
                const data = await res.json();
                newNote.cloudId = data.id;
                window.history.pushState({}, '', `?id=${data.id}`);
            }
        } catch (e) {
            console.warn("Offline mode: note created locally", e);
        }

        notes.unshift(newNote);
        await syncService.saveNote(newNote);
        await switchNote(newNote.id);
        renderSidebar(notes, currentNoteId, '', customFolders);
        focusEditor();
    } finally {
        isCreatingNote = false;
    }
}
window.createNewNote = createNewNote;

export function updateActiveNoteHeader(note) {
    const titleInput = document.getElementById('noteTitleInput');
    const tagsInput = document.getElementById('noteTagsInput');
    const tagsPills = document.getElementById('noteTagsPills');
    const breadcrumbFolder = document.getElementById('breadcrumbFolder');
    const breadcrumbFile = document.getElementById('breadcrumbFile');

    if (breadcrumbFolder && breadcrumbFile) {
        const rootFolder = (window.fsSync && window.fsSync.isLinked()) ? window.fsSync.getFolderName() : 'Vault';
        const sub = (note && note.folder && note.folder !== 'Standalone' && note.folder !== 'General') ? `${note.folder}/` : '';
        breadcrumbFolder.textContent = `${rootFolder}/${sub}`.replace(/\/+$/, '');
        breadcrumbFile.textContent = `${(note ? (note.title || 'Untitled Note') : 'Untitled Note')}.md`;
    }

    if (titleInput) {
        titleInput.value = note ? (note.title || '') : '';
    }
    if (tagsInput) {
        tagsInput.value = '';
    }
    if (tagsPills) {
        tagsPills.innerHTML = '';
        if (note && note.tags) {
            const tagList = note.tags.split(',').map(t => t.trim().replace(/^#/, '')).filter(t => t.length > 0);
            tagList.forEach(tag => {
                const pill = document.createElement('span');
                pill.className = 'flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.2 rounded bg-[var(--code-inline-bg)] text-[var(--code-inline-text)] border border-[var(--code-inline-border)] shrink-0';
                const label = document.createElement('span');
                label.textContent = `#${tag}`;
                const removeBtn = document.createElement('button');
                removeBtn.type = 'button';
                removeBtn.className = 'hover:text-rose-400 opacity-60 hover:opacity-100 transition-opacity';
                removeBtn.title = `Remove #${tag} from this note`;
                removeBtn.innerHTML = '<i class="fa-solid fa-xmark text-[8px]"></i>';
                pill.append(label, removeBtn);
                pill.querySelector('button').onclick = (e) => {
                    e.stopPropagation();
                    removeTagFromActiveNote(tag);
                };
                tagsPills.appendChild(pill);
            });
        }
    }
    const pinMark = document.getElementById('breadcrumbPin');
    if (pinMark) pinMark.classList.toggle('hidden', !(note && note.isPinned));
}

// -----------------------------------------------------
// Tag Actions (Add, Remove Local, Delete Global)
// -----------------------------------------------------
export async function addTagToActiveNote(newTag) {
    const activeNote = notes.find(n => n.id === currentNoteId);
    if (!activeNote) return;

    const clean = (newTag || '').trim().replace(/^#/, '');
    if (!clean) return;

    const existing = activeNote.tags
        ? activeNote.tags.split(',').map(t => t.trim().replace(/^#/, '')).filter(t => t.length > 0)
        : [];

    if (!existing.some(t => t.toLowerCase() === clean.toLowerCase())) {
        const joined = [...existing, clean].join(', ');
        if (joined.length > 255) {
            await showDialog({ title: 'Too Many Tags', type: 'alert', message: 'Tags for a note can total at most 255 characters.' });
            return;
        }
        activeNote.tags = joined;
        activeNote.updatedAt = Date.now();
        await syncService.saveNote(activeNote);

        if (activeNote.cloudId) {
            try {
                await fetch(`/api/pastes/${activeNote.cloudId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        title: activeNote.title,
                        content: activeNote.content,
                        tags: activeNote.tags,
                        isPinned: !!activeNote.isPinned,
                        folder: activeNote.folder || 'General'
                    })
                });
            } catch (err) {
                console.warn("Failed to sync new tag to server", err);
            }
        }
    }

    updateActiveNoteHeader(activeNote);
    renderSidebar(notes, currentNoteId, '', customFolders);
}
window.addTagToActiveNote = addTagToActiveNote;

export async function removeTagFromActiveNote(tagToRemove) {
    const activeNote = notes.find(n => n.id === currentNoteId);
    if (!activeNote || !activeNote.tags) return;

    const cleanTag = tagToRemove.trim().toLowerCase().replace(/^#/, '');
    const remaining = activeNote.tags
        .split(',')
        .map(t => t.trim().replace(/^#/, ''))
        .filter(t => t.length > 0 && t.toLowerCase() !== cleanTag);

    activeNote.tags = remaining.join(', ');
    activeNote.updatedAt = Date.now();
    await syncService.saveNote(activeNote);

    if (activeNote.cloudId) {
        try {
            await fetch(`/api/pastes/${activeNote.cloudId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: activeNote.title,
                    content: activeNote.content,
                    tags: activeNote.tags,
                    isPinned: !!activeNote.isPinned,
                    folder: activeNote.folder || 'General'
                })
            });
        } catch (err) {
            console.warn("Failed to sync tag removal to server", err);
        }
    }

    updateActiveNoteHeader(activeNote);
    renderSidebar(notes, currentNoteId, '', customFolders);
}
window.removeTagFromActiveNote = removeTagFromActiveNote;

export async function deleteTagGlobal(tagToDelete) {
    if (!tagToDelete) return;
    const cleanTag = tagToDelete.trim().toLowerCase().replace(/^#/, '');

    const affectedNotes = notes.filter(n => {
        if (!n.tags || typeof n.tags !== 'string') return false;
        return n.tags.split(',').map(t => t.trim().toLowerCase().replace(/^#/, '')).includes(cleanTag);
    });

    if (affectedNotes.length === 0) return;

    const countText = affectedNotes.length === 1 ? '1 note' : `${affectedNotes.length} notes`;
    const confirmed = await showDialog({
        title: 'Delete Tag Everywhere?',
        type: 'danger',
        itemName: `#${cleanTag}`,
        itemType: 'Tag',
        itemDetails: `Used across ${countText}`,
        message: `Remove tag #${cleanTag} from all notes across your workspace.`,
        confirmText: 'Remove Tag Everywhere'
    });
    if (!confirmed) return;

    for (const note of affectedNotes) {
        const remaining = note.tags
            .split(',')
            .map(t => t.trim().replace(/^#/, ''))
            .filter(t => t.length > 0 && t.toLowerCase() !== cleanTag);

        note.tags = remaining.join(', ');
        note.updatedAt = Date.now();
        await syncService.saveNote(note);

        if (note.cloudId) {
            try {
                await fetch(`/api/pastes/${note.cloudId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        title: note.title,
                        content: note.content,
                        tags: note.tags,
                        isPinned: !!note.isPinned,
                        folder: note.folder || 'General'
                    })
                });
            } catch (err) {
                console.warn(`Failed to sync note ${note.cloudId} tag deletion to server`, err);
            }
        }
    }

    if (getSelectedTag().toLowerCase() === cleanTag) {
        setSelectedTag('');
    }

    const activeNote = notes.find(n => n.id === currentNoteId);
    updateActiveNoteHeader(activeNote);
    renderSidebar(notes, currentNoteId, '', customFolders);
}
window.deleteTagGlobal = deleteTagGlobal;

export async function togglePinNote(id) {
    const note = notes.find(n => n.id === id);
    if (!note) return;

    note.isPinned = !note.isPinned;
    note.updatedAt = Date.now();
    await syncService.saveNote(note);

    if (note.cloudId) {
        try {
            await fetch(`/api/pastes/${note.cloudId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: note.title,
                    content: note.content,
                    tags: note.tags || '',
                    isPinned: note.isPinned,
                    folder: note.folder || 'General'
                })
            });
        } catch (e) {
            console.warn("Failed to sync pin state to server", e);
        }
    }

    if (note.id === currentNoteId) {
        updateActiveNoteHeader(note);
    }
    renderSidebar(notes, currentNoteId, '', customFolders);
}
window.togglePinNote = togglePinNote;

// Cancel any debounced save/unsaved flag (used when the note it belongs to is gone)
function discardPendingSave() {
    if (saveTimeout) {
        clearTimeout(saveTimeout);
        saveTimeout = null;
    }
    hasUnsavedChanges = false;
}

async function deleteFromServer(note) {
    if (!note || !note.cloudId) return;
    try {
        const res = await fetch(`/api/pastes/${encodeURIComponent(note.cloudId)}`, { method: 'DELETE' });
        if (!res.ok && res.status !== 404) {
            console.warn(`Server refused delete of note ${note.cloudId}: ${res.status}`);
        }
    } catch (e) {
        console.warn("Could not delete note from server API", e);
    }
}

// Most-recently-opened notes (powers the quick switcher's default ordering)
const RECENT_KEY = 'devvault_recent_notes';
const RECENT_MAX = 30;
function getRecentIds() {
    try {
        const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
        return Array.isArray(v) ? v.map(String) : [];
    } catch (e) { return []; }
}
function touchRecent(id) {
    try {
        const sid = String(id);
        const next = [sid, ...getRecentIds().filter(x => x !== sid)].slice(0, RECENT_MAX);
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch (e) { /* storage unavailable: recents are a nicety */ }
}

// Force-load a note into the editor even if it is already the "current" id
async function activateNote(id) {
    currentNoteId = null;
    if (id) {
        await switchNote(id);
    } else {
        setEditorContent('');
        updateStatsDock('');
        updateActiveNoteHeader(null);
        const emptyPreview = document.getElementById('preview-container');
        if (emptyPreview) renderPreview('', emptyPreview);
        renderSidebar(notes, currentNoteId, '', customFolders);
    }
}

export async function switchNote(id) {
    if (currentNoteId === id) return;
    await flushPendingSave();

    const note = notes.find(n => n.id === id);
    if (!note) return;
    currentNoteId = id;
    touchRecent(id);

    setEditorContent(note.content);
    updateStatsDock(note.content);
    updateActiveNoteHeader(note);
    const previewContainer = document.getElementById('preview-container');
    if (previewContainer) {
        renderPreview(note.content, previewContainer);
    }
    renderSidebar(notes, currentNoteId, '', customFolders);
}

export async function renameNote(id) {
    const note = notes.find(n => n.id === id);
    if (!note) return;

    const newTitle = prompt("Enter new title:", note.title);
    if (newTitle && newTitle.trim()) {
        note.title = newTitle.trim();
        await saveNoteState(note);
        if (note.id === currentNoteId) {
            const titleInput = document.getElementById('noteTitleInput');
            if (titleInput) titleInput.value = note.title;
        }
    }
}

// Put notes that were just deleted back (local storage, disk mirror and server Trash)
async function restoreDeletedNotes(restoredNotes, { folderToRestore = null } = {}) {
    let first = null;
    for (const note of restoredNotes) {
        if (notes.includes(note)) continue;
        if (note.cloudId) {
            try {
                const res = await fetch(`/api/pastes/${encodeURIComponent(note.cloudId)}/restore`, { method: 'POST' });
                // Purged or never trashed: the next save re-creates it on the server
                if (res.status === 404) note.cloudId = null;
            } catch (e) {
                console.warn('Could not reach the server to restore note; restored locally only.', e);
            }
        }
        notes.push(note);
        await syncService.saveNote(note);
        if (!first) first = note;
        // Push the local copy (also re-creates the record when the server no longer has it)
        saveNoteContent(note.id, note.content || '');
    }
    if (folderToRestore && !customFolders.includes(folderToRestore)) {
        customFolders.push(folderToRestore);
        saveCustomFolders();
    }
    if (first) await activateNote(String(first.id));
    else renderSidebar(notes, currentNoteId, '', customFolders);
}

// Add a note the server just un-trashed (from the Trash panel) back into the workspace
async function addRestoredServerNote(p) {
    const key = String(p.id);
    if (notes.some(n => String(n.cloudId) === key || String(n.id) === key)) return;
    const note = {
        id: key,
        cloudId: p.id,
        parentId: null,
        title: p.title || 'Untitled Note',
        content: p.content || '',
        tags: p.tags || '',
        isPinned: Boolean(p.isPinned),
        folder: p.folder || 'General',
        updatedAt: p.updatedAt ? new Date(p.updatedAt).getTime() : Date.now(),
        isExpanded: true
    };
    notes.push(note);
    if (note.folder && note.folder !== 'General' && note.folder !== 'Standalone' && !customFolders.includes(note.folder)) {
        customFolders.push(note.folder);
        saveCustomFolders();
    }
    await syncService.saveNote(note);
    await switchNote(note.id);
}

function openTrashPanel() {
    openTrash({
        onRestored: addRestoredServerNote,
        confirm: (o) => showDialog({ type: 'danger', ...o })
    });
}
window.openTrashPanel = openTrashPanel;

export async function deleteNote(id) {
    if (notes.length <= 1) {
        await showDialog({
            title: 'Cannot Delete Note',
            type: 'alert',
            message: 'DevVault requires at least one active note in your workspace.'
        });
        return;
    }

    const strId = String(id);
    const noteToDelete = notes.find(n => String(n.id) === strId || (n.cloudId && String(n.cloudId) === strId));
    if (!noteToDelete) return;

    const deletingActive = String(currentNoteId) === String(noteToDelete.id);
    if (deletingActive) discardPendingSave();
    await drainSync(noteToDelete);

    notes = notes.filter(n => n !== noteToDelete);
    await syncService.deleteNote(noteToDelete.id, noteToDelete);
    await deleteFromServer(noteToDelete);

    if (deletingActive) {
        await activateNote(notes.length > 0 ? String(notes[0].id) : null);
    }

    renderSidebar(notes, currentNoteId, '', customFolders);

    // Deleting is reversible: the server keeps the note in its Trash and this toast restores it
    showToast({
        message: `“${noteToDelete.title || 'Untitled Note'}” moved to Trash`,
        type: 'trash',
        actionLabel: 'Undo',
        onAction: () => restoreDeletedNotes([noteToDelete])
    });
}
window.deleteNote = deleteNote;

// -----------------------------------------------------
// Stats Dock & Editor Change Handler (Debounced)
// -----------------------------------------------------
export function updateStatsDock(content) {
    const rawText = content || '';
    // Count words with a single scan (no intermediate array: this runs on every keystroke)
    let words = 0;
    let inWord = false;
    for (let i = 0; i < rawText.length; i++) {
        const c = rawText.charCodeAt(i);
        const isSpace = c === 32 || (c >= 9 && c <= 13) || c === 160 || c === 0x2028 || c === 0x2029 || c === 0xFEFF;
        if (isSpace) inWord = false;
        else if (!inWord) { inWord = true; words++; }
    }
    const chars = rawText.length;

    const wordEl = document.getElementById('statWordCount');
    const charEl = document.getElementById('statCharCount');

    if (wordEl) wordEl.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
    if (charEl) charEl.textContent = `${chars} ${chars === 1 ? 'char' : 'chars'}`;
}

function handleEditorChange(content) {
    hasUnsavedChanges = true;
    clearTimeout(saveTimeout);

    updateStatsDock(content);

    setSyncBadge('saving');

    if (currentNoteId) {
        const targetNoteId = currentNoteId;
        saveTimeout = setTimeout(async () => {
            const synced = await saveNoteContent(targetNoteId, content);
            if (currentNoteId === targetNoteId) {
                hasUnsavedChanges = false;
            }
            setSyncBadge(synced === false ? 'warn' : 'synced');
        }, 1000);
    }

    // Large notes re-render more slowly, so wait longer between keystrokes before re-rendering
    // (keeps typing responsive: 350ms for small notes, up to 1.5s for very large ones).
    clearTimeout(renderTimeout);
    const renderDelay = Math.min(1500, 350 + Math.floor(content.length / 200));
    renderTimeout = setTimeout(() => {
        const previewContainer = document.getElementById('preview-container');
        renderPreview(content, previewContainer);
    }, renderDelay);
}

// -----------------------------------------------------
// 3-Way Layout Mode Switcher (Edit | Split | Preview)
// -----------------------------------------------------
export function toggleAppMode(mode, { persist = true } = {}) {
    if (mode === 'preview') mode = 'read';
    const isMobile = window.innerWidth < 768;
    // On mobile devices, split view is disabled to prevent squashed unreadable panels
    if (isMobile && mode === 'split') {
        mode = currentLayoutMode === 'read' ? 'read' : 'edit';
    }
    currentLayoutMode = mode;
    if (persist) {
        try { localStorage.setItem('devvault_view_mode', mode); } catch (e) { /* ignore */ }
        noteViewModeChanged();
    }

    const editBtn = document.getElementById('modeEditBtn');
    const splitBtn = document.getElementById('modeSplitBtn');
    const readBtn = document.getElementById('modeReadBtn');
    const editorSection = document.getElementById('editor-section');
    const previewSection = document.getElementById('preview-section');
    const resizer = document.getElementById('resizer');

    // Reset the active marker (the buttons are styled by .mode-btn in style.css)
    [editBtn, splitBtn, readBtn].forEach(btn => {
        if (btn) {
            btn.classList.remove('is-active');
            btn.setAttribute('aria-pressed', 'false');
        }
    });
    const markActive = (btn) => { if (btn) { btn.classList.add('is-active'); btn.setAttribute('aria-pressed', 'true'); } };

    if (mode === 'edit') {
        markActive(editBtn);
        if (editorSection) {
            editorSection.classList.remove('hidden', 'w-1/2');
            editorSection.classList.add('w-full');
            editorSection.style.width = '100%';
        }
        if (previewSection) {
            previewSection.classList.remove('flex', 'md:flex');
            previewSection.classList.add('hidden');
        }
        if (resizer) resizer.classList.add('hidden');
    } else if (mode === 'read' || mode === 'preview') {
        markActive(readBtn);
        if (editorSection) {
            editorSection.classList.add('hidden');
        }
        if (previewSection) {
            previewSection.classList.remove('hidden', 'md:flex', 'w-1/2');
            previewSection.classList.add('flex', 'w-full');
            previewSection.style.width = '100%';
        }
        if (resizer) resizer.classList.add('hidden');
    } else {
        // 'split' (Tablets & Laptops)
        markActive(splitBtn);
        if (editorSection) {
            editorSection.classList.remove('hidden', 'w-full');
            editorSection.classList.add('w-1/2');
            editorSection.style.width = '50%';
        }
        if (previewSection) {
            previewSection.classList.remove('hidden', 'md:flex', 'w-full');
            previewSection.classList.add('flex', 'w-1/2');
            previewSection.style.width = '50%';
        }
        if (resizer) resizer.classList.remove('hidden');
    }

    if (mode !== 'edit') {
        requestAnimationFrame(() => {
            const previewContainer = document.getElementById('preview-container');
            if (previewContainer && previewContainer.dataset.mermaidPending === '1') {
                renderPendingMermaids(previewContainer);
            }
        });
    }
}
window.toggleAppMode = toggleAppMode;
window.getLayoutMode = () => currentLayoutMode;

// -----------------------------------------------------
// Dual Synchronized Scrolling Controller ("Two Scroll")
// -----------------------------------------------------
let isSyncingScroll = false;
let syncScrollEnabled = true;

export function setupDualSyncScroll(attempt = 0) {
    const editorContainer = document.getElementById('editor-container');
    const previewViewport = document.getElementById('preview-viewport');
    if (!editorContainer || !previewViewport) return;

    const cmScroller = editorContainer.querySelector('.cm-scroller');
    if (!cmScroller) {
        if (attempt < 10) {
            setTimeout(() => setupDualSyncScroll(attempt + 1), 100);
        }
        return;
    }

    // Guard against attaching duplicate listeners
    if (cmScroller._hasSyncListener) return;
    cmScroller._hasSyncListener = true;

    // 1. Editor -> Preview proportional sync scroll
    cmScroller.addEventListener('scroll', () => {
        if (!syncScrollEnabled || isSyncingScroll) return;
        isSyncingScroll = true;
        const maxEditor = cmScroller.scrollHeight - cmScroller.clientHeight;
        const ratio = maxEditor > 0 ? cmScroller.scrollTop / maxEditor : 0;
        const maxPreview = previewViewport.scrollHeight - previewViewport.clientHeight;
        previewViewport.scrollTop = ratio * maxPreview;
        requestAnimationFrame(() => { isSyncingScroll = false; });
    }, { passive: true });

    // 2. Preview -> Editor proportional sync scroll
    previewViewport.addEventListener('scroll', () => {
        if (!syncScrollEnabled || isSyncingScroll) return;
        isSyncingScroll = true;
        const maxPreview = previewViewport.scrollHeight - previewViewport.clientHeight;
        const ratio = maxPreview > 0 ? previewViewport.scrollTop / maxPreview : 0;
        const maxEditor = cmScroller.scrollHeight - cmScroller.clientHeight;
        cmScroller.scrollTop = ratio * maxEditor;
        requestAnimationFrame(() => { isSyncingScroll = false; });
    }, { passive: true });
}
window.setupDualSyncScroll = setupDualSyncScroll;

export function toggleSyncScroll() {
    syncScrollEnabled = !syncScrollEnabled;
    const btn = document.getElementById('syncScrollBtn');
    const icon = document.getElementById('syncScrollIcon');
    const text = document.getElementById('syncScrollText');
    if (btn) btn.setAttribute('aria-checked', String(syncScrollEnabled));
    if (icon) icon.className = `fa-solid fa-arrows-up-down w-4 text-center ${syncScrollEnabled ? 'text-accent-light' : 'text-content-muted'}`;
    if (text) text.textContent = syncScrollEnabled ? 'Sync scroll: on' : 'Sync scroll: off';
}
window.toggleSyncScroll = toggleSyncScroll;

// -----------------------------------------------------
// Bidirectional Live Preview Selection & Floating Toolbox Sync
// -----------------------------------------------------
export function initPreviewSelectionSync() {
    const previewContainer = document.getElementById('preview-container');
    const previewViewport = document.getElementById('preview-viewport');
    if (!previewContainer || !previewViewport) return;

    if (previewContainer._hasPreviewSelectionSync) return;
    previewContainer._hasPreviewSelectionSync = true;

    let previewSelectionTimeout = null;

    function handlePreviewSelection() {
        clearTimeout(previewSelectionTimeout);
        previewSelectionTimeout = setTimeout(() => {
            const sel = window.getSelection();
            if (!sel || sel.isCollapsed || !sel.rangeCount) {
                hidePreviewSelectionBubble();
                return;
            }

            const anchorNode = sel.anchorNode;
            const focusNode = sel.focusNode;
            if (!anchorNode || !focusNode) return;
            if (!previewContainer.contains(anchorNode) || !previewContainer.contains(focusNode)) {
                return;
            }

            const selectedText = sel.toString();
            if (!selectedText || !selectedText.trim()) {
                hidePreviewSelectionBubble();
                return;
            }

            const range = sel.getRangeAt(0);
            const rect = range.getBoundingClientRect();
            if (rect.width === 0 && rect.height === 0) return;

            const blockEl = (anchorNode.nodeType === Node.ELEMENT_NODE ? anchorNode : anchorNode.parentElement)
                ?.closest('[data-source-line], h1, h2, h3, h4, h5, h6, p, li, blockquote, tr, td, th, pre');

            // 1. Synchronize matching text selection in CodeMirror and smoothly scroll editor into view
            syncPreviewSelectionToEditor(selectedText, blockEl);

            // 2. Open floating bubble toolbox directly anchored above preview selection
            showPreviewSelectionBubble(rect);
        }, 20);
    }

    previewContainer.addEventListener('mouseup', handlePreviewSelection);
    previewContainer.addEventListener('keyup', handlePreviewSelection);

    // Keep floating toolbox firmly positioned over preview text while scrolling preview viewport
    previewViewport.addEventListener('scroll', () => {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed && sel.rangeCount > 0) {
            const anchorNode = sel.anchorNode;
            if (anchorNode && previewContainer.contains(anchorNode)) {
                const range = sel.getRangeAt(0);
                const rect = range.getBoundingClientRect();
                const viewportRect = previewViewport.getBoundingClientRect();
                if (rect.bottom < viewportRect.top || rect.top > viewportRect.bottom) {
                    hidePreviewSelectionBubble();
                } else {
                    showPreviewSelectionBubble(rect);
                }
            }
        }
    }, { passive: true });
}
window.initPreviewSelectionSync = initPreviewSelectionSync;

// -----------------------------------------------------
// Notion-Style Document Page Width Controller (Standard 840px / Full 100%)
// -----------------------------------------------------
export const DEFAULT_PAGE_WIDTH = 840;

export function getSavedPageWidth() {
    const saved = localStorage.getItem('devvault_page_width');
    if (saved === 'full') return 'full';
    return String(DEFAULT_PAGE_WIDTH);
}

export function setPageWidth(width) {
    const pageWrapper = document.getElementById('preview-page-wrapper');
    const toggleBtn = document.getElementById('pageWidthToggleBtn');
    const isFull = width === 'full';

    if (pageWrapper) {
        if (isFull) {
            pageWrapper.classList.add('preview-full-width');
            pageWrapper.style.maxWidth = '100%';
        } else {
            pageWrapper.classList.remove('preview-full-width');
            pageWrapper.style.maxWidth = `${DEFAULT_PAGE_WIDTH}px`;
        }
    }

    if (toggleBtn) {
        toggleBtn.innerHTML = isFull
            ? '<i class="fa-solid fa-compress text-accent-light w-4 text-center"></i><span>Standard width preview</span>'
            : '<i class="fa-solid fa-expand text-accent-light w-4 text-center"></i><span>Full width preview</span>';
    }

    localStorage.setItem('devvault_page_width', isFull ? 'full' : String(DEFAULT_PAGE_WIDTH));
    localStorage.setItem('devvault_preview_width', isFull ? 'full' : 'page');
}
window.setPageWidth = setPageWidth;

export function togglePageWidth() {
    const cur = getSavedPageWidth();
    setPageWidth(cur === 'full' ? String(DEFAULT_PAGE_WIDTH) : 'full');
}
window.togglePageWidth = togglePageWidth;

export function resetPageDefaultWidth() {
    setPageWidth(String(DEFAULT_PAGE_WIDTH));
}
window.resetPageDefaultWidth = resetPageDefaultWidth;

export function getSavedPreviewWidth() {
    return getSavedPageWidth() === 'full' ? 'full' : 'page';
}
export function setPreviewWidth(mode) {
    setPageWidth(mode === 'full' ? 'full' : String(DEFAULT_PAGE_WIDTH));
}
export function togglePreviewWidth() {
    togglePageWidth();
}
window.togglePreviewWidth = togglePreviewWidth;



// -----------------------------------------------------
// Local Disk Folder Sync & Multi-Format Export Controller
// -----------------------------------------------------
export function updateFolderStatusPill() {
    const pill = document.getElementById('folderStatusPill');
    const dot = document.getElementById('folderStatusDot');
    const text = document.getElementById('folderStatusText');
    const subtext = document.getElementById('folderStatusSubtext');
    if (!pill || !dot || !text) return;

    if (window.fsSync && window.fsSync.isLinked()) {
        pill.classList.add('is-linked');
        const count = notes.length;
        const countLabel = `${count} note${count === 1 ? '' : 's'}`;
        const mode = window.fsSync.getMode ? window.fsSync.getMode() : 'native';

        if (mode === 'native') {
            dot.className = 'w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]';
            text.textContent = window.fsSync.getFolderName();
            if (subtext) subtext.textContent = countLabel;
            pill.title = `Bound to: ${window.fsSync.getFolderName()} (Click to change folder)`;
        } else {
            dot.className = 'w-2 h-2 rounded-full bg-teal-400 shadow-[0_0_8px_rgba(45,212,191,0.8)]';
            text.textContent = window.fsSync.getFolderName();
            if (subtext) subtext.textContent = `${countLabel} • Session`;
            pill.title = `Imported: ${window.fsSync.getFolderName()} (Firefox Session Mode)`;
        }
    } else {
        pill.classList.remove('is-linked');
        dot.className = 'w-2 h-2 rounded-full bg-amber-400 animate-pulse';
        text.textContent = 'Session Mode';
        if (subtext) subtext.textContent = 'Click to link folder';
        pill.title = 'Session Mode (Click to bind PC folder)';
    }
}
window.updateFolderStatusPill = updateFolderStatusPill;

export async function syncWithDiskNow() {
    const syncIcon = document.getElementById('syncFolderIcon');

    if (!window.fsSync || !window.fsSync.isLinked()) {
        await connectLocalFolder();
        return;
    }

    if (syncIcon) {
        syncIcon.classList.add('fa-spin', 'text-accent-light');
    }

    try {
        if (hasUnsavedChanges && currentNoteId) {
            const content = getEditorContent();
            await saveNoteContent(currentNoteId, content);
            hasUnsavedChanges = false;
        }

        const diskNotes = await window.fsSync.readAllNotesFromDisk();

        if (diskNotes && Array.isArray(diskNotes)) {
            const diskMap = new Map();
            diskNotes.forEach(dn => diskMap.set(String(dn.id), dn));

            // Merge disk notes into in-memory notes
            diskNotes.forEach(dn => {
                const existing = notes.find(n => String(n.id) === String(dn.id));
                if (!existing) {
                    notes.push(dn);
                } else if ((dn.updatedAt || 0) > (existing.updatedAt || 0)) {
                    existing.content = dn.content;
                    existing.title = dn.title;
                    existing.folder = dn.folder;
                    existing.tags = dn.tags;
                    existing.updatedAt = dn.updatedAt;
                }
            });

            // Persist to session storage
            for (const n of notes) {
                await syncService.saveNote(n);
            }

            // Update customFolders
            const diskFolders = new Set(customFolders);
            notes.forEach(n => {
                const f = (n.folder || '').trim();
                if (f && f.toLowerCase() !== 'standalone' && f.toLowerCase() !== 'general') {
                    diskFolders.add(f);
                }
            });
            customFolders = Array.from(diskFolders);

            // Refresh active note
            const active = notes.find(n => String(n.id) === String(currentNoteId));
            if (active) {
                setEditorContent(active.content);
                updateStatsDock(active.content);
                updateActiveNoteHeader(active);
                const previewContainer = document.getElementById('preview-container');
                if (previewContainer) {
                    renderPreview(active.content, previewContainer);
                }
            }

            renderSidebar(notes, currentNoteId, '', customFolders);
            updateFolderStatusPill();
        }
    } catch (err) {
        console.error('[syncWithDiskNow] Failed to sync:', err);
    } finally {
        setTimeout(() => {
            if (syncIcon) {
                syncIcon.classList.remove('fa-spin', 'text-accent-light');
            }
        }, 500);
    }
}
window.syncWithDiskNow = syncWithDiskNow;

export async function connectLocalFolder() {
    if (!window.fsSync) {
        await showDialog('File system synchronization driver failed to load.', 'alert', 'Sync Error');
        return false;
    }

    try {
        const folderName = await window.fsSync.selectFolder();
        if (!folderName) return false;

        updateFolderStatusPill();

        // 1. Read existing .md / .txt files from disk or fallback
        const diskNotes = await window.fsSync.readAllNotesFromDisk();

        if (diskNotes && diskNotes.length > 0) {
            const diskMap = new Map();
            diskNotes.forEach(dn => diskMap.set(String(dn.id), dn));

            // Merge in-memory notes only if they don't collide and aren't default starter notes
            notes.forEach(n => {
                if (n.title === 'Welcome to DevVault') return;
                const idStr = String(n.id);
                if (!diskMap.has(idStr)) {
                    diskMap.set(idStr, n);
                }
            });
            notes = Array.from(diskMap.values());
        }

        // 2. Persist to storageManager so F5 retains all notes
        for (const n of notes) {
            await syncService.saveNote(n);
        }

        // 3. Update customFolders based on actual subdirectories found
        const diskFolders = new Set(customFolders);
        notes.forEach(n => {
            const f = (n.folder || '').trim();
            if (f && f.toLowerCase() !== 'standalone' && f.toLowerCase() !== 'general') {
                diskFolders.add(f);
            }
        });
        customFolders = Array.from(diskFolders);

        // 4. Select active note and update editor immediately
        if (notes.length > 0) {
            const targetNote = notes.find(n => String(n.id) === String(currentNoteId)) || notes[0];
            currentNoteId = String(targetNote.id);
            setEditorContent(targetNote.content);
            updateStatsDock(targetNote.content);
            updateActiveNoteHeader(targetNote);
            const previewContainer = document.getElementById('preview-container');
            if (previewContainer) {
                renderPreview(targetNote.content, previewContainer);
            }
        }

        renderSidebar(notes, currentNoteId, '', customFolders);
        return true;
    } catch (err) {
        console.error("Failed to connect local folder:", err);
        await showDialog(`Failed to connect folder: ${err.message}`, 'alert', 'Folder Connection Error');
        return false;
    }
}
window.connectLocalFolder = connectLocalFolder;

export function openExitGuardModal() {
    const modal = document.getElementById('exitGuardModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    requestAnimationFrame(() => {
        modal.classList.remove('opacity-0');
        const box = modal.querySelector('.exit-modal-box');
        if (box) {
            box.classList.remove('scale-95');
            box.classList.add('scale-100');
        }
    });
}
window.openExitGuardModal = openExitGuardModal;

export function closeExitGuardModal() {
    const modal = document.getElementById('exitGuardModal');
    if (!modal) return;
    modal.classList.add('opacity-0');
    const box = modal.querySelector('.exit-modal-box');
    if (box) {
        box.classList.remove('scale-100');
        box.classList.add('scale-95');
    }
    setTimeout(() => {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }, 200);
}
window.closeExitGuardModal = closeExitGuardModal;

function initExitGuardModal() {
    const modal = document.getElementById('exitGuardModal');
    if (!modal) return;

    const saveBtn = document.getElementById('exitGuardSaveBtn');
    const zipBtn = document.getElementById('exitGuardZipBtn');
    const discardBtn = document.getElementById('exitGuardDiscardBtn');
    const cancelBtn = document.getElementById('exitGuardCancelBtn');

    if (cancelBtn) {
        cancelBtn.addEventListener('click', closeExitGuardModal);
    }

    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            closeExitGuardModal();
            await connectLocalFolder();
        });
    }

    if (zipBtn) {
        zipBtn.addEventListener('click', async () => {
            if (window.exporter) {
                await window.exporter.downloadZip(`devvault-backup-${new Date().toISOString().slice(0, 10)}.zip`);
            }
            closeExitGuardModal();
        });
    }

    if (discardBtn) {
        discardBtn.addEventListener('click', async () => {
            const confirmed = await showDialog(
                'Are you sure you want to delete all session data? This will completely wipe all temporary notes and leave zero data in your browser.',
                'confirm',
                'Confirm Zero-Footprint Exit'
            );
            if (confirmed) {
                await syncService.purgeSession();
                if (window.fsSync) await window.fsSync.disconnectFolder();
                window.location.reload();
            }
        });
    }

    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeExitGuardModal();
    });
}

function initExportAndSyncUI() {
    // 1. Folder Status Pill Click
    const folderPill = document.getElementById('folderStatusPill');
    if (folderPill) {
        folderPill.addEventListener('click', async () => {
            if (window.fsSync && window.fsSync.isLinked()) {
                const confirmed = await showDialog(
                    `Currently linked to: "${window.fsSync.getFolderName()}". Would you like to switch to a different folder?`,
                    'confirm',
                    'Switch Local Folder'
                );
                if (confirmed) {
                    await connectLocalFolder();
                }
            } else {
                await connectLocalFolder();
            }
        });
    }

    // 1b. Dedicated Manual Sync Button (Scan PC disk for external edits)
    const syncFolderNowBtn = document.getElementById('syncFolderNowBtn');
    if (syncFolderNowBtn) {
        syncFolderNowBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            syncWithDiskNow();
        });
    }

    // 2. Export Dropdown Menu Toggle
    const exportDropdownBtn = document.getElementById('exportDropdownBtn');
    const exportDropdownMenu = document.getElementById('exportDropdownMenu');
    if (exportDropdownBtn && exportDropdownMenu) {
        exportDropdownBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            exportDropdownMenu.classList.toggle('hidden');
        });

        document.addEventListener('click', (e) => {
            if (!exportDropdownMenu.contains(e.target) && e.target !== exportDropdownBtn) {
                exportDropdownMenu.classList.add('hidden');
            }
        });

        // Menu item click handlers
        exportDropdownMenu.querySelectorAll('.export-menu-item').forEach(item => {
            item.addEventListener('click', async () => {
                const action = item.getAttribute('data-action');
                exportDropdownMenu.classList.add('hidden');
                const activeNote = notes.find(n => n.id === currentNoteId);

                switch (action) {
                    case 'link-folder':
                        await connectLocalFolder();
                        break;
                    case 'export-pdf':
                        if (window.exporter) window.exporter.openPreview('pdf', activeNote, notes);
                        break;
                    case 'export-docx':
                        if (window.exporter) window.exporter.openPreview('docx', activeNote, notes);
                        break;
                    case 'export-png':
                        if (window.exporter) window.exporter.openPreview('png', activeNote, notes);
                        break;
                    case 'export-md':
                        if (window.exporter) window.exporter.openPreview('md', activeNote, notes);
                        break;
                    case 'export-zip':
                        if (window.exporter) window.exporter.openPreview('zip', activeNote, notes);
                        break;
                    case 'exit-app':
                        openExitGuardModal();
                        break;
                }
            });
        });
    }

    // 3. Exit Guard Modal Wiring
    initExitGuardModal();

    // 4. Initialize Exporter modal listeners
    if (window.exporter) {
        window.exporter.init();
    }
}

// -----------------------------------------------------
// Initialization & Event Wiring
// -----------------------------------------------------
async function initApp() {
    // 0. Initialize Dark/Light Theme & Page Width from localStorage
    setTheme(getSavedTheme());
    setColorGrade(getSavedColorGrade());
    setPageWidth(getSavedPageWidth());

    // Native File System Sync & Exporter Initialization
    if (window.fsSync) {
        await window.fsSync.init();
        updateFolderStatusPill();
        window.fsSync.subscribe(() => {
            updateFolderStatusPill();
        });
    }

    initExportAndSyncUI();

    // Clean Page Width Toggle Button
    const pageWidthToggleBtn = document.getElementById('pageWidthToggleBtn');
    if (pageWidthToggleBtn) {
        pageWidthToggleBtn.addEventListener('click', togglePageWidth);
    }

    // Dual Sync Scroll Toggle Button
    const syncScrollBtn = document.getElementById('syncScrollBtn');
    if (syncScrollBtn) {
        syncScrollBtn.addEventListener('click', toggleSyncScroll);
    }

    const themeToggleBtn = document.getElementById('themeToggleBtn');
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', toggleTheme);
    }

    // 1. Load Notes
    await loadNotes();

    // 2. Initialize CodeMirror 6 Editor
    const editorContainer = document.getElementById('editor-container');
    const activeNote = notes.find(n => n.id === currentNoteId);
    await setupEditor(editorContainer, activeNote ? activeNote.content : '', handleEditorChange);

    // 3. Initialize Dual Synchronized Scrolling ("Two Scroll")
    setupDualSyncScroll();

    // Initial Preview Render
    if (activeNote) {
        const previewContainer = document.getElementById('preview-container');
        renderPreview(activeNote.content, previewContainer);
    }

    // 4. Initialize Sidebar Navigation & Folder Hooks
    initCreateItemModalWiring();

    initSidebar({
        onNewNote: (folder) => createNewNote(folder || ''),
        onNewFolder: () => openCreateItemModal('folder'),
        onDeleteFolder: (folder) => deleteFolder(folder),
        onMoveNoteToFolder: (noteId, folder) => moveNoteToFolder(noteId, folder),
        onSwitchNote: (id) => switchNote(id),
        onTogglePin: (id) => togglePinNote(id),
        onRenameNote: (id) => renameNote(id),
        onDeleteNote: (id) => deleteNote(id),
        onDeleteTag: (tag) => deleteTagGlobal(tag),
        onSearchChange: (q) => renderSidebar(notes, currentNoteId, q, customFolders)
    });
    renderSidebar(notes, currentNoteId, '', customFolders);


    // Command palette & quick switcher (Ctrl/Cmd+K, Ctrl/Cmd+P, Ctrl/Cmd+Shift+P)
    const clickExport = (action) => () => {
        const item = document.querySelector(`.export-menu-item[data-action="${action}"]`);
        if (item) item.click();
    };
    const hasNote = () => !!currentNoteId && notes.some(n => n.id === currentNoteId);
    initCommandPalette({
        getNotes: () => notes,
        getCurrentId: () => currentNoteId,
        getRecentIds,
        openNote: async (id) => { await switchNote(String(id)); focusEditor(); },
        createNote: async (title) => { await createNewNote(null, String(title || '').slice(0, MAX_FIELD_LEN)); },
        getCommands: () => {
            const active = notes.find(n => n.id === currentNoteId);
            return [
                { id: 'new-note', title: 'New note', icon: 'fa-plus', shortcut: 'Alt+N', keywords: ['create', 'add'], run: () => createNewNote('') },
                { id: 'new-folder', title: 'New folder', icon: 'fa-folder-plus', keywords: ['create', 'directory'], run: () => openCreateItemModal('folder') },
                { id: 'shortcuts', title: 'Keyboard shortcuts', icon: 'fa-keyboard', shortcut: 'Ctrl+/', keywords: ['keys', 'hotkeys', 'help', 'cheatsheet'], run: () => openCheatsheet() },
                { id: 'open-trash', title: 'Open trash', icon: 'fa-trash-can', keywords: ['deleted', 'restore', 'bin'], run: () => openTrashPanel() },
                { id: 'settings', title: 'Open settings', icon: 'fa-gear', shortcut: 'Ctrl+,', keywords: ['preferences', 'options', 'font'], run: () => openSettingsModal() },
                { id: 'theme', title: 'Toggle dark / light theme', icon: 'fa-circle-half-stroke', keywords: ['appearance', 'mode', 'color'], run: () => toggleTheme() },
                { id: 'focus-mode', title: 'Focus mode', icon: 'fa-bullseye', keywords: ['zen', 'distraction', 'write', 'fullscreen'], run: () => toggleFocusMode() },
                { id: 'live-format', title: 'Toggle live formatting', icon: 'fa-wand-magic-sparkles', keywords: ['wysiwyg', 'markdown', 'hide', 'symbols', 'obsidian', 'render'], run: () => window.setLiveFormat(!window.getLiveFormat()) },
                { id: 'line-numbers', title: 'Toggle line numbers', icon: 'fa-list-ol', keywords: ['gutter', 'editor', 'fold'], run: () => window.setLineNumbers(!window.getLineNumbers()) },
                { id: 'mode-edit', title: 'View: editor only', icon: 'fa-pen', keywords: ['layout', 'write'], run: () => toggleAppMode('edit') },
                { id: 'mode-split', title: 'View: split editor and preview', icon: 'fa-table-columns', keywords: ['layout'], run: () => toggleAppMode('split') },
                { id: 'mode-read', title: 'View: preview only', icon: 'fa-eye', keywords: ['layout', 'read'], run: () => toggleAppMode('read') },
                { id: 'width', title: 'Toggle full-width preview', icon: 'fa-arrows-left-right', keywords: ['page', 'wide'], run: () => togglePageWidth() },
                { id: 'sync-scroll', title: 'Toggle synchronized scrolling', icon: 'fa-arrows-up-down', keywords: ['scroll'], run: () => toggleSyncScroll() },
                { id: 'find', title: 'Find in note', icon: 'fa-magnifying-glass', shortcut: 'Ctrl+F', keywords: ['search'], when: hasNote, run: () => openFindReplace(false) },
                { id: 'replace', title: 'Find and replace in note', icon: 'fa-right-left', shortcut: 'Ctrl+H', keywords: ['substitute'], when: hasNote, run: () => openFindReplace(true) },
                { id: 'pin', title: active && active.isPinned ? 'Unpin current note' : 'Pin current note', icon: 'fa-thumbtack', keywords: ['favorite', 'favourite'], when: hasNote, run: () => togglePinNote(currentNoteId) },
                { id: 'rename', title: 'Rename current note', icon: 'fa-pen-to-square', when: hasNote, run: () => renameNote(currentNoteId) },
                { id: 'delete', title: 'Delete current note', subtitle: 'Moves to trash', icon: 'fa-trash', shortcut: 'Ctrl+Shift+D', keywords: ['remove'], when: hasNote, run: () => deleteNote(currentNoteId) },
                { id: 'export-pdf', title: 'Export as PDF', icon: 'fa-file-pdf', keywords: ['download', 'print'], when: hasNote, run: clickExport('export-pdf') },
                { id: 'export-docx', title: 'Export as Word document', icon: 'fa-file-word', keywords: ['download', 'docx'], when: hasNote, run: clickExport('export-docx') },
                { id: 'export-png', title: 'Export as image (PNG)', icon: 'fa-image', keywords: ['download', 'screenshot'], when: hasNote, run: clickExport('export-png') },
                { id: 'export-md', title: 'Export as Markdown', icon: 'fa-file-lines', keywords: ['download', 'raw'], when: hasNote, run: clickExport('export-md') },
                { id: 'export-zip', title: 'Export entire vault (ZIP)', icon: 'fa-file-zipper', keywords: ['download', 'backup', 'archive'], run: clickExport('export-zip') },
                window.fsSync && window.fsSync.isLinked()
                    ? { id: 'sync-disk', title: 'Sync with local folder now', icon: 'fa-rotate', keywords: ['disk', 'refresh'], run: () => syncWithDiskNow() }
                    : { id: 'link-folder', title: 'Link a local folder', icon: 'fa-folder-open', keywords: ['disk', 'sync', 'mirror'], run: () => connectLocalFolder() }
            ];
        }
    });


    // Keyboard shortcuts (registry + dispatcher in shortcuts.js)
    initShortcuts({
        formatter: (format) => applyFormatting(format),
        actions: {
            'focus-mode': () => toggleFocusMode(),
            'cheatsheet': () => openCheatsheet(),
            'cheatsheet-q': () => openCheatsheet(),
            'toggle-theme': () => toggleTheme(),
            'toggle-sidebar': () => { if (document.body.classList.contains('focus-mode')) return; const t = document.getElementById('sidebarToggle'); if (t) t.click(); },
            'focus-search': () => {
                const input = document.getElementById('noteSearchInput');
                if (!input) return;
                if (input.offsetWidth === 0) { const t = document.getElementById('sidebarToggle'); if (t) t.click(); }
                setTimeout(() => { input.focus(); input.select(); }, 60);
            }
        }
    });

    const trashBtn = document.getElementById('openTrashBtn');
    if (trashBtn) trashBtn.addEventListener('click', openTrashPanel);

    // Top-bar "more" menu (theme, settings, shortcuts, preview options)
    initMoreMenu({ onShortcuts: () => openCheatsheet() });
    const focusBtn = document.getElementById('focusModeBtn');
    if (focusBtn) focusBtn.addEventListener('click', () => toggleFocusMode());

    // 4. Initialize Active Note Header & Inputs
    updateActiveNoteHeader(activeNote);
    updateStatsDock(activeNote ? activeNote.content : '');

    // Note Title Input (Instant 2-way sync)
    const titleInput = document.getElementById('noteTitleInput');
    if (titleInput) {
        titleInput.addEventListener('input', (e) => {
            const note = notes.find(n => n.id === currentNoteId);
            if (!note) return;
            note.title = e.target.value.trim() || 'Untitled Note';
            renderSidebar(notes, currentNoteId, '', customFolders);
        });

        titleInput.addEventListener('change', async (e) => {
            const note = notes.find(n => n.id === currentNoteId);
            if (!note) return;
            note.title = e.target.value.trim() || 'Untitled Note';
            note.updatedAt = Date.now();
            await syncService.saveNote(note);
            if (note.cloudId) {
                try {
                    await fetch(`/api/pastes/${note.cloudId}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            title: note.title,
                            content: note.content,
                            tags: note.tags || '',
                            isPinned: !!note.isPinned,
                            folder: note.folder || 'General'
                        })
                    });
                } catch (err) {
                    console.warn("Failed to sync title to server", err);
                }
            }
            renderSidebar(notes, currentNoteId, '', customFolders);
        });
    }

    // Interactive Task Checkboxes in Preview (Obsidian Style with Index Matching)
    const previewContainer = document.getElementById('preview-container');
    if (previewContainer) {
        previewContainer.addEventListener('change', (e) => {
            if (e.target && e.target.type === 'checkbox') {
                const checkbox = e.target;
                const isChecked = checkbox.checked;
                const activeNote = notes.find(n => n.id === currentNoteId);
                if (!activeNote) return;

                const lines = activeNote.content.split('\n');

                if (checkbox.dataset.taskIndex !== undefined) {
                    const targetTaskIdx = parseInt(checkbox.dataset.taskIndex, 10);
                    let currentTaskIdx = 0;
                    for (let i = 0; i < lines.length; i++) {
                        if (/^[ \t]*-\s*\[([ xX])\]/.test(lines[i])) {
                            if (currentTaskIdx === targetTaskIdx) {
                                if (isChecked) {
                                    lines[i] = lines[i].replace(/-\s*\[[ ]\]/, '- [x]');
                                } else {
                                    lines[i] = lines[i].replace(/-\s*\[[xX]\]/, '- [ ]');
                                }
                                break;
                            }
                            currentTaskIdx++;
                        }
                    }
                } else {
                    const listItem = checkbox.closest('li');
                    if (!listItem) return;
                    const itemText = listItem.textContent.trim();
                    for (let i = 0; i < lines.length; i++) {
                        const line = lines[i];
                        if (line.includes(itemText)) {
                            if (isChecked && line.includes('- [ ]')) {
                                lines[i] = line.replace('- [ ]', '- [x]');
                                break;
                            } else if (!isChecked && line.includes('- [x]')) {
                                lines[i] = line.replace('- [x]', '- [ ]');
                                break;
                            }
                        }
                    }
                }

                const updated = lines.join('\n');
                activeNote.content = updated;
                setEditorContent(updated);
                saveNoteState(activeNote);
            }
        });
    }

    // Bidirectional Preview Selection & Floating Toolbox Sync
    initPreviewSelectionSync();

    const tagsInput = document.getElementById('noteTagsInput');
    if (tagsInput) {
        tagsInput.addEventListener('keydown', async (e) => {
            if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                const val = tagsInput.value.trim().replace(/^#/, '').replace(/,/g, '');
                if (val) {
                    await addTagToActiveNote(val);
                    tagsInput.value = '';
                }
            }
        });
        tagsInput.addEventListener('blur', async () => {
            const val = tagsInput.value.trim().replace(/^#/, '').replace(/,/g, '');
            if (val) {
                await addTagToActiveNote(val);
                tagsInput.value = '';
            }
        });
    }



    // 6. Initialize Modals
    initDiagramModal();
    initSettingsModal();

    // Settings Modal Triggers & Event Handlers
    const settingsBtn = document.getElementById('settingsTriggerBtn');
    if (settingsBtn) {
        settingsBtn.addEventListener('click', () => openSettingsModal());
    }

    const settingsThemeLightBtn = document.getElementById('settingsThemeLightBtn');
    if (settingsThemeLightBtn) {
        settingsThemeLightBtn.addEventListener('click', () => setTheme('light'));
    }

    const settingsThemeDarkBtn = document.getElementById('settingsThemeDarkBtn');
    if (settingsThemeDarkBtn) {
        settingsThemeDarkBtn.addEventListener('click', () => setTheme('dark'));
    }

    document.querySelectorAll('.settings-grade-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const grade = btn.dataset.grade;
            if (grade) {
                setColorGrade(grade);
                openSettingsModal('appearance');
            }
        });
    });

    const settingsOpenFindBtn = document.getElementById('settingsOpenFindBtn');
    if (settingsOpenFindBtn) {
        settingsOpenFindBtn.addEventListener('click', () => {
            closeSettingsModal();
            openFindReplace();
        });
    }

    const settingsLinkFolderBtn = document.getElementById('settingsLinkFolderBtn');
    if (settingsLinkFolderBtn) {
        settingsLinkFolderBtn.addEventListener('click', () => {
            closeSettingsModal();
            const folderPill = document.getElementById('folderStatusPill');
            if (folderPill) folderPill.click();
        });
    }

    const settingsSyncNowBtn = document.getElementById('settingsSyncNowBtn');
    if (settingsSyncNowBtn) {
        settingsSyncNowBtn.addEventListener('click', () => {
            const syncBtn = document.getElementById('syncFolderNowBtn');
            if (syncBtn) syncBtn.click();
        });
    }

    const settingsResetWorkspaceBtn = document.getElementById('settingsResetWorkspaceBtn');
    if (settingsResetWorkspaceBtn) {
        settingsResetWorkspaceBtn.addEventListener('click', () => {
            closeSettingsModal();
            openExitGuardModal();
        });
    }

    // Apply saved editor typography (Font family, size & dual scope preview sync)
    const savedFontFamily = localStorage.getItem('devvault_editor_font_family') || "'JetBrains Mono', 'Fira Code', monospace";
    const savedFontSize = parseInt(localStorage.getItem('devvault_editor_font_size') || '14', 10);
    const savedSyncPreview = localStorage.getItem('devvault_sync_preview_typography') !== 'false';
    applyEditorTypography(savedFontFamily, savedFontSize, savedSyncPreview);

    // 7. Split-Screen Resizer
    const resizer = document.getElementById('resizer');
    const editorSection = document.getElementById('editor-section');
    const previewSection = document.getElementById('preview-section');
    const sidebar = document.getElementById('sidebar');
    let isResizing = false;

    if (resizer && editorSection && previewSection) {
        resizer.addEventListener('mousedown', () => {
            if (currentLayoutMode !== 'split') return;
            isResizing = true;
            document.body.style.cursor = 'col-resize';
        });

        document.addEventListener('mousemove', (e) => {
            if (!isResizing || currentLayoutMode !== 'split') return;
            const sidebarWidth = (sidebar && !sidebar.classList.contains('-translate-x-full')) ? sidebar.offsetWidth : 0;
            let newWidth = e.clientX - sidebarWidth;
            if (newWidth < 120) newWidth = 120;
            const maxWidth = window.innerWidth - sidebarWidth - 120;
            if (newWidth > maxWidth) newWidth = maxWidth;

            editorSection.classList.remove('w-1/2');
            editorSection.style.width = `${newWidth}px`;
            editorSection.style.flex = 'none';
        });

        document.addEventListener('mouseup', () => {
            if (isResizing) {
                isResizing = false;
                document.body.style.cursor = 'default';
            }
        });
    }

    // 8. Preview Interactive Element Delegation
    if (previewContainer) {
        previewContainer.addEventListener('click', (e) => {
            const toggleBtn = e.target.closest('.toggle-view-btn');
            if (toggleBtn) {
                const rawId = toggleBtn.getAttribute('data-raw-id');
                const prevId = toggleBtn.getAttribute('data-prev-id');
                const mode = toggleBtn.getAttribute('data-mode');
                if (rawId && prevId && mode) {
                    toggleBlockView(toggleBtn, rawId, prevId, mode);
                }
                return;
            }

            const copyBtn = e.target.closest('.copy-code-btn');
            if (copyBtn) {
                const code = copyBtn.getAttribute('data-code');
                if (code) {
                    copyToClipboard(copyBtn, code);
                }
                return;
            }

            const thinkHeader = e.target.closest('.think-header');
            if (thinkHeader && thinkHeader.parentElement) {
                thinkHeader.parentElement.classList.toggle('expanded');
                return;
            }
        });
    }

    // 9. Dynamic Screen-Aware Responsive Initial Layout Mode
    // Default is the distraction-free editor; the last view you chose is remembered
    let savedMode = null;
    try { savedMode = localStorage.getItem('devvault_view_mode'); } catch (e) { /* ignore */ }
    let startMode = ['edit', 'split', 'read'].includes(savedMode) ? savedMode : 'edit';
    if (window.innerWidth < 768 && startMode === 'split') startMode = 'edit';
    toggleAppMode(startMode, { persist: false });

    window.addEventListener('resize', () => {
        const isMobile = window.innerWidth < 768;
        if (isMobile && currentLayoutMode === 'split') {
            toggleAppMode('edit', { persist: false });
        }
    });
}

// Ensure initApp runs whether DOMContentLoaded has already fired or not
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}

// -----------------------------------------------------
// Keyboard Shortcuts & Unsaved Changes Guard
// -----------------------------------------------------
window.addEventListener('beforeunload', (e) => {
    if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
    }
});

document.addEventListener('keydown', async (e) => {
    // ⌘, or Ctrl+,: Open Settings & Preferences
    if ((e.ctrlKey || e.metaKey) && (e.key === ',' || e.key === '<')) {
        e.preventDefault();
        openSettingsModal();
        return;
    }

    // Ctrl+S / Cmd+S: Adaptive Routing (Disk Mirror vs Folder Picker)
    if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        clearTimeout(saveTimeout);
        const content = getEditorContent();
        if (currentNoteId) {
            await saveNoteContent(currentNoteId, content);
        }
        hasUnsavedChanges = false;

        const activeNote = notes.find(n => n.id === currentNoteId);

        if (window.fsSync && window.fsSync.isLinked()) {
            if (activeNote) {
                try {
                    await window.fsSync.writeNoteToDisk(activeNote);
                } catch (fsErr) {
                    console.error("Disk save error:", fsErr);
                }
            }
        } else {
            try {
                await connectLocalFolder();
            } catch (err) {}
        }
        return;
    }

    // Formatting and navigation shortcuts live in shortcuts.js (single registry, also drives the cheatsheet)

    // Alt+Backspace or Ctrl+Shift+D: Delete current active note with rich cross-verification
    const isEditingInput = document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA');
    if ((e.altKey && e.key === 'Backspace' && !isEditingInput) || ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'D' || e.key === 'd'))) {
        e.preventDefault();
        if (currentNoteId) {
            deleteNote(currentNoteId);
        }
        return;
    }

    // Alt+N / Option+N: Create new note instantly
    if (e.altKey && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        createNewNote('');
        return;
    }

    // Escape: Close Settings or Create Item modal or diagram modal or palette popover or clear search
    if (e.key === 'Escape') {
        const settingsOverlay = document.getElementById('settingsOverlay');
        if (settingsOverlay && !settingsOverlay.classList.contains('hidden')) {
            closeSettingsModal();
            return;
        }
        const createItemOverlay = document.getElementById('createItemOverlay');
        if (createItemOverlay && !createItemOverlay.classList.contains('hidden')) {
            closeCreateItemModal();
            return;
        }
        if (window.exporter) {
            window.exporter.closePreviewModal();
        }
        closeExitGuardModal();
        closeDiagramModal();
        const searchInput = document.getElementById('noteSearchInput');
        if (searchInput && document.activeElement === searchInput) {
            clearSearch();
            renderSidebar(notes, currentNoteId, '', customFolders);
            searchInput.blur();
        }
    }
});

// -----------------------------------------------------
// External Changes Hot-Reload on Focus (VS Code / Obsidian Sync)
// -----------------------------------------------------
window.addEventListener('focus', async () => {
    if (window.fsSync && window.fsSync.isLinked()) {
        try {
            const diskNotes = await window.fsSync.readAllNotesFromDisk();
            if (diskNotes && diskNotes.length > 0) {
                let updatedAny = false;
                diskNotes.forEach(dn => {
                    const local = notes.find(n => n.id === dn.id);
                    if (local && dn.updatedAt > (local.updatedAt || 0) && !hasUnsavedChanges) {
                        local.content = dn.content;
                        local.title = dn.title;
                        local.folder = dn.folder;
                        local.updatedAt = dn.updatedAt;
                        updatedAny = true;
                    }
                });
                if (updatedAny) {
                    const active = notes.find(n => n.id === currentNoteId);
                    if (active) {
                        setEditorContent(active.content);
                        const previewContainer = document.getElementById('preview-container');
                        if (previewContainer) renderPreview(active.content, previewContainer);
                    }
                    renderSidebar(notes, currentNoteId, '', customFolders);
                }
            }
        } catch (e) {
            console.warn('[fsSync] Focus reload check notice:', e);
        }
    }
});
