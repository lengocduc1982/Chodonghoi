// Dùng chung cho trang chủ, trang quản lý tiệm và trang admin.
window.CDH = (() => {
  const C = window.CDH_CONFIG || {};
  const ready = !!(C.url && C.key && !/^DIEN_/.test(C.url) && !/^DIEN_/.test(C.key));
  const sb = ready && window.supabase ? window.supabase.createClient(C.url, C.key) : null;

  const CATS = ["Điện máy - gia dụng","Điện thoại - máy tính","Vật liệu xây dựng","Điện nước - kim khí","Thời trang - giày dép","Mỹ phẩm - chăm sóc","Tạp hoá - thực phẩm","Xe máy - phụ tùng","Văn phòng phẩm - sách","Mẹ và bé - đồ chơi","Khác"];
  const SHORT = ["Điện máy","Điện thoại, máy tính","Vật liệu xây dựng","Điện nước, kim khí","Thời trang","Mỹ phẩm","Tạp hoá","Xe máy, phụ tùng","Văn phòng phẩm","Mẹ và bé","Khác"];
  const COL = ["#2563eb","#7c3aed","#c2410c","#0e7490","#db2777","#a21caf","#15803d","#475569","#b45309","#0284c7","#64748b"];
  const AREAS = [['Đồng Hới','Phường Đồng Hới'],['Đồng Thuận','Phường Đồng Thuận'],['Đồng Sơn','Phường Đồng Sơn'],['Lân cận','Xã lân cận Đồng Hới']];
  const areaLabel = a => (AREAS.find(x => x[0] === a) || [, ''])[1];
  const shopUrl = id => new URL('./?tiem=' + encodeURIComponent(id), location.href).href;
  const ci = c => { const i = CATS.indexOf(c); return i < 0 ? 10 : i; };
  const ico3 = (c, cls = 'i3') => `<img class="${cls}" src="icons/c${ci(c)}.png" alt="" loading="lazy">`;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
  const digits = s => String(s || '').replace(/\D/g, '');

  // "350k" → 350000, "1tr2"→ giữ chữ, "1.200.000" → 1200000. Trả {price, price_text}
  function parsePrice(t) {
    t = String(t || '').trim(); if (!t) return { price: null, price_text: null };
    const m = t.toLowerCase().replace(/\s/g, '').match(/^([\d.,]+)(k|nghìn|nghin|tr|triệu|trieu|đ|d|vnd)?$/);
    if (!m) return { price: null, price_text: t.slice(0, 60) };
    const u = m[2] || '';
    const n = u === 'k' || /ngh/.test(u) ? parseFloat(m[1].replace(',', '.')) * 1000
            : /tr/.test(u) ? parseFloat(m[1].replace(',', '.')) * 1e6
            : Number(m[1].replace(/[.,]/g, ''));
    return isFinite(n) && n > 0 ? { price: Math.round(n), price_text: null } : { price: null, price_text: t.slice(0, 60) };
  }
  const priceLabel = i => i.price != null ? Number(i.price).toLocaleString('vi-VN') + 'đ' : (i.price_text || '');
  const hasPrice = i => i.price != null || !!i.price_text;

  function isOpen(s) {
    const m = String(s?.hours || '').toLowerCase().match(/(\d{1,2})\s*(?:h|:|giờ)\s*(\d{2})?\s*[–\-−đến]+\s*(\d{1,2})\s*(?:h|:|giờ)?\s*(\d{2})?/);
    if (!m) return null;
    const a = +m[1] * 60 + (+m[2] || 0), b = +m[3] * 60 + (+m[4] || 0), d = new Date(), n = d.getHours() * 60 + d.getMinutes();
    return b > a ? n >= a && n < b : n >= a || n < b;
  }
  const okMap = u => { try { const x = new URL(String(u || '').trim()); return x.protocol === 'https:' && /(^|\.)(google\.[a-z.]+|goo\.gl|maps\.app\.goo\.gl)$/.test(x.hostname); } catch (e) { return false; } };
  const kmFromDH = (la, lo) => Math.hypot((la - 17.4689) * 111.32, (lo - 106.6223) * 111.32 * Math.cos(17.4689 * Math.PI / 180));
  const hasPin = s => s && s.lat != null && s.lng != null;
  // Lấy vị trí GPS của điện thoại (chủ tiệm đứng tại tiệm)
  const getPin = () => new Promise((ok, no) => {
    if (!navigator.geolocation) return no(new Error('Điện thoại hoặc trình duyệt này không lấy được vị trí.'));
    navigator.geolocation.getCurrentPosition(p => ok({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy) }),
      e => no(new Error(e.code === 1 ? 'Bạn chưa cho phép lấy vị trí. Bấm vào biểu tượng ổ khoá cạnh địa chỉ trang, cho phép Vị trí, rồi thử lại.' : 'Không lấy được vị trí. Bật GPS rồi thử lại.')),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  });
  const mapUrl = s => hasPin(s) ? `https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lng}` : okMap(s?.map) ? String(s.map).trim() : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([s?.name, s?.addr, 'Đồng Hới'].filter(Boolean).join(', '));
  const photo = p => p ? `${C.url}/storage/v1/object/public/photos/${String(p).split('/').map(encodeURIComponent).join('/')}` : '';

  async function shrink(f, max = 1400) {
    try {
      const bm = await createImageBitmap(f, { imageOrientation: 'from-image' });
      const k = Math.min(1, max / Math.max(bm.width, bm.height));
      const c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k);
      c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
      return await new Promise(r => c.toBlob(b => r(b || f), 'image/jpeg', .82));
    } catch (e) { return f; }
  }
  async function uploadPhoto(shopId, file) {
    if (!sb) throw new Error('Chưa cấu hình Supabase');
    const blob = await shrink(file);
    const path = `${shopId}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { data, error } = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new Error('Không tải được ảnh: ' + error.message);
    return data.path;
  }
  const errText = e => (e && (e.message || e.error_description)) || 'Có lỗi, thử lại sau.';

  return { kmFromDH, hasPin, getPin, sb, ready, C, AREAS, areaLabel, shopUrl, CATS, SHORT, COL, ci, ico3, esc, norm, digits, parsePrice, priceLabel, hasPrice, isOpen, okMap, mapUrl, photo, shrink, uploadPhoto, errText };
})();
