// DevVault — CodeMirror 6 Editor Module
// Dynamic cursor tracking, Obsidian dock synchronization, & seamless theming

let editorView = null;
let themeCompartment = null;
let oneDarkTheme = null;

// =====================================================
// Antigravity & Notion Slash Commands Catalog (/...)
// =====================================================
import { SLASH_COMMANDS } from './slashCommands.js?v=4.27';
import { showToast } from './toast.js?v=4.27';

// Popover State
let isSlashMenuOpen = false;
let slashSelectedIndex = 0;
let slashFilteredItems = [];
let slashTriggerPos = 0;
let slashMenuEl = null;
let slashDismissedPos = null;

function ensureSlashMenuElement() {
    if (slashMenuEl) return slashMenuEl;
    slashMenuEl = document.getElementById('slashMenuPopover');
    if (!slashMenuEl) {
        slashMenuEl = document.createElement('div');
        slashMenuEl.id = 'slashMenuPopover';
        slashMenuEl.className = 'slash-menu-popover fixed z-[150] hidden w-80 max-h-80 overflow-y-auto custom-scrollbar rounded-xl border border-border bg-overlay/95 backdrop-blur-xl p-1.5 shadow-2xl transition-all duration-150 select-none';
        document.body.appendChild(slashMenuEl);
    }
    // Prevent mouse down on popover from stealing editor focus
    slashMenuEl.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
    });
    return slashMenuEl;
}

function openSlashMenu(query, pos) {
    const el = ensureSlashMenuElement();
    if (!el || !editorView) return;

    slashFilteredItems = SLASH_COMMANDS.filter(cmd => {
        if (!query) return true;
        const q = query.toLowerCase();
        return cmd.title.toLowerCase().includes(q) ||
               cmd.id.toLowerCase().includes(q) ||
               cmd.keywords.some(k => k.toLowerCase().includes(q));
    });

    if (slashFilteredItems.length === 0) {
        closeSlashMenu();
        return;
    }

    if (slashSelectedIndex >= slashFilteredItems.length) {
        slashSelectedIndex = 0;
    }

    renderSlashMenuItems();

    // Position popover right at the cursor coordinates (with fallback to editor bounds)
    const coords = editorView.coordsAtPos(pos);
    let top = 100;
    let left = 100;
    const menuWidth = 320;
    const menuHeight = 320;

    if (coords && typeof coords.bottom === 'number') {
        top = coords.bottom + 6;
        left = coords.left;
    } else {
        const editorRect = editorView.dom.getBoundingClientRect();
        top = editorRect.top + 60;
        left = editorRect.left + 40;
    }

    // Viewport boundaries clamping
    if (left + menuWidth > window.innerWidth - 16) {
        left = window.innerWidth - menuWidth - 16;
    }
    if (left < 16) left = 16;
    if (top + menuHeight > window.innerHeight - 16) {
        top = Math.max(16, (coords ? coords.top : top) - menuHeight - 6);
    }

    el.style.top = `${top}px`;
    el.style.left = `${left}px`;

    el.classList.remove('hidden');
    isSlashMenuOpen = true;
}

function closeSlashMenu() {
    if (!isSlashMenuOpen) return;
    isSlashMenuOpen = false;
    if (slashMenuEl) {
        slashMenuEl.classList.add('hidden');
    }
}

function renderSlashMenuItems() {
    const el = ensureSlashMenuElement();
    if (!el) return;
    el.innerHTML = '';

    // Header info
    const header = document.createElement('div');
    header.className = 'px-2.5 py-1 text-[10px] font-mono uppercase font-bold text-content-muted tracking-wider flex items-center justify-between border-b border-border-subtle mb-1';
    header.innerHTML = '<span>Skills & Blocks</span><span class="text-[9px] text-accent-light">DevVault</span>';
    el.appendChild(header);

    slashFilteredItems.forEach((item, index) => {
        const isSelected = index === slashSelectedIndex;
        const row = document.createElement('div');
        row.className = `slash-menu-row flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer text-xs transition-colors ${
            isSelected
                ? 'bg-accent-subtle border border-accent/40 text-content-primary shadow-sm'
                : 'text-content-secondary hover:bg-black/5 dark:hover:bg-white/10 hover:text-content-primary border border-transparent'
        }`;

        const left = document.createElement('div');
        left.className = 'flex items-center gap-2.5 overflow-hidden flex-1 min-w-0';

        const iconBox = document.createElement('div');
        iconBox.className = `w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 text-xs ${item.iconColor}`;
        iconBox.innerHTML = `<i class="${item.icon}"></i>`;

        const textDiv = document.createElement('div');
        textDiv.className = 'flex flex-col truncate min-w-0';

        const titleSpan = document.createElement('span');
        titleSpan.className = `slash-item-title truncate font-medium text-xs ${isSelected ? 'text-content-primary font-semibold' : 'text-content-secondary'}`;
        titleSpan.textContent = item.title;

        const subtitleSpan = document.createElement('span');
        subtitleSpan.className = 'truncate text-[10px] text-content-muted font-sans';
        subtitleSpan.textContent = item.subtitle;

        textDiv.appendChild(titleSpan);
        textDiv.appendChild(subtitleSpan);
        left.appendChild(iconBox);
        left.appendChild(textDiv);

        const badge = document.createElement('span');
        badge.className = 'text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-card border border-border-subtle text-content-muted shrink-0 ml-2';
        badge.textContent = item.category;

        row.appendChild(left);
        row.appendChild(badge);

        row.onmousedown = (e) => {
            e.preventDefault();
            e.stopPropagation();
        };
        row.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            executeSlashCommand(item);
        };

        row.onmouseenter = () => {
            slashSelectedIndex = index;
            updateSlashMenuSelection();
        };

        el.appendChild(row);
    });
}

function updateSlashMenuSelection() {
    const el = ensureSlashMenuElement();
    if (!el) return;
    const rows = el.querySelectorAll('.slash-menu-row');
    rows.forEach((r, idx) => {
        const isSelected = idx === slashSelectedIndex;
        const titleEl = r.querySelector('.slash-item-title');
        if (isSelected) {
            r.className = 'slash-menu-row flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer text-xs transition-colors bg-accent-subtle border border-accent/40 text-content-primary shadow-sm';
            if (titleEl) titleEl.className = 'slash-item-title truncate font-semibold text-xs text-content-primary';
            r.scrollIntoView({ block: 'nearest' });
        } else {
            r.className = 'slash-menu-row flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer text-xs transition-colors text-content-secondary hover:bg-black/5 dark:hover:bg-white/10 hover:text-content-primary border border-transparent';
            if (titleEl) titleEl.className = 'slash-item-title truncate font-medium text-xs text-content-secondary';
        }
    });
}

let isExecutingSlash = false;

function executeSlashCommand(item) {
    if (!item || !editorView || isExecutingSlash) return;
    isExecutingSlash = true;
    try {
        const doc = editorView.state.doc;
        const currentPos = editorView.state.selection.main.head;
        const triggerPos = (typeof slashTriggerPos === 'number' && slashTriggerPos >= 0)
            ? slashTriggerPos
            : Math.max(0, currentPos - 1);
        
        // If table command, open interactive visual table matrix picker!
        if (item.id === 'table') {
            closeSlashMenu();
            editorView.dispatch({
                changes: { from: Math.min(triggerPos, currentPos), to: Math.max(triggerPos, currentPos), insert: '' }
            });
            openTableGridPicker(triggerPos);
            slashTriggerPos = null;
            return;
        }

        // If image command, open interactive image dialog!
        if (item.id === 'image') {
            closeSlashMenu();
            editorView.dispatch({
                changes: { from: Math.min(triggerPos, currentPos), to: Math.max(triggerPos, currentPos), insert: '' }
            });
            openImageModal();
            slashTriggerPos = null;
            return;
        }

        // If link command, open interactive link dialog!
        if (item.id === 'link') {
            closeSlashMenu();
            editorView.dispatch({
                changes: { from: Math.min(triggerPos, currentPos), to: Math.max(triggerPos, currentPos), insert: '' }
            });
            openLinkModal();
            slashTriggerPos = null;
            return;
        }

        const from = Math.min(triggerPos, currentPos);
        const to = Math.max(triggerPos, currentPos);
        if (from < 0 || to > doc.length) {
            closeSlashMenu();
            slashTriggerPos = null;
            return;
        }

        const line = doc.lineAt(from);
        const textBeforeSlashOnLine = line.text.slice(0, from - line.from).trim();
        const needsPrefixNewline = textBeforeSlashOnLine.length > 0;
        const prefix = needsPrefixNewline ? '\n' : '';
        const insertText = prefix + item.template;

        closeSlashMenu();
        slashDismissedPos = null;
        slashTriggerPos = null;

        // Smart cursor target inside the template
        let cursorOffset = insertText.length;
        if (item.id === 'mermaid') {
            const flowMatch = insertText.indexOf('flowchart TD');
            if (flowMatch !== -1) {
                cursorOffset = flowMatch + 'flowchart TD\n    '.length;
            }
        } else if (item.id === 'code') {
            const codeMatch = insertText.indexOf('console.log');
            if (codeMatch !== -1) {
                cursorOffset = codeMatch;
            }
        } else if (item.id === 'python') {
            const pyMatch = insertText.indexOf('def main():');
            if (pyMatch !== -1) {
                cursorOffset = pyMatch;
            }
        } else if (item.id === 'bash') {
            const bashMatch = insertText.indexOf('echo "Hello');
            if (bashMatch !== -1) {
                cursorOffset = bashMatch;
            }
        } else if (item.id === 'sql') {
            const sqlMatch = insertText.indexOf('SELECT');
            if (sqlMatch !== -1) {
                cursorOffset = sqlMatch;
            }
        } else if (item.id === 'callout') {
            const tipMatch = insertText.indexOf('Write an important tip');
            if (tipMatch !== -1) {
                cursorOffset = tipMatch;
            }
        } else if (item.id === 'task') {
            const taskMatch = insertText.indexOf('Priority item 1');
            if (taskMatch !== -1) {
                cursorOffset = taskMatch;
            }
        }

        editorView.dispatch({
            changes: { from, to, insert: insertText },
            selection: { anchor: from + cursorOffset }
        });
        editorView.focus();
    } finally {
        setTimeout(() => {
            isExecutingSlash = false;
        }, 120);
    }
}

// Single-entry memo: the update listener asks about the same (doc, pos) twice per keystroke
let codeOrMathMemo = { doc: null, pos: -1, value: false };

function isInsideCodeOrMath(doc, pos) {
    if (codeOrMathMemo.doc === doc && codeOrMathMemo.pos === pos) return codeOrMathMemo.value;
    const value = computeInsideCodeOrMath(doc, pos);
    codeOrMathMemo = { doc, pos, value };
    return value;
}

function computeInsideCodeOrMath(doc, pos) {
    const line = doc.lineAt(pos);
    const textBeforeOnLine = line.text.slice(0, pos - line.from);

    // 1. Check inline code (odd number of backticks before cursor on current line)
    const backticks = (textBeforeOnLine.match(/`/g) || []).length;
    if (backticks % 2 === 1) return true;

    // 2. Do not trigger slash menu if current line itself is a fence boundary
    const currentTrimmed = line.text.trim();
    if (/^(?:`{3,}|~{3,})/.test(currentTrimmed)) return true;

    // 3. Track code fences above the cursor with the same open/close rules as before.
    //    A single native regex pass over the text before this line replaces a per-line
    //    doc.line()/trim()/match() loop (this runs on every keystroke, so it must stay cheap).
    const prefix = line.number > 1 ? doc.sliceString(0, line.from) : '';
    if (prefix) {
        let inFence = false;
        let fenceChar = '';
        let fenceLen = 0;
        const fenceRe = /^[^\S\n]*(`{3,}|~{3,})/gm;
        let m;
        while ((m = fenceRe.exec(prefix)) !== null) {
            const char = m[1][0];
            const len = m[1].length;
            if (!inFence) {
                inFence = true;
                fenceChar = char;
                fenceLen = len;
            } else if (char === fenceChar && len >= fenceLen) {
                inFence = false;
                fenceChar = '';
                fenceLen = 0;
            }
        }
        if (inFence) return true;

        // 4. Display math block ($$) parity above the cursor
        const mathMatches = prefix.match(/^[^\S\n]*\$\$[^\S\n]*$/gm);
        if (mathMatches && mathMatches.length % 2 === 1) return true;
    }

    return false;
}

// =====================================================
// MS Word Selection Floating Bubble Mini-Toolbar & Heading System
// =====================================================
let selectionBubbleEl = null;
let activeSelectionSource = 'editor'; // 'editor' | 'preview'
let lastPreviewRect = null;

// Helper: Find character range of target text inside a Markdown line, tolerant of existing markup delimiters
function findTextOffsetInMarkdown(lineText, targetText) {
    if (!lineText || !targetText) return null;
    const directIdx = lineText.indexOf(targetText);
    if (directIdx !== -1) {
        return { start: directIdx, end: directIdx + targetText.length };
    }

    const target = targetText.trim();
    if (!target) return null;

    for (let i = 0; i < lineText.length; i++) {
        let ti = 0;
        let li = i;
        while (li < lineText.length && ti < target.length) {
            const lc = lineText[li];
            const tc = target[ti];

            if (lc === tc) {
                ti++;
                li++;
            } else if (['*', '_', '~', '`'].includes(lc)) {
                li++;
            } else if (lineText.slice(li).startsWith('<u>') || lineText.slice(li).startsWith('<mark>')) {
                const tagEnd = lineText.slice(li).indexOf('>');
                li += tagEnd !== -1 ? tagEnd + 1 : 1;
            } else if (lineText.slice(li).startsWith('</u>') || lineText.slice(li).startsWith('</mark>')) {
                const tagEnd = lineText.slice(li).indexOf('>');
                li += tagEnd !== -1 ? tagEnd + 1 : 1;
            } else {
                break;
            }
        }
        if (ti === target.length) {
            let end = li;
            while (end < lineText.length && ['*', '_', '~', '`'].includes(lineText[end])) {
                end++;
            }
            return { start: i, end };
        }
    }
    return null;
}

function toggleBubbleHeadingMenu(e) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }
    const menu = document.getElementById('bubbleHeadingMenu');
    const btn = document.getElementById('bubbleHeadingBtn');
    if (!menu || !btn) return;

    if (!menu.classList.contains('hidden')) {
        closeBubbleHeadingMenu();
        return;
    }

    menu.classList.remove('hidden');
    repositionBubbleHeadingMenu();
}

function repositionBubbleHeadingMenu() {
    const menu = document.getElementById('bubbleHeadingMenu');
    const btn = document.getElementById('bubbleHeadingBtn');
    if (!menu || !btn) return;

    const rect = btn.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    const menuWidth = 150;
    const menuHeight = 245;

    let left = rect.left;
    if (left + menuWidth > window.innerWidth - 16) {
        left = window.innerWidth - menuWidth - 16;
    }
    if (left < 16) left = 16;

    let top = rect.bottom + 6;
    if (top + menuHeight > window.innerHeight - 16) {
        top = rect.top - menuHeight - 6;
    }

    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
}

function closeBubbleHeadingMenu() {
    const menu = document.getElementById('bubbleHeadingMenu');
    if (menu) {
        menu.classList.add('hidden');
    }
}

function ensureSelectionBubbleElement() {
    if (selectionBubbleEl) return selectionBubbleEl;
    selectionBubbleEl = document.getElementById('selectionBubbleToolbar');
    if (!selectionBubbleEl) return null;

    // Prevent losing editor selection when clicking anywhere on the bubble toolbar container
    selectionBubbleEl.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
    });
    selectionBubbleEl.addEventListener('click', (e) => {
        e.stopPropagation();
    });

    selectionBubbleEl.querySelectorAll('.bubble-btn').forEach(btn => {
        btn.onmousedown = (e) => {
            e.preventDefault(); // Prevents CodeMirror from blurring / losing selection
            e.stopPropagation();
            if (btn.id === 'bubbleHeadingBtn') {
                toggleBubbleHeadingMenu(e);
                return;
            }
            const format = btn.getAttribute('data-format');
            if (format) {
                applyFormatting(format);
            }
        };
        btn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
        };
    });

    const headingMenu = document.getElementById('bubbleHeadingMenu');
    if (headingMenu) {
        headingMenu.addEventListener('mousedown', (e) => {
            e.preventDefault(); // Prevents losing editor selection!
            e.stopPropagation();
        });
        headingMenu.addEventListener('click', (e) => {
            e.stopPropagation();
        });
        headingMenu.querySelectorAll('.heading-select-item').forEach(item => {
            item.onmousedown = (e) => {
                e.preventDefault();
                e.stopPropagation();
                const headingLevel = item.getAttribute('data-heading');
                if (headingLevel) {
                    applyHeadingLevel(headingLevel);
                }
                closeBubbleHeadingMenu();
            };
            item.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
            };
        });
    }

    return selectionBubbleEl;
}

function showSelectionBubble(from, to) {
    if (activeSelectionSource === 'preview') {
        updateBubbleActiveStates();
        return;
    }
    const el = ensureSelectionBubbleElement();
    if (!el || !editorView) return;

    const startCoords = editorView.coordsAtPos(from);
    const endCoords = editorView.coordsAtPos(to);
    if (!startCoords) {
        hideSelectionBubble();
        return;
    }

    const bubbleWidth = 340;
    const bubbleHeight = 38;

    let midLeft = startCoords.left + 50;
    if (endCoords && Math.abs(endCoords.top - startCoords.top) < 15) {
        midLeft = (startCoords.left + endCoords.right) / 2;
    }

    let left = midLeft - (bubbleWidth / 2);
    let top = startCoords.top - bubbleHeight - 8;

    if (left < 16) left = 16;
    if (left + bubbleWidth > window.innerWidth - 16) {
        left = window.innerWidth - bubbleWidth - 16;
    }

    if (top < 62) {
        top = (endCoords ? endCoords.bottom : startCoords.bottom) + 8;
    }

    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.classList.remove('hidden');

    repositionBubbleHeadingMenu();
    updateBubbleActiveStates();
}

export function showPreviewSelectionBubble(rect) {
    const el = ensureSelectionBubbleElement();
    if (!el || !rect) return;

    activeSelectionSource = 'preview';
    lastPreviewRect = rect;

    const bubbleWidth = 340;
    const bubbleHeight = 38;

    let midLeft = (rect.left + rect.right) / 2;
    let left = midLeft - (bubbleWidth / 2);
    let top = rect.top - bubbleHeight - 8;

    if (left < 16) left = 16;
    if (left + bubbleWidth > window.innerWidth - 16) {
        left = window.innerWidth - bubbleWidth - 16;
    }

    if (top < 62) {
        top = rect.bottom + 8;
    }

    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.classList.remove('hidden');

    repositionBubbleHeadingMenu();
    updateBubbleActiveStates();
}

export function hidePreviewSelectionBubble() {
    if (activeSelectionSource === 'preview') {
        hideSelectionBubble();
        activeSelectionSource = 'editor';
        lastPreviewRect = null;
    }
}

export function syncPreviewSelectionToEditor(selectedText, blockEl = null) {
    if (!editorView || !selectedText) return null;

    const doc = editorView.state.doc;
    const rawTarget = selectedText.trim();
    if (!rawTarget) return null;

    let matchFrom = -1;
    let matchTo = -1;

    // Strategy 1: If block element has data-source-line, search within that block's line range
    if (blockEl) {
        const lineAttr = blockEl.getAttribute('data-source-line');
        const startLineNum = lineAttr ? parseInt(lineAttr, 10) : 0;
        if (startLineNum > 0 && startLineNum <= doc.lines) {
            const endLineNum = Math.min(doc.lines, startLineNum + 25);
            for (let l = startLineNum; l <= endLineNum; l++) {
                const line = doc.line(l);
                const offset = findTextOffsetInMarkdown(line.text, rawTarget);
                if (offset) {
                    matchFrom = line.from + offset.start;
                    matchTo = line.from + offset.end;
                    break;
                }
            }
        }
    }

    // Strategy 2: If not found in immediate block, search across the whole document
    if (matchFrom === -1) {
        for (let l = 1; l <= doc.lines; l++) {
            const line = doc.line(l);
            const offset = findTextOffsetInMarkdown(line.text, rawTarget);
            if (offset) {
                matchFrom = line.from + offset.start;
                matchTo = line.from + offset.end;
                break;
            }
        }
    }

    if (matchFrom !== -1 && matchTo !== -1) {
        activeSelectionSource = 'preview';
        editorView.dispatch({
            selection: { anchor: matchFrom, head: matchTo },
            scrollIntoView: true
        });
        updateBubbleActiveStates();
        return { from: matchFrom, to: matchTo };
    }

    return null;
}

function hideSelectionBubble() {
    if (selectionBubbleEl) {
        selectionBubbleEl.classList.add('hidden');
    }
    closeBubbleHeadingMenu();
}

function updateBubbleActiveStates() {
    if (!selectionBubbleEl || !editorView) return;
    const state = editorView.state;
    const { from, to } = state.selection.main;
    const selected = state.sliceDoc(from, to);

    const isBold = (selected.startsWith('**') && selected.endsWith('**')) ||
        (from >= 2 && state.sliceDoc(from - 2, from) === '**' && state.sliceDoc(to, to + 2) === '**');
    const isItalic = (selected.startsWith('*') && selected.endsWith('*') && !isBold) ||
        (from >= 1 && state.sliceDoc(from - 1, from) === '*' && state.sliceDoc(to, to + 1) === '*');
    const isUnderline = (selected.startsWith('<u>') && selected.endsWith('</u>')) ||
        (from >= 3 && state.sliceDoc(from - 3, from) === '<u>' && state.sliceDoc(to, to + 4) === '</u>');
    const isStrike = (selected.startsWith('~~') && selected.endsWith('~~')) ||
        (from >= 2 && state.sliceDoc(from - 2, from) === '~~' && state.sliceDoc(to, to + 2) === '~~');
    const isCode = (selected.startsWith('`') && selected.endsWith('`')) ||
        (from >= 1 && state.sliceDoc(from - 1, from) === '`' && state.sliceDoc(to, to + 1) === '`');
    const isHighlight = (selected.startsWith('<mark') && selected.endsWith('</mark>'));

    toggleBtnActive('bold', isBold);
    toggleBtnActive('italic', isItalic);
    toggleBtnActive('underline', isUnderline);
    toggleBtnActive('strike', isStrike);
    toggleBtnActive('code', isCode);
    toggleBtnActive('highlight', isHighlight);

    // Active heading detection (H1 - H6 or Paragraph)
    const line = state.doc.lineAt(from);
    const lineText = line.text;
    const headingMatch = lineText.match(/^\s*(#{1,6})\s+/);
    const activeLevel = headingMatch ? `h${headingMatch[1].length}` : 'p';

    const headingLabel = document.getElementById('bubbleHeadingLabel');
    if (headingLabel) {
        headingLabel.textContent = activeLevel !== 'p' ? activeLevel.toUpperCase() : 'H#';
    }

    const headingMenu = document.getElementById('bubbleHeadingMenu');
    if (headingMenu) {
        headingMenu.querySelectorAll('.heading-select-item').forEach(item => {
            const h = item.getAttribute('data-heading');
            if (h === activeLevel) {
                item.classList.add('bg-accent/20', 'text-accent-light', 'font-bold');
            } else {
                item.classList.remove('bg-accent/20', 'text-accent-light', 'font-bold');
            }
        });
    }
}

function toggleBtnActive(format, active) {
    if (!selectionBubbleEl) return;
    const btn = selectionBubbleEl.querySelector(`[data-format="${format}"]`);
    if (btn) {
        if (active) {
            btn.classList.add('active', 'bg-accent', 'text-white');
            btn.classList.remove('text-content-secondary');
        } else {
            btn.classList.remove('active', 'bg-accent', 'text-white');
            btn.classList.add('text-content-secondary');
        }
    }
}

// =====================================================
// MS Word Visual & Manual Table Picker (NxM Matrix + Custom Inputs)
// =====================================================
let tableGridPickerEl = null;
let justOpenedTablePicker = false;

function ensureTableGridPickerElement() {
    if (tableGridPickerEl) return tableGridPickerEl;
    tableGridPickerEl = document.getElementById('tableGridPickerPopover');
    if (!tableGridPickerEl) return null;

    tableGridPickerEl.addEventListener('mousedown', (e) => {
        e.stopPropagation();
    });

    const colsInput = tableGridPickerEl.querySelector('#manualTableColsInput');
    const rowsInput = tableGridPickerEl.querySelector('#manualTableRowsInput');
    const insertBtn = tableGridPickerEl.querySelector('#manualTableInsertBtn');

    // Trigger insert from manual inputs
    const doManualInsert = () => {
        const cols = Math.min(25, Math.max(1, parseInt(colsInput ? colsInput.value : '3', 10) || 3));
        const rows = Math.min(50, Math.max(1, parseInt(rowsInput ? rowsInput.value : '3', 10) || 3));
        insertCustomMatrixTable(rows, cols);
    };

    if (insertBtn) {
        insertBtn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            doManualInsert();
        };
    }

    // Two-way sync when typing directly in manual inputs
    const handleManualInputChange = () => {
        const cols = Math.min(25, Math.max(1, parseInt(colsInput ? colsInput.value : '1', 10) || 1));
        const rows = Math.min(50, Math.max(1, parseInt(rowsInput ? rowsInput.value : '1', 10) || 1));
        highlightMatrixCells(rows - 1, cols - 1, false);
    };

    const handleInputKeydown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            doManualInsert();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            closeTableGridPicker();
            if (editorView) editorView.focus();
        } else {
            // Isolate navigation and digit keys from CodeMirror keymaps
            e.stopPropagation();
        }
    };

    if (colsInput) {
        colsInput.addEventListener('input', handleManualInputChange);
        colsInput.addEventListener('keydown', handleInputKeydown);
    }

    if (rowsInput) {
        rowsInput.addEventListener('input', handleManualInputChange);
        rowsInput.addEventListener('keydown', handleInputKeydown);
    }

    const matrix = tableGridPickerEl.querySelector('#tableGridMatrix');
    if (matrix && matrix.children.length === 0) {
        for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 6; c++) {
                const cell = document.createElement('div');
                cell.className = 'table-matrix-cell';
                cell.dataset.row = r;
                cell.dataset.col = c;

                cell.onmouseenter = () => highlightMatrixCells(r, c, true);
                cell.onmousedown = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                };
                cell.onclick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    insertCustomMatrixTable(r + 1, c + 1);
                };

                matrix.appendChild(cell);
            }
        }
    }

    return tableGridPickerEl;
}

function highlightMatrixCells(maxR, maxC, updateInputs = true) {
    if (!tableGridPickerEl) return;
    const cells = tableGridPickerEl.querySelectorAll('.table-matrix-cell');
    cells.forEach(cell => {
        const r = parseInt(cell.dataset.row, 10);
        const c = parseInt(cell.dataset.col, 10);
        if (r <= maxR && c <= maxC) {
            cell.classList.add('highlighted');
        } else {
            cell.classList.remove('highlighted');
        }
    });

    const cols = maxC + 1;
    const rows = maxR + 1;

    const label = tableGridPickerEl.querySelector('#tableGridLabel');
    if (label) {
        label.textContent = `${cols} × ${rows}`;
    }

    if (updateInputs) {
        const colsInput = tableGridPickerEl.querySelector('#manualTableColsInput');
        const rowsInput = tableGridPickerEl.querySelector('#manualTableRowsInput');
        if (colsInput && document.activeElement !== colsInput) {
            colsInput.value = cols;
        }
        if (rowsInput && document.activeElement !== rowsInput) {
            rowsInput.value = rows;
        }
    }
}

function insertCustomMatrixTable(rows, cols) {
    closeTableGridPicker();
    if (!editorView) return;

    let tableMd = '\n';
    // Header row
    tableMd += '| ' + Array.from({ length: cols }, (_, i) => `Column ${i + 1}`).join(' | ') + ' |\n';
    // Separator row
    tableMd += '| ' + Array.from({ length: cols }, () => '---').join(' | ') + ' |\n';
    // Data rows (total rows = 1 header + (rows - 1) data rows)
    const dataRows = Math.max(1, rows - 1);
    for (let r = 0; r < dataRows; r++) {
        tableMd += '| ' + Array.from({ length: cols }, (_, i) => `Item ${r + 1}-${i + 1}`).join(' | ') + ' |\n';
    }
    tableMd += '\n';

    const { state } = editorView;
    const from = (typeof slashTriggerPos === 'number' && slashTriggerPos >= 0) ? slashTriggerPos : state.selection.main.from;
    const to = state.selection.main.to;

    editorView.dispatch({
        changes: { from, to, insert: tableMd },
        selection: { anchor: from + 3, head: from + 11 }
    });
    slashTriggerPos = null;
    editorView.focus();
}

function openTableGridPicker(pos) {
    const el = ensureTableGridPickerElement();
    if (!el || !editorView) return;

    justOpenedTablePicker = true;
    setTimeout(() => { justOpenedTablePicker = false; }, 200);

    highlightMatrixCells(2, 2, true); // Default highlight 3x3

    let top = 120;
    let left = 40;
    const targetPos = (typeof pos === 'number' && pos >= 0) ? pos : editorView.state.selection.main.head;
    const coords = editorView.coordsAtPos(targetPos) || editorView.coordsAtPos(editorView.state.selection.main.head);
    if (coords) {
        top = coords.bottom + 6;
        left = coords.left;
    } else {
        const rect = editorView.dom.getBoundingClientRect();
        top = rect.top + 60;
        left = rect.left + 40;
    }

    if (left + 270 > window.innerWidth - 16) left = window.innerWidth - 270 - 16;
    if (left < 16) left = 16;
    if (top + 280 > window.innerHeight - 16) top = Math.max(16, (coords ? coords.top : top) - 280 - 6);
    el.style.top = `${top}px`;
    el.style.left = `${left}px`;

    el.classList.remove('hidden');
}

function closeTableGridPicker() {
    if (tableGridPickerEl) {
        tableGridPickerEl.classList.add('hidden');
    }
}

// =====================================================
// MS Word Smart List Continuation & Tab Indent/Outdent
// =====================================================
function handleSmartListEnter() {
    if (!editorView) return false;
    const { state } = editorView;
    const pos = state.selection.main.head;
    const line = state.doc.lineAt(pos);

    // List item regex:
    // Indentation, bullet (- or * or + or 1.), space, optional task checkbox [- [ ]], content
    const match = line.text.match(/^(\s*)([-*+]|\d+\.)(\s+)(?:(\[[ x]\]\s+))?(.*)$/);
    if (!match) return false;

    const indent = match[1];
    const marker = match[2];
    const space = match[3];
    const isTask = !!match[4];
    const itemContent = match[5];

    // Case 1: Empty bullet -> clean exit
    if (itemContent.trim().length === 0) {
        editorView.dispatch({
            changes: { from: line.from, to: line.to, insert: '' },
            selection: { anchor: line.from }
        });
        return true;
    }

    // Case 2: Numbered list -> increment number (1. -> 2.)
    let nextPrefix = '';
    const num = parseInt(marker, 10);
    if (!isNaN(num)) {
        nextPrefix = `${indent}${num + 1}.${space}`;
    } else if (isTask) {
        nextPrefix = `${indent}- [ ] `;
    } else {
        nextPrefix = `${indent}${marker}${space}`;
    }

    const insertText = '\n' + nextPrefix;
    editorView.dispatch({
        changes: { from: pos, insert: insertText },
        selection: { anchor: pos + insertText.length }
    });
    return true;
}

function handleSmartListIndent(isOutdent) {
    if (!editorView) return false;
    const { state } = editorView;
    const pos = state.selection.main.head;
    const line = state.doc.lineAt(pos);

    const isList = /^(\s*)([-*+]|\d+\.)(\s+)/.test(line.text);
    if (!isList) return false;

    if (isOutdent) {
        if (line.text.startsWith('  ')) {
            editorView.dispatch({
                changes: { from: line.from, to: line.from + 2, insert: '' },
                selection: { anchor: Math.max(line.from, pos - 2) }
            });
            return true;
        } else if (line.text.startsWith(' ')) {
            editorView.dispatch({
                changes: { from: line.from, to: line.from + 1, insert: '' },
                selection: { anchor: Math.max(line.from, pos - 1) }
            });
            return true;
        }
        return false;
    } else {
        editorView.dispatch({
            changes: { from: line.from, insert: '  ' },
            selection: { anchor: pos + 2 }
        });
        return true;
    }
}

// =====================================================
// MS Word Auto-Correct Ligatures & Symbols
// =====================================================
function checkAutoCorrect(update) {
    if (!update.docChanged || !editorView) return;
    if (update.transactions && update.transactions.some(tr => tr.isUserEvent('undo') || tr.isUserEvent('redo'))) return;

    const pos = update.state.selection.main.head;
    const doc = update.state.doc;
    if (isInsideCodeOrMath(doc, pos)) return;

    const line = doc.lineAt(pos);
    const textBefore = line.text.slice(0, pos - line.from);

    const REPLACEMENTS = [
        { trigger: '-> ', replace: '→ ' },
        { trigger: '<- ', replace: '← ' },
        { trigger: '=> ', replace: '⇒ ' },
        { trigger: '!= ', replace: '≠ ' },
        { trigger: '+- ', replace: '± ' },
        { trigger: '(c) ', replace: '© ' },
        { trigger: '(r) ', replace: '® ' },
        { trigger: '(tm) ', replace: '™ ' },
        { trigger: '... ', replace: '… ' }
    ];

    for (const item of REPLACEMENTS) {
        if (textBefore.endsWith(item.trigger)) {
            const from = pos - item.trigger.length;
            const to = pos;
            setTimeout(() => {
                if (editorView) {
                    editorView.dispatch({
                        changes: { from, to, insert: item.replace },
                        selection: { anchor: from + item.replace.length }
                    });
                }
            }, 0);
            break;
        }
    }
}

// =====================================================
// In-Editor Find & Replace Engine (Ctrl+F / Ctrl+H)
// =====================================================
let findMatches = [];
let findMatchIndex = -1;
let findCaseSensitive = false;
let findWholeWord = false;

export function initFindReplace() {
    const bar = document.getElementById('editorFindReplaceBar');
    const findInput = document.getElementById('editorFindInput');
    const replaceInput = document.getElementById('editorReplaceInput');
    const triggerBtn = document.getElementById('editorFindTriggerBtn');
    const closeBtn = document.getElementById('closeFindReplaceBtn');
    const nextBtn = document.getElementById('findNextBtn');
    const prevBtn = document.getElementById('findPrevBtn');
    const caseBtn = document.getElementById('findCaseToggleBtn');
    const wordBtn = document.getElementById('findWordToggleBtn');
    const toggleReplaceBtn = document.getElementById('toggleReplaceModeBtn');
    const replaceSingleBtn = document.getElementById('replaceSingleBtn');
    const replaceAllBtn = document.getElementById('replaceAllBtn');
    const replaceRow = document.getElementById('editorReplaceRow');

    if (!bar || !findInput) return;

    if (triggerBtn) {
        triggerBtn.onclick = () => openFindReplace(false);
    }
    if (closeBtn) {
        closeBtn.onclick = closeFindReplace;
    }
    if (nextBtn) {
        nextBtn.onclick = () => navigateFindMatch(1);
    }
    if (prevBtn) {
        prevBtn.onclick = () => navigateFindMatch(-1);
    }
    if (caseBtn) {
        caseBtn.onclick = () => {
            findCaseSensitive = !findCaseSensitive;
            caseBtn.classList.toggle('text-accent-light', findCaseSensitive);
            caseBtn.classList.toggle('bg-white/10', findCaseSensitive);
            executeFind();
        };
    }
    if (wordBtn) {
        wordBtn.onclick = () => {
            findWholeWord = !findWholeWord;
            wordBtn.classList.toggle('text-accent-light', findWholeWord);
            wordBtn.classList.toggle('bg-white/10', findWholeWord);
            executeFind();
        };
    }
    if (toggleReplaceBtn) {
        toggleReplaceBtn.onclick = () => {
            replaceRow.classList.toggle('hidden');
            if (!replaceRow.classList.contains('hidden') && replaceInput) {
                replaceInput.focus();
            }
        };
    }
    if (replaceSingleBtn) {
        replaceSingleBtn.onclick = replaceCurrentMatch;
    }
    if (replaceAllBtn) {
        replaceAllBtn.onclick = replaceAllMatches;
    }

    findInput.addEventListener('input', executeFind);
    // Ctrl/Cmd+H (replace) and Ctrl/Cmd+F also work while focus is inside the find bar
    const onFindBarShortcut = (e) => {
        if (!(e.ctrlKey || e.metaKey) || e.altKey) return false;
        const k = e.key.toLowerCase();
        if (k === 'h') { e.preventDefault(); openFindReplace(true); return true; }
        if (k === 'f') { e.preventDefault(); openFindReplace(false); return true; }
        return false;
    };
    findInput.addEventListener('keydown', (e) => {
        if (onFindBarShortcut(e)) return;
        if (e.key === 'Enter') {
            e.preventDefault();
            navigateFindMatch(e.shiftKey ? -1 : 1);
        } else if (e.key === 'Escape') {
            closeFindReplace();
        }
    });

    if (replaceInput) {
        replaceInput.addEventListener('keydown', (e) => {
            if (onFindBarShortcut(e)) return;
            if (e.key === 'Enter') {
                e.preventDefault();
                replaceCurrentMatch();
            } else if (e.key === 'Escape') {
                closeFindReplace();
            }
        });
    }
}

export function openFindReplace(isReplaceMode = false) {
    const bar = document.getElementById('editorFindReplaceBar');
    const findInput = document.getElementById('editorFindInput');
    const replaceRow = document.getElementById('editorReplaceRow');
    if (!bar || !findInput) return;

    bar.classList.remove('hidden');
    bar.classList.add('flex');

    if (isReplaceMode && replaceRow) {
        replaceRow.classList.remove('hidden');
    }

    if (editorView) {
        const sel = editorView.state.selection.main;
        if (!sel.empty) {
            const selectedText = editorView.state.sliceDoc(sel.from, sel.to);
            if (selectedText.length < 100) {
                findInput.value = selectedText;
            }
        }
    }

    findInput.focus();
    findInput.select();
    executeFind();
}

export function closeFindReplace() {
    const bar = document.getElementById('editorFindReplaceBar');
    if (bar) {
        bar.classList.add('hidden');
        bar.classList.remove('flex');
    }
    findMatches = [];
    findMatchIndex = -1;
    const matchCountEl = document.getElementById('editorFindMatchCount');
    if (matchCountEl) matchCountEl.textContent = '0/0';
    if (editorView) editorView.focus();
}

function executeFind() {
    const findInput = document.getElementById('editorFindInput');
    const matchCountEl = document.getElementById('editorFindMatchCount');
    if (!findInput || !editorView) return;

    const query = findInput.value;
    findMatches = [];
    findMatchIndex = -1;

    if (!query) {
        if (matchCountEl) matchCountEl.textContent = '0/0';
        return;
    }

    const docText = editorView.state.doc.toString();
    const flags = findCaseSensitive ? 'g' : 'gi';
    let regex;
    try {
        const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        regex = new RegExp(findWholeWord ? `\\b${escaped}\\b` : escaped, flags);
    } catch (e) {
        return;
    }

    let match;
    while ((match = regex.exec(docText)) !== null) {
        findMatches.push({ from: match.index, to: match.index + match[0].length });
    }

    if (findMatches.length > 0) {
        const curHead = editorView.state.selection.main.head;
        const closestIdx = findMatches.findIndex(m => m.from >= curHead);
        findMatchIndex = closestIdx !== -1 ? closestIdx : 0;
        selectFindMatch(findMatchIndex);
    } else {
        if (matchCountEl) matchCountEl.textContent = '0/0';
    }
}

function selectFindMatch(idx) {
    if (!editorView || idx < 0 || idx >= findMatches.length) return;
    const match = findMatches[idx];
    findMatchIndex = idx;

    const matchCountEl = document.getElementById('editorFindMatchCount');
    if (matchCountEl) {
        matchCountEl.textContent = `${idx + 1}/${findMatches.length}`;
    }

    editorView.dispatch({
        selection: { anchor: match.from, head: match.to },
        scrollIntoView: true
    });
}

function navigateFindMatch(direction) {
    if (findMatches.length === 0) return;
    findMatchIndex = (findMatchIndex + direction + findMatches.length) % findMatches.length;
    selectFindMatch(findMatchIndex);
}

function replaceCurrentMatch() {
    if (!editorView || findMatchIndex < 0 || findMatchIndex >= findMatches.length) return;
    const replaceInput = document.getElementById('editorReplaceInput');
    const replaceText = replaceInput ? replaceInput.value : '';
    const match = findMatches[findMatchIndex];

    editorView.dispatch({
        changes: { from: match.from, to: match.to, insert: replaceText },
        selection: { anchor: match.from + replaceText.length }
    });

    executeFind();
}

function replaceAllMatches() {
    if (!editorView || findMatches.length === 0) return;
    const replaceInput = document.getElementById('editorReplaceInput');
    const replaceText = replaceInput ? replaceInput.value : '';

    const changes = findMatches.map(m => ({ from: m.from, to: m.to, insert: replaceText }));
    editorView.dispatch({ changes });

    executeFind();
}

// Parallel module preloader: fetch all CodeMirror 6 modules concurrently on script load
const cmModulesPromise = Promise.all([
    import('https://esm.sh/@codemirror/state@6.7.6'),
    import('https://esm.sh/@codemirror/view@6.44.2'),
    import('https://esm.sh/@codemirror/commands@6.11.2'),
    import('https://esm.sh/codemirror@6.0.2'),
    import('https://esm.sh/@codemirror/lang-markdown@6.5.3'),
    import('https://esm.sh/@codemirror/theme-one-dark@6.1.3')
]);

export async function setupEditor(container, initialContent, onChange) {
    if (!container) return null;

    const [
        { EditorState, Compartment, Prec },
        { EditorView, keymap, ViewPlugin, Decoration },
        { defaultKeymap },
        { basicSetup },
        { markdown },
        { oneDark }
    ] = await cmModulesPromise;

    themeCompartment = new Compartment();
    oneDarkTheme = oneDark;
    liveCompartment = new Compartment();
    liveExtension = createLiveFormatPlugin(ViewPlugin, Decoration);

    const isDark = document.documentElement.classList.contains('dark');

    // CodeMirror Slash Command Keyboard Interceptor (Highest Precedence)
    const slashKeymap = [
        {
            key: 'Mod-f',
            run: () => {
                openFindReplace(false);
                return true;
            }
        },
        {
            key: 'Mod-h',
            run: () => {
                openFindReplace(true);
                return true;
            }
        },
        // Keys owned by app-level shortcuts (shortcuts.js): stop CodeMirror's own binding
        // (comment toggle / select matches) from also running
        { key: 'Mod-/', run: () => true },
        { key: 'Mod-Shift-l', run: () => true },
        // Ctrl+U / Ctrl+I are underline / italic here; CodeMirror's defaults (undo selection,
        // select parent syntax) would change the selection before the formatter reads it
        // CodeMirror also matches Mod-h / Mod-f when Shift is held, which would pop the find bar open
        { key: 'Mod-Shift-h', run: () => true },
        { key: 'Mod-Shift-f', run: () => true },
        { key: 'Mod-u', run: () => true },
        { key: 'Mod-i', run: () => true },
        {
            key: 'ArrowDown',
            run: () => {
                if (!isSlashMenuOpen || slashFilteredItems.length === 0) return false;
                slashSelectedIndex = (slashSelectedIndex + 1) % slashFilteredItems.length;
                updateSlashMenuSelection();
                return true;
            }
        },
        {
            key: 'ArrowUp',
            run: () => {
                if (!isSlashMenuOpen || slashFilteredItems.length === 0) return false;
                slashSelectedIndex = (slashSelectedIndex - 1 + slashFilteredItems.length) % slashFilteredItems.length;
                updateSlashMenuSelection();
                return true;
            }
        },
        {
            key: 'Enter',
            run: () => {
                if (isSlashMenuOpen && slashFilteredItems.length > 0) {
                    const item = slashFilteredItems[slashSelectedIndex] || slashFilteredItems[0];
                    if (item) {
                        executeSlashCommand(item);
                        return true;
                    }
                }
                // MS Word Smart List Continuation
                if (handleSmartListEnter()) {
                    return true;
                }
                return false;
            }
        },
        {
            key: 'Tab',
            run: () => {
                if (isSlashMenuOpen && slashFilteredItems.length > 0) {
                    const item = slashFilteredItems[slashSelectedIndex] || slashFilteredItems[0];
                    if (item) {
                        executeSlashCommand(item);
                        return true;
                    }
                }
                // MS Word Smart List Indent
                if (handleSmartListIndent(false)) {
                    return true;
                }
                return false;
            }
        },
        {
            key: 'Shift-Tab',
            run: () => {
                // MS Word Smart List Outdent
                if (handleSmartListIndent(true)) {
                    return true;
                }
                return false;
            }
        },
        {
            key: 'Escape',
            run: () => {
                let handled = false;
                if (isSlashMenuOpen) {
                    if (editorView) slashDismissedPos = editorView.state.selection.main.head;
                    closeSlashMenu();
                    handled = true;
                }
                if (tableGridPickerEl && !tableGridPickerEl.classList.contains('hidden')) {
                    closeTableGridPicker();
                    handled = true;
                }
                const headingMenu = document.getElementById('bubbleHeadingMenu');
                if (headingMenu && !headingMenu.classList.contains('hidden')) {
                    closeBubbleHeadingMenu();
                    handled = true;
                }
                if (selectionBubbleEl && !selectionBubbleEl.classList.contains('hidden')) {
                    hideSelectionBubble();
                    handled = true;
                }
                const findBar = document.getElementById('editorFindReplaceBar');
                if (findBar && !findBar.classList.contains('hidden')) {
                    closeFindReplace();
                    handled = true;
                }
                const imgModal = document.getElementById('insertImageModal');
                if (imgModal && !imgModal.classList.contains('hidden')) {
                    closeImageModal();
                    handled = true;
                }
                const linkModal = document.getElementById('insertLinkModal');
                if (linkModal && !linkModal.classList.contains('hidden')) {
                    closeLinkModal();
                    handled = true;
                }
                return handled;
            }
        }
    ];

    const updateListener = EditorView.updateListener.of((update) => {
        if (update.docChanged && !isProgrammaticChange && typeof onChange === 'function') {
            onChange(update.state.doc.toString());
        }

        // MS Word Auto-Correct Ligatures & Symbols
        if (update.docChanged && !isProgrammaticChange) {
            checkAutoCorrect(update);
        }

        // Live Obsidian-style cursor tracking (Ln X, Col Y) & Slash Command Detection
        if (update.selectionSet || update.docChanged) {
            try {
                const pos = update.state.selection.main.head;
                const line = update.state.doc.lineAt(pos);
                const col = pos - line.from + 1;
                const cursorPosEl = document.getElementById('statCursorPos');
                if (cursorPosEl) {
                    cursorPosEl.textContent = `Ln ${line.number}, Col ${col}`;
                }

                // If user moved cursor away from dismissed pos or edited doc, reset dismiss flag
                if (slashDismissedPos !== null && (update.docChanged || pos !== slashDismissedPos)) {
                    slashDismissedPos = null;
                }

                // MS Word Floating Bubble Toolbar for active selections
                const sel = update.state.selection.main;
                if (!sel.empty) {
                    if (isSlashMenuOpen) closeSlashMenu();
                    showSelectionBubble(sel.from, sel.to);
                    return;
                } else {
                    hideSelectionBubble();
                }

                // Do not trigger inside code blocks, display math, or inline code
                if (isInsideCodeOrMath(update.state.doc, pos)) {
                    if (isSlashMenuOpen) closeSlashMenu();
                    return;
                }

                // If user explicitly dismissed slash menu at this position, keep it closed
                if (slashDismissedPos !== null && pos === slashDismissedPos) {
                    return;
                }

                // Check for Slash Command trigger (/...)
                // Matches start of line (/), list items (- /), or after whitespace/parentheses ( / or (/)
                const textBefore = line.text.slice(0, pos - line.from);
                const slashMatch = textBefore.match(/(?:^|[\s\t\(\[\{]|^[-*+]\s+)\/([a-zA-Z0-9_-]*)$/);

                if (slashMatch) {
                    const query = slashMatch[1];
                    slashTriggerPos = pos - query.length - 1;
                    openSlashMenu(query, pos);
                } else if (isSlashMenuOpen) {
                    closeSlashMenu();
                }
            } catch (e) {
                // Ignore transient selection error during initialization
            }
        }
    });

    editorView = new EditorView({
        state: EditorState.create({
            doc: initialContent || '',
            extensions: [
                basicSetup,
                EditorView.lineWrapping,
                liveCompartment.of(getLiveFormat() ? liveExtension : []),
                markdown(),
                themeCompartment.of(isDark ? oneDarkTheme : []),
                Prec.highest(keymap.of(slashKeymap)),
                updateListener,
                EditorView.theme({
                    "&": { height: "100%", backgroundColor: "transparent" },
                    ".cm-scroller": { 
                        overflow: "auto",
                        // Driven by Settings > Editor (applyEditorTypography sets these variables)
                        fontFamily: "var(--editor-font-family, 'JetBrains Mono', 'Fira Code', monospace)",
                        fontSize: "var(--editor-font-size, 14.5px)",
                        lineHeight: "1.7"
                    },
                    ".cm-content": {
                        padding: "18px 24px"
                    },
                    ".cm-gutters": {
                        border: "none",
                        backgroundColor: "transparent"
                    },
                    ".cm-line, .cm-line *": {
                        textDecoration: "none !important"
                    }
                })
            ]
        }),
        parent: container
    });

    editorView.dom.addEventListener('mousedown', () => {
        activeSelectionSource = 'editor';
    });

    // Keep overlays properly positioned or closed on scroll
    if (editorView.scrollDOM) {
        editorView.scrollDOM.addEventListener('scroll', () => {
            if (isSlashMenuOpen) {
                closeSlashMenu();
            }
            if (tableGridPickerEl && !tableGridPickerEl.classList.contains('hidden')) {
                closeTableGridPicker();
            }
            if (editorView) {
                const sel = editorView.state.selection.main;
                if (!sel.empty) {
                    showSelectionBubble(sel.from, sel.to);
                } else {
                    hideSelectionBubble();
                }
            }
        }, { passive: true });
    }

    // Close overlays on blur or outer click
    document.addEventListener('click', (e) => {
        if (slashMenuEl && !slashMenuEl.contains(e.target)) {
            closeSlashMenu();
        }
        if (!justOpenedTablePicker && tableGridPickerEl && !tableGridPickerEl.contains(e.target)) {
            closeTableGridPicker();
        }

        const headingMenu = document.getElementById('bubbleHeadingMenu');
        const headingBtn = document.getElementById('bubbleHeadingBtn');
        const isClickOnHeadingBtn = headingBtn && headingBtn.contains(e.target);
        const isClickInsideHeadingMenu = headingMenu && headingMenu.contains(e.target);

        // DO NOT close heading menu if the click was on the heading button itself or inside the heading menu!
        if (headingMenu && !headingMenu.classList.contains('hidden')) {
            if (!isClickOnHeadingBtn && !isClickInsideHeadingMenu) {
                closeBubbleHeadingMenu();
            }
        }

        if (selectionBubbleEl && !selectionBubbleEl.classList.contains('hidden')) {
            const isClickInsideBubble = selectionBubbleEl.contains(e.target);
            const isClickInsideEditor = editorView && editorView.dom.contains(e.target);
            const previewContainer = document.getElementById('preview-container');
            const isClickInsidePreview = previewContainer && previewContainer.contains(e.target);
            if (!isClickInsideBubble && !isClickInsideHeadingMenu && !isClickInsideEditor && !isClickInsidePreview) {
                hideSelectionBubble();
            }
        }
    });

    // Image Clipboard Paste & URL Smart-Wrap Handler
    editorView.dom.addEventListener('paste', (e) => {
        const clipboardData = e.clipboardData;
        if (!clipboardData) return;

        // 1. Check for Image file in clipboard (Screenshots, copied graphics)
        if (clipboardData.items) {
            for (let i = 0; i < clipboardData.items.length; i++) {
                const item = clipboardData.items[i];
                if (item.type.startsWith('image/')) {
                    e.preventDefault();
                    const file = item.getAsFile();
                    if (!file) continue;

                    const reader = new FileReader();
                    reader.onload = (uploadEvent) => {
                        const base64Data = uploadEvent.target.result;
                        const dateStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                        const imgMarkdown = `\n![Pasted image ${dateStr}](${base64Data})\n`;
                        
                        const pos = editorView.state.selection.main.head;
                        editorView.dispatch({
                            changes: { from: pos, insert: imgMarkdown },
                            selection: { anchor: pos + imgMarkdown.length }
                        });
                        editorView.focus();
                    };
                    reader.readAsDataURL(file);
                    return;
                }
            }
        }

        // 2. Check for URL pasted over selected text -> Smart wrap into [Selected Text](URL)
        const text = clipboardData.getData('text/plain');
        if (text && /^https?:\/\/[^\s]+$/.test(text.trim())) {
            const { from, to } = editorView.state.selection.main;
            if (from !== to) {
                e.preventDefault();
                const selectedText = editorView.state.sliceDoc(from, to);
                const wrappedLink = `[${selectedText}](${text.trim()})`;
                editorView.dispatch({
                    changes: { from, to, insert: wrappedLink },
                    selection: { anchor: from + wrappedLink.length }
                });
                editorView.focus();
            }
        }
    });

    // Image Drag & Drop Handler (All types: PNG, JPG, JPEG, GIF, SVG, WebP, BMP)
    editorView.dom.addEventListener('dragover', (e) => {
        if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
        }
    });

    editorView.dom.addEventListener('drop', (e) => {
        const files = e.dataTransfer ? e.dataTransfer.files : null;
        if (!files || files.length === 0) return;

        const imageFiles = Array.from(files).filter(f => f.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|bmp|ico)$/i.test(f.name));
        if (imageFiles.length === 0) return;

        e.preventDefault();
        e.stopPropagation();

        imageFiles.forEach(file => {
            const reader = new FileReader();
            reader.onload = (loadEvent) => {
                const base64Data = loadEvent.target.result;
                const imgMarkdown = `\n![${file.name}](${base64Data})\n`;
                const pos = editorView.state.selection.main.head;
                editorView.dispatch({
                    changes: { from: pos, insert: imgMarkdown },
                    selection: { anchor: pos + imgMarkdown.length }
                });
                editorView.focus();
            };
            reader.readAsDataURL(file);
        });
    });

    initFindReplace();
    ensureSelectionBubbleElement();
    ensureTableGridPickerElement();
    initMediaModals();

    window.editor = editorView; // Maintain backwards compatibility
    return editorView;
}

// =====================================================
// Insert Image Modal (All Types: Upload, Drag & Drop, URL)
// =====================================================
export function openImageModal() {
    const modal = document.getElementById('insertImageModal');
    if (!modal) return;
    const urlInput = document.getElementById('imageUrlInput');
    const altInput = document.getElementById('imageAltInput');
    if (urlInput) urlInput.value = '';
    if (altInput) altInput.value = '';

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setTimeout(() => {
        modal.classList.remove('opacity-0');
        if (urlInput) urlInput.focus();
    }, 10);
}
window.openImageModal = openImageModal;

export function closeImageModal() {
    const modal = document.getElementById('insertImageModal');
    if (!modal) return;
    modal.classList.add('opacity-0');
    setTimeout(() => {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        if (editorView) editorView.focus();
    }, 150);
}
window.closeImageModal = closeImageModal;

// =====================================================
// Insert Link Modal (URL & Descriptive Text)
// =====================================================
export function openLinkModal() {
    const modal = document.getElementById('insertLinkModal');
    if (!modal) return;
    const textInput = document.getElementById('linkTextInput');
    const urlInput = document.getElementById('linkUrlInput');

    let selected = '';
    if (editorView) {
        const { from, to } = editorView.state.selection.main;
        selected = editorView.state.sliceDoc(from, to);
    }

    if (textInput) textInput.value = selected || '';
    if (urlInput) urlInput.value = '';

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setTimeout(() => {
        modal.classList.remove('opacity-0');
        if (selected && urlInput) {
            urlInput.focus();
        } else if (textInput) {
            textInput.focus();
        }
    }, 10);
}
window.openLinkModal = openLinkModal;

export function closeLinkModal() {
    const modal = document.getElementById('insertLinkModal');
    if (!modal) return;
    modal.classList.add('opacity-0');
    setTimeout(() => {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        if (editorView) editorView.focus();
    }, 150);
}
window.closeLinkModal = closeLinkModal;

function initMediaModals() {
    // 1. Insert Image Modal
    const closeImgBtn = document.getElementById('closeInsertImageBtn');
    const cancelImgBtn = document.getElementById('cancelInsertImageBtn');
    const confirmImgBtn = document.getElementById('confirmInsertImageBtn');
    const dropZone = document.getElementById('imageDropZone');
    const fileInput = document.getElementById('imageFileInput');
    const imgUrlInput = document.getElementById('imageUrlInput');
    const imgAltInput = document.getElementById('imageAltInput');

    if (closeImgBtn) closeImgBtn.onclick = closeImageModal;
    if (cancelImgBtn) cancelImgBtn.onclick = closeImageModal;

    const doInsertImage = () => {
        const url = (imgUrlInput?.value || '').trim();
        const alt = (imgAltInput?.value || '').trim() || 'Image description';
        if (!url) return;

        if (editorView) {
            const { from, to } = editorView.state.selection.main;
            const imgMarkdown = `\n![${alt}](${url})\n`;
            editorView.dispatch({
                changes: { from, to, insert: imgMarkdown },
                selection: { anchor: from + imgMarkdown.length }
            });
            editorView.focus();
        }
        closeImageModal();
    };

    if (confirmImgBtn) confirmImgBtn.onclick = doInsertImage;
    if (imgUrlInput) {
        imgUrlInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                doInsertImage();
            }
        });
    }

    if (dropZone && fileInput) {
        dropZone.onclick = () => fileInput.click();
        dropZone.ondragover = (e) => {
            e.preventDefault();
            dropZone.classList.add('border-emerald-400', 'bg-emerald-500/10');
        };
        dropZone.ondragleave = () => {
            dropZone.classList.remove('border-emerald-400', 'bg-emerald-500/10');
        };
        dropZone.ondrop = (e) => {
            e.preventDefault();
            dropZone.classList.remove('border-emerald-400', 'bg-emerald-500/10');
            const files = e.dataTransfer ? e.dataTransfer.files : null;
            if (files && files[0]) {
                processImageFile(files[0]);
            }
        };

        fileInput.onchange = () => {
            if (fileInput.files && fileInput.files[0]) {
                processImageFile(fileInput.files[0]);
            }
        };

        const processImageFile = (file) => {
            const reader = new FileReader();
            reader.onload = (loadEvt) => {
                if (imgUrlInput) imgUrlInput.value = loadEvt.target.result;
                if (imgAltInput && !imgAltInput.value) imgAltInput.value = file.name.replace(/\.[^/.]+$/, "");
            };
            reader.readAsDataURL(file);
        };
    }

    // 2. Insert Link Modal
    const closeLinkBtn = document.getElementById('closeInsertLinkBtn');
    const cancelLinkBtn = document.getElementById('cancelInsertLinkBtn');
    const confirmLinkBtn = document.getElementById('confirmInsertLinkBtn');
    const linkTextInput = document.getElementById('linkTextInput');
    const linkUrlInput = document.getElementById('linkUrlInput');

    if (closeLinkBtn) closeLinkBtn.onclick = closeLinkModal;
    if (cancelLinkBtn) cancelLinkBtn.onclick = closeLinkModal;

    const doInsertLink = () => {
        const text = (linkTextInput?.value || '').trim() || 'Link Text';
        let url = (linkUrlInput?.value || '').trim();
        if (!url) url = 'https://';
        else if (!/^https?:\/\//i.test(url) && !url.startsWith('#') && !url.startsWith('/')) {
            url = 'https://' + url;
        }

        if (editorView) {
            const { from, to } = editorView.state.selection.main;
            const linkMarkdown = `[${text}](${url})`;
            editorView.dispatch({
                changes: { from, to, insert: linkMarkdown },
                selection: { anchor: from + linkMarkdown.length }
            });
            editorView.focus();
        }
        closeLinkModal();
    };

    if (confirmLinkBtn) confirmLinkBtn.onclick = doInsertLink;
    if (linkUrlInput) {
        linkUrlInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                doInsertLink();
            }
        });
    }
    if (linkTextInput) {
        linkTextInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                doInsertLink();
            }
        });
    }
}

export function updateEditorTheme(isDark) {
    if (!editorView || !themeCompartment || !oneDarkTheme) return;
    editorView.dispatch({
        effects: themeCompartment.reconfigure(isDark ? oneDarkTheme : [])
    });
}
window.updateEditorTheme = updateEditorTheme;

let isProgrammaticChange = false;

// =====================================================
// Live formatting (Obsidian-style): render bold/italic/headings/links/... and hide the Markdown
// symbols on every line except the ones the caret / selection touches. The document is never
// modified: this is purely decorations.
// =====================================================
const LIVE_MAX_CHARS = 200000;
let liveCompartment = null;
let liveExtension = null;
let livePausedNotified = false;

export function getLiveFormat() {
    try { return localStorage.getItem('devvault_live_format') === '1'; } catch (e) { return false; }
}

export function setLiveFormat(on) {
    const enabled = !!on;
    document.body.classList.toggle('live-format', enabled);
    try { localStorage.setItem('devvault_live_format', enabled ? '1' : '0'); } catch (e) { /* ignore */ }
    if (editorView && liveCompartment && liveExtension) {
        editorView.dispatch({ effects: liveCompartment.reconfigure(enabled ? liveExtension : []) });
    }
}
window.getLiveFormat = getLiveFormat;
window.setLiveFormat = setLiveFormat;
if (document.body) document.body.classList.toggle('live-format', getLiveFormat());

function computeFencedLines(doc) {
    const fenced = new Set();
    let open = null;
    let n = 0;
    for (const text of doc.iterLines()) {
        n++;
        const m = /^\s{0,3}(`{3,}|~{3,})/.exec(text);
        if (m) {
            const ch = m[1][0];
            fenced.add(n);
            if (open === null) open = ch;
            else if (open === ch) open = null;
        } else if (open !== null) {
            fenced.add(n);
        }
    }
    return fenced;
}

// Inline spans on one line: returns [{from,to,hide:[[a,b],...],cls}] (offsets relative to the line)
function inlineSpans(text, base) {
    const out = [];
    const taken = []; // code spans: nothing else may touch them
    const overlapsTaken = (a, b) => taken.some(([x, y]) => a < y && b > x);
    const add = (re, open, close, cls, protect) => {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(text))) {
            const start = m.index + base;
            const end = start + m[0].length;
            if (overlapsTaken(start, end)) continue;
            out.push({ hide: [[start, start + open], [end - close, end]], mark: [start + open, end - close, cls] });
            if (protect) taken.push([start, end]);
        }
    };
    add(/(?<!\\)`([^`\n]+)`/g, 1, 1, 'cm-lf-code', true);
    // [text](url) — not images
    {
        const re = /(?<![!\\])\[([^\]\n]+)\]\(([^)\s]+)\)/g;
        let m;
        while ((m = re.exec(text))) {
            const start = m.index + base;
            const end = start + m[0].length;
            if (overlapsTaken(start, end)) continue;
            const textEnd = start + 1 + m[1].length;
            out.push({ hide: [[start, start + 1], [textEnd, end]], mark: [start + 1, textEnd, 'cm-lf-link'] });
        }
    }
    add(/(?<!\\)\*\*(?=\S)(.+?)(?<=\S)\*\*/g, 2, 2, 'cm-lf-bold');
    add(/(?<![\\\w])__(?=\S)(.+?)(?<=\S)__(?!\w)/g, 2, 2, 'cm-lf-bold');
    add(/(?<!\\)~~(?=\S)(.+?)(?<=\S)~~/g, 2, 2, 'cm-lf-strike');
    add(/(?<!\\)==(?=\S)(.+?)(?<=\S)==/g, 2, 2, 'cm-lf-mark');
    add(/(?<![*\\\w])\*(?=[^\s*])([^*\n]+?)(?<=[^\s*])\*(?!\*)/g, 1, 1, 'cm-lf-italic');
    add(/(?<![_\\\w])_(?=[^\s_])([^_\n]+?)(?<=[^\s_])_(?![_\w])/g, 1, 1, 'cm-lf-italic');
    return out;
}

function createLiveFormatPlugin(ViewPlugin, Decoration) {
    const hideDeco = Decoration.replace({});
    const marks = {};
    const markDeco = (cls) => marks[cls] || (marks[cls] = Decoration.mark({ class: cls }));
    const lineDecos = {};
    const lineDeco = (cls) => lineDecos[cls] || (lineDecos[cls] = Decoration.line({ class: cls }));

    function build(view, fenced) {
        const { state } = view;
        const doc = state.doc;
        if (doc.length > LIVE_MAX_CHARS) {
            if (!livePausedNotified) {
                livePausedNotified = true;
                showToast({ message: 'Live formatting is paused for very large notes.', type: 'info' });
            }
            return Decoration.none;
        }
        livePausedNotified = false;

        const active = new Set();
        for (const r of state.selection.ranges) {
            const a = doc.lineAt(r.from).number;
            const b = doc.lineAt(r.to).number;
            for (let n = a; n <= b; n++) active.add(n);
        }

        const ranges = [];
        let lastLine = 0;
        for (const vr of view.visibleRanges) {
            let pos = vr.from;
            while (pos <= vr.to) {
                const line = doc.lineAt(pos);
                pos = line.to + 1;
                if (line.number <= lastLine) continue;
                lastLine = line.number;
                if (active.has(line.number) || fenced.has(line.number)) continue;
                const text = line.text;
                if (!text || text.trimStart().startsWith('|')) continue; // tables stay raw

                let skip = 0;
                let m;
                if ((m = /^(#{1,6})[ \t]+(?=\S)/.exec(text))) {
                    skip = m[0].length;
                    ranges.push(lineDeco(`cm-lf-h${m[1].length}`).range(line.from));
                    ranges.push(hideDeco.range(line.from, line.from + skip));
                } else if ((m = /^>[ \t]?/.exec(text)) && text.length > m[0].length) {
                    skip = m[0].length;
                    ranges.push(lineDeco('cm-lf-quote').range(line.from));
                    ranges.push(hideDeco.range(line.from, line.from + skip));
                }
                const rest = text.slice(skip);
                if (!rest) continue;
                for (const s of inlineSpans(rest, line.from + skip)) {
                    for (const [a, b] of s.hide) if (b > a) ranges.push(hideDeco.range(a, b));
                    const [a, b, cls] = s.mark;
                    if (b > a) ranges.push(markDeco(cls).range(a, b));
                }
            }
        }
        return Decoration.set(ranges, true);
    }

    return ViewPlugin.fromClass(class {
        constructor(view) {
            this.fenced = computeFencedLines(view.state.doc);
            this.decorations = build(view, this.fenced);
        }
        update(u) {
            if (u.docChanged) this.fenced = computeFencedLines(u.state.doc);
            if (u.docChanged || u.viewportChanged || u.selectionSet) {
                this.decorations = build(u.view, this.fenced);
            }
        }
    }, { decorations: (v) => v.decorations });
}

// Line numbers / fold gutter are hidden by default; the setting is a body class (see style.css)
export function getLineNumbers() {
    try { return localStorage.getItem('devvault_line_numbers') === '1'; } catch (e) { return false; }
}

export function setLineNumbers(on) {
    const enabled = !!on;
    document.body.classList.toggle('show-line-numbers', enabled);
    try { localStorage.setItem('devvault_line_numbers', enabled ? '1' : '0'); } catch (e) { /* ignore */ }
    if (editorView) editorView.requestMeasure();
}
window.getLineNumbers = getLineNumbers;
window.setLineNumbers = setLineNumbers;
if (document.body) document.body.classList.toggle('show-line-numbers', getLineNumbers());

export function setEditorContent(content) {
    if (!editorView) return;
    isProgrammaticChange = true;
    try {
        editorView.dispatch({
            changes: { from: 0, to: editorView.state.doc.length, insert: content || '' }
        });
    } finally {
        isProgrammaticChange = false;
    }
}

export function getEditorContent() {
    if (!editorView) return '';
    return editorView.state.doc.toString();
}

export function focusEditor() {
    if (editorView) editorView.focus();
}

function onFormattingApplied() {
    if (!editorView) return;
    editorView.focus();
    updateBubbleActiveStates();
    if (typeof window.renderNotePreviewImmediate === 'function') {
        window.renderNotePreviewImmediate();
    }
    if (activeSelectionSource === 'preview' && lastPreviewRect) {
        showPreviewSelectionBubble(lastPreviewRect);
    }
}

export function applyHeadingLevel(level) {
    if (!editorView) return;
    const { state } = editorView;
    const { from, to } = state.selection.main;
    const doc = state.doc;

    const startLine = doc.lineAt(from);
    const endLine = doc.lineAt(to);

    let prefix = '';
    if (level !== 'p' && level !== 'paragraph') {
        const hNum = parseInt(level.replace('h', ''), 10) || 1;
        prefix = '#'.repeat(hNum) + ' ';
    }

    // MULTI-LINE SELECTION: Convert all lines in selection
    if (startLine.number !== endLine.number) {
        const changes = [];
        let firstLinePrefixDelta = 0;
        let lastLinePrefixDelta = 0;

        for (let l = startLine.number; l <= endLine.number; l++) {
            const line = doc.line(l);
            const lineText = line.text;
            const currentPrefixMatch = lineText.match(/^\s*(#{1,6}\s+|>\s+|[-*+]\s+(?:\[[ x]\]\s+)?)/);
            const oldPrefixLen = currentPrefixMatch ? currentPrefixMatch[0].length : 0;
            const rawContent = lineText.replace(/^\s*(#{1,6}\s+|>\s+|[-*+]\s+(?:\[[ x]\]\s+)?)/, '');
            const newLineText = rawContent ? (prefix + rawContent) : '';
            changes.push({ from: line.from, to: line.to, insert: newLineText });

            if (l === startLine.number) {
                firstLinePrefixDelta = prefix.length - oldPrefixLen;
            }
            if (l === endLine.number) {
                lastLinePrefixDelta = prefix.length - oldPrefixLen;
            }
        }

        const newFrom = Math.max(startLine.from, from + firstLinePrefixDelta);
        const newTo = Math.max(newFrom, to + lastLinePrefixDelta);

        editorView.dispatch({
            changes,
            selection: { anchor: newFrom, head: newTo }
        });
        onFormattingApplied();
        return;
    }

    // SINGLE LINE: Apply heading/paragraph to the line (MS Word style)
    const line = startLine;
    const lineText = line.text;

    // Detect existing heading or list prefix on this line
    const headingMatch = lineText.match(/^\s*(#{1,6})\s+/);
    const currentLevel = headingMatch ? `h${headingMatch[1].length}` : 'p';
    const oldPrefixMatch = lineText.match(/^\s*(#{1,6}\s+|>\s+|[-*+]\s+(?:\[[ x]\]\s+)?)/);
    const oldPrefixLen = oldPrefixMatch ? oldPrefixMatch[0].length : 0;
    const rawContent = lineText.replace(/^\s*(#{1,6}\s+|>\s+|[-*+]\s+(?:\[[ x]\]\s+)?)/, '');

    // Toggle logic: if user selects the same active heading level, toggle back to paragraph
    let targetPrefix = prefix;
    if (currentLevel === level && level !== 'p' && level !== 'paragraph') {
        targetPrefix = '';
    }

    const newLineText = rawContent ? (targetPrefix + rawContent) : '';
    const prefixDelta = targetPrefix.length - oldPrefixLen;

    // Calculate new selection coordinates matching the user's highlighted text or cursor
    let newAnchor = from;
    let newHead = to;

    if (from === to) {
        // Cursor position: offset by prefixDelta
        const offsetInLine = from - line.from;
        if (offsetInLine <= oldPrefixLen) {
            newAnchor = newHead = line.from + targetPrefix.length;
        } else {
            newAnchor = newHead = Math.min(line.from + offsetInLine + prefixDelta, line.from + newLineText.length);
        }
    } else {
        // Range selection: keep the exact selected text highlighted (do NOT force-select entire line)
        const selStartInLine = from - line.from;
        const selEndInLine = to - line.from;

        const selStartInContent = Math.max(0, selStartInLine - oldPrefixLen);
        const selEndInContent = Math.max(0, selEndInLine - oldPrefixLen);

        newAnchor = line.from + targetPrefix.length + selStartInContent;
        newHead = Math.min(line.from + targetPrefix.length + selEndInContent, line.from + newLineText.length);
    }

    editorView.dispatch({
        changes: { from: line.from, to: line.to, insert: newLineText },
        selection: (newAnchor < newHead)
            ? { anchor: newAnchor, head: newHead }
            : { anchor: newAnchor }
    });

    onFormattingApplied();
}

export function applyFormatting(formatType) {
    if (!editorView) return;

    // Direct headings H1-H6 or Paragraph
    if (['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'paragraph'].includes(formatType)) {
        applyHeadingLevel(formatType);
        return;
    }

    const originalFocus = editorView.focus.bind(editorView);
    // onFormattingApplied() itself calls editorView.focus(); guard against re-entering this wrapper
    let inFormattingHook = false;
    editorView.focus = () => {
        originalFocus();
        if (inFormattingHook) return;
        inFormattingHook = true;
        try {
            onFormattingApplied();
        } finally {
            inFormattingHook = false;
        }
    };

    try {
        const { state } = editorView;
        const { from, to } = state.selection.main;
        const selected = state.sliceDoc(from, to);

    // Helpers for line-level formatting (Quote, Task)
    const isLineLevel = ['quote', 'task'].includes(formatType);

    if (isLineLevel) {
        const line = state.doc.lineAt(from);
        let prefix = '';
        switch (formatType) {
            case 'quote': prefix = '> '; break;
            case 'task': prefix = '- [ ] '; break;
        }

        const currentText = line.text;
        const oldOffset = from - line.from;
        let changes;
        let newText;
        let newOffset;
        if (currentText.startsWith(prefix)) {
            // Toggle off: remove the prefix; the caret moves left by the same amount
            newText = currentText.slice(prefix.length);
            changes = { from: line.from, to: line.from + prefix.length, insert: '' };
            newOffset = oldOffset - prefix.length;
        } else {
            // Strip any conflicting heading/quote/task prefix before applying the new one
            const cleanedText = currentText.replace(/^(#{1,6}\s+|>\s+|- \[[ x]\]\s+)/, '');
            const removedLen = currentText.length - cleanedText.length;
            newText = prefix + cleanedText;
            changes = { from: line.from, to: line.to, insert: newText };
            newOffset = oldOffset - removedLen + prefix.length;
        }
        // Clamp to the *new* line (the old calculation could point past the end of the
        // document, which throws "Selection points outside of document" and drops the edit)
        newOffset = Math.max(0, Math.min(newOffset, newText.length));
        editorView.dispatch({
            changes,
            selection: { anchor: line.from + newOffset }
        });
        editorView.focus();
        return;
    }

    // Helper: Bi-directional smart inline toggle (Bold, Strike, Code)
    function toggleInline(wrapper, placeholder) {
        const wLen = wrapper.length;
        // Check surrounding: text is directly between wrapper tokens (e.g. **|word|**)
        const hasSurrounding = from >= wLen &&
            state.sliceDoc(from - wLen, from) === wrapper &&
            state.sliceDoc(to, to + wLen) === wrapper;

        if (hasSurrounding) {
            editorView.dispatch({
                changes: [
                    { from: from - wLen, to: from, insert: '' },
                    { from: to, to: to + wLen, insert: '' }
                ],
                selection: { anchor: from - wLen, head: to - wLen }
            });
            editorView.focus();
            return;
        }

        if (selected) {
            // Check if selected itself starts and ends with wrapper (e.g. |**word**|)
            if (selected.length >= wLen * 2 && selected.startsWith(wrapper) && selected.endsWith(wrapper)) {
                const unwrapped = selected.slice(wLen, -wLen);
                editorView.dispatch({
                    changes: { from, to, insert: unwrapped },
                    selection: { anchor: from, head: from + unwrapped.length }
                });
                editorView.focus();
                return;
            }

            // Otherwise, wrap selection and keep inner text selected
            const wrapped = `${wrapper}${selected}${wrapper}`;
            editorView.dispatch({
                changes: { from, to, insert: wrapped },
                selection: { anchor: from + wLen, head: to + wLen }
            });
            editorView.focus();
            return;
        }

        // Empty selection: insert with placeholder selected
        const inserted = `${wrapper}${placeholder}${wrapper}`;
        editorView.dispatch({
            changes: { from, to, insert: inserted },
            selection: { anchor: from + wLen, head: from + wLen + placeholder.length }
        });
        editorView.focus();
    }

    // Helper: Bi-directional smart italic toggle (distinguishes * from **)
    function toggleItalic(placeholder) {
        const hasSurrounding = from >= 1 &&
            state.sliceDoc(from - 1, from) === '*' &&
            state.sliceDoc(to, to + 1) === '*' &&
            (from < 2 || state.sliceDoc(from - 2, from - 1) !== '*') &&
            state.sliceDoc(to + 1, to + 2) !== '*';

        if (hasSurrounding) {
            editorView.dispatch({
                changes: [
                    { from: from - 1, to: from, insert: '' },
                    { from: to, to: to + 1, insert: '' }
                ],
                selection: { anchor: from - 1, head: to - 1 }
            });
            editorView.focus();
            return;
        }

        if (selected) {
            if (selected.length >= 2 && selected.startsWith('*') && selected.endsWith('*') &&
                !selected.startsWith('**') && !selected.endsWith('**')) {
                const unwrapped = selected.slice(1, -1);
                editorView.dispatch({
                    changes: { from, to, insert: unwrapped },
                    selection: { anchor: from, head: from + unwrapped.length }
                });
                editorView.focus();
                return;
            }

            const wrapped = `*${selected}*`;
            editorView.dispatch({
                changes: { from, to, insert: wrapped },
                selection: { anchor: from + 1, head: to + 1 }
            });
            editorView.focus();
            return;
        }

        const inserted = `*${placeholder}*`;
        editorView.dispatch({
            changes: { from, to, insert: inserted },
            selection: { anchor: from + 1, head: from + 1 + placeholder.length }
        });
        editorView.focus();
    }

    switch (formatType) {
        case 'bold':
            toggleInline('**', 'bold text');
            return;
        case 'italic':
            toggleItalic('italic text');
            return;
        case 'underline': {
            const openTag = '<u>';
            const closeTag = '</u>';
            const hasSurrounding = from >= 3 &&
                state.sliceDoc(from - 3, from) === openTag &&
                state.sliceDoc(to, to + 4) === closeTag;

            if (hasSurrounding) {
                editorView.dispatch({
                    changes: [
                        { from: from - 3, to: from, insert: '' },
                        { from: to, to: to + 4, insert: '' }
                    ],
                    selection: { anchor: from - 3, head: to - 3 }
                });
                editorView.focus();
                return;
            }

            if (selected) {
                if (selected.startsWith(openTag) && selected.endsWith(closeTag)) {
                    const unwrapped = selected.slice(3, -4);
                    editorView.dispatch({
                        changes: { from, to, insert: unwrapped },
                        selection: { anchor: from, head: from + unwrapped.length }
                    });
                    editorView.focus();
                    return;
                }
                const wrapped = `<u>${selected}</u>`;
                editorView.dispatch({
                    changes: { from, to, insert: wrapped },
                    selection: { anchor: from + 3, head: to + 3 }
                });
                editorView.focus();
                return;
            }

            const inserted = '<u>underlined text</u>';
            editorView.dispatch({
                changes: { from, to, insert: inserted },
                selection: { anchor: from + 3, head: from + 3 + 'underlined text'.length }
            });
            editorView.focus();
            return;
        }
        case 'strike':
            toggleInline('~~', 'strikethrough');
            return;
        case 'highlight': {
            const openTag = '<mark class="highlight">';
            const closeTag = '</mark>';
            const openLen = openTag.length;
            const closeLen = closeTag.length;

            const hasSurrounding = from >= openLen &&
                state.sliceDoc(from - openLen, from) === openTag &&
                state.sliceDoc(to, to + closeLen) === closeTag;

            if (hasSurrounding) {
                editorView.dispatch({
                    changes: [
                        { from: from - openLen, to: from, insert: '' },
                        { from: to, to: to + closeLen, insert: '' }
                    ],
                    selection: { anchor: from - openLen, head: to - openLen }
                });
                editorView.focus();
                return;
            }

            if (selected) {
                if (selected.startsWith(openTag) && selected.endsWith(closeTag)) {
                    const unwrapped = selected.slice(openLen, -closeLen);
                    editorView.dispatch({
                        changes: { from, to, insert: unwrapped },
                        selection: { anchor: from, head: from + unwrapped.length }
                    });
                    editorView.focus();
                    return;
                }
                const wrapped = `${openTag}${selected}${closeTag}`;
                editorView.dispatch({
                    changes: { from, to, insert: wrapped },
                    selection: { anchor: from + openLen, head: to + openLen }
                });
                editorView.focus();
                return;
            }

            const inserted = `${openTag}highlighted text${closeTag}`;
            editorView.dispatch({
                changes: { from, to, insert: inserted },
                selection: { anchor: from + openLen, head: from + openLen + 'highlighted text'.length }
            });
            editorView.focus();
            return;
        }
        case 'heading-cycle': {
            const line = state.doc.lineAt(from);
            const text = line.text;
            let nextLevel = 'h1';

            if (text.startsWith('###### ')) {
                nextLevel = 'p';
            } else if (text.startsWith('##### ')) {
                nextLevel = 'h6';
            } else if (text.startsWith('#### ')) {
                nextLevel = 'h5';
            } else if (text.startsWith('### ')) {
                nextLevel = 'h4';
            } else if (text.startsWith('## ')) {
                nextLevel = 'h3';
            } else if (text.startsWith('# ')) {
                nextLevel = 'h2';
            } else {
                nextLevel = 'h1';
            }

            applyHeadingLevel(nextLevel);
            return;
        }
        case 'case-cycle': {
            if (!selected) return;
            let transformed = '';
            if (selected === selected.toUpperCase() && selected !== selected.toLowerCase()) {
                transformed = selected.toLowerCase();
            } else if (selected === selected.toLowerCase()) {
                transformed = selected.replace(/\b\w/g, char => char.toUpperCase());
            } else {
                transformed = selected.toUpperCase();
            }
            editorView.dispatch({
                changes: { from, to, insert: transformed },
                selection: { anchor: from, head: from + transformed.length }
            });
            editorView.focus();
            return;
        }
        case 'code':
            toggleInline('`', 'code');
            return;
        case 'link': {
            openLinkModal();
            return;
        }
        case 'codeblock': {
            const cbRegex = /^```[a-zA-Z]*\n([\s\S]*?)\n```$/;
            if (selected) {
                const trimmed = selected.trim();
                const match = trimmed.match(cbRegex);
                if (match) {
                    const inner = match[1];
                    editorView.dispatch({
                        changes: { from, to, insert: inner },
                        selection: { anchor: from, head: from + inner.length }
                    });
                    editorView.focus();
                    return;
                }
                const wrapped = `\n\`\`\`javascript\n${selected}\n\`\`\`\n`;
                editorView.dispatch({
                    changes: { from, to, insert: wrapped },
                    selection: { anchor: from + 15, head: from + 15 + selected.length }
                });
                editorView.focus();
                return;
            }
            const inserted = '\n```javascript\n// Write your code here\n```\n';
            editorView.dispatch({
                changes: { from, to, insert: inserted },
                selection: { anchor: from + 15, head: from + 38 }
            });
            editorView.focus();
            return;
        }
        case 'table': {
            const insertText = '\n| Column 1 | Column 2 |\n|---|---|\n| Item 1 | Item 2 |\n';
            editorView.dispatch({
                changes: { from, to, insert: insertText },
                selection: { anchor: from + 3, head: from + 11 }
            });
            editorView.focus();
            return;
        }
        case 'callout': {
            const insertText = selected ? `\n> [!TIP]\n> ${selected}\n` : '\n> [!TIP]\n> Write a helpful note or tip here\n';
            const selStart = from + 11;
            const selEnd = from + insertText.length - 1;
            editorView.dispatch({
                changes: { from, to, insert: insertText },
                selection: { anchor: selStart, head: selEnd }
            });
            editorView.focus();
            return;
        }
        default:
            return;
    }
    } finally {
        editorView.focus = originalFocus;
    }
}
window.applyFormatting = applyFormatting;
window.applyHeadingLevel = applyHeadingLevel;
window.showPreviewSelectionBubble = showPreviewSelectionBubble;
window.hidePreviewSelectionBubble = hidePreviewSelectionBubble;
window.syncPreviewSelectionToEditor = syncPreviewSelectionToEditor;
window.openFindReplace = openFindReplace;
window.closeFindReplace = closeFindReplace;
