// DevVault — Markdown Parsing, Syntax Highlighting & Visuals Module

// Initialize Markdown-it: Prefer instant UMD window.markdownit, fallback to ESM
const MarkdownItConstructor = window.markdownit || (await import('https://esm.sh/markdown-it@13.0.2')).default;

// Standard Developer Language Aliases Map
const LANG_ALIASES = {
    js: 'javascript',
    ts: 'typescript',
    py: 'python',
    rb: 'ruby',
    sh: 'bash',
    shell: 'bash',
    zsh: 'bash',
    yml: 'yaml',
    cs: 'csharp',
    'c#': 'csharp',
    'c++': 'cpp',
    kt: 'kotlin',
    rs: 'rust',
    golang: 'go',
    md: 'markdown',
    htm: 'html',
    latex: 'latex',
    math: 'math',
    katex: 'katex',
    docker: 'dockerfile'
};

function normalizeLang(lang) {
    if (!lang) return '';
    const l = String(lang).toLowerCase().trim();
    return LANG_ALIASES[l] || l;
}

// Initialize Markdown-it
const md = new MarkdownItConstructor({
    html: true,
    breaks: true,
    linkify: true,
    typographer: true,
    highlight: function (str, lang) {
        const normLang = normalizeLang(lang);
        if (normLang && window.hljs && window.hljs.getLanguage(normLang)) {
            try {
                return window.hljs.highlight(str, { language: normLang }).value;
            } catch (__) {}
        }
        return '';
    }
});

// Inject data-source-line into block tokens for bidirectional sync between preview and editor
const BLOCK_SYNC_TOKENS = ['paragraph_open', 'heading_open', 'blockquote_open', 'list_item_open', 'table_open', 'tr_open'];
BLOCK_SYNC_TOKENS.forEach(tokenType => {
    const defaultRender = md.renderer.rules[tokenType] || function(tokens, idx, options, env, self) {
        return self.renderToken(tokens, idx, options);
    };
    md.renderer.rules[tokenType] = function(tokens, idx, options, env, self) {
        const token = tokens[idx];
        if (token && token.map && token.map.length > 0) {
            token.attrPush(['data-source-line', String(token.map[0] + 1)]);
        }
        return defaultRender(tokens, idx, options, env, self);
    };
});

// Configure Secure & Clickable External Links Rule (target="_blank" & rel="noopener noreferrer")
const defaultLinkRender = md.renderer.rules.link_open || function(tokens, idx, options, env, self) {
    return self.renderToken(tokens, idx, options);
};

md.renderer.rules.link_open = function (tokens, idx, options, env, self) {
    const aIndex = tokens[idx].attrIndex('target');
    if (aIndex < 0) {
        tokens[idx].attrPush(['target', '_blank']);
    } else {
        tokens[idx].attrs[aIndex][1] = '_blank';
    }

    const relIndex = tokens[idx].attrIndex('rel');
    if (relIndex < 0) {
        tokens[idx].attrPush(['rel', 'noopener noreferrer']);
    } else {
        tokens[idx].attrs[relIndex][1] = 'noopener noreferrer';
    }

    const classIndex = tokens[idx].attrIndex('class');
    if (classIndex < 0) {
        tokens[idx].attrPush(['class', 'markdown-link']);
    } else {
        tokens[idx].attrs[classIndex][1] += ' markdown-link';
    }

    return defaultLinkRender(tokens, idx, options, env, self);
};

// Configure Enhanced Image Rule (Lazy Loading & Zoomable Image Class)
const defaultImageRender = md.renderer.rules.image || function(tokens, idx, options, env, self) {
    return self.renderToken(tokens, idx, options);
};

md.renderer.rules.image = function(tokens, idx, options, env, self) {
    tokens[idx].attrPush(['loading', 'lazy']);
    const classIdx = tokens[idx].attrIndex('class');
    if (classIdx < 0) {
        tokens[idx].attrPush(['class', 'markdown-img zoomable-img']);
    } else {
        tokens[idx].attrs[classIdx][1] += ' markdown-img zoomable-img';
    }
    return defaultImageRender(tokens, idx, options, env, self);
};

// Dynamic KaTeX loader
export async function ensureKatex() {
    if (window.katex) return window.katex;
    try {
        const katexModule = await import('https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.8/katex.mjs');
        window.katex = katexModule.default || katexModule;
        return window.katex;
    } catch (e) {
        return window.katex || null;
    }
}
ensureKatex().catch(() => {});

// Global copy helper for code blocks
function safeDecodeURIComponent(str) {
    if (!str) return '';
    try {
        return decodeURIComponent(str);
    } catch (e) {
        try {
            return unescape(str);
        } catch (_) {
            return str;
        }
    }
}

export function copyToClipboard(btnElement, text) {
    if (!btnElement || typeof text !== 'string') return;
    if (!btnElement.dataset.defaultHtml) {
        btnElement.dataset.defaultHtml = btnElement.innerHTML;
    }
    const defaultHtml = btnElement.dataset.defaultHtml;
    if (btnElement._resetTimer) {
        clearTimeout(btnElement._resetTimer);
        btnElement._resetTimer = null;
    }

    const textToCopy = safeDecodeURIComponent(text);
    const copyAction = (navigator.clipboard && navigator.clipboard.writeText)
        ? navigator.clipboard.writeText(textToCopy)
        : new Promise((resolve, reject) => {
            const textarea = document.createElement('textarea');
            textarea.value = textToCopy;
            textarea.style.position = 'fixed';
            document.body.appendChild(textarea);
            textarea.select();
            try {
                document.execCommand('copy');
                resolve();
            } catch (err) {
                reject(err);
            }
            document.body.removeChild(textarea);
          });

    copyAction.then(() => {
        btnElement.innerHTML = '<i class="fa-solid fa-check text-green-400"></i> Copied!';
        btnElement.classList.add('text-green-400', 'border-green-400');
        btnElement._resetTimer = setTimeout(() => {
            btnElement.innerHTML = defaultHtml;
            btnElement.classList.remove('text-green-400', 'border-green-400');
            delete btnElement.dataset.defaultHtml;
            btnElement._resetTimer = null;
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy text: ', err);
    });
}
window.copyToClipboard = copyToClipboard;

// Global toggle helper for Dual-View code blocks (Raw vs Preview)
export function toggleBlockView(btn, rawId, prevId, mode) {
    const card = btn.closest('.code-block-card');
    const rawEl = (card && card.querySelector('.code-block-raw')) || document.getElementById(rawId);
    const prevEl = (card && card.querySelector('.code-block-prev')) || document.getElementById(prevId);
    if (!rawEl || !prevEl) return;

    const header = card ? card.querySelector('.border-b') : btn.closest('.border-b');
    const prevBtn = header ? header.querySelector('.prev-btn') : null;
    const rawBtn = header ? header.querySelector('.raw-btn') : null;

    if (mode === 'raw') {
        rawEl.classList.remove('hidden');
        prevEl.classList.add('hidden');
        if (rawBtn) {
            rawBtn.classList.add('bg-indigo-600', 'text-white');
            rawBtn.classList.remove('text-content-muted');
        }
        if (prevBtn) {
            prevBtn.classList.remove('bg-indigo-600', 'text-white');
            prevBtn.classList.add('text-content-muted');
        }
    } else {
        rawEl.classList.add('hidden');
        prevEl.classList.remove('hidden');
        if (prevBtn) {
            prevBtn.classList.add('bg-indigo-600', 'text-white');
            prevBtn.classList.remove('text-content-muted');
        }
        if (rawBtn) {
            rawBtn.classList.remove('bg-indigo-600', 'text-white');
            rawBtn.classList.add('text-content-muted');
        }
        const previewContainer = prevEl.closest('#preview-container');
        if (previewContainer && prevEl.querySelector('.mermaid:not([data-processed="true"])')) {
            renderPendingMermaids(previewContainer);
        }
    }
}
window.toggleBlockView = toggleBlockView;

// Smart JSON Extractor: Finds raw JSON mixed with text and wraps it
export function extractAndWrapRawJSON(text) {
    const blocks = [];
    let maskedText = text.replace(/```[\s\S]*?```/g, (match) => {
        blocks.push(match);
        return `__CODE_BLOCK_${blocks.length - 1}__`;
    });

    let out = "";
    let i = 0;
    while (i < maskedText.length) {
        let char = maskedText[i];
        if ((char === '{' || char === '[') && (i === 0 || maskedText[i-1] === '\n' || maskedText[i-1] === ' ')) {
            let start = i;
            let end = -1;
            let braceCount = 0;
            let bracketCount = 0;
            let inString = false;
            let escape = false;

            for (let j = i; j < maskedText.length; j++) {
                let c = maskedText[j];
                if (!escape && c === '"') inString = !inString;
                escape = (c === '\\' && !escape);

                if (!inString) {
                    if (c === '{') braceCount++;
                    if (c === '}') braceCount--;
                    if (c === '[') bracketCount++;
                    if (c === ']') bracketCount--;
                }

                if (braceCount === 0 && bracketCount === 0) {
                    end = j;
                    break;
                }
            }

            if (end !== -1) {
                let potentialJson = maskedText.substring(start, end + 1);
                try {
                    let parsed = JSON.parse(potentialJson);
                    if (typeof parsed === 'object' && parsed !== null) {
                        let isMeaningful = false;
                        if (potentialJson.includes('\n')) {
                            if (Object.keys(parsed).length > 0 || (Array.isArray(parsed) && parsed.length > 0)) {
                                isMeaningful = true;
                            }
                        } else if (potentialJson.length > 25) {
                            isMeaningful = true;
                        }

                        if (isMeaningful) {
                            out += '\n```json\n' + potentialJson + '\n```\n';
                            i = end + 1;
                            continue;
                        }
                    }
                } catch (e) {}
            }
        }
        out += maskedText[i];
        i++;
    }

    for (let j = 0; j < blocks.length; j++) {
        out = out.replace(`__CODE_BLOCK_${j}__`, blocks[j]);
    }
    return out;
}

// Smart Code Extractor: Finds naked code blocks and wraps them
export function extractAndWrapRawCode(text) {
    const blocks = [];
    let maskedText = text.replace(/```[\s\S]*?```/g, (match) => {
        blocks.push(match);
        return `__CODE_BLOCK_${blocks.length - 1}__`;
    });

    const codeStartRegex = /^(?:public\s+class|class|interface|function|def|import\s+|export\s+|package\s+)/;
    let lines = maskedText.split('\n');
    let outLines = [];
    let inCodeBlock = false;
    let braceCount = 0;
    let codeBuffer = [];
    let hasSeenBrace = false;

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i];

        if (!inCodeBlock) {
            if (codeStartRegex.test(line.trim())) {
                inCodeBlock = true;
                braceCount = 0;
                codeBuffer = [];
                hasSeenBrace = false;
            } else {
                outLines.push(line);
                continue;
            }
        }

        if (inCodeBlock) {
            codeBuffer.push(line);
            let inString = false;
            let escape = false;
            for (let j = 0; j < line.length; j++) {
                let c = line[j];
                if (!escape && c === '"') inString = !inString;
                if (!escape && c === "'") inString = !inString;
                escape = (c === '\\' && !escape);

                if (!inString) {
                    if (c === '{') { braceCount++; hasSeenBrace = true; }
                    if (c === '}') braceCount--;
                }
            }

            let shouldEnd = false;
            if (hasSeenBrace && braceCount === 0 && line.trim().endsWith('}')) {
                shouldEnd = true;
            } else if (!hasSeenBrace && line.trim() === '' && i > 0 && lines[i-1].trim() === '') {
                shouldEnd = true;
            }

            if (shouldEnd || i === lines.length - 1) {
                outLines.push('```\n' + codeBuffer.join('\n') + '\n```');
                inCodeBlock = false;
            }
        }
    }

    let out = outLines.join('\n');
    for (let j = 0; j < blocks.length; j++) {
        out = out.replace(`__CODE_BLOCK_${j}__`, blocks[j]);
    }
    return out;
}

// Regex Cleanup, Math Pre-Extraction, and <think> tag parsing
export function preprocessText(text) {
    let cleaned = (text || '').trim();

    // Auto-wrap naked standalone HTML documents (e.g. pasted index.html or full template)
    if (!cleaned.includes('```') && (/^\s*<!DOCTYPE\s+html/i.test(cleaned) || /^\s*<html[\s>]/i.test(cleaned))) {
        cleaned = '```html\n' + cleaned + '\n```';
    }

    // 0. Mask code blocks so math expressions & shorthands never corrupt code snippets
    const codeBlocks = [];
    cleaned = cleaned.replace(/(```[\s\S]*?```|`[^`\n]+?`)/g, (match) => {
        codeBlocks.push(match);
        return `%%DEVVAULT_CODE_${codeBlocks.length - 1}%%`;
    });

    // 1. Pre-Extract Display Math: $$ ... $$ (Avoids Markdown-it <br> and <em> corruption)
    const displayMathBlocks = [];
    cleaned = cleaned.replace(/\$\$([\s\S]*?)\$\$/g, (match, formula) => {
        const cleanFormula = formula.trim();
        let renderedMath = '';
        if (window.katex) {
            try {
                renderedMath = window.katex.renderToString(cleanFormula, {
                    displayMode: true,
                    throwOnError: false
                });
            } catch (err) {
                renderedMath = `<span class="katex-error text-rose-400 font-mono text-xs">KaTeX Error: ${md.utils.escapeHtml(err.message)}</span>`;
            }
        } else {
            renderedMath = `<div class="katex-deferred" data-math="${encodeURIComponent(cleanFormula)}"><span class="text-content-muted font-mono text-xs">Rendering math formula...</span></div>`;
        }
        displayMathBlocks.push(`\n\n<div class="katex-display my-4 py-2 px-1 flex justify-center items-center overflow-x-auto custom-scrollbar">${renderedMath}</div>\n\n`);
        return `%%DEVVAULT_DMATH_${displayMathBlocks.length - 1}%%`;
    });

    // 2. Pre-Extract Inline Math: $...$ (ignoring escaped \$ and currencies like $100 or $5.99)
    const inlineMathBlocks = [];
    cleaned = cleaned.replace(/(^|[^\\])\$([^\s\$](?:[^\$]*?[^\s\$])?)\$/g, (match, prefix, formula) => {
        if (/^\d+(?:\.\d+)?$/.test(formula)) {
            return match;
        }
        const cleanFormula = formula.trim();
        let renderedMath = '';
        if (window.katex) {
            try {
                renderedMath = window.katex.renderToString(cleanFormula, {
                    displayMode: false,
                    throwOnError: false
                });
            } catch (err) {
                renderedMath = `$${cleanFormula}$`;
            }
        } else {
            renderedMath = `<span class="katex-deferred-inline" data-math="${encodeURIComponent(cleanFormula)}">${cleanFormula}</span>`;
        }
        inlineMathBlocks.push(`${prefix}<span class="katex-inline inline-block">${renderedMath}</span>`);
        return `%%DEVVAULT_IMATH_${inlineMathBlocks.length - 1}%%`;
    });

    // 3. ChatGPT UI "Copy code" markers cleanup
    const smartCodeBlockRegex = /(?:[a-zA-Z]+\s*)?Copy code\s*([\s\S]*?)\s*Copy code/gi;
    cleaned = cleaned.replace(smartCodeBlockRegex, '\n```\n$1\n```\n');
    cleaned = cleaned.replace(/Copy code/gi, '');

    // 4. Extract raw JSON
    cleaned = extractAndWrapRawJSON(cleaned);

    // 5. Extract naked code
    cleaned = extractAndWrapRawCode(cleaned);

    // 6. Parse <think> tags into collapsible accordions
    const thinkRegex = /<think>([\s\S]*?)<\/think>/gi;
    cleaned = cleaned.replace(thinkRegex, (match, p1) => {
        return `<div class="think-block">
<div class="think-header">
<i class="fa-solid fa-chevron-right"></i> Reasoning Process
</div>
<div class="think-content">
${md.render(p1)}
</div>
</div>`;
    });

    // 7. Parse Obsidian & Notion Callouts (> [!TYPE] Title)
    const calloutRegex = /(?:^|\n)>[ \t]*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION|INFO)\]([^\n]*)\n((?:>[ \t]*[^\n]*(?:\n|$))*)/gi;
    cleaned = cleaned.replace(calloutRegex, (match, type, title, body) => {
        const cleanType = (type || 'NOTE').toUpperCase();
        const cleanTitle = (title || '').trim() || cleanType;
        const cleanBody = (body || '').replace(/^>[ \t]?/gm, '').trim();

        let icon = '<i class="fa-solid fa-circle-info"></i>';
        if (cleanType === 'TIP') icon = '<i class="fa-solid fa-lightbulb"></i>';
        else if (cleanType === 'WARNING') icon = '<i class="fa-solid fa-triangle-exclamation"></i>';
        else if (cleanType === 'IMPORTANT' || cleanType === 'CAUTION') icon = '<i class="fa-solid fa-circle-exclamation"></i>';

        return `\n<div class="callout-card callout-${cleanType.toLowerCase()}">
<div class="callout-header">
<span class="callout-icon">${icon}</span>
<span class="callout-title">${cleanTitle}</span>
</div>
<div class="callout-body">
${md.render(cleanBody)}
</div>
</div>\n`;
    });

    // 8. Parse Task Checkboxes (- [ ] and - [x]) with unique index
    let taskIdx = 0;
    cleaned = cleaned.replace(/^[ \t]*-\s*\[([ xX])\]\s*(.*)$/gm, (match, check, itemContent) => {
        const isChecked = check.toLowerCase() === 'x';
        const currentTask = taskIdx++;
        return `- <input type="checkbox" class="task-checkbox mr-2 accent-indigo-500 rounded align-middle cursor-pointer" data-task-index="${currentTask}" ${isChecked ? 'checked' : ''}> ${itemContent}`;
    });

    // 9. Restore Protected Math and Code Blocks
    for (let i = 0; i < displayMathBlocks.length; i++) {
        cleaned = cleaned.replace(`%%DEVVAULT_DMATH_${i}%%`, displayMathBlocks[i]);
    }
    for (let i = 0; i < inlineMathBlocks.length; i++) {
        cleaned = cleaned.replace(`%%DEVVAULT_IMATH_${i}%%`, inlineMathBlocks[i]);
    }
    for (let i = 0; i < codeBlocks.length; i++) {
        cleaned = cleaned.replace(`%%DEVVAULT_CODE_${i}%%`, codeBlocks[i]);
    }

    return cleaned;
}

// Configure custom fenced code block renderer
md.renderer.rules.fence = function (tokens, idx, options, env, slf) {
    const token = tokens[idx];
    let rawInfo = token.info ? String(token.info).trim() : '';
    let info = normalizeLang(rawInfo);
    const code = token.content;
    let trimmedCode = code.trim();

    // Detect Mermaid
    if (info !== 'json' && info !== 'markdown' && info !== 'md' && info !== 'math' && info !== 'katex') {
        if (/^(sequenceDiagram|flowchart|graph|pie|gantt|classDiagram|stateDiagram|erDiagram|journey|mindmap|timeline)/i.test(trimmedCode)) {
            info = 'mermaid';
        } else if (trimmedCode.includes('```mermaid')) {
            info = 'mermaid';
        }
    }

    // Detect JSON
    if (info !== 'mermaid' && info !== 'markdown' && info !== 'md' && info !== 'math' && info !== 'katex') {
        if (trimmedCode.startsWith('{') || trimmedCode.startsWith('[')) {
            try {
                JSON.parse(trimmedCode);
                info = 'json';
            } catch(e) {}
        }
    }

    const blockId = 'block_' + Math.random().toString(36).substr(2, 9);
    const rawId = blockId + '_raw';
    const prevId = blockId + '_prev';

    let hasPreview = false;
    let previewHtml = '';
    let defaultMode = 'raw';

    // Highlight code (Performance Guard: If code exceeds 50KB, skip regex highlight to prevent UI freeze)
    let highlightedCode = '';
    const isHeavyCode = code.length > 50000;
    if (isHeavyCode) {
        highlightedCode = md.utils.escapeHtml(code);
    } else if (info && window.hljs && window.hljs.getLanguage(info)) {
        highlightedCode = window.hljs.highlight(code, { language: info }).value;
    } else if (!info && window.hljs) {
        const result = window.hljs.highlightAuto(code);
        highlightedCode = result.value;
        info = result.language || 'code';
    } else if (info && window.hljs) {
        try {
            highlightedCode = window.hljs.highlightAuto(code).value;
        } catch (_) {
            highlightedCode = md.utils.escapeHtml(code);
        }
    } else {
        highlightedCode = md.utils.escapeHtml(code);
    }
    const encodedStandardCode = encodeURIComponent(code);
    const rawHtml = `<pre class="hljs code-block-pre custom-scrollbar"><code class="language-${info}">${highlightedCode}</code></pre>`;

    // Preview View
    if (info === 'mermaid') {
        hasPreview = true;
        defaultMode = 'preview';
        let cleanMermaid = code.replace(/```mermaid\s*/ig, '').replace(/```\s*$/g, '').trim();
        previewHtml = `<div class="mermaid-container p-4 flex justify-center"><pre class="mermaid">${md.utils.escapeHtml(cleanMermaid)}</pre></div>`;
    } else if (info === 'markdown' || info === 'md') {
        hasPreview = true;
        defaultMode = 'raw';
        previewHtml = `<div class="p-6 markdown-body bg-[var(--surface-canvas)] border-t border-[var(--border-subtle)]">${md.render(code)}</div>`;
    } else if (info === 'html' || info === 'htm') {
        hasPreview = true;
        const explicitRaw = rawInfo.includes(':raw') || rawInfo.includes(' raw');
        defaultMode = explicitRaw ? 'raw' : 'preview';
        const encodedHtml = encodeURIComponent(code);
        const isFullDocOrHeavy = code.length > 2000 || code.includes('<!DOCTYPE') || code.includes('<html') || code.includes('<head') || code.includes('<script') || code.includes('<style');

        const sizeBadge = isHeavyCode
            ? `<span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/25 text-amber-400 font-mono font-medium shrink-0">Heavy HTML (${Math.round(code.length / 1024)} KB)</span>`
            : `<span class="text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-accent-light font-mono shrink-0">Live Sandbox</span>`;

        if (isFullDocOrHeavy) {
            previewHtml = `
            <div class="html-preview-sandbox relative w-full bg-[var(--surface-editor)] border-t border-[var(--border-subtle)] flex flex-col">
                <div class="html-sandbox-toolbar px-3 py-1.5 bg-[var(--surface-panel)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-content-secondary select-none">
                    <div class="flex items-center gap-2 min-w-0 shrink">
                        <i class="fa-solid fa-shield-halved text-[10px] text-accent-light shrink-0"></i>
                        ${sizeBadge}
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0 ml-auto">
                        <button type="button" class="html-popout-btn hover:text-content-primary hover:bg-black/5 dark:hover:bg-white/10 transition-colors flex items-center gap-1.5 px-2 py-0.5 rounded text-content-secondary border border-border-subtle cursor-pointer shrink-0" data-code="${encodedHtml}" title="Open live component in full browser tab">
                            <i class="fa-solid fa-arrow-up-right-from-square text-[9px] text-accent-light"></i>
                            <span>New Tab</span>
                        </button>
                        <button type="button" class="html-fullscreen-btn hover:text-content-primary hover:bg-black/5 dark:hover:bg-white/10 transition-colors flex items-center gap-1.5 px-2 py-0.5 rounded text-content-secondary border border-border-subtle cursor-pointer shrink-0" data-code="${encodedHtml}" title="Expand fullscreen in modal">
                            <i class="fa-solid fa-expand text-[9px] text-accent-light"></i>
                            <span>Fullscreen</span>
                        </button>
                    </div>
                </div>
                <div class="html-sandbox-mount w-full relative overflow-hidden" data-html="${encodedHtml}" style="min-height: 380px; height: 460px;">
                    <!-- iFrame injected programmatically via renderPreview to bypass DOMPurify whitelist limits -->
                </div>
            </div>`;
        } else {
            // Clean inline sandboxed preview for HTML snippets (ensures full CSS styling & onclick interactions without DOMPurify stripping)
            previewHtml = `
            <div class="html-preview-sandbox relative w-full bg-[var(--surface-editor)] border-t border-[var(--border-subtle)] flex flex-col">
                <div class="html-sandbox-toolbar px-3 py-1 bg-[var(--surface-panel)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-content-secondary select-none">
                    <div class="flex items-center gap-2 min-w-0 shrink">
                        <i class="fa-solid fa-bolt text-[10px] text-amber-400 shrink-0"></i>
                        ${sizeBadge}
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0 ml-auto">
                        <button type="button" class="html-popout-btn hover:text-content-primary hover:bg-black/5 dark:hover:bg-white/10 transition-colors flex items-center gap-1.5 px-2 py-0.5 rounded text-content-secondary border border-border-subtle cursor-pointer shrink-0" data-code="${encodedHtml}" title="Open component in new tab">
                            <i class="fa-solid fa-arrow-up-right-from-square text-[9px] text-accent-light"></i>
                            <span>New Tab</span>
                        </button>
                    </div>
                </div>
                <div class="html-sandbox-mount w-full relative overflow-hidden" data-html="${encodedHtml}" style="min-height: 90px;">
                    <!-- Auto-resizing iFrame injected programmatically via renderPreview -->
                </div>
            </div>`;
        }
    } else if (info === 'svg') {
        hasPreview = true;
        defaultMode = 'preview';
        previewHtml = `<div class="p-6 bg-[var(--surface-canvas)] border-t border-[var(--border-subtle)] flex justify-center items-center overflow-x-auto custom-scrollbar">${code}</div>`;
    } else if (info === 'math' || info === 'katex' || info === 'latex') {
        hasPreview = true;
        defaultMode = 'preview';
        let mathHtml = '';
        if (window.katex) {
            try {
                mathHtml = window.katex.renderToString(trimmedCode, {
                    displayMode: true,
                    throwOnError: false
                });
            } catch (err) {
                mathHtml = `<div class="p-3 text-rose-400 font-mono text-xs">KaTeX Error: ${md.utils.escapeHtml(err.message)}</div>`;
            }
        } else {
            mathHtml = `<div class="katex-deferred my-2 flex justify-center" data-math="${encodeURIComponent(trimmedCode)}"><span class="text-content-muted font-mono text-xs">Rendering math formula...</span></div>`;
        }
        previewHtml = `<div class="p-6 flex justify-center items-center bg-[var(--surface-canvas)] border-t border-[var(--border-subtle)] overflow-x-auto custom-scrollbar">${mathHtml}</div>`;
    }

    // Toggle UI (Always visible with clear Preview | Raw Code labels)
    let toggleHtml = '';
    if (hasPreview) {
        const isRaw = defaultMode === 'raw';
        toggleHtml = `
        <div class="flex bg-card rounded-lg border border-border-subtle overflow-hidden p-0.5">
            <button class="toggle-view-btn prev-btn px-2.5 py-1 text-[11px] font-bold uppercase cursor-pointer active:scale-95 transition-all ${isRaw ? 'text-content-muted hover:text-content-primary hover:bg-black/5 dark:hover:bg-white/10' : 'bg-indigo-600 text-white shadow-sm'}" data-raw-id="${rawId}" data-prev-id="${prevId}" data-mode="preview">Preview</button>
            <button class="toggle-view-btn raw-btn px-2.5 py-1 text-[11px] font-bold uppercase cursor-pointer active:scale-95 transition-all ${!isRaw ? 'text-content-muted hover:text-content-primary hover:bg-black/5 dark:hover:bg-white/10' : 'bg-indigo-600 text-white shadow-sm'}" data-raw-id="${rawId}" data-prev-id="${prevId}" data-mode="raw">Raw Code</button>
        </div>
        `;
    }

    return `
    <div class="code-block-card relative group my-6 rounded-xl overflow-hidden border border-[var(--code-block-border)] shadow-md transition-shadow">
        <div class="code-block-header bg-[var(--surface-panel)] text-xs text-content-secondary px-3.5 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--code-block-border)] select-none">
            <div class="flex items-center gap-2 min-w-0 shrink">
                <i class="fa-solid fa-code text-accent-light text-[10px] shrink-0"></i>
                <span class="font-medium tracking-wider uppercase text-content-secondary text-[11px] truncate">${info || 'CODE'}</span>
            </div>
            <div class="flex items-center gap-2 shrink-0 ml-auto">
                ${toggleHtml}
                <button class="copy-code-btn hover:text-content-primary transition-all duration-200 bg-card hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 px-2.5 py-1 rounded-lg border border-border-subtle flex items-center gap-1.5 text-content-secondary shrink-0 cursor-pointer" title="Copy Code" data-code="${encodedStandardCode}">
                    <i class="fa-solid fa-copy text-[10px]"></i> <span>Copy</span>
                </button>
            </div>
        </div>
        <div class="bg-[var(--code-block-bg)] w-full overflow-x-auto custom-scrollbar">
            <div id="${rawId}" class="code-block-raw ${defaultMode === 'raw' ? '' : 'hidden'}">
                ${rawHtml}
            </div>
            ${hasPreview ? `<div id="${prevId}" class="code-block-prev ${defaultMode === 'preview' ? '' : 'hidden'}">${previewHtml}</div>` : ''}
        </div>
    </div>`;
};

let mermaidLoadPromise = null;
let colorProbeCtx = null;

function parseCssColorRgba(rawColor) {
    if (!rawColor) return null;
    const trimmed = String(rawColor).trim();
    if (!trimmed || trimmed === 'none' || trimmed === 'transparent' || trimmed === 'currentColor' || trimmed === 'inherit') {
        return null;
    }
    if (!colorProbeCtx && typeof document !== 'undefined') {
        const c = document.createElement('canvas');
        c.width = 1;
        c.height = 1;
        colorProbeCtx = c.getContext('2d', { willReadFrequently: true });
    }
    if (!colorProbeCtx) return null;
    // Detect invalid CSS colour strings because Canvas ignores invalid fillStyle writes
    colorProbeCtx.fillStyle = '#010203';
    colorProbeCtx.fillStyle = trimmed;
    const first = colorProbeCtx.fillStyle;
    colorProbeCtx.fillStyle = '#fefdfc';
    colorProbeCtx.fillStyle = trimmed;
    if (colorProbeCtx.fillStyle !== first) return null;

    colorProbeCtx.clearRect(0, 0, 1, 1);
    colorProbeCtx.fillRect(0, 0, 1, 1);
    const d = colorProbeCtx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
}

function relativeLuminance(r, g, b) {
    const lin = v => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * Lightens dark Mermaid sequence-diagram `rect` highlight blocks when rendered in
 * Light theme so dark arrows, loop dividers, and labels inside them stay readable.
 */
export function adaptMermaidSvgForLightTheme(svgEl) {
    if (!svgEl) return;
    svgEl.querySelectorAll('rect.rect').forEach(rect => {
        const rawFill = (rect.style && rect.style.fill) || rect.getAttribute('fill');
        const rgba = parseCssColorRgba(rawFill);
        if (!rgba) return;
        const [r, g, b, a] = rgba;
        if (a <= 0.05) return;

        // Effective colour composited against white light-mode paper
        const er = r * a + 255 * (1 - a);
        const eg = g * a + 255 * (1 - a);
        const eb = b * a + 255 * (1 - a);
        if (relativeLuminance(er, eg, eb) >= 0.25) return;

        const lr = Math.round(r * 0.1 + 255 * 0.9);
        const lg = Math.round(g * 0.1 + 255 * 0.9);
        const lb = Math.round(b * 0.1 + 255 * 0.9);
        const lightFill = `rgb(${lr}, ${lg}, ${lb})`;

        rect.setAttribute('fill', lightFill);
        if (rect.style) rect.style.fill = lightFill;

        const rawStroke = (rect.style && rect.style.stroke) || rect.getAttribute('stroke');
        const strokeRgba = parseCssColorRgba(rawStroke);
        const needsBorder = !rawStroke || rawStroke === 'none' || !strokeRgba ||
            relativeLuminance(strokeRgba[0], strokeRgba[1], strokeRgba[2]) < 0.25;
        if (needsBorder) {
            const sr = Math.round(r * 0.35 + 255 * 0.65);
            const sg = Math.round(g * 0.35 + 255 * 0.65);
            const sb = Math.round(b * 0.35 + 255 * 0.65);
            const subtleStroke = `rgb(${sr}, ${sg}, ${sb})`;
            rect.setAttribute('stroke', subtleStroke);
            if (rect.style) rect.style.stroke = subtleStroke;
            if (!rect.getAttribute('stroke-width')) rect.setAttribute('stroke-width', '1');
        }
    });
}

async function ensureMermaidLoaded() {
    if (window.mermaid) return window.mermaid;
    if (!mermaidLoadPromise) {
        mermaidLoadPromise = import('https://cdnjs.cloudflare.com/ajax/libs/mermaid/10.9.0/mermaid.esm.min.mjs')
            .then(mod => (window.mermaid = mod.default || mod));
    }
    return mermaidLoadPromise;
}

function attachMermaidZoomHandlers(previewContainer) {
    previewContainer.querySelectorAll('.mermaid svg').forEach(svg => {
        if (svg.dataset.zoomBound === '1') return;
        svg.dataset.zoomBound = '1';
        svg.classList.add('cursor-zoom-in', 'hover:opacity-90', 'transition-opacity');
        svg.addEventListener('click', (e) => {
            e.stopPropagation();
            import('./modals.js?v=4.27').then(m => m.openDiagramModal(svg.outerHTML || svg));
        });
    });
}

/**
 * Render any unprocessed Mermaid diagrams inside a visible preview container.
 * Defers rendering when elements are hidden/zero-width so width-dependent diagrams (e.g. gantt) lay out cleanly once shown.
 */
export async function renderPendingMermaids(previewContainer, expectedRenderSeq = previewRenderSeq) {
    if (!previewContainer || expectedRenderSeq !== previewRenderSeq) return;

    const allPending = Array.from(previewContainer.querySelectorAll('.mermaid:not([data-processed="true"])'));
    if (allPending.length === 0) {
        delete previewContainer.dataset.mermaidPending;
        return;
    }

    const visibleEls = allPending.filter(el => el.offsetWidth > 0 && el.offsetParent !== null);
    if (visibleEls.length === 0) {
        previewContainer.dataset.mermaidPending = '1';
        return;
    }
    if (visibleEls.length === allPending.length) {
        delete previewContainer.dataset.mermaidPending;
    } else {
        previewContainer.dataset.mermaidPending = '1';
    }

    try {
        const mermaidApi = await ensureMermaidLoaded();
        if (expectedRenderSeq !== previewRenderSeq || !previewContainer.isConnected) return;

        const readyEls = visibleEls.filter(el => el.isConnected && el.offsetWidth > 0 && el.offsetParent !== null);
        if (readyEls.length === 0) {
            previewContainer.dataset.mermaidPending = '1';
            return;
        }

        const isDark = document.documentElement.classList.contains('dark');
        mermaidApi.initialize({
            startOnLoad: false,
            theme: isDark ? 'dark' : 'default',
            securityLevel: 'strict'
        });

        await mermaidApi.run({ nodes: readyEls });
        if (expectedRenderSeq !== previewRenderSeq || !previewContainer.isConnected) return;

        if (!isDark) {
            readyEls.forEach(el => adaptMermaidSvgForLightTheme(el.querySelector('svg')));
        }

        attachMermaidZoomHandlers(previewContainer);
    } catch (e) {
        console.warn("Mermaid error:", e);
    }
}

// Render full preview pipeline
let previewRenderSeq = 0;

export async function renderPreview(rawContent, previewContainer) {
    if (!previewContainer) return;
    const renderSeq = ++previewRenderSeq;

    const processed = preprocessText(rawContent);
    const rawHtml = md.render(processed);

    if (window.DOMPurify) {
        previewContainer.innerHTML = window.DOMPurify.sanitize(rawHtml, {
            USE_PROFILES: { html: true, svg: true, mathMl: true },
            ADD_TAGS: [
                'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'colgroup', 'col',
                'use', 'input', 'math', 'semantics', 'annotation',
                'mrow', 'mo', 'mi', 'mn', 'msup', 'msub', 'mfrac', 'sqrt',
                'svg', 'path', 'line', 'rect', 'circle', 'img', 'a'
            ],
            ADD_ATTR: [
                'id', 'target', 'data-raw-id', 'data-prev-id', 'data-mode', 'data-code', 'data-math',
                'data-task-index', 'data-html', 'data-html-source', 'data-source-line', 'loading',
                'checked', 'type', 'class', 'style', 'aria-hidden',
                'viewBox', 'preserveAspectRatio', 'd', 'xmlns', 'encoding',
                'src', 'alt', 'title', 'href', 'rel', 'width', 'height',
                'colspan', 'rowspan', 'align', 'valign', 'scope'
            ]
        });
    } else {
        previewContainer.innerHTML = rawHtml;
    }

    // Programmatically mount Sandboxed HTML iFrames (bypasses any DOMPurify whitelist limits)
    previewContainer.querySelectorAll('.html-sandbox-mount').forEach(mount => {
        const source = safeDecodeURIComponent(mount.getAttribute('data-html') || '');
        if (!source) return;
        mount.innerHTML = '';
        const iframe = document.createElement('iframe');
        iframe.className = 'devvault-html-iframe w-full h-full border-0 block';
        iframe.sandbox = 'allow-scripts allow-modals allow-popups allow-forms';
        iframe.loading = 'lazy';

        const isDark = document.documentElement.classList.contains('dark');
        const isFullDoc = source.includes('<!DOCTYPE') || source.includes('<html');

        // Intelligent Theme Adaptation for legacy cards created with previous hardcoded dark background
        let adaptedSource = source;
        if (!isDark && source.includes('background: #0f172a') && source.includes('Interactive HTML Card')) {
            adaptedSource = source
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
                padding: 16px;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                color: ${isDark ? '#f8fafc' : '#0f172a'};
                background: transparent;
            }
        `;

        const docHtml = isFullDoc
            ? adaptedSource
            : `<!DOCTYPE html><html class="${isDark ? 'dark' : 'light'}" style="color-scheme: ${isDark ? 'dark' : 'light'};"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><style>${themeStyles}</style></head><body>${adaptedSource}</body></html>`;

        iframe.srcdoc = docHtml;

        // Auto-fit height for clean component embedding
        iframe.onload = () => {
            try {
                const doc = iframe.contentDocument || (iframe.contentWindow && iframe.contentWindow.document);
                if (doc && doc.body) {
                    const contentH = Math.max(doc.body.scrollHeight, doc.documentElement.scrollHeight);
                    if (contentH > 40) {
                        const targetH = Math.min(contentH + 24, 750);
                        iframe.style.height = targetH + 'px';
                        mount.style.height = targetH + 'px';
                    }
                }
            } catch (_) {}
        };

        mount.appendChild(iframe);
    });

    // Initialize Popout New Tab Buttons
    previewContainer.querySelectorAll('.html-popout-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const source = safeDecodeURIComponent(btn.dataset.code || '');
            if (!source) return;
            const blob = new Blob([source], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            window.open(url, '_blank');
        });
    });

    // Initialize Fullscreen Expand Modal Buttons
    previewContainer.querySelectorAll('.html-fullscreen-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const source = safeDecodeURIComponent(btn.dataset.code || '');
            if (!source) return;
            import('./modals.js?v=4.27').then(m => {
                m.openHtmlModal(source);
            });
        });
    });

    // Render any deferred KaTeX blocks (if KaTeX finished loading after preprocess)
    const deferredList = previewContainer.querySelectorAll('.katex-deferred, .katex-deferred-inline');
    if (deferredList.length > 0) {
        const katex = await ensureKatex();
        if (katex) {
            deferredList.forEach(el => {
                const math = decodeURIComponent(el.dataset.math || '');
                const isDisplay = el.classList.contains('katex-deferred');
                try {
                    katex.render(math, el, {
                        displayMode: isDisplay,
                        throwOnError: false
                    });
                    el.classList.remove('katex-deferred', 'katex-deferred-inline');
                } catch(e) {
                    console.warn('Deferred KaTeX error', e);
                }
            });
        }
    }

    // Secondary auto-render fallback for \( and \[
    if (window.renderMathInElement && (rawContent && (rawContent.includes('\\(') || rawContent.includes('\\[')))) {
        try {
            window.renderMathInElement(previewContainer, {
                delimiters: [
                    {left: '\\(', right: '\\)', display: false},
                    {left: '\\[', right: '\\]', display: true}
                ],
                throwOnError: false
            });
        } catch (e) {
            console.warn("Math rendering error", e);
        }
    }

    // Make rendered Images zoomable on click
    const renderedImages = previewContainer.querySelectorAll('img.zoomable-img, .markdown-body img');
    renderedImages.forEach(img => {
        img.classList.add('cursor-zoom-in', 'hover:opacity-95', 'transition-opacity');
        img.addEventListener('click', (e) => {
            e.stopPropagation();
            import('./modals.js?v=4.27').then(m => m.openDiagramModal(`<img src="${img.src}" alt="${img.alt || 'Image Preview'}" style="max-width:90vw;max-height:85vh;border-radius:12px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.7);object-fit:contain;">`));
        });
    });

    // Render Mermaid Diagrams on-demand (only if .mermaid blocks exist in DOM)
    // A newer render superseded this one: its DOM replaced ours, so don't post-process stale nodes
    if (renderSeq !== previewRenderSeq) return;

    if (!previewContainer._hasDetailsMermaidHook) {
        previewContainer._hasDetailsMermaidHook = true;
        previewContainer.addEventListener('toggle', (e) => {
            if (e.target && e.target.open && e.target.querySelector('.mermaid:not([data-processed="true"])')) {
                renderPendingMermaids(previewContainer);
            }
        }, true);
    }

    await renderPendingMermaids(previewContainer, renderSeq);
}
