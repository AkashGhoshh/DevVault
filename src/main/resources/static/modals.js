// DevVault — Modals & Dialogs Module
// Accessible, Keyboard-Navigable Dialogs (Direct Enter to confirm, Esc to cancel, Tab/Arrows to switch)

// --- Custom Dialog System (Alert, Confirm & Rich Danger/Delete Verification) ---
export function showDialog(messageOrOptions, type = 'alert', title = 'Notice') {
    return new Promise((resolve) => {
        const overlay = document.getElementById('customDialogOverlay');
        const box = document.getElementById('customDialogBox');

        let opts = {};
        if (typeof messageOrOptions === 'object' && messageOrOptions !== null) {
            opts = messageOrOptions;
        } else {
            opts = {
                message: String(messageOrOptions || ''),
                type: type,
                title: title
            };
        }

        const dialogType = opts.type || 'alert';
        const dialogTitle = opts.title || (dialogType === 'danger' ? 'Confirm Deletion' : 'Notice');
        const dialogMessage = opts.message || '';
        const confirmLabel = opts.confirmText || (dialogType === 'danger' ? 'Delete' : 'OK');
        const cancelLabel = opts.cancelText || 'Cancel';

        if (!overlay || !box) {
            if (dialogType === 'confirm' || dialogType === 'danger') {
                resolve(window.confirm(`${dialogTitle}\n\n${dialogMessage}`));
            } else {
                window.alert(`${dialogTitle}\n\n${dialogMessage}`);
                resolve(true);
            }
            return;
        }

        // 1. Title & Message
        const titleEl = document.getElementById('customDialogTitle');
        const msgEl = document.getElementById('customDialogMessage');
        if (titleEl) titleEl.textContent = dialogTitle;
        if (msgEl) msgEl.textContent = dialogMessage;

        // 2. Icon Badge & Type Styling
        const iconWrap = document.getElementById('customDialogIconWrap');
        const icon = document.getElementById('customDialogIcon');
        const confirmBtn = document.getElementById('customDialogConfirm');
        const cancelBtn = document.getElementById('customDialogCancel');
        const confirmTextEl = document.getElementById('customDialogConfirmText');

        if (confirmTextEl) confirmTextEl.textContent = confirmLabel;

        if (dialogType === 'danger') {
            if (iconWrap) iconWrap.className = 'w-9 h-9 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shrink-0';
            if (icon) icon.className = 'fa-solid fa-trash-can text-base';
            if (confirmBtn) {
                confirmBtn.className = 'px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium text-xs shadow-lg shadow-rose-600/30 transition-all cursor-pointer flex items-center gap-1.5 focus:ring-2 focus:ring-rose-400/50 outline-none';
            }
        } else if (dialogType === 'confirm') {
            if (iconWrap) iconWrap.className = 'w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0';
            if (icon) icon.className = 'fa-solid fa-circle-question text-base';
            if (confirmBtn) {
                confirmBtn.className = 'px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-lg shadow-indigo-600/25 transition-all cursor-pointer flex items-center gap-1.5 focus:ring-2 focus:ring-indigo-400/50 outline-none';
            }
        } else {
            if (iconWrap) iconWrap.className = 'w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-accent-light shrink-0';
            if (icon) icon.className = 'fa-solid fa-circle-info text-base';
            if (confirmBtn) {
                confirmBtn.className = 'px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-lg shadow-indigo-600/25 transition-all cursor-pointer flex items-center gap-1.5 focus:ring-2 focus:ring-indigo-400/50 outline-none';
            }
        }

        // 3. Item Context Card (What is being deleted/affected)
        const card = document.getElementById('customDialogCard');
        const itemNameEl = document.getElementById('customDialogItemName');
        const itemIconEl = document.getElementById('customDialogItemIcon');
        const itemDetailsEl = document.getElementById('customDialogItemDetails');

        if (opts.itemName && card && itemNameEl) {
            card.classList.remove('hidden');
            itemNameEl.textContent = opts.itemName;
            if (itemIconEl) {
                itemIconEl.className = opts.itemType === 'Folder' 
                    ? 'fa-solid fa-folder text-accent-light shrink-0' 
                    : 'fa-regular fa-file-lines text-accent-light shrink-0';
            }
            if (itemDetailsEl) {
                const folderInfo = opts.itemFolder ? `Folder: ${opts.itemFolder}` : '';
                const details = [folderInfo, opts.itemDetails].filter(Boolean).join(' • ');
                itemDetailsEl.textContent = details || 'Local Workspace Item';
            }
        } else if (card) {
            card.classList.add('hidden');
        }

        // 4. Cancel Button Visibility
        const isInteractiveConfirm = dialogType === 'confirm' || dialogType === 'danger';
        if (cancelBtn) {
            if (isInteractiveConfirm) {
                cancelBtn.classList.remove('hidden');
                const cancelText = cancelBtn.querySelector('span');
                if (cancelText) cancelText.textContent = cancelLabel;
            } else {
                cancelBtn.classList.add('hidden');
            }
        }

        // Show Modal
        overlay.classList.remove('hidden');
        setTimeout(() => {
            overlay.classList.remove('opacity-0');
            box.classList.remove('scale-95');
            // Auto focus confirm button so direct Enter confirms immediately without mouse
            if (confirmBtn) confirmBtn.focus();
        }, 10);

        // 5. Accessible Keyboard Navigation (Direct Enter to Confirm, Esc to Cancel, Tab/Arrow to Toggle)
        let isClosed = false;
        const handleKeyDown = (e) => {
            if (isClosed) return;

            if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                if (isInteractiveConfirm && document.activeElement === cancelBtn) {
                    closeDialog(false);
                } else {
                    closeDialog(true);
                }
            } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                closeDialog(false);
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Tab') {
                if (isInteractiveConfirm && cancelBtn && confirmBtn) {
                    e.preventDefault();
                    if (document.activeElement === confirmBtn) {
                        cancelBtn.focus();
                    } else {
                        confirmBtn.focus();
                    }
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown, true);

        const closeDialog = (result) => {
            if (isClosed) return;
            isClosed = true;
            window.removeEventListener('keydown', handleKeyDown, true);

            overlay.style.pointerEvents = 'none';
            overlay.classList.add('opacity-0');
            box.classList.add('scale-95');
            setTimeout(() => {
                overlay.classList.add('hidden');
                overlay.style.pointerEvents = '';
                resolve(result);
            }, 200);
        };

        if (confirmBtn) confirmBtn.onclick = () => closeDialog(true);
        if (cancelBtn) cancelBtn.onclick = () => closeDialog(false);
    });
}
window.showDialog = showDialog;

// --- Mermaid Diagram Zoom & Pan Modal ---
export function initDiagramModal() {
    const closeBtn = document.getElementById('closeDiagramBtn');
    if (closeBtn) {
        closeBtn.addEventListener('click', closeDiagramModal);
    }
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const modal = document.getElementById('diagramModal');
            if (modal && !modal.classList.contains('hidden')) {
                closeDiagramModal();
            }
        }
    });
}

export function openDiagramModal(svgContent) {
    const modal = document.getElementById('diagramModal');
    const container = document.getElementById('diagramModalContent');
    if (!modal || !container) return;

    container.innerHTML = '';
    let svg = null;

    if (svgContent instanceof Element || svgContent instanceof Node) {
        svg = svgContent.cloneNode(true);
        container.appendChild(svg);
    } else if (typeof svgContent === 'string') {
        container.innerHTML = svgContent;
        svg = container.querySelector('svg');
    } else if (svgContent && svgContent.outerHTML) {
        container.innerHTML = svgContent.outerHTML;
        svg = container.querySelector('svg');
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setTimeout(() => modal.classList.remove('opacity-0'), 10);

    let scale = 1;
    let isPanning = false;
    let startX = 0, startY = 0;
    let translateX = 0, translateY = 0;

    if (svg) {
        svg.style.maxWidth = '90vw';
        svg.style.maxHeight = '80vh';
        svg.style.width = 'auto';
        svg.style.height = 'auto';
        svg.style.display = 'block';
        svg.style.transition = 'transform 0.05s ease-out';
        svg.style.transformOrigin = 'center center';

        modal.onwheel = (e) => {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 1.15 : 0.85;
            scale = Math.min(Math.max(0.3, scale * delta), 6);
            svg.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scale})`;
        };

        container.onmousedown = (e) => {
            isPanning = true;
            startX = e.clientX - translateX;
            startY = e.clientY - translateY;
            container.style.cursor = 'grabbing';
        };

        window.onmousemove = (e) => {
            if (!isPanning) return;
            translateX = e.clientX - startX;
            translateY = e.clientY - startY;
            svg.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scale})`;
        };

        window.onmouseup = () => {
            isPanning = false;
            if (container) container.style.cursor = 'grab';
        };
    }
}

export function closeDiagramModal() {
    const modal = document.getElementById('diagramModal');
    if (!modal) return;
    modal.classList.add('opacity-0');
    setTimeout(() => {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        const container = document.getElementById('diagramModalContent');
        if (container) container.innerHTML = '';
    }, 200);
}

// Fullscreen Modal for Heavy Interactive HTML / Dashboards
export function openHtmlModal(htmlSource) {
    const modal = document.getElementById('diagramModal');
    const container = document.getElementById('diagramModalContent');
    if (!modal || !container) return;

    container.innerHTML = `
    <div class="w-[96vw] h-[92vh] max-w-7xl bg-overlay border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden select-none">
        <div class="px-5 py-2.5 bg-panel border-b border-border-subtle flex items-center justify-between text-xs font-mono text-content-secondary shrink-0">
            <span class="flex items-center gap-2 font-bold text-accent-light">
                <i class="fa-solid fa-globe text-xs"></i>
                <span>Fullscreen Interactive HTML Component</span>
            </span>
            <div class="flex items-center gap-3">
                <button type="button" id="modalHtmlNewTabBtn" class="px-2.5 py-1 rounded bg-card hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 text-content-primary border border-border-subtle text-[11px] transition-all flex items-center gap-1.5 cursor-pointer">
                    <i class="fa-solid fa-arrow-up-right-from-square text-[10px] text-accent-light"></i>
                    <span>Open in Full Browser Tab</span>
                </button>
            </div>
        </div>
        <div id="modalHtmlMount" class="flex-1 w-full h-full bg-white dark:bg-[#090a0f] relative overflow-hidden">
        </div>
    </div>`;

    const mount = container.querySelector('#modalHtmlMount');
    if (mount) {
        const isDark = document.documentElement.classList.contains('dark');
        const isFullDoc = htmlSource.includes('<!DOCTYPE') || htmlSource.includes('<html');

        let adaptedSource = htmlSource;
        if (!isDark && htmlSource.includes('background: #0f172a') && htmlSource.includes('Interactive HTML Card')) {
            adaptedSource = htmlSource
                .replace(/background:\s*#0f172a/g, 'background: rgba(99, 102, 241, 0.04)')
                .replace(/color:\s*#f8fafc/g, 'color: #0f172a')
                .replace(/border:\s*1px solid #334155/g, 'border: 1px solid rgba(99, 102, 241, 0.22); box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04)')
                .replace(/color:\s*#38bdf8/g, 'color: #4f46e5')
                .replace(/color:\s*#94a3b8/g, 'color: #64748b')
                .replace(/background:\s*#38bdf8;\s*color:\s*#0f172a/g, 'background: #6366f1; color: #ffffff; box-shadow: 0 2px 10px rgba(99, 102, 241, 0.35)');
        }

        const themeStyles = `
            *, *::before, *::after { box-sizing: border-box; }
            :root {
                --bg-canvas: #ffffff;
                --bg-surface: #f8fafc;
                --card-bg: rgba(99, 102, 241, 0.04);
                --card-border: rgba(99, 102, 241, 0.22);
                --text-primary: #0f172a;
                --text-secondary: #475569;
                --text-muted: #64748b;
                --heading-color: #4f46e5;
                --border-subtle: #e2e8f0;
                --accent: #4f46e5;
                color-scheme: light;
            }
            html.dark {
                --bg-canvas: #0c0d14;
                --bg-surface: #13141f;
                --card-bg: rgba(99, 102, 241, 0.08);
                --card-border: rgba(99, 102, 241, 0.28);
                --text-primary: #f8fafc;
                --text-secondary: #cbd5e1;
                --text-muted: #94a3b8;
                --heading-color: #818cf8;
                --border-subtle: #27273a;
                --accent: #6366f1;
                color-scheme: dark;
            }
            body {
                margin: 0;
                padding: 24px;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                color: ${isDark ? '#f8fafc' : '#0f172a'};
                background: transparent;
            }
        `;

        const docHtml = isFullDoc
            ? adaptedSource
            : `<!DOCTYPE html><html class="${isDark ? 'dark' : 'light'}" style="color-scheme: ${isDark ? 'dark' : 'light'};"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><style>${themeStyles}</style></head><body>${adaptedSource}</body></html>`;

        const iframe = document.createElement('iframe');
        iframe.className = 'w-full h-full border-0 block';
        iframe.sandbox = 'allow-scripts allow-modals allow-popups allow-forms';
        iframe.srcdoc = docHtml;
        mount.appendChild(iframe);
    }

    const newTabBtn = container.querySelector('#modalHtmlNewTabBtn');
    if (newTabBtn) {
        newTabBtn.onclick = (e) => {
            e.stopPropagation();
            const blob = new Blob([htmlSource], { type: 'text/html;charset=utf-8' });
            window.open(URL.createObjectURL(blob), '_blank');
        };
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setTimeout(() => modal.classList.remove('opacity-0'), 10);
}

// =====================================================
// Settings & Preferences Hub Modal (⌘,)
// =====================================================
export function switchSettingsTab(tabName) {
    const tabs = document.querySelectorAll('.settings-tab-btn');
    const panes = document.querySelectorAll('.settings-pane');

    tabs.forEach(btn => {
        const isActive = btn.dataset.tab === tabName;
        if (isActive) {
            btn.className = 'settings-tab-btn flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-left transition-all cursor-pointer bg-indigo-600 text-white shadow-sm';
        } else {
            btn.className = 'settings-tab-btn flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-left text-content-secondary hover:text-content-primary hover:bg-card transition-all cursor-pointer';
        }
    });

    panes.forEach(pane => {
        if (pane.id === `settingsPane${tabName.charAt(0).toUpperCase() + tabName.slice(1)}`) {
            pane.classList.remove('hidden');
        } else {
            pane.classList.add('hidden');
        }
    });
}

export function openSettingsModal(initialTab = 'appearance') {
    const overlay = document.getElementById('settingsOverlay');
    const modal = document.getElementById('settingsModal');
    if (!overlay || !modal) return;

    // Switch to initial tab
    switchSettingsTab(initialTab);

    // Sync active color grade checkmark
    const currentGrade = localStorage.getItem('devvault_color_grade') || 'cosmos';
    document.querySelectorAll('.settings-grade-btn').forEach(btn => {
        const isCurrent = btn.dataset.grade === currentGrade;
        const check = btn.querySelector('.grade-check');
        if (check) {
            if (isCurrent) check.classList.remove('hidden');
            else check.classList.add('hidden');
        }
        if (isCurrent) {
            btn.classList.add('border-indigo-500/50', 'bg-indigo-500/10');
        } else {
            btn.classList.remove('border-indigo-500/50', 'bg-indigo-500/10');
        }
    });

    // Sync folder status info
    const folderDot = document.getElementById('settingsFolderDot');
    const folderTitle = document.getElementById('settingsFolderTitle');
    const folderPath = document.getElementById('settingsFolderPath');
    if (window.fsSync && window.fsSync.isLinked()) {
        const dirName = window.fsSync.getDirectoryName();
        if (folderDot) folderDot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-400';
        if (folderTitle) folderTitle.textContent = `Linked PC Folder: ${dirName || 'Local Vault'}`;
        if (folderPath) folderPath.textContent = 'Auto-syncing changes directly with hard drive';
    } else {
        if (folderDot) folderDot.className = 'w-2.5 h-2.5 rounded-full bg-amber-400';
        if (folderTitle) folderTitle.textContent = 'Session Mode (Browser Storage)';
        if (folderPath) folderPath.textContent = 'Notes are stored safely in browser IndexedDB';
    }

    // Sync note count
    const noteCountEl = document.getElementById('settingsNoteCount');
    if (noteCountEl) {
        const count = typeof window.getNoteCount === 'function' ? window.getNoteCount() : (window.appNotes ? window.appNotes.length : 0);
        noteCountEl.textContent = count;
    }

    // Sync MS Word Typography Controls
    const savedFontFamily = localStorage.getItem('devvault_editor_font_family') || "'JetBrains Mono', 'Fira Code', monospace";
    const savedFontSize = parseInt(localStorage.getItem('devvault_editor_font_size') || '14', 10);
    const savedSyncPreview = localStorage.getItem('devvault_sync_preview_typography') !== 'false';

    const fontSelect = document.getElementById('settingsFontFamilySelect');
    if (fontSelect) fontSelect.value = savedFontFamily;

    const fontSizeInput = document.getElementById('settingsFontSizeInput');
    if (fontSizeInput) fontSizeInput.value = savedFontSize;

    const syncCheckbox = document.getElementById('settingsSyncPreviewTypography');
    if (syncCheckbox) syncCheckbox.checked = savedSyncPreview;

    const lineNumbersCheckbox = document.getElementById('settingsLineNumbers');
    if (lineNumbersCheckbox) lineNumbersCheckbox.checked = typeof window.getLineNumbers === 'function' && window.getLineNumbers();
    const liveFormatCheckbox = document.getElementById('settingsLiveFormat');
    if (liveFormatCheckbox) liveFormatCheckbox.checked = typeof window.getLiveFormat === 'function' && window.getLiveFormat();

    document.querySelectorAll('.settings-font-chip').forEach(b => {
        if (b.dataset.size === String(savedFontSize)) {
            b.classList.add('border-indigo-500/50', 'bg-indigo-500/10', 'text-accent-light', 'font-bold');
            b.classList.remove('border-border-subtle', 'bg-card', 'text-content-secondary');
        } else {
            b.classList.remove('border-indigo-500/50', 'bg-indigo-500/10', 'text-accent-light', 'font-bold');
            b.classList.add('border-border-subtle', 'bg-card', 'text-content-secondary');
        }
    });

    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    setTimeout(() => {
        overlay.classList.remove('opacity-0');
        modal.classList.remove('scale-95');
        modal.classList.add('scale-100');
    }, 10);
}

export function closeSettingsModal() {
    const overlay = document.getElementById('settingsOverlay');
    const modal = document.getElementById('settingsModal');
    if (!overlay || !modal) return;

    overlay.classList.add('opacity-0');
    modal.classList.remove('scale-100');
    modal.classList.add('scale-95');
    setTimeout(() => {
        overlay.classList.add('hidden');
        overlay.classList.remove('flex');
    }, 200);
}

export function applyEditorTypography(fontFamily, fontSize, syncPreview = true) {
    const validSize = Math.min(48, Math.max(8, parseInt(fontSize, 10) || 14));
    const validFamily = fontFamily || "'JetBrains Mono', 'Fira Code', monospace";

    document.documentElement.style.setProperty('--editor-font-family', validFamily);
    document.documentElement.style.setProperty('--editor-font-size', `${validSize}px`);

    const cmEl = document.querySelector('.cm-editor');
    if (cmEl) {
        cmEl.style.fontFamily = validFamily;
        cmEl.style.fontSize = `${validSize}px`;
    }

    if (syncPreview) {
        document.documentElement.style.setProperty('--preview-font-size', `${validSize}px`);
        const previewEl = document.getElementById('preview-container');
        if (previewEl) {
            previewEl.style.fontSize = `${validSize}px`;
        }
    }

    localStorage.setItem('devvault_editor_font_family', validFamily);
    localStorage.setItem('devvault_editor_font_size', String(validSize));
    localStorage.setItem('devvault_sync_preview_typography', String(syncPreview));

    const fontSelect = document.getElementById('settingsFontFamilySelect');
    if (fontSelect && fontSelect.value !== validFamily) fontSelect.value = validFamily;

    const sizeInput = document.getElementById('settingsFontSizeInput');
    if (sizeInput && parseInt(sizeInput.value, 10) !== validSize) sizeInput.value = validSize;

    const syncCheck = document.getElementById('settingsSyncPreviewTypography');
    if (syncCheck) syncCheck.checked = syncPreview;

    document.querySelectorAll('.settings-font-chip').forEach(b => {
        if (b.dataset.size === String(validSize)) {
            b.classList.add('border-indigo-500/50', 'bg-indigo-500/10', 'text-accent-light', 'font-bold');
            b.classList.remove('border-border-subtle', 'bg-card', 'text-content-secondary');
        } else {
            b.classList.remove('border-indigo-500/50', 'bg-indigo-500/10', 'text-accent-light', 'font-bold');
            b.classList.add('border-border-subtle', 'bg-card', 'text-content-secondary');
        }
    });
}
window.applyEditorTypography = applyEditorTypography;

export function initSettingsModal() {
    const overlay = document.getElementById('settingsOverlay');
    const closeBtn = document.getElementById('settingsCloseBtn');
    if (closeBtn) closeBtn.onclick = closeSettingsModal;
    if (overlay) {
        overlay.onclick = (e) => {
            if (e.target === overlay) closeSettingsModal();
        };
    }

    // Tab buttons
    document.querySelectorAll('.settings-tab-btn').forEach(btn => {
        btn.onclick = () => {
            const tab = btn.dataset.tab;
            if (tab) switchSettingsTab(tab);
        };
    });

    // MS Word Typography Event Wiring
    const fontSelect = document.getElementById('settingsFontFamilySelect');
    const sizeInput = document.getElementById('settingsFontSizeInput');
    const sizeDecBtn = document.getElementById('settingsFontSizeDec');
    const sizeIncBtn = document.getElementById('settingsFontSizeInc');
    const syncCheck = document.getElementById('settingsSyncPreviewTypography');

    const lineNumbersCheck = document.getElementById('settingsLineNumbers');
    if (lineNumbersCheck) {
        lineNumbersCheck.onchange = () => {
            if (typeof window.setLineNumbers === 'function') window.setLineNumbers(lineNumbersCheck.checked);
        };
    }

    const liveFormatCheck = document.getElementById('settingsLiveFormat');
    if (liveFormatCheck) {
        liveFormatCheck.onchange = () => {
            if (typeof window.setLiveFormat === 'function') window.setLiveFormat(liveFormatCheck.checked);
        };
    }

    const triggerTypographyUpdate = (newSize) => {
        const fam = fontSelect ? fontSelect.value : "'JetBrains Mono', 'Fira Code', monospace";
        const sz = newSize !== undefined ? newSize : (sizeInput ? parseInt(sizeInput.value, 10) || 14 : 14);
        const sync = syncCheck ? syncCheck.checked : true;
        applyEditorTypography(fam, sz, sync);
    };

    if (fontSelect) {
        fontSelect.onchange = () => triggerTypographyUpdate();
    }

    if (sizeInput) {
        sizeInput.oninput = () => {
            const val = parseInt(sizeInput.value, 10);
            if (!isNaN(val) && val >= 8 && val <= 48) {
                triggerTypographyUpdate(val);
            }
        };
        sizeInput.onchange = () => {
            const val = parseInt(sizeInput.value, 10);
            triggerTypographyUpdate(val);
        };
    }

    if (sizeDecBtn) {
        sizeDecBtn.onclick = (e) => {
            e.preventDefault();
            const cur = sizeInput ? parseInt(sizeInput.value, 10) || 14 : 14;
            triggerTypographyUpdate(Math.max(8, cur - 1));
        };
    }

    if (sizeIncBtn) {
        sizeIncBtn.onclick = (e) => {
            e.preventDefault();
            const cur = sizeInput ? parseInt(sizeInput.value, 10) || 14 : 14;
            triggerTypographyUpdate(Math.min(48, cur + 1));
        };
    }

    if (syncCheck) {
        syncCheck.onchange = () => triggerTypographyUpdate();
    }

    // Quick size chips
    document.querySelectorAll('.settings-font-chip').forEach(btn => {
        btn.onclick = () => {
            const sz = parseInt(btn.dataset.size, 10) || 14;
            triggerTypographyUpdate(sz);
        };
    });
}
