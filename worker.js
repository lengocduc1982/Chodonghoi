// Worker nhỏ chạy trước trang tĩnh, giúp Google và Zalo/Facebook đọc được nội dung:
//  - /sitemap.xml: danh sách trang chủ và trang từng tiệm (lấy từ Supabase)
//  - /?tiem=<id>: gắn sẵn tên tiệm, mô tả, ảnh và danh sách hàng vào HTML
// Mọi lỗi đều quay về trang tĩnh bình thường, không làm hỏng trang.

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jsonLd = o => JSON.stringify(o).replace(/</g, '\\u003c');

async function sb(env, path) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: env.SUPABASE_KEY, Authorization: `Bearer ${env.SUPABASE_KEY}` },
    cf: { cacheTtl: 300, cacheEverything: true }
  });
  if (!r.ok) throw new Error('supabase ' + r.status);
  return r.json();
}
const photo = (env, p) => p ? `${env.SUPABASE_URL}/storage/v1/object/public/photos/${String(p).split('/').map(encodeURIComponent).join('/')}` : '';
const money = i => i.price != null ? Number(i.price).toLocaleString('vi-VN') + 'đ' : (i.price_text || 'Liên hệ');

async function sitemap(env, origin) {
  const shops = await sb(env, 'shops?select=id,created_at&order=created_at.desc&limit=5000');
  const urls = [`<url><loc>${origin}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`]
    .concat(shops.map(s => `<url><loc>${origin}/?tiem=${esc(s.id)}</loc><changefreq>weekly</changefreq></url>`));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`,
    { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=600' } });
}

async function shopPage(env, req, id, url) {
  const page = await env.ASSETS.fetch(new Request(new URL('/index.html', url), req));
  if (!/^[0-9a-f-]{36}$/i.test(id)) return page;
  const [shops, items] = await Promise.all([
    sb(env, `shops?select=*&id=eq.${id}`),
    sb(env, `items?select=name,price,price_text&shop_id=eq.${id}&order=created_at.desc&limit=60`)
  ]);
  const s = shops[0];
  if (!s) return page;
  const canonical = `${url.origin}/?tiem=${s.id}`;
  const title = `${s.name} – Đồng Hới | Chợ Đồng Hới`;
  const desc = `${s.name}${s.addr ? ', ' + s.addr : ''}, Đồng Hới. ${items.length ? 'Có bán: ' + items.slice(0, 8).map(i => i.name).join(', ') + '.' : ''} Xem giá, gọi, nhắn Zalo, chỉ đường.`.slice(0, 300);
  const img = photo(env, s.cover || s.logo) || `${url.origin}/img/river.jpg`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'Store', name: s.name, url: canonical, image: img,
    telephone: s.phone || undefined,
    address: { '@type': 'PostalAddress', streetAddress: s.addr || undefined, addressLocality: 'Đồng Hới', addressCountry: 'VN' },
    geo: s.lat != null ? { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lng } : undefined
  };
  const head = `<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(img)}"><meta property="og:url" content="${esc(canonical)}">
<script type="application/ld+json">${jsonLd(ld)}</script>`;
  const seo = `<section id="seo-tiem" class="wrap" style="padding:16px"><h2>${esc(s.name)}</h2><p>${esc([s.addr, 'Đồng Hới', s.phone && 'ĐT ' + s.phone, s.hours && 'Mở ' + s.hours].filter(Boolean).join(' · '))}</p>${items.length ? `<ul>${items.map(i => `<li>${esc(i.name)} – ${esc(money(i))}</li>`).join('')}</ul>` : ''}</section>`;
  let html = await page.text();
  html = html.replace(/<title>[\s\S]*?<\/title>/, '').replace(/<link rel="canonical"[^>]*>/, '').replace(/<meta name="description"[^>]*>/, '')
    .replace(/<meta property="og:[^"]+"[^>]*>/g, '').replace('</head>', head + '\n</head>')
    .replace('<footer>', seo + '\n<footer>');
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname === '/sitemap.xml') return await sitemap(env, url.origin);
      const id = url.searchParams.get('tiem');
      if (id && (url.pathname === '/' || url.pathname === '/index.html')) return await shopPage(env, req, id, url);
    } catch (e) { /* lỗi thì trả trang tĩnh */ }
    return env.ASSETS.fetch(req);
  }
};
