// DevVault — Slash Commands Catalog & Templates
// Decoupled catalog for Notion/Antigravity style '/' block insertion

export const SLASH_COMMANDS = [
    {
        id: 'h1',
        title: 'Heading 1',
        subtitle: 'Top-level section heading',
        category: 'HEADING',
        icon: 'fa-solid fa-heading',
        iconColor: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
        keywords: ['h1', 'heading', 'title', 'header'],
        template: '# '
    },
    {
        id: 'h2',
        title: 'Heading 2',
        subtitle: 'Secondary section heading',
        category: 'HEADING',
        icon: 'fa-solid fa-heading',
        iconColor: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
        keywords: ['h2', 'heading', 'subtitle'],
        template: '## '
    },
    {
        id: 'h3',
        title: 'Heading 3',
        subtitle: 'Sub-section heading',
        category: 'HEADING',
        icon: 'fa-solid fa-heading',
        iconColor: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
        keywords: ['h3', 'heading', 'sub'],
        template: '### '
    },
    {
        id: 'h4',
        title: 'Heading 4',
        subtitle: 'Minor sub-heading',
        category: 'HEADING',
        icon: 'fa-solid fa-heading',
        iconColor: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
        keywords: ['h4', 'heading'],
        template: '#### '
    },
    {
        id: 'h5',
        title: 'Heading 5',
        subtitle: 'Small group heading',
        category: 'HEADING',
        icon: 'fa-solid fa-heading',
        iconColor: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
        keywords: ['h5', 'heading'],
        template: '##### '
    },
    {
        id: 'h6',
        title: 'Heading 6',
        subtitle: 'Lowest-level section header',
        category: 'HEADING',
        icon: 'fa-solid fa-heading',
        iconColor: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
        keywords: ['h6', 'heading'],
        template: '###### '
    },
    {
        id: 'mermaid',
        title: 'Mermaid Diagram',
        subtitle: 'Flowcharts, sequence, class & state charts',
        category: 'DIAGRAM',
        icon: 'fa-solid fa-diagram-project',
        iconColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
        keywords: ['mermaid', 'diagram', 'flowchart', 'sequence', 'graph'],
        template: '```mermaid\nflowchart TD\n    A[Start] --> B{Process}\n    B -->|Success| C[Done]\n    B -->|Error| D[Retry]\n```\n'
    },
    {
        id: 'html',
        title: 'Interactive HTML',
        subtitle: 'Live-rendered HTML/SVG interactive component',
        category: 'COMPONENT',
        icon: 'fa-brands fa-html5',
        iconColor: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
        keywords: ['html', 'svg', 'component', 'web', 'ui', 'dashboard'],
        template: '```html\n<div style="padding: 24px 20px; text-align: center; border-radius: 14px; font-family: system-ui, -apple-system, sans-serif; border: 1px solid var(--card-border, rgba(99, 102, 241, 0.22)); background: var(--card-bg, rgba(99, 102, 241, 0.04)); box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04);">\n  <div style="display: inline-flex; align-items: center; justify-content: center; width: 38px; height: 38px; border-radius: 10px; background: rgba(99, 102, 241, 0.12); margin-bottom: 10px;">\n    <span style="font-size: 18px;">⚡</span>\n  </div>\n  <h3 style="margin: 0 0 6px; font-size: 16px; font-weight: 700; color: var(--heading-color, #4f46e5);">Interactive HTML Card</h3>\n  <p style="margin: 0 0 16px; font-size: 13px; color: var(--text-muted, #64748b);">Click button to test live JavaScript state & styling:</p>\n  <button onclick="let c = document.getElementById(\'count\'); c.innerText = ++c.innerText;" style="background: #6366f1; color: #ffffff; border: none; padding: 8px 18px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; box-shadow: 0 2px 10px rgba(99, 102, 241, 0.35); transition: opacity 0.15s;">\n    Clicked <span id="count">0</span> times 🚀\n  </button>\n</div>\n```\n'
    },
    {
        id: 'json',
        title: 'JSON Data Block',
        subtitle: 'Formatted JSON object with syntax colors',
        category: 'DATA',
        icon: 'fa-solid fa-code',
        iconColor: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
        keywords: ['json', 'data', 'object', 'api'],
        template: '```json\n{\n    "name": "DevVault",\n    "version": "1.0.0",\n    "status": "production-ready",\n    "features": ["markdown", "mermaid", "latex", "folders"]\n}\n```\n'
    },
    {
        id: 'xml',
        title: 'XML Document',
        subtitle: 'Structured XML layout with tag formatting',
        category: 'MARKUP',
        icon: 'fa-solid fa-file-code',
        iconColor: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
        keywords: ['xml', 'config', 'rss', 'markup'],
        template: '```xml\n<?xml version="1.0" encoding="UTF-8"?>\n<vault name="DevVault">\n    <note id="1" type="standalone">\n        <title>Production Config</title>\n    </note>\n</vault>\n```\n'
    },
    {
        id: 'markdown',
        title: 'Markdown Sub-block',
        subtitle: 'Embedded Markdown section with live view toggle',
        category: 'DOCS',
        icon: 'fa-brands fa-markdown',
        iconColor: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
        keywords: ['markdown', 'md', 'doc', 'text'],
        template: '```markdown\n### Section Overview\n- Key feature 1\n- Key feature 2\n\n> Note: Interactive sub-markdown block.\n```\n'
    },
    {
        id: 'code',
        title: 'Code Snippet',
        subtitle: 'Syntax-highlighted JavaScript / Python code block',
        category: 'DEV',
        icon: 'fa-solid fa-terminal',
        iconColor: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
        keywords: ['code', 'javascript', 'js', 'python', 'snippet'],
        template: '```javascript\n// Function implementation\nfunction main() {\n    console.log("Hello from DevVault!");\n}\n```\n'
    },
    {
        id: 'python',
        title: 'Python Script',
        subtitle: 'Python 3 code block with syntax highlighting',
        category: 'DEV',
        icon: 'fa-brands fa-python',
        iconColor: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20',
        keywords: ['python', 'py', 'script', 'def'],
        template: '```python\ndef calculate_metrics(data):\n    # Process data and return insights\n    return {"status": "success", "count": len(data)}\n```\n'
    },
    {
        id: 'bash',
        title: 'Bash / Shell Script',
        subtitle: 'Terminal CLI command block with syntax colors',
        category: 'DEV',
        icon: 'fa-solid fa-terminal',
        iconColor: 'text-green-400 bg-green-500/10 border-green-500/20',
        keywords: ['bash', 'sh', 'shell', 'terminal', 'cli', 'cmd'],
        template: '```bash\n# Run local build and verification\n./mvnw clean install\n```\n'
    },
    {
        id: 'sql',
        title: 'SQL Query',
        subtitle: 'Structured SQL database query block',
        category: 'DATA',
        icon: 'fa-solid fa-database',
        iconColor: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
        keywords: ['sql', 'query', 'database', 'select', 'table'],
        template: '```sql\nSELECT id, title, created_at \nFROM notes \nWHERE is_pinned = true \nORDER BY updated_at DESC;\n```\n'
    },
    {
        id: 'image',
        title: 'Insert Image',
        subtitle: 'Upload file or embed URL (PNG, JPG, SVG, WebP, GIF)',
        category: 'MEDIA',
        icon: 'fa-regular fa-image',
        iconColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
        keywords: ['image', 'img', 'photo', 'picture', 'upload', 'svg', 'png'],
        template: '![Image description](https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=800)\n'
    },
    {
        id: 'link',
        title: 'Hyperlink',
        subtitle: 'Insert external web or document link',
        category: 'MEDIA',
        icon: 'fa-solid fa-link',
        iconColor: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
        keywords: ['link', 'url', 'href', 'web', 'hyperlink'],
        template: '[Link Text](https://example.com)\n'
    },
    {
        id: 'table',
        title: 'Markdown Table',
        subtitle: 'Responsive data grid with striped rows',
        category: 'LAYOUT',
        icon: 'fa-solid fa-table',
        iconColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
        keywords: ['table', 'grid', 'data', 'columns'],
        template: '| Column 1 | Column 2 | Column 3 |\n|---|---|---|\n| Row 1 | Data A | Value 1 |\n| Row 2 | Data B | Value 2 |\n'
    },
    {
        id: 'callout',
        title: 'Callout Note / Tip',
        subtitle: 'Obsidian & Notion style highlighted alert card',
        category: 'NOTE',
        icon: 'fa-solid fa-lightbulb',
        iconColor: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
        keywords: ['callout', 'tip', 'note', 'warning', 'info'],
        template: '> [!TIP]\n> Write an important tip, insight, or architecture reminder here.\n'
    },
    {
        id: 'task',
        title: 'Task Checklist',
        subtitle: 'Interactive task checklist with checkboxes',
        category: 'TODO',
        icon: 'fa-regular fa-square-check',
        iconColor: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
        keywords: ['task', 'todo', 'check', 'list'],
        template: '- [ ] Priority item 1\n- [ ] Priority item 2\n- [x] Completed milestone\n'
    },
    {
        id: 'math',
        title: 'KaTeX LaTeX Math',
        subtitle: 'Centered mathematical equation block',
        category: 'MATH',
        icon: 'fa-solid fa-square-root-variable',
        iconColor: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
        keywords: ['math', 'latex', 'katex', 'formula', 'equation'],
        template: '$$\nf(x) = \\int_{-\\infty}^{\\infty} e^{-x^2} dx = \\sqrt{\\pi}\n$$\n'
    },
    {
        id: 'divider',
        title: 'Horizontal Divider',
        subtitle: 'Subtle section break line',
        category: 'LAYOUT',
        icon: 'fa-solid fa-minus',
        iconColor: 'text-zinc-400 bg-zinc-500/10 border-zinc-500/20',
        keywords: ['divider', 'hr', 'line', 'break'],
        template: '---\n'
    }
];

if (typeof window !== 'undefined') {
    window.SLASH_COMMANDS = SLASH_COMMANDS;
}
