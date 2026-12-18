// Trang chủ Chợ Đồng Hới
{
const {kmFromDH, getPin, sb, AREAS, areaLabel, shopUrl, CATS, SHORT, COL, ci, ico3, esc, norm, digits, parsePrice, priceLabel, hasPrice, isOpen, okMap, mapUrl, photo, errText} = CDH;
const $ = s => document.querySelector(s);
let area = '', shops = [], items = [], cat = '', q = '', sort = 'new', onlyOpen = false, onlyPrice = false, limit = 24, sheetId = '';
const shopById = id => shops.find(s => s.id === id);

const badge = s => { const o = isOpen(s); return o === null ? '' : o ? '<span class="bdg o">Đang mở</span>' : '<span class="bdg cl">Đã đóng</span>'; };
const priceHtml = (i, cls) => hasPrice(i) ? `<div class="${cls}">${esc(priceLabel(i))}</div>` : `<div class="${cls} ask">Liên hệ hỏi giá</div>`;
const contact = s => {
  const ph = digits(s?.phone), zl = digits(s?.zalo) || ph;
  return (ph ? `<a class="call" href="tel:${ph}"><svg class="ic" viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>Gọi</a>` : '')
       + (zl ? `<a class="zl" href="https://zalo.me/${zl}" target="_blank" rel="noopener">Zalo</a>` : '');
};
const mapBtn = s => `<a class="mp" href="${esc(mapUrl(s))}" target="_blank" rel="noopener"><svg class="ic" viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/></svg>Bản đồ</a>`;
const avatar = s => `<div class="av">${s.logo ? `<img src="${esc(photo(s.logo))}" alt="">` : esc(String(s.name || '?').trim().charAt(0).toUpperCase())}</div>`;
function opts(sel, list, ph) { sel.innerHTML = (ph ? `<option value="">${esc(ph)}</option>` : '') + list.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(''); }
opts($('#r_cat'), CATS.map(c => [c, c])); opts($('#r_area'), AREAS, 'Chọn phường, xã');
$('#farea').insertAdjacentHTML('beforeend', AREAS.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(''));
$('#farea').addEventListener('change', e => { area = e.target.value; limit = 24; render(); });

let recent = []; try { recent = JSON.parse(localStorage.getItem('cdh_recent') || '[]'); } catch (e) {}
function remember(t) { if (!t) return; recent = [t, ...recent.filter(x => x !== t)].slice(0, 6); try { localStorage.setItem('cdh_recent', JSON.stringify(recent)); } catch (e) {} }

function suggest() {
  const box = $('#sug'), nq = norm($('#q').value); let h = '';
  if (!nq) {
    if (recent.length) h += '<h4>Tìm gần đây</h4>' + recent.map(r => `<button type="button" data-k="${esc(r)}"><svg class="ic" viewBox="0 0 24 24"><path d="M12 7v5l3 2M21 12a9 9 0 1 1-3-6.7M21 4v5h-5"/></svg>${esc(r)}</button>`).join('');
    const pop = [...new Set(items.slice().sort((a, b) => b.created - a.created).map(i => String(i.name).split(' ').slice(0, 2).join(' ')))].slice(0, 8);
    if (pop.length) h += '<h4>Gợi ý tìm kiếm</h4><div class="kw">' + pop.map(p => `<button type="button" data-k="${esc(p)}">${esc(p)}</button>`).join('') + '</div>';
  } else {
    const w = nq.split(' ');
    const its = [...new Map(items.filter(i => w.every(x => norm(i.name).includes(x))).map(i => [norm(i.name), i])).values()].slice(0, 6);
    const shs = shops.filter(s => w.every(x => norm(s.name).includes(x))).slice(0, 3);
    h += its.map(i => `<button type="button" data-k="${esc(i.name)}">${ico3(i.cat, 'i3 sgi')}${esc(i.name)}<small>${esc(SHORT[ci(i.cat)])}</small></button>`).join('');
    h += shs.map(s => `<button type="button" data-sheet="${esc(s.id)}"><svg class="ic" viewBox="0 0 24 24"><path d="M3 9l2-5h14l2 5M4 9v11h16V9"/></svg>${esc(s.name)}<small>Cửa hàng</small></button>`).join('');
    if (!h) h = '<h4>Chưa thấy món nào khớp. Bấm Tìm để xem kết quả gần đúng.</h4>';
  }
  box.innerHTML = h; box.classList.toggle('on', !!h);
}
const hideSug = () => $('#sug').classList.remove('on');

function cats() {
  $('#cats').innerHTML = `<button type="button" data-c="" aria-pressed="${!cat}" style="--c:#08797d"><i><img class="i3" src="icons/all.png" alt=""></i>Tất cả</button>` +
    CATS.map((c, i) => `<button type="button" data-c="${esc(c)}" aria-pressed="${c === cat}" style="--c:${COL[i]}"><i>${ico3(c)}</i>${esc(SHORT[i])}</button>`).join('');
}
function filtered() {
  const w = norm(q) ? norm(q).split(' ') : [];
  const L = items.filter(i => {
    const s = shopById(i.shopId);
    if (!s) return false;
    if (area && s.area !== area) return false;
    if (cat && i.cat !== cat) return false;
    if (onlyPrice && i.price == null) return false;
    if (onlyOpen && isOpen(s) !== true) return false;
    if (!w.length) return true;
    const hay = norm(i.name + ' ' + s.name + ' ' + i.cat);
    return w.every(x => hay.includes(x));
  });
  const pv = i => i.price;
  const f = { new: (a, b) => b.created - a.created, az: (a, b) => String(a.name).localeCompare(String(b.name), 'vi'), pl: (a, b) => (pv(a) ?? 1e15) - (pv(b) ?? 1e15), ph: (a, b) => (pv(b) ?? -1) - (pv(a) ?? -1) };
  return L.sort(f[sort]);
}
function card(i) {
  const s = shopById(i.shopId) || {}, c = COL[ci(i.cat)];
  const img = i.img
    ? `<button class="pimg" type="button" data-view="${esc(i.id)}" aria-label="Xem ảnh ${esc(i.name)}"><img src="${esc(photo(i.img))}" alt="${esc(i.name)}" loading="lazy"><small>${esc(SHORT[ci(i.cat)])}</small></button>`
    : `<button class="pimg" type="button" data-sheet="${esc(i.shopId)}" aria-label="Xem tiệm bán ${esc(i.name)}">${ico3(i.cat, 'i3 big')}<small>${esc(SHORT[ci(i.cat)])}</small></button>`;
  return `<article class="pc" style="--c:${c}">${img}<div class="pb"><h3>${esc(i.name)}</h3>${priceHtml(i, 'price')}
  <button class="sn" type="button" data-sheet="${esc(i.shopId)}"><b>${esc(s.name || 'Cửa hàng')}</b>${badge(s)}</button>
  <div class="pa">${contact(s)}</div></div></article>`;
}
function render() {
  cats();
  const open = shops.filter(s => isOpen(s) === true);
  $('#st_s').textContent = shops.length; $('#st_i').textContent = items.length; $('#st_o').textContent = open.length;
  $('#openrow').innerHTML = open.length ? open.map(s => `<button class="sc" type="button" data-sheet="${esc(s.id)}">${s.cover ? `<img class="oc" src="${esc(photo(s.cover))}" alt="" loading="lazy">` : ''}<span class="bdg o">Đang mở · ${esc(s.hours)}</span><h3>${esc(s.name)}</h3><p>${esc(s.addr || '')}</p><p style="display:flex;gap:6px;align-items:center">${ico3(s.cat, 'i3 sgi')}${esc(SHORT[ci(s.cat)])}</p></button>`).join('')
    : `<div class="sc" style="flex-basis:100%"><p>${shops.length ? 'Giờ này chưa tiệm nào mở cửa (theo giờ chủ tiệm khai).' : 'Chưa có cửa hàng nào.'}</p></div>`;
  const L = filtered();
  $('#rtitle').textContent = q ? `Kết quả cho “${q}”` : cat ? SHORT[ci(cat)] : 'Gợi ý hôm nay';
  $('#rcount').textContent = L.length + ' món';
  $('#flts').innerHTML = [q && ['q', '“' + q + '”'], cat && ['c', SHORT[ci(cat)]]].filter(Boolean).map(([k, l]) => `<span class="flt">${esc(l)}<button type="button" data-rm="${k}" aria-label="Bỏ lọc ${esc(l)}">✕</button></span>`).join(' ');
  $('#grid').innerHTML = L.length ? L.slice(0, limit).map(card).join('') : `<div class="empty">${items.length ? 'Chưa thấy tiệm nào có món này. Thử gõ ngắn hơn, ví dụ “quạt” thay vì “quạt hơi nước”, hoặc bỏ bớt bộ lọc.' : 'Chưa có hàng nào. Chủ tiệm đăng ký ở Góc chủ tiệm bên dưới.'}</div>`;
  $('#more').innerHTML = L.length > limit ? `<button type="button" id="mb">Xem thêm ${L.length - limit} món</button>` : '';
  const sc = {}; items.forEach(i => sc[i.shopId] = (sc[i.shopId] || 0) + 1);
  $('#scount').textContent = shops.length + ' tiệm';
  $('#shops').innerHTML = shops.length ? [...shops].sort((a, b) => (isOpen(b) === true) - (isOpen(a) === true) || String(a.name).localeCompare(String(b.name), 'vi')).map(s =>
    `<div class="shp" style="--c:${COL[ci(s.cat)]}"><button class="cv" type="button" data-sheet="${esc(s.id)}" aria-label="Xem ${esc(s.name)}">${s.cover ? `<img src="${esc(photo(s.cover))}" alt="Mặt tiền ${esc(s.name)}" loading="lazy">` : ico3(s.cat, 'i3 cvi')}</button>
    <div class="bd">${avatar(s)}<div><h3>${esc(s.name)}</h3><p>${esc(SHORT[ci(s.cat)])} · ${sc[s.id] || 0} món</p><p>${esc([s.addr, areaLabel(s.area)].filter(Boolean).join(', '))}</p>${badge(s)}</div></div>
    <div class="row"><button type="button" data-sheet="${esc(s.id)}">Xem hàng</button><a href="${esc(mapUrl(s))}" target="_blank" rel="noopener" style="background:none;color:var(--ink);border-color:var(--line)">Bản đồ</a>${digits(s.phone) ? `<a href="tel:${digits(s.phone)}">Gọi</a>` : ''}</div></div>`).join('')
    : '<div class="empty">Chưa có cửa hàng nào.</div>';
  if (sheetId) drawSheet();
}

function drawSheet() {
  const s = shopById(sheetId); if (!s) { closeSheet(); return; }
  $('#sh_name').textContent = s.name;
  $('#sh_cv').innerHTML = s.cover ? `<img src="${esc(photo(s.cover))}" alt="Mặt tiền ${esc(s.name)}">` : '';
  const av = document.querySelector('.sh-t .av'); av.outerHTML = avatar(s);
  document.querySelector('.sh-t .av').style.setProperty('--c', COL[ci(s.cat)]);
  const o = isOpen(s);
  $('#sh_poster').href = 'poster.html?tiem=' + encodeURIComponent(s.id);
  $('#sh_info').textContent = [SHORT[ci(s.cat)], [s.addr, areaLabel(s.area)].filter(Boolean).join(', '), s.phone && ('ĐT ' + s.phone), s.hours && ('Mở ' + s.hours + (o === null ? '' : o ? ' · đang mở' : ' · đã đóng'))].filter(Boolean).join(' · ');
  $('#sh_acts').innerHTML = contact(s) + mapBtn(s);
  const w = norm($('#sh_q').value).split(' ').filter(Boolean);
  const L = items.filter(i => i.shopId === s.id && w.every(x => norm(i.name).includes(x))).sort((a, b) => String(a.name).localeCompare(String(b.name), 'vi'));
  $('#sh_list').innerHTML = L.length ? L.map(i => `<div class="li"><button class="th" type="button" style="--c:${COL[ci(i.cat)]}" ${i.img ? `data-view="${esc(i.id)}" aria-label="Xem ảnh"` : 'tabindex="-1" aria-hidden="true"'}>${i.img ? `<img src="${esc(photo(i.img))}" alt="" loading="lazy">` : ico3(i.cat, 'i3 thi')}</button><span class="n">${esc(i.name)}</span>${hasPrice(i) ? `<span class="p">${esc(priceLabel(i))}</span>` : '<span class="p ask">Hỏi giá</span>'}</div>`).join('') : '<div class="empty">Không có món nào khớp.</div>';
}
let lastFocus = null;
function openSheet(id) { sheetId = id; lastFocus = document.activeElement; $('#sh_q').value = ''; drawSheet(); $('#sheet').classList.add('on'); document.body.style.overflow = 'hidden'; $('#sh_x').focus(); hideSug(); }
function closeSheet() { if (new URLSearchParams(location.search).has('tiem')) history.replaceState(null, '', location.pathname); sheetId = ''; $('#sheet').classList.remove('on'); document.body.style.overflow = ''; lastFocus?.focus?.(); }
function openView(id) {
  const i = items.find(x => x.id === id); if (!i) return; const s = shopById(i.shopId) || {};
  $('#vw_img').src = photo(i.img); $('#vw_img').alt = i.name; $('#vw_name').textContent = i.name;
  $('#vw_price').innerHTML = priceHtml(i, 'price');
  $('#vw_shop').innerHTML = `<b>${esc(s.name || '')}</b>${badge(s)}`; $('#vw_shop').dataset.sheet = i.shopId;
  $('#vw_acts').innerHTML = contact(s) + mapBtn(s); $('#vw').classList.add('on'); document.body.style.overflow = 'hidden'; $('#vw_x').focus(); hideSug();
}
function closeView() { if (!$('#vw').classList.contains('on')) return; $('#vw').classList.remove('on'); if (!sheetId) document.body.style.overflow = ''; }

function runSearch(t) { q = t.trim(); $('#q').value = q; remember(q); limit = 24; hideSug(); render(); $('#ket-qua').scrollIntoView({ behavior: 'smooth' }); }
$('#sf').addEventListener('submit', e => { e.preventDefault(); runSearch($('#q').value); });
$('#q').addEventListener('focus', suggest);
$('#q').addEventListener('input', suggest);
document.addEventListener('click', e => {
  if (!e.target.closest('.sw')) hideSug();
  if (e.target.id === 'sheet') return closeSheet();
  if (e.target.id === 'vw') return closeView();
  const b = e.target.closest('button,[data-go]'); if (!b) return;
  if (b.dataset.k !== undefined) runSearch(b.dataset.k);
  else if (b.dataset.view) openView(b.dataset.view);
  else if (b.dataset.sheet) { closeView(); openSheet(b.dataset.sheet); }
  else if (b.id === 'vw_x') closeView();
  else if (b.dataset.c !== undefined) { cat = cat === b.dataset.c ? '' : b.dataset.c; limit = 24; render(); $('#ket-qua').scrollIntoView({ behavior: 'smooth' }); }
  else if (b.id === 'allc') { cat = ''; render(); }
  else if (b.dataset.rm) { if (b.dataset.rm === 'q') { q = ''; $('#q').value = ''; } else cat = ''; render(); }
  else if (b.id === 'mb') { limit += 24; render(); }
  else if (b.id === 't_open') { onlyOpen = !onlyOpen; b.setAttribute('aria-pressed', onlyOpen); render(); }
  else if (b.id === 't_price') { onlyPrice = !onlyPrice; b.setAttribute('aria-pressed', onlyPrice); render(); }
  else if (b.id === 'sh_x') closeSheet();
  else if (b.dataset.go === 'q') $('#q').focus();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#vw').classList.contains('on')) closeView(); else if (sheetId) closeSheet(); else hideSug(); } });
$('#sort').addEventListener('change', e => { sort = e.target.value; render(); });
$('#sh_q').addEventListener('input', drawSheet);

// Banner trượt
const sl = $('#slides'), n = sl.children.length; let cur = 0, timer = null;
$('#dots').innerHTML = Array.from({ length: n }, (_, i) => `<button type="button" aria-label="Ảnh ${i + 1}" data-dot="${i}"></button>`).join('');
const go = i => { cur = (i + n) % n; sl.scrollTo({ left: cur * sl.clientWidth, behavior: 'smooth' }); };
const mark = () => { cur = Math.round(sl.scrollLeft / Math.max(1, sl.clientWidth)); [...$('#dots').children].forEach((d, i) => d.setAttribute('aria-current', i === cur)); };
sl.addEventListener('scroll', () => requestAnimationFrame(mark)); mark();
$('#dots').addEventListener('click', e => { const d = e.target.closest('[data-dot]'); if (d) { stop(); go(+d.dataset.dot); } });
$('#prev').addEventListener('click', () => { stop(); go(cur - 1); }); $('#next').addEventListener('click', () => { stop(); go(cur + 1); });
function stop() { clearInterval(timer); timer = null; }
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => go(cur + 1), 5500);
sl.addEventListener('pointerdown', stop, { passive: true });

$('#sh_share').addEventListener('click', async () => {
  const s = shopById(sheetId); if (!s) return; const url = shopUrl(s.id);
  try { if (navigator.share) { await navigator.share({ title: s.name + ' – Chợ Đồng Hới', text: 'Xem hàng và giá của ' + s.name, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); $('#sh_share').lastChild.textContent = 'Đã sao chép link'; } catch (e) { prompt('Sao chép link tiệm:', url); }
});

let regPin = null;
async function pinInto(btn, msg, cb) {
  const m = $(msg); m.className = 'pinmsg'; m.textContent = 'Đang lấy vị trí…'; $(btn).disabled = true;
  try { const p = await getPin(); const km = kmFromDH(p.lat, p.lng);
    if (km > 20) { m.className = 'pinmsg err'; m.textContent = `Vị trí này cách trung tâm Đồng Hới ${km.toFixed(0)} km, chợ chỉ nhận tiệm ở Đồng Hới.`; cb(null); }
    else { m.className = 'pinmsg ok'; m.textContent = `Đã ghim vị trí, cách trung tâm ${km.toFixed(1)} km (sai số khoảng ${p.acc} m).`; cb(p); } }
  catch (e) { m.className = 'pinmsg err'; m.textContent = e.message; cb(null); }
  $(btn).disabled = false;
}
$('#r_pin').addEventListener('click', () => pinInto('#r_pin', '#r_pinmsg', p => regPin = p));

// Đăng ký tiệm
$('#freg').addEventListener('submit', async e => {
  e.preventDefault(); const m = $('#m_reg');
  if (!sb) { m.className = 'msg err'; m.textContent = 'Trang chưa được kết nối cơ sở dữ liệu.'; return; }
  const mapv = $('#r_map').value.trim();
  if (mapv && !okMap(mapv)) { m.className = 'msg err'; m.textContent = 'Link bản đồ phải là link Google Maps.'; return; }
  const p = { ...(regPin ? { lat: regPin.lat, lng: regPin.lng } : {}), area: $('#r_area').value, name: $('#r_name').value.trim(), cat: $('#r_cat').value, addr: $('#r_addr').value.trim(), phone: $('#r_phone').value.trim(), zalo: $('#r_zalo').value.trim(), hours: $('#r_hours').value.trim(), map: mapv };
  m.className = 'msg'; m.textContent = 'Đang đăng ký…';
  const { data, error } = await sb.rpc('register_shop', { p });
  if (error) { m.className = 'msg err'; m.textContent = errText(error); return; }
  m.textContent = '';
  const link = new URL('quanly.html#' + data.token, location.href).href;
  $('#reg_link').textContent = link; $('#reg_open').href = link; $('#reg_ok').hidden = false;
  e.target.querySelectorAll('input').forEach(x => x.value = ''); regPin = null; $('#r_pinmsg').className = 'pinmsg'; $('#r_pinmsg').textContent = 'Đã gửi đăng ký.';
});
$('#reg_copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#reg_link').textContent); $('#reg_copy').textContent = 'Đã sao chép'; } catch (e) { $('#reg_copy').textContent = 'Giữ tay vào link để sao chép'; } });

// Tải dữ liệu
async function load() {
  if (!sb) { $('#status').textContent = 'Trang chưa được kết nối cơ sở dữ liệu (xem file config.js).'; return; }
  const [a, b] = await Promise.all([sb.from('shops').select('*'), sb.from('items').select('*').order('created_at', { ascending: false }).limit(10000)]);
  if (a.error || b.error) { $('#status').textContent = 'Không tải được dữ liệu: ' + errText(a.error || b.error); return; }
  shops = a.data;
  items = b.data.map(i => ({ ...i, shopId: i.shop_id, created: Date.parse(i.created_at) || 0 }));
  $('#status').style.display = 'none';
  render();
  const want = new URLSearchParams(location.search).get('tiem');
  if (want && !sheetId && shopById(want)) openSheet(want);
}
render(); load();
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
setInterval(render, 60000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
