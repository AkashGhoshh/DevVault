// DevVault — Command palette & quick switcher
//   Ctrl/Cmd+K          notes + commands
//   Ctrl/Cmd+P          notes only (quick switcher)
//   Ctrl/Cmd+Shift+P    commands only   (typing ">" at the start also switches to commands)

const MAX_RESULTS = 50;
const MAX_CONTENT_SCAN = 200000;

// ---------------------------------------------------------------------------
// Fuzzy matching
// ---------------------------------------------------------------------------

function isBoundary(text, i) {
    if (i === 0) return true;
    const p = text[i - 1];
    return p === ' ' || p === '-' || p === '_' || p === '/' || p === '.' || p === ':' || p === '#' || p === '>';
}

/**
 * Score `query` against `text`. Returns null when it does not match, otherwise
 * { score, indices } where indices are the matched character positions in `text`.
 * Exact substrings beat scattered subsequences; word starts and prefixes get a bonus.
 */
export function fuzzyMatch(query, text) {
    if (!query) return { score: 0, indices: [] };
    if (!text) return null;
    const q = query.toLowerCase();
    const t = text.toLowerCase();

    const at = t.indexOf(q);
    if (at !== -1) {
        let score = 1000 - Math.min(at, 200);
        if (at === 0) score += 200;
        else if (isBoundary(t, at)) score += 80;
        if (t.length === q.length) score += 100;
        score -= Math.min(t.length - q.length, 100) * 0.2;
        const indices = [];
        for (let i = 0; i < q.length; i++) indices.push(at + i);
        return { score, indices, exact: true };
    }

    // Subsequence match (greedy, preferring boundaries / consecutive runs)
    const indices = [];
    let ti = 0;
    let score = 0;
    let prev = -2;
    for (let qi = 0; qi < q.length; qi++) {
        const ch = q[qi];
        let found = -1;
        // prefer a word-boundary hit within the next few chars, otherwise first occurrence
        for (let j = ti; j < t.length; j++) {
            if (t[j] !== ch) continue;
            if (found === -1) found = j;
            if (j === prev + 1 || isBoundary(t, j)) { found = j; break; }
            if (j - found > 12) break;
        }
        if (found === -1) return null;
        indices.push(found);
        score += 10;
        if (found === prev + 1) score += 15;
        if (isBoundary(t, found)) score += 10;
        score -= Math.min(found - (prev + 1), 20) * 0.5;
        prev = found;
        ti = found + 1;
    }
    return { score, indices, exact: false };
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

let ctx = null;
let overlay = null;
let inputEl = null;
let listEl = null;
let statusEl = null;
let results = [];       // flat selectable items
let selected = 0;
let lastFocused = null;
let mode = 'all';       // 'all' | 'notes' | 'commands'
const contentCache = new Map(); // note id -> { key, lower }

function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
}

function lowerContent(note) {
    const raw = note.content || '';
    const key = `${raw.length}:${note.updatedAt || 0}`;
    const cached = contentCache.get(note.id);
    if (cached && cached.key === key) return cached.lower;
    const lower = raw.length > MAX_CONTENT_SCAN ? raw.slice(0, MAX_CONTENT_SCAN).toLowerCase() : raw.toLowerCase();
    contentCache.set(note.id, { key, lower });
    return lower;
}

function folderLabel(note) {
    return note.folder && note.folder !== 'General' && note.folder !== 'Standalone' ? note.folder : 'Vault';
}

function snippetAround(note, lowerText, q) {
    const i = lowerText.indexOf(q);
    if (i === -1) return null;
    const raw = note.content || '';
    const start = Math.max(0, i - 24);
    const text = raw.slice(start, i + q.length + 48).replace(/\s+/g, ' ');
    const hitStart = Math.min(i - start, text.length);
    return { text: (start > 0 ? '…' : '') + text, hit: [hitStart + (start > 0 ? 1 : 0), q.length] };
}

// ---------------------------------------------------------------------------
// Result computation
// ---------------------------------------------------------------------------

function noteItems(q) {
    const notes = ctx.getNotes() || [];
    const currentId = String(ctx.getCurrentId() || '');
    const recent = ctx.getRecentIds() || [];
    const rank = new Map(recent.map((id, i) => [String(id), i]));
    const items = [];

    if (!q) {
        const sorted = notes.slice().sort((a, b) => {
            const ra = rank.has(String(a.id)) ? rank.get(String(a.id)) : 1e6;
            const rb = rank.has(String(b.id)) ? rank.get(String(b.id)) : 1e6;
            if (ra !== rb) return ra - rb;
            return (b.updatedAt || 0) - (a.updatedAt || 0);
        });
        for (const n of sorted) {
            if (String(n.id) === currentId) continue; // you are already here
            items.push({ type: 'note', id: n.id, title: n.title || 'Untitled Note', subtitle: folderLabel(n), recent: rank.has(String(n.id)) });
        }
        return items;
    }

    for (const n of notes) {
        const title = n.title || 'Untitled Note';
        const tm = fuzzyMatch(q, title);
        const fm = fuzzyMatch(q, n.folder || '');
        const tags = (n.tags || '').replace(/,/g, ' ');
        const gm = tags ? fuzzyMatch(q, tags) : null;
        let score = -Infinity;
        let titleIdx = null;
        let snippet = null;
        if (tm) { score = tm.score * 3; titleIdx = tm.indices; }
        // Folder and tags only count when they contain the text (scattered letters there are just noise)
        if (fm && fm.exact) score = Math.max(score, fm.score * 0.6);
        if (gm && gm.exact) score = Math.max(score, gm.score * 0.8);
        if (q.length >= 2) {
            const lower = lowerContent(n);
            const ql = q.toLowerCase();
            const s = snippetAround(n, lower, ql);
            if (s) {
                snippet = s;
                score = Math.max(score, 150);
            }
        }
        if (score === -Infinity) continue;
        // recently used notes win ties
        const r = rank.has(String(n.id)) ? rank.get(String(n.id)) : 100;
        score += Math.max(0, 20 - r);
        items.push({
            type: 'note', id: n.id, title, titleIdx, snippet, score,
            subtitle: folderLabel(n) + (String(n.id) === currentId ? ' · current' : '')
        });
    }
    items.sort((a, b) => b.score - a.score);
    return items;
}

function commandItems(q, strict = false) {
    const cmds = (ctx.getCommands() || []).filter(c => !c.when || c.when());
    const items = [];
    for (const c of cmds) {
        if (!q) { items.push({ type: 'command', cmd: c, title: c.title, subtitle: c.subtitle || '', icon: c.icon, shortcut: c.shortcut, score: 0 }); continue; }
        // Mixed view (strict): commands must contain the text; scattered-letter matching is for the explicit ">" mode
        const tmRaw = fuzzyMatch(q, c.title);
        const tm = tmRaw && (!strict || tmRaw.exact) ? tmRaw : null;
        let score = tm ? tm.score * 2 : -Infinity;
        if (c.keywords) {
            const km = fuzzyMatch(q, c.keywords.join(' '));
            if (km && km.exact) score = Math.max(score, km.score * 0.7);
        }
        if (score === -Infinity) continue;
        items.push({ type: 'command', cmd: c, title: c.title, titleIdx: tm ? tm.indices : null, subtitle: c.subtitle || '', icon: c.icon, shortcut: c.shortcut, score });
    }
    if (q) items.sort((a, b) => b.score - a.score);
    return items;
}

function compute() {
    let raw = inputEl.value;
    let effMode = mode;
    if (raw.startsWith('>')) { effMode = 'commands'; raw = raw.slice(1); }
    const q = raw.trim();
    const sections = [];

    if (effMode === 'commands') {
        const c = commandItems(q).slice(0, MAX_RESULTS);
        if (c.length) sections.push({ label: q ? 'Commands' : 'All commands', items: c });
    } else if (effMode === 'notes') {
        const n = noteItems(q).slice(0, MAX_RESULTS);
        if (n.length) sections.push({ label: q ? 'Notes' : 'Recent notes', items: n });
        addCreate(sections, q);
    } else {
        const n = noteItems(q);
        if (!q) {
            const recents = n.filter(i => i.recent).slice(0, 6);
            const rest = recents.length ? recents : n.slice(0, 6);
            if (rest.length) sections.push({ label: 'Recent notes', items: rest });
            const c = commandItems('').slice(0, 12);
            if (c.length) sections.push({ label: 'Commands', items: c });
        } else {
            const nn = n.slice(0, 8);
            const cc = commandItems(q, true).slice(0, 6);
            if (nn.length) sections.push({ label: 'Notes', items: nn });
            if (cc.length) sections.push({ label: 'Commands', items: cc });
        }
        addCreate(sections, q);
    }
    return { sections, q, effMode };
}

function addCreate(sections, q) {
    if (!q || !ctx.createNote) return;
    const exact = (ctx.getNotes() || []).some(n => (n.title || '').trim().toLowerCase() === q.toLowerCase());
    if (exact) return;
    sections.push({ label: 'Create', items: [{ type: 'create', title: `Create note “${q.length > 60 ? q.slice(0, 60) + '…' : q}”`, subtitle: 'New note with this title', icon: 'fa-plus', query: q }] });
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function highlight(target, text, indices) {
    if (!indices || indices.length === 0) { target.textContent = text; return; }
    const set = new Set(indices);
    let run = '';
    let inHit = false;
    const flush = () => {
        if (!run) return;
        if (inHit) target.appendChild(el('span', 'pal-hit text-accent-light font-semibold', run));
        else target.appendChild(document.createTextNode(run));
        run = '';
    };
    for (let i = 0; i < text.length; i++) {
        const hit = set.has(i);
        if (hit !== inHit) { flush(); inHit = hit; }
        run += text[i];
    }
    flush();
}

function render() {
    const { sections, q, effMode } = compute();
    listEl.replaceChildren();
    results = [];
    let n = 0;

    for (const s of sections) {
        const head = el('li', 'px-3 pt-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-content-muted select-none', s.label);
        head.setAttribute('role', 'presentation');
        listEl.appendChild(head);
        for (const item of s.items) {
            const idx = n++;
            item.index = idx;
            results.push(item);
            listEl.appendChild(rowFor(item, idx));
        }
    }

    // Nothing matched but the "Create note" offer is shown: say so, so the offer isn't mistaken for a match
    if (effMode !== 'commands' && q && results.length > 0 && results.every(r => r.type === 'create')) {
        const none = el('li', 'px-4 pt-4 pb-1 text-center text-xs text-content-muted select-none', `No notes match “${q.length > 40 ? q.slice(0, 40) + '…' : q}”`);
        none.setAttribute('role', 'presentation');
        listEl.insertBefore(none, listEl.firstChild);
    }

    if (results.length === 0) {
        const empty = el('li', 'px-4 py-8 text-center text-xs text-content-muted select-none', effMode === 'commands' ? 'No matching commands' : 'No matching notes');
        empty.setAttribute('role', 'presentation');
        listEl.appendChild(empty);
    }

    selected = 0;
    updateSelection(false);
    statusEl.textContent = results.length === 0 ? 'No results' : `${results.length} result${results.length === 1 ? '' : 's'}`;
    const hint = overlay.querySelector('#paletteModeHint');
    if (hint) hint.textContent = effMode === 'commands' ? 'Commands' : effMode === 'notes' ? 'Go to note' : 'Notes & commands';
}

function rowFor(item, idx) {
    const li = el('li', 'pal-row mx-1.5 px-2.5 py-2 rounded-lg flex items-center gap-3 cursor-pointer text-content-primary');
    li.id = `pal-opt-${idx}`;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', 'false');
    li.dataset.index = String(idx);

    const iconCls = item.type === 'note' ? 'fa-regular fa-file-lines' : `fa-solid ${item.icon || 'fa-terminal'}`;
    const icon = el('span', 'w-5 shrink-0 text-center text-content-muted');
    icon.appendChild(el('i', `${iconCls} text-xs`));
    li.appendChild(icon);

    const body = el('div', 'flex-1 min-w-0');
    const title = el('div', 'pal-title text-xs truncate');
    highlight(title, item.title, item.titleIdx);
    body.appendChild(title);
    if (item.snippet) {
        const sn = el('div', 'text-[10px] text-content-muted truncate font-mono mt-0.5');
        const [hs, hl] = item.snippet.hit;
        sn.appendChild(document.createTextNode(item.snippet.text.slice(0, hs)));
        sn.appendChild(el('span', 'pal-hit text-accent-light font-semibold', item.snippet.text.slice(hs, hs + hl)));
        sn.appendChild(document.createTextNode(item.snippet.text.slice(hs + hl)));
        body.appendChild(sn);
    }
    li.appendChild(body);

    if (item.subtitle) li.appendChild(el('span', 'shrink-0 text-[10px] text-content-muted max-w-[8rem] truncate', item.subtitle));
    if (item.shortcut) {
        const kbd = el('kbd', 'shrink-0 text-[10px] font-mono text-content-muted px-1.5 py-0.5 rounded border border-border-subtle bg-card', item.shortcut);
        li.appendChild(kbd);
    }

    li.addEventListener('mousemove', () => { if (selected !== idx) { selected = idx; updateSelection(false); } });
    li.addEventListener('click', () => activate(idx));
    return li;
}

function updateSelection(scroll = true) {
    const rows = listEl.querySelectorAll('.pal-row');
    rows.forEach((r) => {
        const on = Number(r.dataset.index) === selected;
        r.setAttribute('aria-selected', on ? 'true' : 'false');
        r.classList.toggle('bg-accent-subtle', on);
        r.classList.toggle('pal-selected', on);
        if (on && scroll) r.scrollIntoView({ block: 'nearest' });
    });
    if (results.length) inputEl.setAttribute('aria-activedescendant', `pal-opt-${selected}`);
    else inputEl.removeAttribute('aria-activedescendant');
}

// ---------------------------------------------------------------------------
// Open / close / activate
// ---------------------------------------------------------------------------

function blockedByOtherModal() {
    const visible = (id) => { const e = document.getElementById(id); return e && !e.classList.contains('hidden'); };
    return ['customDialogOverlay', 'settingsOverlay', 'createItemOverlay', 'exitGuardModal', 'exportPreviewModal', 'insertImageModal', 'insertLinkModal', 'diagramModal'].some(visible)
        || !!document.getElementById('trashOverlay') || !!document.getElementById('cheatsheetOverlay');
}

export function isPaletteOpen() {
    return !!overlay;
}

export function openPalette(openMode = 'all') {
    if (!ctx) return;
    if (overlay) { closePalette(); return; }
    if (blockedByOtherModal()) return;

    mode = openMode;
    lastFocused = document.activeElement;

    overlay = el('div', 'fixed inset-0 z-[220] bg-black/60 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4 opacity-0 transition-opacity duration-150');
    overlay.id = 'paletteOverlay';
    overlay.innerHTML = `
        <div id="palettePanel" role="dialog" aria-modal="true" aria-label="Command palette" class="w-full max-w-xl bg-overlay border border-border rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[70vh] scale-[0.98] transition-transform duration-150">
            <div class="flex items-center gap-2.5 px-4 py-3 border-b border-border-subtle">
                <i class="fa-solid fa-magnifying-glass text-xs text-content-muted"></i>
                <input id="paletteInput" type="text" autocomplete="off" autocapitalize="off" spellcheck="false"
                    role="combobox" aria-expanded="true" aria-controls="paletteList" aria-autocomplete="list"
                    placeholder="Search notes, or type &gt; for commands…"
                    class="flex-1 bg-transparent outline-none text-sm text-content-primary placeholder-content-placeholder">
                <span id="paletteModeHint" class="text-[10px] text-content-muted select-none"></span>
            </div>
            <ul id="paletteList" role="listbox" aria-label="Results" class="flex-1 overflow-y-auto custom-scrollbar py-1.5"></ul>
            <div class="flex items-center gap-4 px-4 py-2 border-t border-border-subtle text-[10px] text-content-muted select-none">
                <span><kbd class="font-mono">↑↓</kbd> navigate</span>
                <span><kbd class="font-mono">↵</kbd> select</span>
                <span><kbd class="font-mono">esc</kbd> close</span>
                <span class="ml-auto hidden sm:inline"><kbd class="font-mono">&gt;</kbd> commands</span>
            </div>
            <div id="paletteStatus" class="sr-only" role="status" aria-live="polite"></div>
        </div>`;
    document.body.appendChild(overlay);
    inputEl = overlay.querySelector('#paletteInput');
    listEl = overlay.querySelector('#paletteList');
    statusEl = overlay.querySelector('#paletteStatus');

    if (openMode === 'commands') inputEl.value = '>';
    inputEl.addEventListener('input', render);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) closePalette(); });
    document.addEventListener('keydown', onKeydown, true);

    render();
    requestAnimationFrame(() => {
        if (!overlay) return;
        overlay.classList.remove('opacity-0');
        overlay.querySelector('#palettePanel').classList.remove('scale-[0.98]');
    });
    inputEl.focus();
    const len = inputEl.value.length;
    inputEl.setSelectionRange(len, len);
}

export function closePalette(restoreFocus = true) {
    if (!overlay) return;
    const o = overlay;
    overlay = null;
    o.removeAttribute('id'); // no longer counts as an open modal while it fades out
    document.removeEventListener('keydown', onKeydown, true);
    o.classList.add('opacity-0');
    setTimeout(() => o.remove(), 150);
    if (restoreFocus && lastFocused && document.contains(lastFocused)) {
        try { lastFocused.focus(); } catch (e) { /* element may not be focusable any more */ }
    }
}

async function activate(idx) {
    const item = results[idx];
    if (!item) return;
    closePalette(false);
    try {
        if (item.type === 'note') await ctx.openNote(item.id);
        else if (item.type === 'create') await ctx.createNote(item.query);
        else if (item.type === 'command') await item.cmd.run();
    } catch (e) {
        console.warn('Palette action failed', e);
    }
}

function onKeydown(e) {
    if (!overlay) return;
    const mod = e.ctrlKey || e.metaKey;

    // Same shortcuts toggle the palette closed
    if (mod && !e.altKey && ['k', 'p'].includes(e.key.toLowerCase())) {
        e.preventDefault(); e.stopPropagation();
        closePalette();
        return;
    }
    if (e.isComposing) return; // IME composition: let the input handle it

    switch (e.key) {
        case 'Escape':
            e.preventDefault(); e.stopPropagation();
            closePalette();
            return;
        case 'ArrowDown':
            e.preventDefault();
            if (results.length) { selected = (selected + 1) % results.length; updateSelection(); }
            return;
        case 'ArrowUp':
            e.preventDefault();
            if (results.length) { selected = (selected - 1 + results.length) % results.length; updateSelection(); }
            return;
        case 'PageDown':
            e.preventDefault();
            if (results.length) { selected = Math.min(results.length - 1, selected + 8); updateSelection(); }
            return;
        case 'PageUp':
            e.preventDefault();
            if (results.length) { selected = Math.max(0, selected - 8); updateSelection(); }
            return;
        case 'Home':
            if (e.ctrlKey || e.metaKey) { e.preventDefault(); selected = 0; updateSelection(); }
            return;
        case 'End':
            if (e.ctrlKey || e.metaKey) { e.preventDefault(); selected = Math.max(0, results.length - 1); updateSelection(); }
            return;
        case 'Enter':
            e.preventDefault(); e.stopPropagation();
            activate(selected);
            return;
        case 'Tab':
            e.preventDefault(); // focus stays in the input; arrows move the selection
            return;
        default:
    }
    // Typing in the palette must not trigger app-level shortcuts (Ctrl+B, Alt+N, ...)
    e.stopPropagation();
}

/**
 * @param {Object} c
 * @param {Function} c.getNotes        () => note[]
 * @param {Function} c.getCurrentId    () => string|null
 * @param {Function} c.getRecentIds    () => string[] (most recent first)
 * @param {Function} c.openNote        async (id) => void
 * @param {Function} [c.createNote]    async (title) => void
 * @param {Function} c.getCommands     () => [{id,title,subtitle?,icon?,shortcut?,keywords?,when?,run}]
 */
export function initCommandPalette(c) {
    ctx = c;
    document.addEventListener('keydown', (e) => {
        const mod = e.ctrlKey || e.metaKey;
        if (!mod || e.altKey) return;
        const k = e.key.toLowerCase();
        if (k === 'k' && !e.shiftKey) { e.preventDefault(); openPalette('all'); }
        else if (k === 'p' && !e.shiftKey) { e.preventDefault(); openPalette('notes'); }
        else if (k === 'p' && e.shiftKey) { e.preventDefault(); openPalette('commands'); }
    });
    const btn = document.getElementById('openPaletteBtn');
    if (btn) btn.addEventListener('click', () => openPalette('all'));
}
