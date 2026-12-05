// DevVault — Print-Style Live Verification & Multi-Format Exporter
// Generates PDF, DOCX, Long Image (PNG), Vault ZIP, and Markdown with direct download to ~/Downloads/
// Strict Anti-AI Executive Aesthetics (Swiss Archival Standard / Obsidian Tech-Noir)

import { adaptMermaidSvgForLightTheme } from './markdown.js?v=4.27';

const EXPORT_FONT = "Arial, 'Noto Sans CJK SC', 'Noto Sans CJK JP', 'Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', 'Hiragino Sans', 'Yu Gothic', 'Malgun Gothic', Helvetica, sans-serif";

class ExportManager {
    constructor() {
        this.activeExportFormat = null;
        this.activeNote = null;
        this.allNotes = [];
        this.modalElement = null;
    }

    init() {
        this.modalElement = document.getElementById('exportPreviewModal');
        this.bindEvents();
    }

    bindEvents() {
        const modal = document.getElementById('exportPreviewModal');
        if (!modal) return;

        const closeBtn = document.getElementById('closeExportPreviewBtn');
        const cancelBtn = document.getElementById('cancelExportPreviewBtn');
        const saveBtn = document.getElementById('confirmExportSaveBtn');
        const printBtn = document.getElementById('directPrintExportBtn');

        const closeModal = () => this.closePreviewModal();

        if (closeBtn) closeBtn.addEventListener('click', closeModal);
        if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

        if (saveBtn) {
            saveBtn.addEventListener('click', async () => {
                await this.executeDirectDownload();
            });
        }

        if (printBtn) {
            printBtn.addEventListener('click', () => {
                this.executeDirectPrint();
            });
        }

        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });
    }

    // -----------------------------------------------------
    // Open Print-Style Verification Sheet
    // -----------------------------------------------------
    async openPreview(format, activeNote, allNotes = []) {
        this.activeExportFormat = format;
        this.activeNote = activeNote;
        this.allNotes = allNotes;

        const modal = document.getElementById('exportPreviewModal');
        const formatBadge = document.getElementById('exportFormatBadge');
        const fileNameLabel = document.getElementById('exportFileNameLabel');
        const previewContainer = document.getElementById('exportSheetContent');
        const printBtn = document.getElementById('directPrintExportBtn');

        if (!modal || !previewContainer) return;

        // Format metadata
        const safeTitle = (activeNote?.title || 'Untitled Note').trim();
        const slug = safeTitle.toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'untitled';

        const formatLabels = {
            pdf: { name: 'PDF Document (.pdf)', file: `${slug}.pdf`, showPrint: true },
            docx: { name: 'Word Document (.doc)', file: `${slug}.doc`, showPrint: false },
            png: { name: 'Long Full-Page Image (.png)', file: `${slug}.png`, showPrint: false },
            zip: { name: 'Full Vault Archive (.zip)', file: `devvault-backup-${new Date().toISOString().slice(0, 10)}.zip`, showPrint: false },
            md: { name: 'Raw Markdown (.md)', file: `${slug}.md`, showPrint: false }
        };

        const config = formatLabels[format] || formatLabels.pdf;

        if (formatBadge) formatBadge.textContent = config.name;
        if (fileNameLabel) fileNameLabel.textContent = config.file;
        if (printBtn) {
            if (config.showPrint) printBtn.classList.remove('hidden');
            else printBtn.classList.add('hidden');
        }

        // Build a clean export body once (diagrams rasterized, UI chrome stripped)
        const token = this._openSeq = (this._openSeq || 0) + 1;
        let prepared = null;
        const saveBtnEl = document.getElementById('confirmExportSaveBtn');
        if (format === 'pdf' || format === 'docx' || format === 'png') {
            // Open the dialog right away with a busy indicator; diagram rasterizing can take seconds
            previewContainer.innerHTML = '<div id="exportBusy" role="status" aria-live="polite" style="display:flex;align-items:center;justify-content:center;gap:12px;padding:64px 16px;color:var(--text-secondary,#64748b);font-size:14px"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><span>Preparing export\u2026</span></div>';
            if (saveBtnEl) { saveBtnEl.disabled = true; saveBtnEl.classList.add('opacity-50', 'cursor-wait'); }
            this._showPreviewModal(modal);
            try { prepared = await this.prepareExportBody(); } catch (e) { console.warn('[exporter] prepare failed:', e); }
            if (token !== this._openSeq) return; // a newer export request superseded this one
        }
        if (saveBtnEl) { saveBtnEl.disabled = false; saveBtnEl.classList.remove('opacity-50', 'cursor-wait'); }
        this.exportBodyHtml = prepared ? prepared.html : null;
        this.exportImages = prepared ? prepared.images : [];

        // Render Verification Document Sheet Content
        previewContainer.innerHTML = '';
        if (format === 'zip') {
            this.renderZipManifestPreview(previewContainer);
        } else if (format === 'md') {
            this.renderMarkdownSourcePreview(previewContainer, activeNote);
        } else {
            this.renderDocumentPreview(previewContainer, activeNote);
        }

        this._showPreviewModal(modal);
    }

    _showPreviewModal(modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        requestAnimationFrame(() => {
            modal.classList.remove('opacity-0');
            const box = modal.querySelector('.export-modal-box');
            if (box) {
                box.classList.remove('scale-95');
                box.classList.add('scale-100');
            }
        });
    }

    closePreviewModal() {
        const modal = document.getElementById('exportPreviewModal');
        if (!modal) return;
        this._openSeq = (this._openSeq || 0) + 1; // cancels an in-flight diagram preparation
        const sb = document.getElementById('confirmExportSaveBtn');
        if (sb) { sb.disabled = false; sb.classList.remove('opacity-50', 'cursor-wait'); }

        modal.classList.add('opacity-0');
        const box = modal.querySelector('.export-modal-box');
        if (box) {
            box.classList.remove('scale-100');
            box.classList.add('scale-95');
        }
        setTimeout(() => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }, 200);
    }

    // -----------------------------------------------------
    // Verification Renderers (Strict Anti-AI Swiss / Obsidian)
    // -----------------------------------------------------
    renderDocumentPreview(container, note) {
        if (!note) return;

        const dateStr = new Date(note.updatedAt || Date.now()).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });

        // Clone current live rendered markdown from main preview
        const liveSource = document.getElementById('preview-container');
        let renderedHtml = '';
        if (this.exportBodyHtml != null) {
            renderedHtml = this.exportBodyHtml;
        } else if (liveSource) {
            renderedHtml = liveSource.innerHTML;
        }

        container.innerHTML = `
            <article class="export-document-paper">
                <!-- Document Header -->
                <header class="export-doc-header">
                    <h1 class="export-doc-title">${this.escapeHtml(note.title || 'Untitled Note')}</h1>
                    <div class="export-meta-grid">
                        <div class="meta-item"><span class="meta-label">Folder:</span> <span class="meta-val">${this.escapeHtml(note.folder || 'General')}</span></div>
                        <div class="meta-item"><span class="meta-label">Date:</span> <span class="meta-val">${dateStr}</span></div>
                        <div class="meta-item"><span class="meta-label">Tags:</span> <span class="meta-val">${this.escapeHtml(note.tags || 'none')}</span></div>
                    </div>
                </header>
                <hr class="export-doc-divider" />
                <!-- Rendered Markdown Body -->
                <div class="export-doc-body markdown-body">
                    ${renderedHtml}
                </div>
            </article>
        `;
    }


    // -----------------------------------------------------
    // Export body preparation (readable diagrams in every format)
    // -----------------------------------------------------
    // The live preview wraps each Mermaid diagram in a "code card" (tabs, copy button, raw pane) and
    // draws labels with <foreignObject> HTML, which Word / print engines / canvas capture drop.
    // We rebuild each diagram as plain-SVG-text, rasterize it to PNG and swap the card for a clean figure.
    async prepareExportBody() {
        const live = document.getElementById('preview-container');
        if (!live) return { html: '', images: [] };
        const root = document.createElement('div');
        root.innerHTML = live.innerHTML;
        const images = [];
        // Only genuine mermaid cards, top-level only (a ```markdown card may contain a nested one)
        const cards = Array.from(root.querySelectorAll('.code-block-card'))
            .filter(c => c.querySelector('.code-block-raw code.language-mermaid'))
            .filter(c => !c.parentElement?.closest('.code-block-card'));
        for (const card of cards) {
            const codeEl = card.querySelector('.code-block-raw code');
            const code = (codeEl ? codeEl.textContent : '').replace(/```mermaid\s*/ig, '').replace(/```\s*$/g, '').trim();
            let img = null;
            try { img = code ? await this.mermaidToPng(code) : null; } catch (e) { console.warn('[exporter] mermaid raster failed:', e); }
            const fig = document.createElement('figure');
            fig.className = 'export-diagram';
            if (img) {
                const i = document.createElement('img');
                i.src = img.dataUrl; i.alt = 'Diagram'; i.width = img.width; i.height = img.height;
                i.setAttribute('data-export-diagram', String(images.length));
                images.push(img.dataUrl);
                fig.appendChild(i);
            } else {
                // Fall back to readable source, never an empty box
                const pre = document.createElement('pre');
                pre.textContent = code || '(diagram unavailable)';
                fig.appendChild(pre);
            }
            card.replaceWith(fig);
        }
        // Strip interactive chrome that has no meaning outside the app
        root.querySelectorAll('.copy-code-btn, .toggle-view-btn, .html-sandbox-toolbar, .bubble-btn').forEach(e => e.remove());
        return { html: root.innerHTML, images };
    }

    async loadMermaid() {
        if (window.mermaid) return window.mermaid;
        if (!this._mermaidLoad) {
            this._mermaidLoad = import('https://cdnjs.cloudflare.com/ajax/libs/mermaid/10.9.0/mermaid.esm.min.mjs')
                .then(mod => (window.mermaid = mod.default || mod));
        }
        return this._mermaidLoad; // a failed load is cached too, so N diagrams don't retry N times
    }

    async mermaidToPng(code) {
        const m = await this.loadMermaid();
        const cfg = (theme) => ({ startOnLoad: false, theme, securityLevel: 'strict', htmlLabels: false, fontFamily: EXPORT_FONT, themeVariables: { fontFamily: EXPORT_FONT, fontSize: '16px' }, flowchart: { htmlLabels: false, padding: 24, useMaxWidth: false }, sequence: { useMaxWidth: false }, class: { htmlLabels: false }, state: { htmlLabels: false } });
        try { await document.fonts.ready; } catch (_) {}
        let svgText;
        const id = 'exportMmd' + Math.random().toString(36).slice(2, 9);
        try {
            m.initialize(cfg('default'));
            const out = await m.render(id, code);
            svgText = out.svg;
        } finally {
            document.getElementById(id)?.remove();
            document.getElementById('d' + id)?.remove();
            const dark = document.documentElement.classList.contains('dark');
            try { m.initialize({ startOnLoad: false, theme: dark ? 'dark' : 'default', securityLevel: 'strict' }); } catch (_) {}
        }
        const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
        const svg = doc.documentElement;
        if (!svg || svg.nodeName.toLowerCase() !== 'svg') throw new Error('bad svg');
        adaptMermaidSvgForLightTheme(svg);
        let w, h;
        const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
        if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) { w = vb[2]; h = vb[3]; }
        else { w = parseFloat(svg.getAttribute('width')) || 800; h = parseFloat(svg.getAttribute('height')) || 600; }
        svg.setAttribute('width', w); svg.setAttribute('height', h);
        svg.removeAttribute('style');
        if (!svg.getAttribute('xmlns')) svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        const xml = new XMLSerializer().serializeToString(svg);
        const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
        const image = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('svg load failed')); im.src = url; });
        const scale = Math.min(2, 8192 / Math.max(w, h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(w * scale); canvas.height = Math.ceil(h * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/png');
        if (!dataUrl || dataUrl.length < 200) throw new Error('canvas export failed (diagram too large?)');
        // Display size capped to a printable width, aspect preserved
        const maxW = 680; const dw = Math.min(w, maxW); const dh = Math.round(h * dw / w);
        return { dataUrl, width: Math.round(dw), height: dh };
    }

    // Word: MHTML (multipart/related) so embedded diagrams survive in Word
    buildMhtml(html, images) {
        const boundary = '----=_DevVault_' + Math.random().toString(36).slice(2);
        const wrap = (b64) => b64.replace(/(.{76})/g, '$1\r\n');
        let body = html;
        const parts = [];
        images.forEach((dataUrl, i) => {
            const loc = `http://devvault.local/diagram${i}.png`;
            body = body.split(dataUrl).join(loc);
            const b64 = wrap(dataUrl.slice(dataUrl.indexOf(',') + 1));
            parts.push(`--${boundary}\r\nContent-Type: image/png\r\nContent-Transfer-Encoding: base64\r\nContent-Location: ${loc}\r\nContent-ID: <diagram${i}@devvault>\r\n\r\n${b64}\r\n`);
        });
        const htmlB64 = wrap(btoa(unescape(encodeURIComponent(body.replace(/\r?\n/g, '\r\n')))));
        const head = `MIME-Version: 1.0\r\nContent-Type: multipart/related; type="text/html"; boundary="${boundary}"\r\n\r\n--${boundary}\r\nContent-Type: text/html; charset="utf-8"\r\nContent-Transfer-Encoding: base64\r\nContent-Location: http://devvault.local/document.html\r\n\r\n${htmlB64}\r\n`;
        return head + parts.join('') + `--${boundary}--\r\n`;
    }

    renderMarkdownSourcePreview(container, note) {
        if (!note) return;
        const serialized = window.fsSync ? window.fsSync.serializeToMarkdown(note) : note.content;

        container.innerHTML = `
            <div class="export-document-paper">
                <pre class="export-raw-pre custom-scrollbar"><code>${this.escapeHtml(serialized)}</code></pre>
            </div>
        `;
    }

    renderZipManifestPreview(container) {
        const count = this.allNotes.length;
        const folders = Array.from(new Set(this.allNotes.map(n => n.folder || 'General')));

        const itemsHtml = this.allNotes.map(n => `
            <li class="flex items-center justify-between py-1.5 px-3 border-b border-border-subtle text-xs font-mono">
                <span class="flex items-center gap-2">
                    <i class="fa-regular fa-file-lines text-accent-light"></i>
                    <span>${this.escapeHtml(n.folder || 'General')}/${this.escapeHtml((n.title || 'untitled').toLowerCase().replace(/\s+/g, '-'))}.md</span>
                </span>
                <span class="text-content-muted text-[10px]">${(n.content || '').length} bytes</span>
            </li>
        `).join('');

        container.innerHTML = `
            <div class="export-document-paper">
                <h2 class="text-lg font-bold text-content-primary mb-2">Vault Archive (.zip)</h2>
                <p class="text-xs text-content-secondary mb-4">Total Notes: <strong>${count}</strong> across <strong>${folders.length}</strong> folders.</p>
                <div class="max-h-80 overflow-y-auto border border-border-subtle rounded-xl bg-card">
                    <ul class="divide-y divide-border-subtle">${itemsHtml}</ul>
                </div>
            </div>
        `;
    }

    // -----------------------------------------------------
    // One-Click Direct Download to ~/Downloads/
    // -----------------------------------------------------
    async executeDirectDownload() {
        const format = this.activeExportFormat;
        const note = this.activeNote;
        const saveBtn = document.getElementById('confirmExportSaveBtn');
        const origText = saveBtn ? saveBtn.innerHTML : '';

        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1.5"></i> Exporting...';
        }

        try {
            const slug = (note?.title || 'untitled').toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'untitled';

            switch (format) {
                case 'pdf':
                    await this.downloadPdf(note, `${slug}.pdf`);
                    break;
                case 'docx':
                    await this.downloadDocx(note, `${slug}.doc`);
                    break;
                case 'png':
                    await this.downloadLongImage(note, `${slug}.png`);
                    break;
                case 'zip':
                    await this.downloadZip(`devvault-backup-${new Date().toISOString().slice(0, 10)}.zip`);
                    break;
                case 'md':
                    this.downloadMarkdown(note, `${slug}.md`);
                    break;
            }

            this.closePreviewModal();
        } catch (err) {
            console.error('[exporter] Download failed:', err);
            alert(`Export failed: ${err.message || 'Unknown error'}`);
        } finally {
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.innerHTML = origText;
            }
        }
    }

    // -----------------------------------------------------
    // Format Download Implementations
    // -----------------------------------------------------
    downloadMarkdown(note, filename) {
        const text = window.fsSync ? window.fsSync.serializeToMarkdown(note) : (note.content || '');
        const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
        this.triggerDownload(blob, filename);
    }

    async downloadDocx(note, filename) {
        // Serialized HTML document in Word-compliant MIME format (.docx / .doc)
        const dateStr = new Date(note.updatedAt || Date.now()).toLocaleDateString();
        const liveSource = document.getElementById('preview-container');
        const contentHtml = this.exportBodyHtml != null ? this.exportBodyHtml : (liveSource ? liveSource.innerHTML : `<p>${this.escapeHtml(note.content || '')}</p>`);

        const docxHtml = `
            <!DOCTYPE html>
            <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
            <head>
                <meta charset='utf-8'>
                <title>${this.escapeHtml(note.title || 'Untitled')}</title>
                <style>
                    body { font-family: 'Calibri', 'Helvetica', 'Arial', sans-serif; font-size: 11pt; line-height: 1.6; color: #0f172a; margin: 40px; }
                    h1 { page-break-before: always; font-size: 22pt; color: #0f172a; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 12px; }
                    h1:first-of-type { page-break-before: auto; }
                    h2 { font-size: 16pt; color: #1e293b; margin-top: 18px; page-break-after: avoid; }
                    h3 { font-size: 13pt; color: #334155; margin-top: 14px; page-break-after: avoid; }
                    pre, code { font-family: 'Consolas', 'Courier New', monospace; background-color: #f8fafc; border: 1px solid #e2e8f0; font-size: 9.5pt; }
                    pre { padding: 12px; border-radius: 6px; page-break-inside: avoid; }
                    blockquote { border-left: 3px solid #4f46e5; padding-left: 14px; margin-left: 0; color: #475569; page-break-inside: avoid; }
                    table { border-collapse: collapse; width: 100%; margin: 16px 0; page-break-inside: avoid; }
                    th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }
                    th { background-color: #f1f5f9; font-weight: bold; }
                    .hidden { display: none !important; }
                    figure.export-diagram { margin: 14px 0; text-align: center; page-break-inside: avoid; }
                    figure.export-diagram img { max-width: 100%; height: auto; }
                    .mermaid, .code-block-card, img { page-break-inside: avoid; }
                    img { max-width: 100%; height: auto; }
                    .copy-code-btn, .toggle-view-btn, .code-block-header .ml-auto, .html-sandbox-toolbar, .bubble-btn, #selectionBubbleToolbar, #bubbleHeadingMenu { display: none !important; }
                    .meta-bar { font-size: 9pt; color: #64748b; margin-bottom: 24px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0; }
                </style>
            </head>
            <body>
                <div class="meta-bar">DevVault &bull; Folder: ${this.escapeHtml(note.folder || 'General')} &bull; Date: ${dateStr}</div>
                <h1>${this.escapeHtml(note.title || 'Untitled Note')}</h1>
                <div class="content">${contentHtml}</div>
            </body>
            </html>
        `;

        const mhtml = this.buildMhtml(docxHtml, this.exportImages || []);
        const blob = new Blob([mhtml], { type: 'application/msword' });
        this.triggerDownload(blob, filename);
    }

    async downloadPdf(note, filename) {
        // High fidelity PDF export using browser print pipeline or jsPDF
        // If user wants direct print or PDF download, window.print() gives perfect 100% native resolution
        // We also construct a standalone printable page blob for direct file delivery
        const dateStr = new Date(note.updatedAt || Date.now()).toLocaleDateString();
        const liveSource = document.getElementById('preview-container');
        const bodyContent = this.exportBodyHtml != null ? this.exportBodyHtml : (liveSource ? liveSource.innerHTML : `<p>${this.escapeHtml(note.content || '')}</p>`);

        const printableHtml = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <title>${this.escapeHtml(note.title || 'Untitled')}</title>
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.8/katex.min.css">
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.8.0/styles/atom-one-dark.min.css">
                <style>
                    @page { size: A4; margin: 20mm 15mm 20mm 15mm; }
                    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Inter", sans-serif; font-size: 11pt; line-height: 1.6; color: #0f172a; background: #fff; margin: 0; padding: 20px; }
                    .header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 24px; break-after: avoid; }
                    .header h1 { margin: 0 0 6px 0; font-size: 24pt; font-weight: 700; color: #0f172a; break-before: auto !important; page-break-before: auto !important; margin-top: 0 !important; padding-top: 0 !important; }
                    .header .meta { font-size: 9pt; color: #475569; font-family: monospace; display: flex; gap: 16px; }

                    /* Heading-wise Page Breaks & Orphan Prevention */
                    h1 {
                        break-before: page !important;
                        page-break-before: always !important;
                        break-after: avoid !important;
                        page-break-after: avoid !important;
                        margin-top: 28px !important;
                        padding-top: 8px !important;
                        color: #0f172a !important;
                    }
                    .header + div > h1:first-child,
                    .header + div h1:first-of-type,
                    h1:first-child {
                        break-before: auto !important;
                        page-break-before: auto !important;
                        margin-top: 0 !important;
                        padding-top: 0 !important;
                    }
                    h2 {
                        break-after: avoid !important;
                        page-break-after: avoid !important;
                        break-inside: avoid !important;
                        color: #1e293b !important;
                        margin-top: 22px !important;
                    }
                    h3, h4, h5, h6 {
                        break-after: avoid !important;
                        page-break-after: avoid !important;
                        color: #334155 !important;
                    }

                    /* Unbreakable Atomic Blocks (Diagrams, SVGs, Images, Code Cards, Tables) */
                    .mermaid,
                    .mermaid-container,
                    .mermaid svg,
                    svg,
                    img,
                    .code-block-card,
                    .html-preview-sandbox,
                    table,
                    pre,
                    blockquote,
                    .callout-card,
                    .think-block {
                        break-inside: avoid !important;
                        page-break-inside: avoid !important;
                    }

                    /* Diagrams & SVGs scaling */
                    .mermaid,
                    .mermaid-container {
                        display: flex !important;
                        justify-content: center !important;
                        align-items: center !important;
                        margin: 16px auto !important;
                        overflow: visible !important;
                    }
                    .mermaid svg,
                    .mermaid-container svg,
                    svg {
                        max-width: 100% !important;
                        height: auto !important;
                        display: block !important;
                        margin: 0 auto !important;
                    }

                    /* Images scaling */
                    img {
                        max-width: 90% !important;
                        height: auto !important;
                        display: block !important;
                        margin: 16px auto !important;
                        border-radius: 6px !important;
                    }

                    .hidden { display: none !important; }
                    figure.export-diagram { margin: 16px 0; text-align: center; break-inside: avoid; page-break-inside: avoid; }
                    figure.export-diagram img { max-width: 100%; height: auto; }
                    /* Code Card presentation */
                    .code-block-card {
                        border: 1px solid #cbd5e1;
                        border-radius: 8px;
                        margin: 16px 0;
                        overflow: hidden;
                        background: #ffffff;
                    }
                    .code-block-header {
                        background: #f1f5f9;
                        padding: 6px 12px;
                        font-size: 8pt;
                        font-family: monospace;
                        color: #475569;
                        border-bottom: 1px solid #cbd5e1;
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                    }
                    pre { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; overflow-x: auto; font-size: 9.5pt; page-break-inside: avoid; }
                    code { font-family: "JetBrains Mono", "Fira Code", monospace; }

                    /* Hide interactive buttons in PDF */
                    .copy-code-btn,
                    .toggle-view-btn,
                    .code-block-header .ml-auto,
                    .html-sandbox-toolbar,
                    .bubble-btn,
                    #selectionBubbleToolbar,
                    #bubbleHeadingMenu {
                        display: none !important;
                    }

                    table { border-collapse: collapse; width: 100%; margin: 16px 0; page-break-inside: avoid; }
                    th, td { border: 1px solid #cbd5e1; padding: 8px 12px; }
                    th { background: #f1f5f9; }
                    blockquote { border-left: 4px solid #4f46e5; margin: 12px 0; padding: 4px 16px; color: #334155; background: #f8fafc; page-break-inside: avoid; }
                    .footer { margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 10px; font-size: 8pt; color: #94a3b8; display: flex; justify-content: space-between; font-family: monospace; break-inside: avoid; }

                    /* Manual Page Breaks */
                    .page-break,
                    hr.page-break {
                        break-after: page !important;
                        page-break-after: always !important;
                        height: 0;
                        margin: 0;
                        border: none;
                        visibility: hidden;
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <div style="font-size: 8pt; font-family: monospace; color: #64748b; margin-bottom: 4px;">DEVVAULT SPECIFICATION</div>
                    <h1>${this.escapeHtml(note.title || 'Untitled Note')}</h1>
                    <div class="meta">
                        <span>Folder: ${this.escapeHtml(note.folder || 'General')}</span>
                        <span>Date: ${dateStr}</span>
                        <span>Tags: ${this.escapeHtml(note.tags || 'none')}</span>
                    </div>
                </div>
                <div>${bodyContent}</div>
                <div class="footer">
                    <span>DevVault Archival Standard</span>
                    <span>Document: ${this.escapeHtml(filename)}</span>
                </div>
                <script>
                    window.onload = function() { window.print(); };
                </script>
            </body>
            </html>
        `;

        const printWindow = window.open('', '_blank');
        if (printWindow) {
            printWindow.document.open();
            printWindow.document.write(printableHtml);
            printWindow.document.close();
        } else {
            // Popup blocker prevented new window, fallback to HTML blob
            const blob = new Blob([printableHtml], { type: 'text/html;charset=utf-8' });
            this.triggerDownload(blob, `${filename}.html`);
        }
    }

    async downloadLongImage(note, filename) {
        const previewEl = document.getElementById('exportSheetContent');
        if (!previewEl) return;

        const paperEl = previewEl.querySelector('.export-document-paper');
        if (!paperEl) return;

        // Check height safeguard (> 12,000px canvas crash prevention)
        const totalHeight = paperEl.scrollHeight;
        if (totalHeight > 12000) {
            alert('Warning: This note is longer than 12,000px. Exporting as Multi-Page PDF is recommended to prevent memory crashes.');
        }

        // Dynamically import html2canvas only when needed (0KB initial bundle overhead)
        try {
            let html2canvasLib = window.html2canvas;
            if (!html2canvasLib) {
                const module = await import('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/+esm');
                html2canvasLib = module.default;
            }

            const canvas = await html2canvasLib(paperEl, {
                scale: 2, // High DPI
                useCORS: true,
                allowTaint: true,
                backgroundColor: '#ffffff',
                // The image is a printed-style document: always capture it on light paper so the
                // (white-background) diagram images never sit on a dark page.
                onclone: (clonedDoc) => {
                    clonedDoc.documentElement.classList.remove('dark');
                    clonedDoc.documentElement.removeAttribute('data-color-grade');
                }
            });

            canvas.toBlob((blob) => {
                if (blob) {
                    this.triggerDownload(blob, filename);
                }
            }, 'image/png');
        } catch (err) {
            console.error('[exporter] html2canvas error:', err);
            alert('Image export failed. You can use Print / PDF export as a reliable alternative.');
        }
    }

    async downloadZip(filename) {
        if (!this.allNotes || this.allNotes.length === 0) {
            alert('No notes available to export.');
            return;
        }

        // Dynamically import JSZip on-demand (0KB initial bundle overhead)
        let JSZipLib = window.JSZip;
        if (!JSZipLib) {
            const module = await import('https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm');
            JSZipLib = module.default;
        }

        const zip = new JSZipLib();
        const rootFolder = zip.folder('DevVault');

        for (const note of this.allNotes) {
            const targetFolder = (note.folder && note.folder !== 'Standalone') ? note.folder : '';
            const folderObj = targetFolder ? rootFolder.folder(targetFolder) : rootFolder;

            const safeFilename = window.fsSync
                ? window.fsSync.sanitizeFilename(note.title)
                : `${(note.title || 'untitled').toLowerCase().replace(/\s+/g, '-')}.md`;

            const serialized = window.fsSync
                ? window.fsSync.serializeToMarkdown(note)
                : (note.content || '');

            folderObj.file(safeFilename, serialized);
        }

        const zipBlob = await zip.generateAsync({ type: 'blob' });
        this.triggerDownload(zipBlob, filename);
    }

    executeDirectPrint() {
        window.print();
    }

    triggerDownload(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}

export const exporter = new ExportManager();
window.exporter = exporter;
