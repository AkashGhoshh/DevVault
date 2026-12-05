// DevVault — Keyboard shortcut registry, dispatcher and cheatsheet (Ctrl/Cmd+/ or ?)
//
// One list drives everything: the key handling, the cheatsheet modal and Settings > Shortcuts.
// Items with an `id` registered through initShortcuts({ actions }) are dispatched here;
// items without one are documented only (CodeMirror built-ins or handlers that live elsewhere).

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');

/** scope: 'editor' = only while the editor (or nothing) has focus; 'global' = anywhere */
export const SHORTCUT_GROUPS = [
    {
        group: 'Navigate',
        items: [
            { id: 'palette', keys: 'Mod+K', desc: 'Search notes and commands', scope: 'global', doc: true },
            { id: 'switcher', keys: 'Mod+P', desc: 'Go to note (quick switcher)', scope: 'global', doc: true },
            { id: 'commands', keys: 'Mod+Shift+P', desc: 'Command palette (commands only)', scope: 'global', doc: true },
            { id: 'focus-search', keys: 'Mod+Shift+F', desc: 'Focus the sidebar search', scope: 'global' },
            { id: 'toggle-sidebar', keys: 'Mod+\\', desc: 'Show or hide the sidebar', scope: 'global' },
            { id: 'cheatsheet', keys: 'Mod+/', desc: 'Show keyboard shortcuts', scope: 'global' },
            { id: 'cheatsheet-q', keys: '?', desc: 'Show keyboard shortcuts (outside the editor)', scope: 'global', hidden: true }
        ]
    },
    {
        group: 'Notes',
        items: [
            { keys: 'Alt+N', desc: 'New note', doc: true },
            { keys: 'Mod+S', desc: 'Save and sync to the linked folder', doc: true },
            { keys: 'Mod+Shift+D', desc: 'Delete note (moves to Trash)', doc: true },
            { keys: 'Mod+,', desc: 'Open settings', doc: true },
            { id: 'toggle-theme', keys: 'Mod+Shift+L', desc: 'Toggle dark / light theme', scope: 'global' }
        ]
    },
    {
        group: 'Format text',
        items: [
            { id: 'bold', keys: 'Mod+B', desc: 'Bold', scope: 'editor', format: 'bold' },
            { id: 'italic', keys: 'Mod+I', desc: 'Italic', scope: 'editor', format: 'italic' },
            { id: 'underline', keys: 'Mod+U', desc: 'Underline', scope: 'editor', format: 'underline' },
            { id: 'strike', keys: 'Mod+Shift+X', desc: 'Strikethrough', scope: 'editor', format: 'strike' },
            { id: 'highlight', keys: 'Mod+Shift+H', desc: 'Highlight', scope: 'editor', format: 'highlight' },
            { id: 'code', keys: 'Mod+E', desc: 'Inline code', scope: 'editor', format: 'code' },
            { id: 'codeblock', keys: 'Mod+Alt+C', desc: 'Code block', scope: 'editor', format: 'codeblock' },
            { id: 'link', keys: 'Mod+Alt+K', desc: 'Insert link', scope: 'editor', format: 'link' },
            { id: 'quote', keys: 'Mod+Shift+.', desc: 'Quote', scope: 'editor', format: 'quote' },
            { id: 'task', keys: 'Mod+Shift+9', desc: 'Task list item', scope: 'editor', format: 'task' },
            { id: 'h1', keys: 'Mod+Alt+1', desc: 'Heading 1', scope: 'editor', format: 'h1' },
            { id: 'h2', keys: 'Mod+Alt+2', desc: 'Heading 2', scope: 'editor', format: 'h2' },
            { id: 'h3', keys: 'Mod+Alt+3', desc: 'Heading 3', scope: 'editor', format: 'h3' },
            { id: 'h4', keys: 'Mod+Alt+4', desc: 'Heading 4', scope: 'editor', format: 'h4' },
            { id: 'h5', keys: 'Mod+Alt+5', desc: 'Heading 5', scope: 'editor', format: 'h5' },
            { id: 'h6', keys: 'Mod+Alt+6', desc: 'Heading 6', scope: 'editor', format: 'h6' },
            { id: 'p', keys: 'Mod+Alt+0', desc: 'Normal paragraph', scope: 'editor', format: 'p' },
            { keys: '/', desc: 'Insert a block (slash menu)', doc: true }
        ]
    },
    {
        group: 'Edit lines',
        items: [
            { keys: 'Alt+↑ / Alt+↓', desc: 'Move line up / down', doc: true },
            { keys: 'Shift+Alt+↑ / Shift+Alt+↓', desc: 'Duplicate line up / down', doc: true },
            { keys: 'Mod+Shift+K', desc: 'Delete line', doc: true },
            { keys: 'Mod+] / Mod+[', desc: 'Indent / outdent', doc: true },
            { keys: 'Mod+Z / Mod+Shift+Z', desc: 'Undo / redo', doc: true },
            { keys: 'Mod+F', desc: 'Find in note', doc: true },
            { keys: 'Mod+H', desc: 'Find and replace', doc: true }
        ]
    },
    {
        group: 'General',
        items: [
            { id: 'focus-mode', keys: 'Mod+Shift+Enter', desc: 'Focus mode (hide everything but the text)', scope: 'global' },
            { keys: 'Esc', desc: 'Close palette, dialog or popover, or leave focus mode', doc: true }
        ]
    }
];

// ---------------------------------------------------------------------------
// Display
// ---------------------------------------------------------------------------

const MAC_GLYPH = { Mod: '⌘', Shift: '⇧', Alt: '⌥', Ctrl: '⌃' };

/** 'Mod+Shift+X' -> ['Ctrl','Shift','X'] (or ['⌘','⇧','X'] on macOS). Handles "a / b" alternatives upstream. */
export function keyParts(spec) {
    return spec.split('+').map((t) => {
        if (t === 'Mod') return isMac ? MAC_GLYPH.Mod : 'Ctrl';
        if (isMac && MAC_GLYPH[t]) return MAC_GLYPH[t];
        return t;
    });
}

export function formatKeys(spec) {
    const parts = keyParts(spec);
    return isMac ? parts.join('') : parts.join('+');
}

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

const CODE_BY_TOKEN = { '.': 'Period', ',': 'Comma', '/': 'Slash', '\\': 'Backslash', '[': 'BracketLeft', ']': 'BracketRight', ';': 'Semicolon' };

function codeFor(token) {
    if (CODE_BY_TOKEN[token]) return CODE_BY_TOKEN[token];
    if (/^[0-9]$/.test(token)) return `Digit${token}`;
    if (/^[a-zA-Z]$/.test(token)) return `Key${token.toUpperCase()}`;
    return token;
}

export function eventMatches(e, spec) {
    const tokens = spec.split('+');
    const key = tokens[tokens.length - 1];
    const wantMod = tokens.includes('Mod');
    const wantShift = tokens.includes('Shift');
    const wantAlt = tokens.includes('Alt');
    // AltGr (Windows/Linux) reports Ctrl+Alt: it is typing a character, not a shortcut
    if (e.getModifierState && e.getModifierState('AltGraph')) return false;
    const hasMod = e.ctrlKey || e.metaKey;
    if (wantMod !== hasMod || wantShift !== e.shiftKey || wantAlt !== e.altKey) return false;
    if (e.code === codeFor(key)) return true;
    // Non-QWERTY layouts: fall back to the produced character (not reliable once Alt is held)
    return !wantAlt && typeof e.key === 'string' && e.key.length === 1 && e.key.toLowerCase() === key.toLowerCase();
}

function inEditor(el) {
    return !!(el && el.closest && el.closest('.cm-editor'));
}

function isTypingTarget(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable || inEditor(el);
}

const MODAL_IDS = ['customDialogOverlay', 'settingsOverlay', 'createItemOverlay', 'exitGuardModal', 'exportPreviewModal', 'insertImageModal', 'insertLinkModal', 'diagramModal'];

export function isModalOpen() {
    const visible = (id) => { const x = document.getElementById(id); return x && !x.classList.contains('hidden'); };
    return MODAL_IDS.some(visible) || !!document.getElementById('trashOverlay') || !!document.getElementById('paletteOverlay') || !!document.getElementById('cheatsheetOverlay');
}

// ---------------------------------------------------------------------------
// Dispatcher
// ---------------------------------------------------------------------------

let registered = [];

export function initShortcuts({ actions = {}, formatter = null } = {}) {
    registered = [];
    for (const g of SHORTCUT_GROUPS) {
        for (const item of g.items) {
            if (!item.id) continue;
            let run = actions[item.id];
            if (!run && item.format && formatter) run = () => formatter(item.format);
            if (!run) continue;
            registered.push({ item, run });
        }
    }

    document.addEventListener('keydown', (e) => {
        if (e.isComposing || e.repeat) return;
        if (isModalOpen()) return;
        const target = document.activeElement;
        for (const { item, run } of registered) {
            if (!eventMatches(e, item.keys === '?' ? 'Shift+/' : item.keys)) continue;
            if (item.scope === 'editor' && !(inEditor(target) || !target || target === document.body)) continue;
            if (item.keys === '?' && isTypingTarget(target)) continue;
            e.preventDefault();
            run(e);
            return;
        }
    });

    renderSettingsPane();
}

// ---------------------------------------------------------------------------
// Rendering (cheatsheet + Settings pane)
// ---------------------------------------------------------------------------

function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
}

function keyChips(keys) {
    const wrap = el('span', 'flex items-center gap-1 shrink-0 flex-wrap justify-end');
    keys.split(' / ').forEach((alt, ai) => {
        if (ai > 0) wrap.appendChild(el('span', 'text-[10px] text-content-muted px-0.5', 'or'));
        const group = el('span', 'flex items-center gap-0.5');
        for (const part of keyParts(alt)) {
            group.appendChild(el('kbd', 'min-w-[1.4rem] text-center px-1.5 py-0.5 rounded-md bg-card border border-border-subtle font-mono text-[10px] text-content-secondary shadow-sm', part));
        }
        wrap.appendChild(group);
    });
    return wrap;
}

function groupBlock(g, filter) {
    const f = (filter || '').trim().toLowerCase();
    const items = g.items.filter((i) => !i.hidden && (!f || i.desc.toLowerCase().includes(f) || formatKeys(i.keys).toLowerCase().includes(f) || g.group.toLowerCase().includes(f)));
    if (items.length === 0) return null;
    const block = el('section', 'mb-4 break-inside-avoid');
    block.appendChild(el('h3', 'text-[10px] font-semibold uppercase tracking-wider text-content-muted mb-1.5', g.group));
    const ul = el('ul', 'flex flex-col');
    for (const item of items) {
        const li = el('li', 'shortcut-row flex items-center justify-between gap-3 py-1.5 border-b border-border-subtle last:border-0');
        li.appendChild(el('span', 'text-xs text-content-primary', item.desc));
        li.appendChild(keyChips(item.keys));
        ul.appendChild(li);
    }
    block.appendChild(ul);
    return block;
}

function fillGroups(container, filter) {
    container.replaceChildren();
    let shown = 0;
    for (const g of SHORTCUT_GROUPS) {
        const b = groupBlock(g, filter);
        if (b) { container.appendChild(b); shown++; }
    }
    if (!shown) container.appendChild(el('p', 'text-xs text-content-muted text-center py-8 w-full', 'No shortcuts match your search.'));
    return shown;
}

function renderSettingsPane() {
    const host = document.getElementById('settingsShortcutList');
    if (!host) return;
    fillGroups(host, '');
    const btn = document.getElementById('settingsOpenCheatsheetBtn');
    if (btn && !btn.dataset.bound) {
        btn.dataset.bound = '1';
        btn.addEventListener('click', () => {
            const close = document.getElementById('settingsCloseBtn');
            if (close) close.click();
            setTimeout(openCheatsheet, 250);
        });
    }
}

// ---------------------------------------------------------------------------
// Cheatsheet modal
// ---------------------------------------------------------------------------

let overlay = null;
let lastFocused = null;

export function isCheatsheetOpen() {
    return !!overlay;
}

export function openCheatsheet() {
    if (overlay) { closeCheatsheet(); return; }
    if (isModalOpen()) return;
    lastFocused = document.activeElement;

    overlay = el('div', 'fixed inset-0 z-[190] bg-black/65 backdrop-blur-md flex items-center justify-center p-4 opacity-0 transition-opacity duration-150');
    overlay.id = 'cheatsheetOverlay';
    overlay.innerHTML = `
        <div id="cheatsheetPanel" role="dialog" aria-modal="true" aria-labelledby="cheatsheetTitle" class="w-full max-w-3xl max-h-[85vh] flex flex-col bg-overlay border border-border rounded-2xl shadow-2xl scale-[0.98] transition-transform duration-150">
            <div class="flex items-center gap-3 px-5 pt-4 pb-3 border-b border-border-subtle">
                <div class="w-8 h-8 rounded-lg bg-card border border-border-subtle flex items-center justify-center text-content-secondary"><i class="fa-regular fa-keyboard text-sm"></i></div>
                <div class="flex-1 min-w-0">
                    <h2 id="cheatsheetTitle" class="text-sm font-bold text-content-primary">Keyboard shortcuts</h2>
                    <p class="text-[11px] text-content-muted">${isMac ? '⌘ is Command' : 'Ctrl is Control'} · press <span class="font-mono">${formatKeys('Mod+/')}</span> any time to open this</p>
                </div>
                <button id="cheatsheetCloseBtn" type="button" aria-label="Close keyboard shortcuts" class="w-7 h-7 rounded-lg text-content-muted hover:text-content-primary hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"><i class="fa-solid fa-xmark text-xs"></i></button>
            </div>
            <div class="px-5 pt-3">
                <input id="cheatsheetFilter" type="text" autocomplete="off" spellcheck="false" aria-label="Filter shortcuts" placeholder="Filter shortcuts…"
                    class="w-full bg-card border border-border-subtle rounded-lg px-3 py-1.5 text-xs text-content-primary placeholder-content-placeholder outline-none focus:border-indigo-500/60 transition-all">
            </div>
            <div id="cheatsheetBody" class="flex-1 overflow-y-auto custom-scrollbar px-5 py-4 sm:columns-2 sm:gap-8"></div>
        </div>`;
    document.body.appendChild(overlay);
    const body = overlay.querySelector('#cheatsheetBody');
    const filter = overlay.querySelector('#cheatsheetFilter');
    fillGroups(body, '');
    filter.addEventListener('input', () => fillGroups(body, filter.value));
    overlay.querySelector('#cheatsheetCloseBtn').addEventListener('click', closeCheatsheet);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) closeCheatsheet(); });
    document.addEventListener('keydown', onKeydown, true);
    requestAnimationFrame(() => {
        if (!overlay) return;
        overlay.classList.remove('opacity-0');
        overlay.querySelector('#cheatsheetPanel').classList.remove('scale-[0.98]');
    });
    filter.focus();
}

export function closeCheatsheet() {
    if (!overlay) return;
    const o = overlay;
    overlay = null;
    o.removeAttribute('id'); // no longer counts as an open modal while it fades out
    document.removeEventListener('keydown', onKeydown, true);
    o.classList.add('opacity-0');
    setTimeout(() => o.remove(), 150);
    if (lastFocused && document.contains(lastFocused)) {
        try { lastFocused.focus(); } catch (e) { /* not focusable any more */ }
    }
}

function onKeydown(e) {
    if (!overlay) return;
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === 'Escape' || (mod && !e.altKey && !e.shiftKey && e.code === 'Slash')) {
        e.preventDefault(); e.stopPropagation();
        closeCheatsheet();
        return;
    }
    if (e.key === 'Tab') {
        const f = [...overlay.querySelectorAll('input, button')];
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        else if (!overlay.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
        return;
    }
    // Keep app shortcuts from firing behind the modal
    if (mod || e.altKey) e.stopPropagation();
}
