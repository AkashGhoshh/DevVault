// DevVault — Toast notifications (non-blocking feedback with optional action, e.g. "Undo")

const MAX_VISIBLE = 3;
let container = null;

function getContainer() {
    if (container && document.body.contains(container)) return container;
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'fixed bottom-6 left-1/2 -translate-x-1/2 z-[260] flex flex-col items-center gap-2 pointer-events-none px-4 w-full max-w-md';
    container.setAttribute('role', 'region');
    container.setAttribute('aria-label', 'Notifications');
    document.body.appendChild(container);
    return container;
}

const ICONS = {
    info: ['fa-circle-info', 'text-accent-light'],
    success: ['fa-circle-check', 'text-emerald-400'],
    warning: ['fa-triangle-exclamation', 'text-amber-400'],
    trash: ['fa-trash-can', 'text-content-secondary']
};

/**
 * @param {Object} opts
 * @param {string} opts.message
 * @param {'info'|'success'|'warning'|'trash'} [opts.type]
 * @param {string} [opts.actionLabel]   Label of the action button (e.g. "Undo")
 * @param {Function} [opts.onAction]    Called (once) when the action button is clicked
 * @param {number} [opts.duration]      ms before auto-dismiss (0 = sticky). Default 7000 with an action, 3500 without.
 * @returns {{dismiss: Function}}
 */
export function showToast({ message, type = 'info', actionLabel = '', onAction = null, duration } = {}) {
    const host = getContainer();
    const ttl = duration !== undefined ? duration : (actionLabel ? 7000 : 3500);

    const toast = document.createElement('div');
    toast.className = 'toast-item pointer-events-auto w-full flex items-center gap-3 bg-overlay border border-border rounded-xl shadow-2xl px-3.5 py-2.5 text-xs text-content-primary opacity-0 translate-y-2 transition-all duration-200';
    toast.setAttribute('role', type === 'warning' ? 'alert' : 'status');

    const [iconClass, iconColor] = ICONS[type] || ICONS.info;
    const icon = document.createElement('i');
    icon.className = `fa-solid ${iconClass} ${iconColor} shrink-0`;
    toast.appendChild(icon);

    const text = document.createElement('span');
    text.className = 'flex-1 min-w-0 truncate';
    text.textContent = message;
    text.title = message;
    toast.appendChild(text);

    let timer = null;
    let closed = false;
    const dismiss = () => {
        if (closed) return;
        closed = true;
        clearTimeout(timer);
        toast.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => toast.remove(), 200);
    };

    if (actionLabel && typeof onAction === 'function') {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'toast-action shrink-0 px-2.5 py-1 rounded-md text-accent-light font-semibold hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer';
        btn.textContent = actionLabel;
        let fired = false;
        btn.addEventListener('click', async () => {
            if (fired) return;
            fired = true;
            btn.disabled = true;
            dismiss();
            try { await onAction(); } catch (e) { console.warn('Toast action failed', e); }
        });
        toast.appendChild(btn);
    }

    const close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'Dismiss notification');
    close.className = 'shrink-0 w-5 h-5 rounded text-content-muted hover:text-content-primary hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer';
    close.innerHTML = '<i class="fa-solid fa-xmark text-[10px]"></i>';
    close.addEventListener('click', dismiss);
    toast.appendChild(close);

    // Keep the stack short: drop the oldest when over the limit
    while (host.children.length >= MAX_VISIBLE) host.firstElementChild.remove();
    host.appendChild(toast);
    requestAnimationFrame(() => toast.classList.remove('opacity-0', 'translate-y-2'));

    const arm = () => { if (ttl > 0) timer = setTimeout(dismiss, ttl); };
    toast.addEventListener('mouseenter', () => clearTimeout(timer));
    toast.addEventListener('mouseleave', arm);
    arm();

    return { dismiss };
}
