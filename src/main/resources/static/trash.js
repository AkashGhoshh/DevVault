// DevVault — Trash panel (browse, restore and permanently delete notes removed in the last 30 days)

import { showToast } from './toast.js?v=4.25';

const RETENTION_DAYS = 30;
let overlay = null;
let panelOpts = {};
let lastFocused = null;

function ago(iso) {
    const t = iso ? new Date(iso).getTime() : NaN;
    if (!isFinite(t)) return '';
    const mins = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `${hrs} h ago`;
    const days = Math.round(hrs / 24);
    return `${days} day${days === 1 ? '' : 's'} ago`;
}

function daysLeft(iso) {
    const t = iso ? new Date(iso).getTime() : NaN;
    if (!isFinite(t)) return RETENTION_DAYS;
    return Math.max(0, RETENTION_DAYS - Math.floor((Date.now() - t) / 86400000));
}

function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
}

function build() {
    overlay = el('div', 'fixed inset-0 z-[190] bg-black/70 backdrop-blur-md flex items-center justify-center p-4 opacity-0 transition-opacity duration-200');
    overlay.id = 'trashOverlay';
    overlay.innerHTML = `
        <div id="trashPanel" role="dialog" aria-modal="true" aria-labelledby="trashTitle" class="bg-overlay border border-border rounded-2xl shadow-2xl w-full max-w-xl max-h-[80vh] flex flex-col scale-95 transition-transform duration-200">
            <div class="flex items-center gap-3 px-5 pt-4 pb-3 border-b border-border-subtle">
                <div class="w-8 h-8 rounded-lg bg-card border border-border-subtle flex items-center justify-center text-content-secondary"><i class="fa-solid fa-trash-can text-sm"></i></div>
                <div class="flex-1 min-w-0">
                    <h2 id="trashTitle" class="text-sm font-bold text-content-primary">Trash</h2>
                    <p class="text-[11px] text-content-muted">Notes are deleted forever after ${RETENTION_DAYS} days.</p>
                </div>
                <button id="trashEmptyBtn" type="button" class="px-3 py-1.5 rounded-lg text-[11px] font-medium text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/30 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-default" disabled>Empty Trash</button>
                <button id="trashCloseBtn" type="button" aria-label="Close trash" class="w-7 h-7 rounded-lg text-content-muted hover:text-content-primary hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"><i class="fa-solid fa-xmark text-xs"></i></button>
            </div>
            <div id="trashBody" class="flex-1 overflow-y-auto custom-scrollbar p-3 min-h-[8rem]"></div>
        </div>`;
    document.body.appendChild(overlay);

    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) closeTrash(); });
    overlay.querySelector('#trashCloseBtn').addEventListener('click', closeTrash);
    overlay.querySelector('#trashEmptyBtn').addEventListener('click', onEmpty);
}

function setBody(node) {
    const body = overlay.querySelector('#trashBody');
    body.replaceChildren(node);
}

function messageBlock(icon, title, sub) {
    const wrap = el('div', 'h-full min-h-[8rem] flex flex-col items-center justify-center text-center gap-2 py-8 select-none');
    const i = el('i', `fa-solid ${icon} text-2xl text-content-muted`);
    wrap.append(i, el('div', 'text-xs font-semibold text-content-secondary', title));
    if (sub) wrap.append(el('div', 'text-[11px] text-content-muted max-w-xs', sub));
    return wrap;
}

async function load() {
    const emptyBtn = overlay.querySelector('#trashEmptyBtn');
    emptyBtn.disabled = true;
    setBody(messageBlock('fa-spinner fa-spin', 'Loading…'));
    let items;
    try {
        const res = await fetch('/api/pastes/trash');
        if (!res.ok) throw new Error(String(res.status));
        items = await res.json();
    } catch (e) {
        setBody(messageBlock('fa-cloud-bolt', 'Could not load the trash', 'The server is not reachable. Notes you just deleted can still be undone from the notification.'));
        return;
    }
    render(items);
}

function render(items) {
    const emptyBtn = overlay.querySelector('#trashEmptyBtn');
    emptyBtn.disabled = items.length === 0;
    if (items.length === 0) {
        setBody(messageBlock('fa-trash-can', 'Trash is empty', 'Deleted notes show up here so you can bring them back.'));
        return;
    }
    const list = el('ul', 'flex flex-col gap-1.5');
    list.setAttribute('aria-label', 'Deleted notes');
    for (const p of items) list.appendChild(row(p));
    setBody(list);
}

function row(p) {
    const li = el('li', 'trash-row flex items-center gap-3 p-2.5 rounded-xl bg-card border border-border-subtle');
    li.dataset.id = String(p.id);

    const info = el('div', 'flex-1 min-w-0');
    info.appendChild(el('div', 'text-xs font-semibold text-content-primary truncate', p.title || 'Untitled Note'));
    const left = daysLeft(p.deletedAt);
    const meta = [p.folder && p.folder !== 'General' ? p.folder : 'Vault', `deleted ${ago(p.deletedAt)}`, left <= 3 ? `${left} day${left === 1 ? '' : 's'} left` : null].filter(Boolean).join(' · ');
    info.appendChild(el('div', `text-[10px] ${left <= 3 ? 'text-amber-400' : 'text-content-muted'} truncate`, meta));
    const snippet = (p.content || '').replace(/\s+/g, ' ').trim().slice(0, 90);
    if (snippet) info.appendChild(el('div', 'text-[10px] text-content-placeholder truncate font-mono mt-0.5', snippet));

    const restore = el('button', 'trash-restore shrink-0 px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 active:scale-95 text-[11px] font-medium transition-all cursor-pointer', 'Restore');
    restore.type = 'button';
    restore.addEventListener('click', () => onRestore(p, li, restore));

    const del = el('button', 'trash-delete shrink-0 w-7 h-7 rounded-lg text-content-muted hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer');
    del.type = 'button';
    del.setAttribute('aria-label', `Delete "${p.title || 'Untitled Note'}" forever`);
    del.title = 'Delete forever';
    del.innerHTML = '<i class="fa-solid fa-xmark text-xs"></i>';
    del.addEventListener('click', () => onDeleteForever(p, li, del));

    li.append(info, restore, del);
    return li;
}

function afterRowRemoved() {
    const list = overlay.querySelector('#trashBody ul');
    if (!list || list.children.length === 0) render([]);
}

async function onRestore(p, li, btn) {
    btn.disabled = true;
    try {
        const res = await fetch(`/api/pastes/${encodeURIComponent(p.id)}/restore`, { method: 'POST' });
        if (res.status === 404) {
            showToast({ message: 'That note is no longer in the trash.', type: 'warning' });
            li.remove();
            afterRowRemoved();
            return;
        }
        if (!res.ok) throw new Error(String(res.status));
        const restored = await res.json();
        li.remove();
        afterRowRemoved();
        if (panelOpts.onRestored) await panelOpts.onRestored(restored);
        showToast({ message: `Restored “${restored.title || 'Untitled Note'}”`, type: 'success' });
    } catch (e) {
        btn.disabled = false;
        showToast({ message: 'Could not restore the note. Try again.', type: 'warning' });
    }
}

async function onDeleteForever(p, li, btn) {
    const ok = panelOpts.confirm
        ? await panelOpts.confirm({
            title: 'Delete Forever?',
            message: 'This note will be permanently deleted. This cannot be undone.',
            itemName: `${p.title || 'Untitled Note'}.md`,
            confirmText: 'Delete Forever'
        })
        : true;
    if (!ok) return;
    btn.disabled = true;
    try {
        const res = await fetch(`/api/pastes/${encodeURIComponent(p.id)}/permanent`, { method: 'DELETE' });
        if (!res.ok && res.status !== 404) throw new Error(String(res.status));
        li.remove();
        afterRowRemoved();
    } catch (e) {
        btn.disabled = false;
        showToast({ message: 'Could not delete the note. Try again.', type: 'warning' });
    }
}

async function onEmpty() {
    const ok = panelOpts.confirm
        ? await panelOpts.confirm({
            title: 'Empty Trash?',
            message: 'Every note in the trash will be permanently deleted. This cannot be undone.',
            confirmText: 'Empty Trash'
        })
        : true;
    if (!ok) return;
    try {
        const res = await fetch('/api/pastes/trash', { method: 'DELETE' });
        if (!res.ok) throw new Error(String(res.status));
        render([]);
        showToast({ message: 'Trash emptied', type: 'success' });
    } catch (e) {
        showToast({ message: 'Could not empty the trash. Try again.', type: 'warning' });
    }
}

function onKeydown(e) {
    if (!overlay) return;
    if (e.key === 'Escape') {
        // A confirmation dialog stacked on top of the panel gets Escape first
        const dlg = document.getElementById('customDialogOverlay');
        if (dlg && !dlg.classList.contains('hidden')) return;
        e.stopPropagation();
        e.preventDefault();
        closeTrash();
        return;
    }
    if (e.key === 'Tab') {
        // Keep keyboard focus inside the panel
        const dlg = document.getElementById('customDialogOverlay');
        if (dlg && !dlg.classList.contains('hidden')) return;
        const focusables = [...overlay.querySelectorAll('button:not([disabled])')];
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        else if (!overlay.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
}

export function isTrashOpen() {
    return !!overlay;
}

/**
 * @param {Object} opts
 * @param {Function} [opts.onRestored]  async (serverPaste) => void — add the note back into the app
 * @param {Function} [opts.confirm]     async ({title,message,itemName,confirmText}) => boolean
 */
export async function openTrash(opts = {}) {
    if (overlay) return;
    panelOpts = opts;
    lastFocused = document.activeElement;
    build();
    document.addEventListener('keydown', onKeydown, true);
    requestAnimationFrame(() => {
        overlay.classList.remove('opacity-0');
        overlay.querySelector('#trashPanel').classList.remove('scale-95');
    });
    overlay.querySelector('#trashCloseBtn').focus();
    await load();
}

export function closeTrash() {
    if (!overlay) return;
    const o = overlay;
    overlay = null;
    o.removeAttribute('id'); // no longer counts as an open modal while it fades out
    document.removeEventListener('keydown', onKeydown, true);
    o.classList.add('opacity-0');
    setTimeout(() => o.remove(), 200);
    if (lastFocused && document.contains(lastFocused)) lastFocused.focus();
}
