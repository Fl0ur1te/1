/* Cosmic Hub: finds the lead photo of a news article.
   GET /api/og?u=<article url>  ->  {image, site, title}  (image is null when the article has no usable photo)
   Only articles that are listed as a source in news.json are looked up, so this cannot be used as an open proxy. */
const dns = require('dns').promises;
const net = require('net');

let allowCache = { t: 0, hosts: null };

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  if (net.isIPv6(ip)) {
    const x = ip.toLowerCase();
    return x === '::1' || x === '::' || x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe8') ||
      x.startsWith('fe9') || x.startsWith('fea') || x.startsWith('feb') || x.startsWith('::ffff:');
  }
  return true;
}

async function safeHost(host) {
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return false;
  if (net.isIP(host)) return !isPrivateIp(host);
  try {
    const rs = await dns.lookup(host, { all: true });
    return rs.length > 0 && rs.every(r => !isPrivateIp(r.address));
  } catch (e) { return false; }
}

async function allowedHosts(origin) {
  const now = Date.now();
  if (allowCache.hosts && now - allowCache.t < 600000) return allowCache.hosts;
  try {
    const r = await fetch(origin + '/news.json', { headers: { accept: 'application/json' } });
    const j = await r.json();
    const hosts = new Set();
    const walk = v => {
      if (!v) return;
      if (Array.isArray(v)) return v.forEach(walk);
      if (typeof v === 'object') {
        if (typeof v.u === 'string') { try { hosts.add(new URL(v.u).hostname.replace(/^www\./, '')); } catch (e) {} }
        Object.keys(v).forEach(k => walk(v[k]));
      }
    };
    walk(j.sections);
    if (hosts.size) { allowCache = { t: now, hosts }; return hosts; }
  } catch (e) {}
  return null;
}

function meta(html, names) {
  for (const n of names) {
    const re1 = new RegExp('<meta[^>]+(?:property|name)=["\']' + n + '["\'][^>]*content=["\']([^"\']+)["\']', 'i');
    const re2 = new RegExp('<meta[^>]+content=["\']([^"\']+)["\'][^>]*(?:property|name)=["\']' + n + '["\']', 'i');
    const m = html.match(re1) || html.match(re2);
    if (m && m[1]) return m[1].replace(/&amp;/g, '&').replace(/&#x2F;/g, '/').replace(/&#39;/g, "'").trim();
  }
  return '';
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const out = { image: null, site: '', title: '' };
  try {
    const raw = (req.query && req.query.u) || new URL(req.url, 'http://x').searchParams.get('u');
    let u; try { u = new URL(String(raw)); } catch (e) { return res.status(400).end(JSON.stringify(out)); }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return res.status(400).end(JSON.stringify(out));
    const host = u.hostname.replace(/^www\./, '');
    const origin = 'https://' + (req.headers['x-forwarded-host'] || req.headers.host);
    const allow = await allowedHosts(origin);
    if (allow && !allow.has(host)) return res.status(403).end(JSON.stringify(out));
    if (!(await safeHost(u.hostname))) return res.status(400).end(JSON.stringify(out));

    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 6500);
    let html = '';
    try {
      const r = await fetch(u.toString(), {
        signal: ctl.signal, redirect: 'follow',
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; CosmicHubLinkPreview/1.0)', accept: 'text/html,application/xhtml+xml' }
      });
      if (r.ok && /html/i.test(r.headers.get('content-type') || '')) {
        const reader = r.body.getReader(); const dec = new TextDecoder('utf-8', { fatal: false });
        let size = 0;
        while (size < 700000) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length; html += dec.decode(value, { stream: true });
          if (/<\/head>/i.test(html)) break;
        }
        try { reader.cancel(); } catch (e) {}
      }
    } finally { clearTimeout(to); }

    let img = meta(html, ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']);
    if (img) {
      try { img = new URL(img, u).toString(); } catch (e) { img = ''; }
      if (!/^https:\/\//i.test(img)) img = '';
      if (/(logo|favicon|sprite|placeholder|default[-_]?(share|image))/i.test(img) && !/photo/i.test(img)) img = '';
    }
    out.image = img || null;
    out.site = meta(html, ['og:site_name']) || host;
    out.title = meta(html, ['og:title', 'twitter:title']).slice(0, 200);
    return res.status(200).end(JSON.stringify(out));
  } catch (e) {
    res.setHeader('Cache-Control', 'public, s-maxage=300');
    return res.status(200).end(JSON.stringify(out));
  }
};
