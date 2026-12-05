// DevVault — "More" menu in the top bar (theme, settings, shortcuts, preview options)

export function initMoreMenu({ onShortcuts } = {}) {
    const btn = document.getElementById('moreMenuBtn');
    const menu = document.getElementById('moreMenu');
    if (!btn || !menu) return;

    const items = () => [...menu.querySelectorAll('[role="menuitem"]')];
    const isOpen = () => !menu.classList.contains('hidden');

    function close(returnFocus = false) {
        if (!isOpen()) return;
        menu.classList.add('hidden');
        btn.setAttribute('aria-expanded', 'false');
        document.removeEventListener('mousedown', onOutside, true);
        document.removeEventListener('keydown', onKey, true);
        if (returnFocus) btn.focus();
    }

    function open() {
        if (isOpen()) return;
        menu.classList.remove('hidden');
        btn.setAttribute('aria-expanded', 'true');
        document.addEventListener('mousedown', onOutside, true);
        document.addEventListener('keydown', onKey, true);
        const first = items()[0];
        if (first) first.focus();
    }

    function onOutside(e) {
        if (menu.contains(e.target) || btn.contains(e.target)) return;
        close(false);
    }

    function onKey(e) {
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            close(true);
            return;
        }
        if (e.key === 'Tab') { close(false); return; }
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
        const list = items();
        if (list.length === 0) return;
        e.preventDefault();
        e.stopPropagation();
        const i = list.indexOf(document.activeElement);
        let next;
        if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = list.length - 1;
        else if (e.key === 'ArrowDown') next = i < 0 ? 0 : (i + 1) % list.length;
        else next = i <= 0 ? list.length - 1 : i - 1;
        list[next].focus();
    }

    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        isOpen() ? close(false) : open();
    });

    // Picking an item closes the menu. Capture phase on purpose: some items rewrite their own
    // markup when clicked, which would detach e.target before a bubbling listener could inspect it.
    menu.addEventListener('click', (e) => {
        // Focus goes back to the trigger first, so a dialog opened by the item restores focus there
        if (e.target.closest('[role="menuitem"]')) close(true);
    }, true);

    // Focus moving somewhere else (e.g. the palette opening) closes the menu
    menu.addEventListener('focusout', (e) => {
        const to = e.relatedTarget;
        if (to && !menu.contains(to) && to !== btn) close(false);
    });

    const shortcutsBtn = document.getElementById('moreShortcutsBtn');
    if (shortcutsBtn && typeof onShortcuts === 'function') {
        shortcutsBtn.addEventListener('click', () => onShortcuts());
    }
}
