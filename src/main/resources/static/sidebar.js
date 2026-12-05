// DevVault — Sidebar, Note Navigation, Smart Tags, Real Folders & Pinned Favorites
// Impeccable Craft & UI-UX Pro Max Polish

let callbacks = {};
let searchQuery = '';
let selectedTag = '';
const collapsedFolders = new Set();
let tagsOpen = false;
try { tagsOpen = localStorage.getItem('devvault_tags_open') === '1'; } catch (e) { /* storage unavailable */ }

function applyTagsOpen() {
    const bar = document.getElementById('tagChipsBar');
    const btn = document.getElementById('tagsToggleBtn');
    const icon = document.getElementById('tagsToggleIcon');
    if (bar) bar.classList.toggle('hidden', !tagsOpen);
    if (btn) btn.setAttribute('aria-expanded', String(tagsOpen));
    if (icon) icon.classList.toggle('rotate-90', tagsOpen);
}

function timeAgo(ts) {
    const t = Number(ts);
    if (!isFinite(t) || t <= 0) return '';
    const mins = Math.floor((Date.now() - t) / 60000);
    if (mins < 1) return 'now';
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d`;
    return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function initSidebar(cbs = {}) {
    callbacks = cbs;

    // 1. New Note Button
    const newBtn = document.getElementById('newNoteBtn');
    if (newBtn && callbacks.onNewNote) {
        newBtn.addEventListener('click', () => {
            closeSidebarMobile();
            callbacks.onNewNote(null);
        });
    }

    // 1b. Tags section toggle (collapsed by default)
    const tagsToggle = document.getElementById('tagsToggleBtn');
    if (tagsToggle) {
        tagsToggle.addEventListener('click', () => {
            tagsOpen = !tagsOpen;
            try { localStorage.setItem('devvault_tags_open', tagsOpen ? '1' : '0'); } catch (e) { /* ignore */ }
            applyTagsOpen();
        });
    }

    // 3. Search Input & Clear Button
    const searchInput = document.getElementById('noteSearchInput');
    const clearBtn = document.getElementById('clearSearchBtn');

    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            searchQuery = e.target.value;
            if (clearBtn) {
                if (searchQuery.length > 0) {
                    clearBtn.classList.remove('hidden');
                } else {
                    clearBtn.classList.add('hidden');
                }
            }
            if (callbacks.onSearchChange) {
                callbacks.onSearchChange(searchQuery);
            }
        });
    }

    if (clearBtn && searchInput) {
        clearBtn.addEventListener('click', () => {
            searchInput.value = '';
            searchQuery = '';
            clearBtn.classList.add('hidden');
            if (callbacks.onSearchChange) {
                callbacks.onSearchChange('');
            }
            searchInput.focus();
        });
    }

    // 4. Sidebar Toggle Open/Close with Mobile Drawer & Backdrop Support
    const sidebarToggleBtn = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    let isSidebarOpen = window.innerWidth >= 768;

    function syncSidebarUI() {
        const isMobile = window.innerWidth < 768;
        if (!sidebar) return;

        if (isMobile) {
            sidebar.style.width = '';
            sidebar.style.borderRightWidth = '';
            sidebar.classList.remove('w-0', 'w-64');
            if (isSidebarOpen) {
                sidebar.classList.remove('-translate-x-full');
                sidebar.classList.add('translate-x-0', 'shadow-2xl');
                sidebar.removeAttribute('inert');
                if (backdrop) {
                    backdrop.classList.remove('hidden');
                    setTimeout(() => backdrop.classList.remove('opacity-0'), 10);
                }
            } else {
                sidebar.classList.add('-translate-x-full');
                sidebar.classList.remove('translate-x-0', 'shadow-2xl');
                sidebar.setAttribute('inert', '');
                if (backdrop) {
                    backdrop.classList.add('opacity-0');
                    setTimeout(() => backdrop.classList.add('hidden'), 200);
                }
            }
        } else {
            // Desktop/Laptop: regular side panel
            if (backdrop) {
                backdrop.classList.add('hidden', 'opacity-0');
            }
            sidebar.classList.remove('shadow-2xl');
            if (isSidebarOpen) {
                sidebar.classList.remove('w-0', '-translate-x-full');
                sidebar.classList.add('w-64', 'translate-x-0');
                // clear the collapse overrides so the stylesheet width applies again
                sidebar.style.width = '';
                sidebar.style.borderRightWidth = '';
                sidebar.removeAttribute('inert');
            } else {
                sidebar.classList.remove('w-64', 'translate-x-0');
                sidebar.classList.add('w-0', '-translate-x-full');
                // md:w-64 on the element outranks w-0, so collapse the width inline,
                // otherwise an empty 256px strip is left behind and the editor never grows
                sidebar.style.width = '0px';
                sidebar.style.borderRightWidth = '0px';
                sidebar.setAttribute('inert', '');
            }
        }
    }

    window.closeSidebarMobile = () => {
        if (window.innerWidth < 768 && isSidebarOpen) {
            isSidebarOpen = false;
            syncSidebarUI();
        }
    };

    if (sidebarToggleBtn && sidebar) {
        sidebarToggleBtn.addEventListener('click', () => {
            isSidebarOpen = !isSidebarOpen;
            syncSidebarUI();
        });
    }

    if (backdrop) {
        backdrop.addEventListener('click', () => {
            isSidebarOpen = false;
            syncSidebarUI();
        });
    }

    let wasMobile = window.innerWidth < 768;
    window.addEventListener('resize', () => {
        const isMobile = window.innerWidth < 768;
        if (isMobile !== wasMobile) {
            // Crossing the breakpoint: open as a side panel on desktop, closed as a drawer on mobile
            isSidebarOpen = !isMobile;
            wasMobile = isMobile;
        }
        syncSidebarUI();
    });

    // Run initial synchronization
    syncSidebarUI();
}

export function closeSidebarMobile() {
    if (typeof window.closeSidebarMobile === 'function') {
        window.closeSidebarMobile();
    }
}

export function clearSearch() {
    const searchInput = document.getElementById('noteSearchInput');
    const clearBtn = document.getElementById('clearSearchBtn');
    if (searchInput) searchInput.value = '';
    if (clearBtn) clearBtn.classList.add('hidden');
    searchQuery = '';
}

export function getSelectedTag() {
    return selectedTag;
}

export function setSelectedTag(tag) {
    selectedTag = tag || '';
    if (selectedTag) tagsOpen = true; // a filter you can't see is confusing
}

function renderTagChips(notes, currentNoteId) {
    const chipsBar = document.getElementById('tagChipsBar');
    if (!chipsBar) return;

    // Collect distinct tags
    const tagSet = new Set();
    notes.forEach(note => {
        if (note.tags && typeof note.tags === 'string') {
            note.tags.split(',').map(t => t.trim().toLowerCase().replace(/^#/, '')).forEach(t => {
                if (t.length > 0) tagSet.add(t);
            });
        }
    });

    const tags = Array.from(tagSet).sort();
    chipsBar.innerHTML = '';

    const section = document.getElementById('tagsSection');
    const countEl = document.getElementById('tagsCount');
    if (tags.length === 0) {
        if (section) section.classList.add('hidden');
        chipsBar.classList.add('hidden');
        return;
    }
    if (section) section.classList.remove('hidden');
    if (countEl) countEl.textContent = selectedTag ? `· #${selectedTag}` : `· ${tags.length}`;
    applyTagsOpen();

    // '#all' Chip
    const allChip = document.createElement('button');
    const isAllActive = selectedTag === '';
    allChip.className = `px-2 py-0.5 rounded-full font-mono text-[10px] shrink-0 cursor-pointer active:scale-95 transition-all ${
        isAllActive 
            ? 'bg-indigo-600 text-white font-semibold' 
            : 'bg-card border border-border-subtle text-content-secondary hover:text-content-primary hover:bg-black/5 dark:hover:bg-white/10 hover:border-border-strong'
    }`;
    allChip.textContent = '#all';
    allChip.onclick = () => {
        selectedTag = '';
        tagsOpen = true;
        renderSidebar(notes, currentNoteId, searchQuery);
    };
    chipsBar.appendChild(allChip);

    // Individual Tag Chips (with click-to-filter & hover delete button)
    tags.forEach(tag => {
        const isTagActive = selectedTag === tag;
        const chip = document.createElement('div');
        chip.className = `group/chip flex items-center gap-1.5 px-2 py-0.5 rounded-full font-mono text-[10px] shrink-0 transition-all cursor-pointer ${
            isTagActive 
                ? 'bg-indigo-600 text-white font-semibold' 
                : 'bg-card border border-border-subtle text-content-secondary hover:text-content-primary hover:bg-black/5 dark:hover:bg-white/10 hover:border-border-strong'
        }`;

        const labelSpan = document.createElement('span');
        labelSpan.textContent = `#${tag}`;
        labelSpan.onclick = () => {
            selectedTag = (selectedTag === tag) ? '' : tag;
            tagsOpen = true;
            renderSidebar(notes, currentNoteId, searchQuery);
        };
        chip.appendChild(labelSpan);

        // Delete tag button (cross icon)
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = `w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8px] cursor-pointer active:scale-90 transition-all ${
            isTagActive 
                ? 'text-white/70 hover:text-white hover:bg-black/20' 
                : 'text-content-muted hover:text-rose-400 hover:bg-rose-500/10'
        }`;
        delBtn.title = `Delete #${tag} from all notes`;
        delBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
        delBtn.onclick = (e) => {
            e.stopPropagation();
            if (callbacks.onDeleteTag) {
                callbacks.onDeleteTag(tag);
            }
        };
        chip.appendChild(delBtn);

        chipsBar.appendChild(chip);
    });
}

function parseNoteTags(tagsStr) {
    if (!tagsStr || typeof tagsStr !== 'string') return [];
    return tagsStr.split(',')
        .map(t => t.trim().replace(/^#/, ''))
        .filter(t => t.length > 0);
}

function createNoteItemElement(note, currentNoteId, isPinnedSection = false) {
    const isActive = String(note.id) === String(currentNoteId);
    const isPinned = !!note.isPinned;

    const itemContainer = document.createElement('div');
    itemContainer.className = 'flex flex-col mb-0.5';

    const item = document.createElement('div');
    item.className = `group flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer transition-all text-xs ${
        isActive 
            ? 'active-note-item font-medium pl-2 shadow-sm' 
            : 'text-content-secondary hover:bg-black/5 dark:hover:bg-white/5 hover:text-content-primary'
    }`;

    // Left info
    const leftDiv = document.createElement('div');
    leftDiv.className = 'flex items-center gap-2 overflow-hidden flex-1 min-w-0';

    const icon = document.createElement('i');
    icon.className = isPinned ? 'fa-solid fa-thumbtack text-[10px] text-amber-400 shrink-0' : '';

    const titleContainer = document.createElement('div');
    titleContainer.className = 'flex flex-col truncate min-w-0';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'truncate text-xs leading-tight';
    titleSpan.textContent = note.title || 'Untitled Note';
    titleContainer.appendChild(titleSpan);

    if (isPinned) leftDiv.appendChild(icon);
    leftDiv.appendChild(titleContainer);

    // Drag and Drop support
    item.setAttribute('draggable', 'true');
    item.dataset.noteId = note.id;
    item.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', note.id);
        e.dataTransfer.effectAllowed = 'move';
        item.classList.add('opacity-40', 'scale-[0.98]');
        document.body.classList.add('is-dragging-note');
    });
    item.addEventListener('dragend', () => {
        item.classList.remove('opacity-40', 'scale-[0.98]');
        document.body.classList.remove('is-dragging-note');
        document.querySelectorAll('.drop-target-active').forEach(el => el.classList.remove('drop-target-active'));
    });

    const openThisNote = () => {
        closeSidebarMobile();
        callbacks.onSwitchNote && callbacks.onSwitchNote(note.id);
    };
    item.onclick = openThisNote;
    // Keyboard: the title area is the focusable control (the action buttons stay separate buttons);
    // Enter / Space opens the note
    leftDiv.classList.add('note-row');
    leftDiv.tabIndex = 0;
    leftDiv.setAttribute('role', 'button');
    leftDiv.setAttribute('aria-label', `Open ${note.title || 'Untitled Note'}`);
    if (isActive) leftDiv.setAttribute('aria-current', 'true');
    leftDiv.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openThisNote(); }
    });

    // Action buttons on right
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'note-actions flex items-center gap-0.5 shrink-0 ml-1';

    // Last-edited time: fades out while the row actions are showing
    const timeEl = document.createElement('span');
    timeEl.className = 'note-time text-[10px] text-content-muted font-mono shrink-0 pr-1.5';
    timeEl.textContent = timeAgo(note.updatedAt);

    // Pin Toggle Button
    const pinBtn = document.createElement('button');
    pinBtn.className = `p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 active:scale-90 transition-all cursor-pointer ${isPinned ? 'text-amber-400 hover:text-amber-300' : 'text-content-muted hover:text-amber-400'}`;
    pinBtn.title = isPinned ? 'Unpin note' : 'Pin note to top';
    pinBtn.setAttribute('aria-label', `${isPinned ? 'Unpin' : 'Pin'} ${note.title || 'Untitled Note'}`);
    pinBtn.innerHTML = '<i class="fa-solid fa-thumbtack text-[10px]"></i>';
    pinBtn.onclick = (e) => {
        e.stopPropagation();
        callbacks.onTogglePin && callbacks.onTogglePin(note.id);
    };

    // Rename Button
    const editBtn = document.createElement('button');
    editBtn.className = 'p-1 rounded text-content-muted hover:text-accent-light hover:bg-black/5 dark:hover:bg-white/10 active:scale-90 transition-all cursor-pointer';
    editBtn.title = 'Rename';
    editBtn.setAttribute('aria-label', `Rename ${note.title || 'Untitled Note'}`);
    editBtn.innerHTML = '<i class="fa-solid fa-pen text-[9px]"></i>';
    editBtn.onclick = (e) => {
        e.stopPropagation();
        callbacks.onRenameNote && callbacks.onRenameNote(note.id);
    };

    // Delete Button
    const delBtn = document.createElement('button');
    delBtn.className = 'p-1 rounded text-content-muted hover:text-rose-400 hover:bg-rose-500/10 active:scale-90 transition-all cursor-pointer';
    delBtn.title = 'Delete';
    delBtn.setAttribute('aria-label', `Delete ${note.title || 'Untitled Note'}`);
    delBtn.innerHTML = '<i class="fa-solid fa-trash text-[9px]"></i>';
    delBtn.onclick = (e) => {
        e.stopPropagation();
        callbacks.onDeleteNote && callbacks.onDeleteNote(note.id);
    };

    actionsDiv.appendChild(pinBtn);
    actionsDiv.appendChild(editBtn);
    actionsDiv.appendChild(delBtn);

    item.appendChild(leftDiv);
    // Time and actions share one right-aligned cell: the time sits at the row's right edge and is
    // swapped for the actions on hover, instead of floating beside an invisible actions block.
    const metaDiv = document.createElement('div');
    metaDiv.className = 'note-meta';
    if (timeEl.textContent) metaDiv.appendChild(timeEl);
    metaDiv.appendChild(actionsDiv);
    item.appendChild(metaDiv);
    itemContainer.appendChild(item);

    return itemContainer;
}

export function renderSidebar(notes = [], currentNoteId = null, query = searchQuery, knownFolders = []) {
    const listEl = document.getElementById('notesList');
    if (!listEl) return;
    listEl.innerHTML = '';

    // Render tag chips bar
    renderTagChips(notes, currentNoteId);

    const cleanQuery = (query || '').trim().toLowerCase();
    const isSearching = cleanQuery.length > 0 || selectedTag.length > 0;

    // 1. Filter by Search Query
    let filtered = notes;
    if (cleanQuery) {
        filtered = filtered.filter(n =>
            (n.title && n.title.toLowerCase().includes(cleanQuery)) ||
            (n.content && n.content.toLowerCase().includes(cleanQuery)) ||
            (n.tags && n.tags.toLowerCase().includes(cleanQuery)) ||
            (n.folder && n.folder.toLowerCase().includes(cleanQuery))
        );
    }

    // 2. Filter by Selected Tag
    if (selectedTag) {
        filtered = filtered.filter(n => {
            const tags = parseNoteTags(n.tags).map(t => t.toLowerCase());
            return tags.includes(selectedTag.toLowerCase());
        });
    }

    if (filtered.length === 0 && (!knownFolders || knownFolders.length === 0)) {
        const emptyEl = document.createElement('div');
        emptyEl.className = 'p-6 text-center text-xs text-content-muted';
        emptyEl.innerHTML = `
            <i class="fa-solid fa-magnifying-glass mb-2 block text-base opacity-40"></i>
            <span>No matching notes found</span>
        `;
        listEl.appendChild(emptyEl);
        return;
    }

    // Pinned notes
    const pinnedNotes = filtered.filter(n => !!n.isPinned);
    pinnedNotes.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    // A. Render Pinned Section (if any pinned notes exist)
    if (pinnedNotes.length > 0) {
        const pinnedSection = document.createElement('div');
        pinnedSection.className = 'mb-2';

        const pinnedHeader = document.createElement('div');
        pinnedHeader.className = 'px-2 pt-1 pb-1 text-[11px] font-medium text-content-muted flex items-center gap-1.5 select-none';
        pinnedHeader.innerHTML = '<span>Pinned</span>';
        pinnedSection.appendChild(pinnedHeader);

        pinnedNotes.forEach(note => {
            pinnedSection.appendChild(createNoteItemElement(note, currentNoteId, true));
        });

        listEl.appendChild(pinnedSection);

    }

    // 1. Separate Root/Vault Notes from Subfolder Notes
    const rootNotes = filtered.filter(n => {
        const f = (n.folder || '').trim().toLowerCase();
        return (!f || f === 'standalone' || f === 'general') && !n.isPinned;
    });
    rootNotes.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    const folderNotes = filtered.filter(n => {
        const f = (n.folder || '').trim().toLowerCase();
        return f && f !== 'standalone' && f !== 'general';
    });

    // Group Subfolder Notes by Folder
    const folderMap = new Map();

    if (Array.isArray(knownFolders)) {
        knownFolders.forEach(f => {
            const clean = (f || '').trim();
            const lower = clean.toLowerCase();
            if (clean && lower !== 'standalone' && lower !== 'general') {
                folderMap.set(clean, []);
            }
        });
    }

    folderNotes.forEach(note => {
        const folderName = note.folder.trim();
        if (!folderMap.has(folderName)) {
            folderMap.set(folderName, []);
        }
        folderMap.get(folderName).push(note);
    });

    // -----------------------------------------------------
    // B. Render Subfolders Section (Only if subfolders exist)
    // -----------------------------------------------------
    if (folderMap.size > 0) {
        const foldersSection = document.createElement('div');
        foldersSection.className = 'mb-2';

        const foldersHeader = document.createElement('div');
        foldersHeader.className = 'px-2 pt-1 pb-1 text-[11px] font-medium text-content-muted flex items-center justify-between select-none';
        foldersHeader.innerHTML = `
            <span>Folders</span>
            <button class="add-folder-quick-btn p-1 hover:text-accent-light hover:bg-black/5 dark:hover:bg-white/10 rounded active:scale-90 transition-all text-content-muted text-[10px] cursor-pointer" title="Create New Folder">
                <i class="fa-solid fa-folder-plus"></i>
            </button>
        `;
        const addFolderQuickBtn = foldersHeader.querySelector('.add-folder-quick-btn');
        if (addFolderQuickBtn) {
            addFolderQuickBtn.onclick = (e) => {
                e.stopPropagation();
                if (callbacks.onNewFolder) callbacks.onNewFolder();
            };
        }
        foldersSection.appendChild(foldersHeader);

        const sortedFolders = Array.from(folderMap.keys()).sort((a, b) => a.localeCompare(b));

        sortedFolders.forEach(folderName => {
            const currentFolderNotes = folderMap.get(folderName) || [];
            currentFolderNotes.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

            // Default to open/expanded so notes are immediately visible
            const isCollapsed = isSearching ? false : collapsedFolders.has(folderName);

            const folderContainer = document.createElement('div');
            folderContainer.className = 'flex flex-col mb-1';

            // Folder Header
            const folderHeader = document.createElement('div');
            folderHeader.className = 'group flex items-center justify-between px-2 py-1.5 rounded-lg cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.99] transition-all text-xs select-none';

            const leftFolder = document.createElement('div');
            leftFolder.className = 'flex items-center gap-2 overflow-hidden flex-1 min-w-0';

            const chevronIcon = document.createElement('i');
            chevronIcon.className = `fa-solid fa-chevron-right text-[9px] w-3 text-center transition-transform duration-150 ${
                isCollapsed ? 'text-content-muted' : 'rotate-90 text-accent-light'
            }`;

            const folderIcon = document.createElement('i');
            folderIcon.className = `${
                isCollapsed ? 'fa-solid fa-folder text-content-muted' : 'fa-solid fa-folder-open text-accent-light'
            } text-xs transition-colors`;

            const titleSpan = document.createElement('span');
            titleSpan.className = 'font-medium text-content-primary text-xs truncate';
            titleSpan.textContent = folderName;

            const countBadge = document.createElement('span');
            countBadge.className = 'text-[10px] text-content-muted font-mono px-1.5 py-0.2 rounded-full bg-card border border-border-subtle ml-0.5';
            countBadge.textContent = `${currentFolderNotes.length}`;

            leftFolder.appendChild(chevronIcon);
            leftFolder.appendChild(folderIcon);
            leftFolder.appendChild(titleSpan);
            leftFolder.appendChild(countBadge);

            const rightFolder = document.createElement('div');
            rightFolder.className = 'flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity';

            const addNoteBtn = document.createElement('button');
            addNoteBtn.className = 'p-1 rounded text-content-muted hover:text-accent-light hover:bg-black/5 dark:hover:bg-white/10 active:scale-90 transition-all cursor-pointer';
            addNoteBtn.title = `Add note in "${folderName}"`;
            addNoteBtn.innerHTML = '<i class="fa-solid fa-plus text-[10px]"></i>';
            addNoteBtn.onclick = (e) => {
                e.stopPropagation();
                if (callbacks.onNewNote) {
                    callbacks.onNewNote(folderName);
                }
            };
            rightFolder.appendChild(addNoteBtn);

            if (currentFolderNotes.length === 0) {
                const delFolderBtn = document.createElement('button');
                delFolderBtn.className = 'p-1 rounded text-content-muted hover:text-rose-400 hover:bg-rose-500/10 active:scale-90 transition-all cursor-pointer';
                delFolderBtn.title = `Delete empty folder "${folderName}"`;
                delFolderBtn.innerHTML = '<i class="fa-solid fa-trash text-[9px]"></i>';
                delFolderBtn.onclick = (e) => {
                    e.stopPropagation();
                    if (callbacks.onDeleteFolder) {
                        callbacks.onDeleteFolder(folderName);
                    }
                };
                rightFolder.appendChild(delFolderBtn);
            }

            folderHeader.appendChild(leftFolder);
            folderHeader.appendChild(rightFolder);

            // Drag & Drop onto folder
            folderHeader.dataset.dropFolder = folderName;
            folderHeader.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = 'move';
                folderHeader.classList.add('drop-target-active');
            });
            folderHeader.addEventListener('dragenter', (e) => {
                e.preventDefault();
                e.stopPropagation();
                folderHeader.classList.add('drop-target-active');
            });
            folderHeader.addEventListener('dragleave', (e) => {
                if (!folderHeader.contains(e.relatedTarget)) {
                    folderHeader.classList.remove('drop-target-active');
                }
            });
            folderHeader.addEventListener('drop', (e) => {
                e.preventDefault();
                e.stopPropagation();
                folderHeader.classList.remove('drop-target-active');
                const noteId = e.dataTransfer.getData('text/plain');
                if (noteId && callbacks.onMoveNoteToFolder) {
                    callbacks.onMoveNoteToFolder(noteId, folderName);
                }
            });

            folderHeader.onclick = () => {
                if (collapsedFolders.has(folderName)) {
                    collapsedFolders.delete(folderName);
                } else {
                    collapsedFolders.add(folderName);
                }
                renderSidebar(notes, currentNoteId, query, knownFolders);
            };

            folderContainer.appendChild(folderHeader);

            if (!isCollapsed) {
                const folderNotesContainer = document.createElement('div');
                folderNotesContainer.className = 'pl-3 mt-0.5 border-l border-border-subtle ml-2.5 flex flex-col gap-0.5';

                if (currentFolderNotes.length === 0) {
                    const emptyFolderEl = document.createElement('div');
                    emptyFolderEl.className = 'py-1 px-2 text-[11px] text-content-muted italic';
                    emptyFolderEl.textContent = 'Empty folder (click + to add note)';
                    folderNotesContainer.appendChild(emptyFolderEl);
                } else {
                    currentFolderNotes.forEach(note => {
                        folderNotesContainer.appendChild(createNoteItemElement(note, currentNoteId, false));
                    });
                }
                folderContainer.appendChild(folderNotesContainer);
            }

            foldersSection.appendChild(folderContainer);
        });

        listEl.appendChild(foldersSection);
    }

    // -----------------------------------------------------
    // C. Render Root Notes Directly Under "Your Notes"
    // -----------------------------------------------------
    if (rootNotes.length > 0) {
        const rootContainer = document.createElement('div');
        rootContainer.className = 'flex flex-col gap-0.5';

        // If subfolders also exist, show a clean divider/header for root files
        if (folderMap.size > 0 || pinnedNotes.length > 0) {
            const filesDivider = document.createElement('div');
            filesDivider.className = 'px-2 pt-2 pb-1 text-[11px] font-medium text-content-muted flex items-center justify-between select-none';
            filesDivider.innerHTML = `
                <span class="flex items-center gap-1.5">
                    <span>Notes</span>
                    <span class="text-[10px] font-mono opacity-70">${rootNotes.length}</span>
                </span>
                <button class="add-note-quick-btn p-1 hover:text-accent-light hover:bg-black/5 dark:hover:bg-white/10 rounded active:scale-90 transition-all text-content-muted text-[10px] cursor-pointer" title="Create New Note">
                    <i class="fa-solid fa-plus"></i>
                </button>
            `;
            const addNoteQuickBtn = filesDivider.querySelector('.add-note-quick-btn');
            if (addNoteQuickBtn) {
                addNoteQuickBtn.onclick = (e) => {
                    e.stopPropagation();
                    if (callbacks.onNewNote) callbacks.onNewNote('');
                };
            }
            rootContainer.appendChild(filesDivider);
        }

        rootNotes.forEach(note => {
            rootContainer.appendChild(createNoteItemElement(note, currentNoteId, false));
        });

        listEl.appendChild(rootContainer);
    } else if (folderMap.size === 0 && pinnedNotes.length === 0) {
        // Entire notebook is completely empty
        const emptyEl = document.createElement('div');
        emptyEl.className = 'p-6 text-center text-xs text-content-muted';
        emptyEl.innerHTML = `
            <i class="fa-regular fa-folder-open mb-2 block text-base opacity-40"></i>
            <span>No notes in this folder</span>
            <div class="mt-2 text-[11px] text-accent-light">Press + above (or Alt+N) to create one</div>
        `;
        listEl.appendChild(emptyEl);
    }
}
