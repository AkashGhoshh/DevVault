// DevVault — Focus mode: hide the chrome, keep only the writing column

import { showToast } from './toast.js?v=4.24';
import { isModalOpen } from './shortcuts.js?v=4.24';
import { focusEditor } from './editor.js?v=4.24';

let active = false;
let prevMode = 'edit';
let exitBtn = null;
let userChangedMode = false;

// The user picked a view while focus mode was on (palette, New Note...): that choice wins on exit
export function noteViewModeChanged() {
    if (active) userChangedMode = true;
}

function addExitButton() {
    if (exitBtn) return;
    exitBtn = document.createElement('button');
    exitBtn.id = 'focusExitBtn';
    exitBtn.type = 'button';
    exitBtn.setAttribute('aria-label', 'Exit focus mode');
    exitBtn.title = 'Exit focus mode (Esc)';
    exitBtn.className = 'h-9 px-3 rounded-lg bg-overlay border border-border-subtle text-content-secondary hover:text-content-primary text-xs flex items-center gap-2 cursor-pointer shadow-lg';
    exitBtn.innerHTML = '<i class="fa-solid fa-compress text-[11px]"></i><span>Exit focus</span>';
    exitBtn.addEventListener('click', () => exitFocusMode());
    document.body.appendChild(exitBtn);
}

export function isFocusMode() {
    return active;
}

function hidden(id) {
    const e = document.getElementById(id);
    return !e || e.classList.contains('hidden');
}

// Window capture phase: runs before the palette / find bar / menus see the key, so we can tell
// whether Esc is meant for one of them (they stay in charge) or for leaving focus mode.
function onKey(e) {
    if (!active || e.key !== 'Escape') return;
    if (isModalOpen()) return;
    if (!hidden('moreMenu') || !hidden('editorFindReplaceBar') || !hidden('slashMenuPopover')) return;
    e.preventDefault();
    e.stopPropagation();
    exitFocusMode();
}

export function enterFocusMode() {
    if (active) return;
    active = true;
    userChangedMode = false;
    prevMode = (typeof window.getLayoutMode === 'function' && window.getLayoutMode()) || 'edit';
    document.body.classList.add('focus-mode');
    if (typeof window.toggleAppMode === 'function') window.toggleAppMode('edit', { persist: false });
    window.addEventListener('keydown', onKey, true);
    addExitButton();
    focusEditor();
    showToast({ message: 'Press Esc to exit focus mode', type: 'info', duration: 3500 });
}

export function exitFocusMode() {
    if (!active) return;
    active = false;
    document.body.classList.remove('focus-mode');
    window.removeEventListener('keydown', onKey, true);
    if (exitBtn) { exitBtn.remove(); exitBtn = null; }
    if (!userChangedMode && typeof window.toggleAppMode === 'function') window.toggleAppMode(prevMode, { persist: false });
    focusEditor();
}

export function toggleFocusMode() {
    active ? exitFocusMode() : enterFocusMode();
}
