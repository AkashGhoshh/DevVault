// DevVault API layer: wraps window.fetch for same-origin /api calls to
//  1. attach the optional access token (Authorization: Bearer ...) and ask for it on a 401,
//  2. serialize writes per note and carry the last-seen note version so concurrent edits from
//     another tab/device are rejected (409) instead of silently overwritten.
(function () {
    const nativeFetch = window.fetch.bind(window);
    const TOKEN_KEY = 'devvault_token';
    const versions = new Map();   // note id -> last version this tab saw
    const queues = new Map();     // note id -> promise chain of in-flight PUTs
    let tokenPrompt = null;

    const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (_) { return ''; } };
    const setToken = (t) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (_) { /* ignore */ } };

    const asUrl = (input) => {
        try { return new URL(typeof input === 'string' ? input : input.url, location.origin); } catch (_) { return null; }
    };

    function remember(data) {
        if (data && typeof data === 'object' && data.id != null && data.version != null) versions.set(String(data.id), data.version);
    }

    async function learn(res, url) {
        if (!res.ok || res.status === 204) return;
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('json')) return;
        try {
            const data = await res.clone().json();
            if (Array.isArray(data)) data.forEach(remember); else remember(data);
        } catch (_) { /* not JSON */ }
    }

    function askForToken() {
        if (!tokenPrompt) {
            tokenPrompt = Promise.resolve().then(() => {
                const t = window.prompt('This DevVault server requires an access token:');
                if (t && t.trim()) { setToken(t.trim()); return true; }
                return false;
            }).finally(() => { tokenPrompt = null; });
        }
        return tokenPrompt;
    }

    async function send(input, init, url) {
        const headers = new Headers((init && init.headers) || (typeof input !== 'string' && input.headers) || undefined);
        const token = getToken();
        if (token) headers.set('Authorization', 'Bearer ' + token);
        const res = await nativeFetch(input, { ...(init || {}), headers });
        if (res.status === 401 && await askForToken()) {
            headers.set('Authorization', 'Bearer ' + getToken());
            return nativeFetch(input, { ...(init || {}), headers });
        }
        return res;
    }

    window.fetch = function (input, init) {
        const url = asUrl(input);
        if (!url || url.origin !== location.origin || !url.pathname.startsWith('/api/')) return nativeFetch(input, init);

        const method = ((init && init.method) || (typeof input !== 'string' && input.method) || 'GET').toUpperCase();
        const m = url.pathname.match(/^\/api\/pastes\/(\d+)$/);

        if (method === 'PUT' && m && init && typeof init.body === 'string') {
            const id = m[1];
            const run = async () => {
                let body = init.body;
                try {
                    const obj = JSON.parse(body);
                    if (obj && obj.version == null && versions.has(id)) { obj.version = versions.get(id); body = JSON.stringify(obj); }
                } catch (_) { /* send as-is */ }
                const res = await send(input, { ...init, body }, url);
                await learn(res, url);
                return res;
            };
            const next = (queues.get(id) || Promise.resolve()).catch(() => {}).then(run);
            queues.set(id, next);
            return next;
        }

        return send(input, init, url).then(async (res) => { if (method !== 'DELETE') await learn(res, url); return res; });
    };

    window.devvaultApi = { versionOf: (id) => versions.get(String(id)), setToken };
})();
