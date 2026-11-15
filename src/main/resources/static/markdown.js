// DevVault — Markdown Parsing, Syntax Highlighting & Visuals Module

// Initialize Markdown-it: Prefer instant UMD window.markdownit, fallback to ESM
const MarkdownItConstructor = window.markdownit || (await import('https://esm.sh/markdown-it')).default;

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

    const textToCopy = decodeURIComponent(text);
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
    const rawEl = document.getElementById(rawId);
    const prevEl = document.getElementById(prevId);
    if (!rawEl || !prevEl) return;

    const header = btn.closest('.border-b');
    const prevBtn = header.querySelector('.prev-btn');
    const rawBtn = header.querySelector('.raw-btn');

    if (mode === 'raw') {
        rawEl.classList.remove('hidden');
        prevEl.classList.add('hidden');
        rawBtn.classList.add('bg-slate-700', 'text-white');
        rawBtn.classList.remove('text-slate-400');
        prevBtn.classList.remove('bg-slate-700', 'text-white');
        prevBtn.classList.add('text-slate-400');
    } else {
        rawEl.classList.add('hidden');
        prevEl.classList.remove('hidden');
        prevBtn.classList.add('bg-slate-700', 'text-white');
        prevBtn.classList.remove('text-slate-400');
        rawBtn.classList.remove('bg-slate-700', 'text-white');
        rawBtn.classList.add('text-slate-400');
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

    // Highlight code
    let highlightedCode = code;
    if (info && window.hljs && window.hljs.getLanguage(info)) {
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
    } else if (info === 'html' || info === 'htm' || info === 'svg') {
        hasPreview = true;
        defaultMode = 'raw';
        previewHtml = `<div class="p-6 bg-[var(--surface-canvas)] border-t border-[var(--border-subtle)] overflow-x-auto custom-scrollbar">${code}</div>`;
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

    // Toggle UI
    let toggleHtml = '';
    if (hasPreview) {
        const isRaw = defaultMode === 'raw';
        toggleHtml = `
        <div class="flex bg-card rounded border border-border-subtle overflow-hidden opacity-0 group-hover:opacity-100 transition-all duration-200">
            <button class="toggle-view-btn prev-btn px-3 py-1 text-[11px] font-bold uppercase transition-colors ${isRaw ? 'text-content-muted hover:text-content-primary hover:bg-white/5' : 'bg-indigo-600 text-white'}" data-raw-id="${rawId}" data-prev-id="${prevId}" data-mode="preview">Preview</button>
            <button class="toggle-view-btn raw-btn px-3 py-1 text-[11px] font-bold uppercase transition-colors ${!isRaw ? 'text-content-muted hover:text-content-primary hover:bg-white/5' : 'bg-indigo-600 text-white'}" data-raw-id="${rawId}" data-prev-id="${prevId}" data-mode="raw">Raw</button>
        </div>
        `;
    }

    return `
    <div class="code-block-card relative group my-6 rounded-xl overflow-hidden border border-[var(--code-block-border)] shadow-md transition-shadow">
        <div class="bg-[var(--surface-panel)] text-xs text-content-secondary px-4 py-2 flex justify-between items-center border-b border-[var(--code-block-border)] select-none">
            <span class="font-medium tracking-wider uppercase flex items-center text-content-secondary text-[11px]"><i class="fa-solid fa-code mr-2 text-accent-light text-[10px]"></i> ${info || 'CODE'}</span>
            <div class="flex items-center gap-3">
                ${toggleHtml}
                <button class="copy-code-btn hover:text-content-primary transition-all duration-200 bg-card hover:bg-white/5 px-2 py-1 rounded border border-border-subtle opacity-0 group-hover:opacity-100 flex items-center gap-1 text-content-secondary" title="Copy Code" data-code="${encodedStandardCode}">
                    <i class="fa-solid fa-copy text-[10px]"></i> Copy
                </button>
            </div>
        </div>
        <div class="bg-[var(--code-block-bg)] w-full overflow-x-auto custom-scrollbar">
            <div id="${rawId}" class="${defaultMode === 'raw' ? '' : 'hidden'}">
                ${rawHtml}
            </div>
            ${hasPreview ? `<div id="${prevId}" class="${defaultMode === 'preview' ? '' : 'hidden'}">${previewHtml}</div>` : ''}
        </div>
    </div>`;
};

// Render full preview pipeline
export async function renderPreview(rawContent, previewContainer) {
    if (!previewContainer) return;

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
                'target', 'data-raw-id', 'data-prev-id', 'data-mode', 'data-code', 'data-math',
                'data-task-index', 'checked', 'type', 'class', 'style', 'aria-hidden',
                'viewBox', 'preserveAspectRatio', 'd', 'xmlns', 'encoding',
                'src', 'alt', 'title', 'href', 'rel', 'loading', 'width', 'height',
                'colspan', 'rowspan', 'align', 'valign', 'scope'
            ]
        });
    } else {
        previewContainer.innerHTML = rawHtml;
    }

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
            import('./modals.js?v=3.5').then(m => m.openDiagramModal(`<img src="${img.src}" alt="${img.alt || 'Image Preview'}" style="max-width:90vw;max-height:85vh;border-radius:12px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.7);object-fit:contain;">`));
        });
    });

    // Render Mermaid Diagrams on-demand (only if .mermaid blocks exist in DOM)
    if (previewContainer.querySelector('.mermaid')) {
        try {
            if (!window.mermaid) {
                const mermaidModule = await import('https://cdnjs.cloudflare.com/ajax/libs/mermaid/10.9.0/mermaid.esm.min.mjs');
                window.mermaid = mermaidModule.default || mermaidModule;
                const isDark = document.documentElement.classList.contains('dark');
                window.mermaid.initialize({
                    startOnLoad: false,
                    theme: isDark ? 'dark' : 'default',
                    securityLevel: 'loose'
                });
            }
            await window.mermaid.run({
                querySelector: '.mermaid'
            });

            // Make rendered Mermaid SVGs zoomable on click
            const renderedMermaids = previewContainer.querySelectorAll('.mermaid svg');
            renderedMermaids.forEach(svg => {
                svg.classList.add('cursor-zoom-in', 'hover:opacity-90', 'transition-opacity');
                svg.addEventListener('click', (e) => {
                    e.stopPropagation();
                    import('./modals.js?v=3.5').then(m => m.openDiagramModal(svg.outerHTML || svg));
                });
            });
        } catch (e) {
            console.warn("Mermaid error:", e);
        }
    }
}
