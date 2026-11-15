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
