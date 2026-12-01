const fmt = new Intl.NumberFormat('vi-VN');
const slug = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, '-');
const pct = (a, b) => (b > 0 ? (a / b) * 100 : 0);
const dmy = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const dt = (d) => (d ? new Date(d).toLocaleString('vi-VN') : '—');

let META = {};
let ME = {};
let projects = [];
let users = [];

// =====================================================================
// Khởi động
// =====================================================================
(async () => {
  try {
    [META, ME] = await Promise.all([api('/api/meta'), api('/api/auth/me')]);
    // chờ các file giao diện còn lại (report.js, map.js…) tải xong rồi mới mở tab – mạng chậm thì /api trả về trước khi report.js kịp tải
    if (document.readyState === 'loading') await new Promise((r) => document.addEventListener('DOMContentLoaded', r, { once: true }));
  } catch (err) {
    return alert('Không tải được dữ liệu: ' + err.message);
  }
  dbWarning(META);
  applyBranding(META);
  $('#me-name').textContent = ME.full_name || ME.username;
  $('#me-role').textContent = META.roles[ME.role];

  // Ẩn chức năng không thuộc quyền
  $$('[data-role]').forEach((el) => {
    if (!el.dataset.role.split(' ').includes(ME.role)) el.remove();
  });
  { const g = $('[data-grp="qt"] [data-grp-toggle]'); const ten = { bks: 'Kiểm soát', it: 'Hệ thống' }[ME.role]; if (g && ten) g.innerHTML = `${ten} <span class="caret">▾</span>`; } // BKS: nhật ký · IT: tài khoản, nhật ký
  // Lãnh đạo, Ban Kiểm soát: xem Dự án / Doanh thu / Chi phí (chỉ xem – không có form, nút sửa) -> nhóm menu gọi là "Dữ liệu"
  if (!can('hd') && !can('tien')) { const g = $('[data-grp="nhap"] [data-grp-toggle]'); if (g) g.innerHTML = 'Dữ liệu <span class="caret">▾</span>'; }
  if (!can('xuat')) document.body.classList.add('no-xuat');
  if (ME.role === 'viewer') document.body.classList.add('chi-xem');
  if (ME.khach) khachInit();
  if (can('nop')) duyetInit(); // tab Duyệt: số hồ sơ, thông báo, nhãn trên dòng số liệu // tài khoản khách: đồng hồ đếm ngược, không có mục Cá nhân // ẩn liên kết sang trang nhập liệu – xem style.css // Chỉ xem: chặn in (Ctrl+P) – xem style.css
  document.body.classList.add('roles-ready'); // đến đây mới hiện các mục theo quyền (tránh nhấp nháy tab quản trị)

  const stSel = $('#p-form [name=trang_thai]');
  // Trạng thái tự chạy theo số liệu; chỉ chọn tay khi Tạm dừng
  if (stSel) { stSel.innerHTML = '<option value="Đang thi công">Tự động (theo số liệu)</option><option value="Tạm dừng">Tạm dừng</option>'; stSel.title = 'Trạng thái tự chạy theo số liệu: Chuẩn bị · Đang thi công · Hoàn thành (đã quyết toán hoặc đạt 100%). Chỉ chọn tay khi dự án Tạm dừng'; }
  const roleSel = $('#u-form [name=role]');
  if (roleSel) roleSel.innerHTML = Object.entries(META.roles).filter(([k]) => ME.role === 'admin' || k !== 'admin').map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');

  // Mặc định vào Báo cáo; người nhập liệu mở lại đúng mục đang làm dở (mục không thuộc quyền -> Báo cáo)
  let start = 'report';
  try { start = localStorage.getItem('tab') || start; } catch {}
  const macDinh = $('.topbar [data-tab="report"]') ? 'report' : $('.topbar [data-tab="revenue"]') ? 'revenue' : 'users'; // nhập liệu (không có Báo cáo) -> Doanh thu · IT -> Tài khoản
  showTab($(`.topbar [data-tab="${start}"]`) ? start : macDinh);
})();

function applyBranding(s) {
  $('#sys-name').textContent = s.ten_he_thong;
  $('#company').textContent = s.ten_cong_ty;
  applyFoot(s.ten_cong_ty);
  document.title = (META && META.moi_truong === 'staging' ? '[TEST] ' : '') + s.ten_he_thong;
}

// =====================================================================
// Tab
// =====================================================================
const loaders = { duyet: () => loadDuyet(), projects: loadProjects, revenue: loadRevenueTab, cost: loadCostTab, users: () => (can('tai_khoan') ? loadUsers() : Promise.resolve()).then(() => loadLogs()), settings: loadSettings, profile: async () => {}, guide: async () => {}, contact: loadContact, report: () => { BST.chi_tiet = false; return loadReport().then(() => bTdVaoBaoCao()); } }; // mỗi lần vào tab Báo cáo: chi tiết ẩn

const NHAP_LIEU = ['projects', 'revenue', 'cost'];
// Menu Xuất: chọn xong một mục thì đóng menu
$('#xuat-grp .tab-menu')?.addEventListener('click', (e) => { if (e.target.closest('button')) setTimeout(closeMenus); });
// Chọn đơn vị tiền (toàn hệ thống): lưu theo trình duyệt rồi vẽ lại trang đang xem
// Nhãn nút: "VND · Tự động", "USD · Triệu"… (ngoại tệ chưa có tỷ giá: báo ngay trong bảng chọn)
const caiDv = () => {
  const s = $('#dv-pick'), o = $('#cai-dv'), t = $('#tien-pick'); if (!s || !o) return;
  const ngoai = TIEN_MA !== 'VND';
  for (const op of s.options) { if (op.value === 'dong') op.textContent = ngoai ? 'Đầy đủ' : 'Đồng'; if (op.value === 'ty') op.hidden = ngoai; }
  if (ngoai && s.value === 'ty') s.value = 'trieu';
  o.innerHTML = `<b>${TIEN_MA}</b><span class="cai-dv2"> · ${esc(s.options[s.selectedIndex]?.text || '')}</span>`;
  if (t) t.value = TIEN_MA;
  const tg = $('#tien-tg'); if (tg) tg.textContent = ngoai ? (tienTyGiaTxt() || 'Chưa lấy được tỷ giá – đang hiện VND') : '';
};
async function taiTyGia() {
  try { TY_GIA = await api('/api/ty-gia'); } catch { TY_GIA = null; }
  caiDv();
  if (TIEN_MA !== 'VND' && TIEN_TAB === 'report' && typeof renderKeepPos === 'function' && typeof BC !== 'undefined' && BC) renderKeepPos(null); // tỷ giá về sau khi báo cáo đã vẽ
}
if ($('#dv-pick')) {
  $('#dv-pick').value = DV_CHON; caiDv(); taiTyGia();
  $('#tien-pick')?.addEventListener('change', (e) => {
    TIEN_MA = ['USD', 'EUR'].includes(e.target.value) ? e.target.value : 'VND';
    try { localStorage.setItem('tien_te', TIEN_MA); } catch {}
    if (TIEN_MA !== 'VND' && DV_CHON === 'ty') { DV_CHON = 'trieu'; $('#dv-pick').value = 'trieu'; }
    $('#dv-pick').dispatchEvent(new Event('change'));
  });
  $('#dv-pick').addEventListener('change', (e) => {
    DV_CHON = DV[e.target.value] ? e.target.value : 'auto'; caiDv();
    try { localStorage.setItem('dv_tien', DV_CHON); } catch {}
    const cur = $$('main > .tab-panel').find((x) => !x.hidden)?.id.replace('tab-', '');
    if (cur === 'report' && typeof renderKeepPos === 'function') return renderKeepPos(null); // báo cáo: vẽ lại tại chỗ, giữ kỳ / mục đang mở
    const veHop = () => { // hộp chi tiết đang mở: vẽ lại theo đơn vị mới
      if ($('#tp-dlg')?.open && typeof renderTpDlg === 'function') renderTpDlg();
      if ($('#dc-dlg')?.open) renderDc();
      if ($('#qtdt-dlg')?.open) renderQtDt();
      if ($('#dtr-dlg')?.open) renderDtr();
    };
    if (cur && loaders[cur]) Promise.resolve(loaders[cur]()).then(veHop).catch((err) => alert(err.message));
  });
}
const closeMenus = () => $$('.tab-grp.open').forEach((g) => { g.classList.remove('open'); $('[data-grp-toggle]', g).setAttribute('aria-expanded', 'false'); });
function showTab(name) {
  if (ME?.role === 'viewer' && !$(`.topbar [data-tab="${name}"]`)) return;
  if (name === 'report' && !can('bao_cao')) return; // Báo cáo: chỉ Quản trị, Lãnh đạo, Ban Kiểm soát (và Chỉ xem) // Chỉ xem: không mở trang ngoài quyền (Dự án, Doanh thu, Chi phí…) dù bấm từ liên kết nào
  closeMenus();
  $$('.topbar [data-tab], #subnav [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  $$('.tab-grp').forEach((g) => g.classList.toggle('active', Boolean($(`[data-tab="${name}"]`, g))));
  $('#subnav').hidden = !NHAP_LIEU.includes(name);
  if ($('#xuat-grp')) $('#xuat-grp').hidden = name !== 'report' || !can('xuat'); // nút Xuất chỉ hiện ở trang Báo cáo, vai có quyền xuất
  $$('main > .tab-panel').forEach((p) => (p.hidden = p.id !== 'tab-' + name));
  TIEN_TAB = name; // ngoại tệ chỉ áp dụng ở Báo cáo
  try { localStorage.setItem('tab', name); } catch {}
  return Promise.resolve(loaders[name]()).catch((err) => alert(err.message));
}
// Menu nhóm: bấm để mở / đóng; bấm mục con -> chuyển trang; bấm ra ngoài hoặc Esc -> đóng
document.addEventListener('click', (e) => {
  const tg = e.target.closest('[data-grp-toggle]');
  if (tg) {
    const g = tg.closest('.tab-grp'), open = !g.classList.contains('open');
    closeMenus();
    g.classList.toggle('open', open); tg.setAttribute('aria-expanded', String(open));
    return;
  }
  const t = e.target.closest('.topbar [data-tab], #subnav [data-tab]');
  if (t) return showTab(t.dataset.tab);
  if (!e.target.closest('.tab-menu')) closeMenus();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });

// Tín hiệu trực tuyến: trang đang mở báo máy chủ mỗi 20 giây; đóng / tải lại trang báo ngoại tuyến ngay.
// Tab Tài khoản tự làm mới danh sách mỗi 10 giây (trạng thái do máy chủ tính, không phụ thuộc giờ máy người xem)
// Không thao tác (chuột, bàn phím, cuộn, chạm) quá 60 phút -> tự đăng xuất; tính chung mọi tab của trình duyệt.
const idleMs = () => (Number(META?.idle_phut) || 60) * 60 * 1000;
const AUTO = { headers: { 'X-Auto': '1' } };
let lastAct = Date.now(), actSent = 0;
const actStore = (t) => { try { localStorage.setItem('last_act', String(t)); } catch {} };
const actRead = () => { try { return Number(localStorage.getItem('last_act')) || 0; } catch { return 0; } };
['mousemove', 'mousedown', 'keydown', 'wheel', 'scroll', 'touchstart'].forEach((ev) => window.addEventListener(ev, () => {
  const t = Date.now();
  if (t - lastAct > 5000) { lastAct = t; actStore(t); }
}, { passive: true, capture: true }));
actStore(lastAct);
const idleFor = () => Date.now() - Math.max(lastAct, actRead());
setInterval(async () => {
  if (idleFor() >= idleMs() - 60 * 1000) { // trước hạn máy chủ 1 phút để còn ghi nhật ký "Hết phiên"
    await api('/api/auth/logout', { method: 'POST', body: JSON.stringify({ ly_do: 'het_phien' }) }).catch(() => {});
    location.href = '/login?het_phien=1';
    return;
  }
  // tín hiệu trực tuyến; có thao tác kể từ lần trước -> báo máy chủ gia hạn phiên
  const acted = Math.max(lastAct, actRead()) > actSent;
  if (acted) actSent = Date.now();
  api('/api/auth/me', acted ? {} : AUTO).catch(() => {});
}, 20 * 1000);
window.addEventListener('pagehide', () => {
  try { fetch('/api/auth/away', { method: 'POST', keepalive: true, headers: { 'X-Requested-With': 'fetch' } }); } catch {}
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') api('/api/auth/me', AUTO).catch(() => {}); });
setInterval(() => {
  if (document.visibilityState === 'visible' && !$('#tab-users')?.hidden && can('nhat_ky')) {
    if (can('tai_khoan')) loadUsers(true).catch(() => {});
    loadLogs(true).catch(() => {});
  }
}, 10 * 1000);

$('#btn-logout').addEventListener('click', async () => {
  await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
  location.href = '/login';
});

// =====================================================================
// DỰ ÁN
// =====================================================================
const pForm = $('#p-form');
// Quyền theo nhóm thao tác – bảng QUYEN do máy chủ gửi (lib/validate.js): hd giá trị (QS) · tien tiền (Kế toán) · td/ns (Lãnh đạo) · nhat_ky (BKS)
const can = (k) => (META?.quyen?.[k] || []).includes(ME?.role);

let dash = { du_an: [] };
const dashById = () => new Map(dash.du_an.map((d) => [d.id, d]));
// Danh sách dự án: số liệu Thực hiện, trước VAT (xem đủ các lớp / VAT ở tab Báo cáo)
const DSTATE = { vat: 'gt', lop: 'th' };

async function loadProjects() {
  let tt;
  [projects, dash, tt] = await Promise.all([api('/api/du-an'), api('/api/dashboard'), api('/api/du-an-tinh-trang').catch(() => [])]);
  const m = new Map(tt.map((x) => [x.id, x.tt]));
  for (const r of projects) { r.trang_thai_nhap = r.trang_thai; if (m.has(r.id)) r.trang_thai = m.get(r.id); const k = tt.find((x) => x.id === r.id); r._khoa = k?.khoa ? (k.mo ? 'mo' : 'khoa') : ''; } // trạng thái tự động theo số liệu
  renderProjects();
}

function renderProjects() {
  const q = slug($('#p-search').value.trim());
  const rows = q ? projects.filter((r) => slug(`${r.ma_du_an} ${r.ten_du_an} ${r.chu_dau_tu}`).includes(q)) : projects;
  const cols = 8;
  // Tiến độ (ngày) = ngày kết thúc − ngày bắt đầu (như biểu mẫu dự án)
  const days = (r) => { if (!r.ngay_bat_dau || !r.ngay_ket_thuc) return '<span class="muted">—</span>';
    const n = Math.round((Date.parse(String(r.ngay_ket_thuc).slice(0, 10)) - Date.parse(String(r.ngay_bat_dau).slice(0, 10))) / 86400000);
    return Number.isFinite(n) ? `<b class="${n < 0 ? 'neg' : ''}">${n.toLocaleString('vi-VN')}</b> <span class="muted small">ngày</span>` : '<span class="muted">—</span>'; };
  $('#p-tbody').innerHTML = rows.length
    ? rows.map((r) => `
      <tr>
        <td><a href="#" class="p-open" data-brep="${r.id}" title="Xem báo cáo công trình"><b class="p-ma">${esc(r.ma_du_an)}</b></a></td>
        <td><a href="#" class="p-open" data-brep="${r.id}" title="Xem báo cáo công trình">${esc(r.ten_du_an)}</a></td>
        <td>${esc(r.chu_dau_tu)}</td>
        <td><span class="st st-${slug(r.trang_thai)}" title="Tự động theo số liệu${r.trang_thai_nhap === 'Tạm dừng' ? ' (đang chọn Tạm dừng)' : ''}">${esc(r.trang_thai)}</span>${r._khoa ? ` <span class="da-ic" title="${r._khoa === 'mo' ? 'Đang mở khoá tạm' : 'Đã thu đủ, chi đủ (còn lại = 0) – khoá nhập số liệu'}">${r._khoa === 'mo' ? '🔓' : '🔒'}</span>` : ''}</td>
        <td class="num">${days(r)}</td>
        <td class="small">${dmy(r.ngay_bat_dau)}${r.ngay_ket_thuc ? '<br>→ ' + dmy(r.ngay_ket_thuc) : ''}</td>
        <td class="muted">${esc(r.nguoi_cap_nhat || '')}</td>
        <td class="row-actions">
          ${can('hd') ? `<button data-edit="${r.id}">Sửa</button>
          ${can('xoa_da') ? `<button class="danger" data-del="${r.id}">Xóa</button>` : ''}` : ''}
        </td>
      </tr>`).join('')
    : `<tr><td colspan="${cols}" class="empty">Chưa có dữ liệu</td></tr>`;
}

// =====================================================================
// Tiện ích biểu đồ dùng chung (tab Báo cáo – public/report.js)
// =====================================================================
const SVGNS = 'http://www.w3.org/2000/svg';

// Số gọn cho trục / nhãn: 1,25 tỷ · 850 tr
function shortMoney(n) {
  const a = Math.abs(n);
  const f = (x) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: x >= 100 ? 0 : x >= 10 ? 1 : 2 }).format(x);
  if (a >= 1e9) return (n < 0 ? '-' : '') + f(a / 1e9) + ' tỷ';
  if (a >= 1e6) return (n < 0 ? '-' : '') + f(a / 1e6) + ' tr';
  return fmt.format(n);
}

// ---------- Tooltip dùng chung ----------
const tip = $('#d-tip');
function showTip(html, x, y) {
  tip.innerHTML = html;
  tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let left = x + 14, top = y + 14;
  if (left + w > window.innerWidth - 8) left = x - w - 14;
  if (top + h > window.innerHeight - 8) top = y - h - 14;
  tip.style.left = Math.max(8, left) + 'px';
  tip.style.top = Math.max(8, top) + 'px';
}
const hideTip = () => { tip.hidden = true; };

function svgEl(tag, attrs = {}, parent) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, val] of Object.entries(attrs)) el.setAttribute(k, val);
  if (parent) parent.appendChild(el);
  return el;
}

// Bước chia trục "đẹp"
function niceTicks(min, max, count = 5) {
  if (min === max) { max = min + 1; }
  const span = max - min;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let t = lo; t <= hi + step / 2; t += step) ticks.push(Math.round(t));
  return ticks;
}

function resetProjectForm() {
  pForm.reset();
  pForm.elements.id.value = '';
  $('#p-form-title').textContent = 'Thêm dự án';
  pDays();
}

pForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = formData(pForm);
  const id = body.id;
  delete body.id;
  // Ô Tọa độ "vĩ độ, kinh độ" -> 2 trường vi_do, kinh_do (trống = chưa có vị trí)
  const td = String(body.toa_do || '').trim(); delete body.toa_do;
  if (td && !mapParse(td)) return showMsg($('#p-msg'), 'Tọa độ không hợp lệ. Nhập dạng: 16.0689, 108.2230 (hoặc bấm 📍 Chọn trên bản đồ)', 'err');
  [body.vi_do, body.kinh_do] = td ? mapParse(td) : [null, null];
  // Giá trị HĐ / Đã giải ngân nhập tay (cũ) đã thay bằng số liệu Doanh thu – Chi phí: giữ nguyên giá trị đang lưu
  const old = projects.find((x) => x.id === Number(id));
  body.gia_tri_hd = old ? old.gia_tri_hd : 0;
  body.da_giai_ngan = old ? old.da_giai_ngan : 0;
  try {
    const r = await api(id ? `/api/du-an/${id}` : '/api/du-an', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) });
    showMsg($('#p-msg'), id ? 'Đã cập nhật dự án' : 'Đã thêm dự án');
    resetProjectForm();
    await loadProjects();
    // Thêm dự án mới xong -> chuyển sang Nhập liệu › Doanh thu của dự án đó để nhập tiếp HĐ
    if (!id && r?.id && !r.cho_duyet && can('hd')) {
      revProjectId = Number(r.id); revAll = false;
      try { localStorage.setItem('revProject', revProjectId); localStorage.setItem('revAll', '0'); } catch { /* chế độ riêng tư */ }
      await showTab('revenue');
      let m = $('#r-new-msg');
      if (!m) { m = document.createElement('div'); m.id = 'r-new-msg'; m.className = 'msg'; m.setAttribute('role', 'status'); $('#r-project-info')?.after(m); }
      showMsg(m, `✓ Đã thêm dự án ${body.ma_du_an || ''} – nhập HĐ / phụ lục với chủ đầu tư bên dưới`);
      setTimeout(() => showMsg(m, ''), 12000);
    }
  } catch (err) {
    showMsg($('#p-msg'), err.message, 'err');
  }
});
$('#p-map-pick')?.addEventListener('click', () => mapPicker(pForm.elements.toa_do));
// Tiến độ (ngày) = ngày kết thúc − ngày bắt đầu (tự tính, chỉ hiện)
function pDays() {
  const o = $('#p-days'); if (!o || !pForm) return;
  const a = pForm.elements.ngay_bat_dau?.value, b = pForm.elements.ngay_ket_thuc?.value;
  if (!a || !b) { o.textContent = '—'; o.title = 'Nhập đủ ngày bắt đầu và ngày kết thúc'; return; }
  const n = Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  o.textContent = Number.isFinite(n) ? `${n.toLocaleString('vi-VN')} ngày` : '—';
  o.classList.toggle('neg', n < 0); o.title = n < 0 ? 'Ngày kết thúc trước ngày bắt đầu' : '';
}
pForm?.addEventListener('input', pDays); pForm?.addEventListener('change', pDays);
$('#p-cancel')?.addEventListener('click', () => { resetProjectForm(); showMsg($('#p-msg'), ''); });
$('#p-search').addEventListener('input', renderProjects);

$('#p-tbody').addEventListener('click', async (e) => {
  const brep = e.target.closest('[data-brep]')?.dataset.brep;
  if (brep) {
    e.preventDefault();
    if (can('bao_cao')) return openProjectReport(Number(brep));
    revProjectId = Number(brep); revAll = false; // vai nhập liệu (không xem Báo cáo): mở Doanh thu của dự án
    try { localStorage.setItem('revProject', revProjectId); localStorage.setItem('revAll', '0'); } catch { /* bỏ qua */ }
    return showTab('revenue');
  }
  const { edit, del, rev, cost } = e.target.dataset;
  if (rev || cost) {
    revProjectId = Number(rev || cost);
    return showTab(rev ? 'revenue' : 'cost');
  }
  if (edit) {
    const r = projects.find((x) => x.id === Number(edit));
    if (!r) return;
    for (const [k, v] of Object.entries(r)) if (pForm.elements[k]) pForm.elements[k].value = v ?? '';
    if (pForm.elements.trang_thai) pForm.elements.trang_thai.value = r.trang_thai === 'Tạm dừng' ? 'Tạm dừng' : 'Đang thi công'; // khác Tạm dừng = Tự động
    pForm.elements.toa_do.value = r.vi_do != null && r.kinh_do != null ? mapFmt(Number(r.vi_do), Number(r.kinh_do)) : '';
    $('#p-form-title').textContent = 'Sửa dự án ' + r.ma_du_an;
    pDays();
    pForm.scrollIntoView({ behavior: 'smooth' });
  }
  if (del) { // xóa dự án = xóa toàn bộ dữ liệu liên quan -> hiện số dòng bị xóa và bắt buộc Passcode
    const r = projects.find((x) => x.id === Number(del));
    try {
      const x = await api(`/api/du-an/${del}/impact`);
      const pc = await askPasscode(`Xóa dự án ${r ? r.ma_du_an + ' – ' + r.ten_du_an : ''}?`,
        `Sẽ xóa vĩnh viễn kèm toàn bộ dữ liệu: ${x.hd_pl} dòng HĐ/PL, ${x.nt_qt} nghiệm thu/QT, ${x.tien_ve} tiền về, ${x.thau_phu} HĐ đầu vào – thầu phụ, vật tư, MMTB, nhân công (${x.tp_thanh_toan} thanh toán), ${x.chi_phi} chi phí, ${x.thoi_diem} thời điểm TĐ. Không hoàn tác được.`);
      if (pc === null) return;
      await api(`/api/du-an/${del}`, { method: 'DELETE', body: JSON.stringify({ passcode: pc }) });
      await loadProjects();
    } catch (err) {
      alert(err.message);
    }
  }
});

// Xuất CSV (UTF-8 có BOM để Excel đọc đúng tiếng Việt)
$('#p-csv').addEventListener('click', () => {
  const by = dashById();
  const v = DSTATE.vat;
  const vt = v === 'gt' ? ' (trước VAT)' : ' (sau VAT)';
  const head = ['Mã DA', 'Tên dự án', 'Chủ đầu tư', 'Số HĐ',
    'DT dự kiến' + vt, 'CP dự kiến' + vt, 'LN dự kiến' + vt, 'DT thực hiện' + vt, 'CP thực hiện' + vt, 'LN thực hiện' + vt,
    'Tiền về', 'Còn lại theo HĐ', 'Còn phải thu (theo nghiệm thu)', 'Tiến độ %', 'Trạng thái', 'Ngày bắt đầu', 'Ngày kết thúc'];
  const line = (r) => {
    const d = by.get(r.id);
    if (!d) return [r.ma_du_an, r.ten_du_an, r.chu_dau_tu, '', '', '', '', '', '', '', '', '', '', r.tien_do, r.trang_thai, r.ngay_bat_dau, r.ngay_ket_thuc];
    const k = d.du_kien, t = d.thuc_hien;
    return [r.ma_du_an, r.ten_du_an, r.chu_dau_tu, d.so_hd,
      k.doanh_thu[v], k.chi_phi[v], k.doanh_thu[v] - k.chi_phi[v], t.doanh_thu[v], t.chi_phi[v], t.doanh_thu[v] - t.chi_phi[v],
      d.tien_ve, k.con_lai, t.con_lai, r.tien_do, r.trang_thai, r.ngay_bat_dau, r.ngay_ket_thuc];
  };
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [head.map(q).join(','), ...projects.map((r) => line(r).map(q).join(','))].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `du-an_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  logEvent('xuat_csv', `Danh sách dự án (${projects.length} dự án)`);
});

// Ghi nhật ký xuất báo cáo (không chặn thao tác nếu lỗi)
function logEvent(loai, pham_vi) {
  api('/api/nhat-ky/su-kien', { method: 'POST', body: JSON.stringify({ loai, pham_vi }) }).catch(() => {});
}

// =====================================================================
// DOANH THU theo công trình
// =====================================================================
// Công thức giống máy chủ (lib/revenue.js): Tiền VAT = làm tròn(Giá trị × VAT% / 100); VAT 0% = tạm tính
const REV_LABEL = {
  hd: { title: '1. Hợp đồng / Phụ lục', short: 'HĐ/PL', so: 'Số HĐ / Phụ lục *', soPh: '' },
  qt: { title: '2. Giá trị Hoàn thành / Quyết toán', short: 'HT/QT', so: 'Đợt / Hồ sơ HT/QT *', soPh: 'Nghiệm thu đợt 1, Quyết toán...' },
};
let revProjectId = null;
let revData = null;
try { revProjectId = Number(localStorage.getItem('revProject')) || null; } catch {}

const calcVat = (giaTri, vat) => {
  if (!vat || !giaTri) return 0;
  const g = BigInt(giaTri) * BigInt(vat);
  return Number((g + (g < 0n ? -50n : 50n)) / 100n);
};
const money = (n) => fmt.format(n);
// Số tiền hiển thị theo đơn vị đang chọn (mặc định đồng); khác đồng thì rê chuột xem số đồng đầy đủ
const dvm = (n, def = 'dong', autoD) => (dvKey(def) === 'dong' ? fmt.format(n || 0) : `<span title="${fmt.format(n || 0)} đồng">${dvNum(n, def, autoD)}</span>`);
const dvT = (n, def = 'dong') => dvNum(n, def) + (dvKey(def) === def ? '' : ' ' + dvU(def).ngan); // cho textContent (thẻ tổng)
const vatBadge = (vat) => (vat ? `${vat}%` : '<span class="muted" title="Chưa có VAT">0%</span>');

// Dựng 2 khối (HĐ/PL và HT/QT) từ một mẫu chung
// Doanh thu: "Tất cả dự án" = chỉ xem tổng hợp (ẩn form nhập, khóa sửa / xóa / nhập tiền về)
let revAll = (() => { try { return localStorage.getItem('revAll') === '1'; } catch { return false; } })();
const canRv = (k) => can(k) && !revAll;
function buildRevenueSections() {
  const wrap = $('#r-sections');
  if (wrap.dataset.built) return;
  wrap.dataset.built = '1';
  wrap.innerHTML = Object.entries(REV_LABEL).map(([loai, L]) => `
    <div class="card rev-card" data-loai="${loai}">
      ${loai === 'qt' ? `<div class="toolbar tv-head"><h2>${L.title}</h2><button type="button" class="sm" id="qt-toggle-all">Mở tất cả</button></div>` : `<h2>${L.title}</h2>`}
      ${loai === 'hd' ? '<div data-td-mode class="td-mode"></div><div class="msg" id="td-hd-msg" role="alert"></div>' : ''}
      ${loai === 'hd' && can('hd') ? `
      <form class="grid-form dc-form" id="dc-form" novalidate hidden>
        <label class="span-2">Văn bản (HĐ / PL) *<select name="vb_id"></select></label>
        <label>Cách nhập<select name="kieu"><option value="dc">Tăng / giảm (±)</option><option value="chot">Chốt giá trị mới</option></select></label>
        <label><span class="dc-so-lab">Số tiền tăng (+) / giảm (−) *</span><input name="so_tien" class="money" placeholder="VD: +50tr hoặc -30.000.000"><span class="calc-note dc-preview"></span></label>
        <label>VAT (%)<input name="vat" type="number" min="0" max="100" step="1" placeholder="theo HĐ / PL"></label>
        <label>Điều chỉnh (sau VAT)<output class="calc" name="sau_vat">0</output><span class="calc-note dc-vat-note"></span></label>
        <label>Ngày<input name="ngay" class="date-dmy"></label>
        <label class="span-2">Nội dung<input name="noi_dung" maxlength="300" placeholder="VD: Phát sinh tăng khối lượng móng"></label>
        <div class="actions">
          <button type="submit" class="primary">Ghi điều chỉnh</button>
          <button type="button" class="dc-form-xem" title="Xem / sửa / xóa các đợt đã nhập của văn bản này">Các đợt</button>
        </div>
      </form>` : ''}
      ${can('hd') ? `
      <form class="grid-form rev-form" data-loai="${loai}" novalidate>
        <input type="hidden" name="id">
        ${loai === 'hd' ? `
        <label>Loại *<select name="ma_loai"></select></label>
        <label>Số mã HĐ *<input name="so_ma" maxlength="120" placeholder="Số mới: gõ · Số đã có: nhấp đúp" title="Số HĐ mới: gõ trực tiếp. Số HĐ đã có: nhấp đúp (hoặc phím ↓) để chọn, hệ thống tự chọn PL kế tiếp"><span class="calc-note so-preview"></span></label>` : `
        <label>${L.so}<input name="so_hieu" required maxlength="150" placeholder="${L.soPh}"></label>`}
        ${loai === 'qt' ? `<label>Số HĐ *<input name="hd_ref" placeholder="Gõ để tìm Số HĐ ở mục 1"><input type="hidden" name="hd_id"></label>` : ''}
        <label>Ngày<input name="ngay" class="date-dmy"></label>
        ${loai === 'hd' ? `
        <label title="TĐ1 – giá trị lúc ký HĐ / PL. Tăng / giảm sau khi ký: bấm ± Đợt ở dòng văn bản">Giá trị ký – TĐ1 (trước VAT) *<input name="gia_tri" class="money" required placeholder="0 · PL giảm: nhập số âm"></label>` : `
        <label>Giá trị ${L.short} (trước VAT) *<input name="gia_tri" class="money" required placeholder="0"></label>`}
        <label>VAT (%)<input name="vat" type="number" min="0" max="100" step="1" placeholder="0 = chưa có VAT"></label>
        <label>Giá trị ${L.short} (sau VAT)<output class="calc" name="sau_vat">0</output><span class="calc-note vat-note"></span></label>
        <label class="span-2">Ghi chú<input name="ghi_chu" maxlength="500"></label>
        <div class="actions">
          <button type="submit" class="primary">Thêm dòng</button>
          <button type="button" class="rev-cancel">Hủy</button>
        </div>
        <div class="msg" role="alert"></div>
      </form>` : ''}
      <div class="table-wrap">
        <table class="rev-table ${loai === 'hd' ? 'td-mode-tbl' : ''}">
          <thead><tr>
            <th class="num">#</th><th>${loai === 'hd' ? 'Số HĐ / Phụ lục' : 'Số HĐ / Đợt – Hồ sơ'}</th><th class="${loai === 'qt' ? 'c-o' : ''}">${loai === 'hd' ? 'Ngày ký' : 'Ngày'}</th>
            ${loai === 'hd' ? '<th class="num td-col td-th-slot">TĐ</th><th class="num">VAT</th>'
              : '<th class="num">Trước VAT</th><th class="num c-o">VAT</th><th class="num">Tiền VAT</th>'}
            <th class="num">Sau VAT</th><th>Ghi chú</th><th class="${loai === 'qt' ? 'c-o' : ''}">Người cập nhật</th>${can('hd') ? '<th></th>' : ''}
          </tr></thead>
          <tbody></tbody>
          <tfoot></tfoot>
        </table>
      </div>
      ${loai === 'qt' && can('hd') ? `
      <div class="tv-tools qt-tools">
        <label class="tv-hd-pick">Thêm cho HĐ <select id="qt-hd-pick"></select></label>
        <button type="button" data-qtq="dot" title="Thêm đợt kế tiếp, tên theo hồ sơ đã có (VD Hoàn thành đợt 2 -> Hoàn thành đợt 3)">+ Đợt tiếp theo</button>
        <button type="button" data-qtq="qt">+ Quyết toán</button>
        <span id="qt-nhap-msg" class="msg" role="alert"></span>
        <span class="muted small to-hint">Đã có đợt thanh toán / quyết toán: Giá trị hoàn thành = tổng lũy kế các đợt; chưa có: tính theo chi phí (cost to cost)</span>
      </div>` : ''}
    </div>`).join('');

  wrap.insertAdjacentHTML('beforeend', tienVeCardHtml());
  $$('.rev-form', wrap).forEach((f) => {
    attachMoneyInput(f.elements.gia_tri);
    attachDateInput(f.elements.ngay);
    if (f.elements.hd_ref) f._hdAc = attachAutocomplete(f.elements.hd_ref, f.elements.hd_id, hdOptions);
    if (f.elements.ma_loai) {
      attachQuickPicker(f.elements.so_ma, soMaOptions, (o) => pickExistingSoMa(f, o.value), 'Chưa có số HĐ nào – hãy gõ số mới');
      f.elements.ma_loai.addEventListener('change', () => { f._manualLoai = true; fillMaLoaiOptions(f); updateSoPreview(f); });
      f.elements.so_ma.addEventListener('input', () => syncMaLoai(f));
    }
    const update = () => updateRevPreview(f);
    f.elements.gia_tri.addEventListener('input', update);
    if (f.elements.td) { // Thuộc TĐ tự gợi ý theo loại (HĐ -> TĐ1, PL -> TĐ2) cho tới khi người dùng tự chọn
      f.elements.td.addEventListener('change', () => { f._manualTd = true; });
      const goiY = () => { if (!f._manualTd) f.elements.td.value = String(tdDangChon()); }; // theo TĐ đang chọn (nút TĐ1/TĐ2/TĐ3 – dùng chung với Báo cáo)
      f.elements.ma_loai?.addEventListener('change', goiY); f.elements.so_ma?.addEventListener('input', () => setTimeout(goiY, 0)); f._tdGoiY = goiY;
    }
    f.elements.vat.addEventListener('input', update);
    f.addEventListener('submit', (e) => { e.preventDefault(); saveRevenue(f); });
    $('.rev-cancel', f).addEventListener('click', () => resetRevForm(f));
  });
  wrap.addEventListener('click', onRevTableClick);
  const df = $('#dc-form');
  if (df) {
    attachMoneyInput(df.elements.so_tien); attachDateInput(df.elements.ngay);
    const xem = () => dcFormPreview();
    ['input', 'change'].forEach((ev) => df.addEventListener(ev, xem));
    df.addEventListener('submit', (e) => { e.preventDefault(); saveDcForm(); });
    $('.dc-form-xem', df).addEventListener('click', () => { const id = Number(df.elements.vb_id.value); if (id) openDc('dt', id); });
  }
  // Nhấp đúp vào Số mã trong bảng mục 1 -> điền sẵn form với PL kế tiếp
  wrap.addEventListener('dblclick', (e) => {
    const el = e.target.closest('.so-ma-pick');
    const f = $('.rev-form[data-loai="hd"]');
    if (!el || !f) return;
    window.getSelection?.().removeAllRanges();
    // TĐ2: nhảy văn bản (HĐ / PL) lên form điều chỉnh phía trên
    const dfm = $('#dc-form');
    if (dfm && !dfm.hidden && el.dataset.vb) {
      const ok = [...dfm.elements.vb_id.options].some((o) => o.value === el.dataset.vb);
      if (!ok) return showMsg($('#td-hd-msg'), 'Văn bản này đã chốt quyết toán – không điều chỉnh được', 'err');
      dfm.elements.vb_id.value = el.dataset.vb; dfm.elements.vb_id.dispatchEvent(new Event('change', { bubbles: true }));
      dfm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => dfm.elements.so_tien.focus({ preventScroll: true }), 350);
      dfm.classList.remove('dc-flash'); void dfm.offsetWidth; dfm.classList.add('dc-flash');
      return;
    }
    resetRevForm(f);
    pickExistingSoMa(f, el.dataset.soma);
    showMsg($('.msg', f), `Thêm ${f.elements.ma_loai.value} cho ${el.dataset.soma} – nhập giá trị rồi bấm Thêm dòng`);
    f.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  bindTienVe();
}

// Tính trực tiếp Giá trị sau VAT khi đang nhập
function updateRevPreview(f) {
  const raw = parseMoney(f.elements.gia_tri.value);
  const gt = raw && raw !== '-' ? Number(raw) : 0;
  const vatStr = f.elements.vat.value.trim();
  const vat = vatStr === '' ? 0 : Number(vatStr);
  const out = f.elements.sau_vat;
  const note = $('.vat-note', f);
  if (!Number.isInteger(vat) || vat < 0 || vat > 100) {
    out.value = '—';
    note.textContent = 'VAT phải là số nguyên 0–100';
    note.className = 'calc-note vat-note err';
    return;
  }
  const tv = calcVat(gt, vat);
  out.value = money(gt + tv);
  note.textContent = vat ? `Tiền VAT: ${money(tv)}` : 'Chưa có VAT';
  note.className = 'calc-note vat-note' + (vat ? '' : ' warn');
}

// Danh sách gợi ý Số HĐ/PL = các dòng ở mục 1 của công trình đang chọn
// Chỉ gợi ý hợp đồng gốc (HĐ); giá trị hiển thị = HĐ tổng (HĐ + các PL cùng Số mã)
function hdOptions() {
  const rows = (revData?.items || []).filter((r) => r.loai === 'hd');
  return hdGroups(rows).filter((g) => g.head).map((g) => {
    const tong = [g.head, ...g.pls].reduce((s, r) => s + r.sau_vat, 0);
    return {
      id: g.head.id,
      label: g.head.so_hieu,
      sub: `HĐ tổng ${money(tong)} đ sau VAT${g.pls.length ? ` (gồm ${g.pls.length} PL)` : ''}${g.head.ngay ? ' · ' + dmy(g.head.ngay) : ''}`,
    };
  });
}

// Ô chọn Loại: HĐ, PL01, PL02...; "(đã có)" tính theo Số mã đang nhập
function hdRows() { return (revData?.items || []).filter((r) => r.loai === 'hd'); }
function fillMaLoaiOptions(f, keep) {
  const cur = keep ?? f.elements.ma_loai.value;
  const so = normVn(f.elements.so_ma.value);
  const same = so ? hdRows().filter((r) => normVn(r.so_ma) === so && r.id !== Number(f.elements.id.value)) : [];
  const plNum = (l) => (String(l || '').startsWith('PL') ? Number(l.slice(2)) : 0);
  const n = Math.max(10, Math.max(0, ...same.map((r) => plNum(r.ma_loai)), plNum(cur)) + 5);
  const used = new Set(same.map((r) => r.ma_loai));
  const opts = ['HĐ', ...Array.from({ length: n }, (_, i) => 'PL' + String(i + 1).padStart(2, '0'))];
  f.elements.ma_loai.innerHTML = opts.map((o) => `<option value="${o}">${o}${used.has(o) ? ' (đã có)' : ''}</option>`).join('');
  if (cur) f.elements.ma_loai.value = cur;
}
// Loại tự theo Số mã: số mới -> HĐ; số đã có -> PL kế tiếp (trừ khi người dùng đã tự chọn Loại)
function syncMaLoai(f) {
  if (f.elements.id.value) return updateSoPreview(f);
  const so = f.elements.so_ma.value.trim();
  const auto = so ? nextPlFor(so) : 'HĐ';
  fillMaLoaiOptions(f, f._manualLoai ? f.elements.ma_loai.value : auto);
  updateSoPreview(f);
}
// Danh sách Số mã HĐ đã có (để nhấp đúp chọn lại, tránh gõ sai)
function soMaOptions() {
  return hdGroups(hdRows()).map((g) => {
    const tong = [g.head, ...g.pls].filter(Boolean).reduce((s, r) => s + r.sau_vat, 0);
    const pls = g.pls.map((r) => r.ma_loai).join(', ');
    return {
      value: g.so_ma,
      label: g.so_ma,
      sub: `${g.head ? 'Có HĐ' : 'Chưa có HĐ gốc'}${pls ? ' · ' + pls : ''} · Tổng ${money(tong)} đ sau VAT · Tiếp theo: ${nextPlFor(g.so_ma)}`,
    };
  });
}
// PL kế tiếp của một Số mã: chưa có HĐ gốc -> HĐ; có rồi -> PL lớn nhất + 1
function nextPlFor(soMa) {
  const rows = hdRows().filter((r) => normVn(r.so_ma) === normVn(soMa));
  if (!rows.some((r) => r.ma_loai === 'HĐ')) return 'HĐ';
  const maxPl = Math.max(0, ...rows.map((r) => (r.ma_loai || '').startsWith('PL') ? Number(r.ma_loai.slice(2)) : 0));
  return 'PL' + String(maxPl + 1).padStart(2, '0');
}
function pickExistingSoMa(f, soMa) {
  f._manualLoai = false;
  f.elements.so_ma.value = soMa;
  syncMaLoai(f);
  f._tdGoiY?.();
  f.elements.gia_tri.focus({ preventScroll: true });
}
// Văn bản HĐ / PL đã có (cùng Số mã + Loại) – nhập ở form mới = ghi điều chỉnh TĐ2 cho văn bản đó
const vbDaCo = (f) => (f.elements.id.value ? null : hdRows().find((r) => normVn(r.so_ma) === normVn(f.elements.so_ma.value) && r.ma_loai === f.elements.ma_loai.value) || null);
function updateSoPreview(f) {
  const so = f.elements.so_ma.value.trim(), co = so && vbDaCo(f);
  const el = $('.so-preview', f);
  el.innerHTML = !so ? '' : co ? `<b class="warn-text">${esc(co.so_hieu)} đã có</b> – số nhập sẽ ghi thành <b>điều chỉnh TĐ2</b> (+ tăng / − giảm)` : `Hiển thị: ${esc(f.elements.ma_loai.value)} ${esc(so)}`;
  if (!f.elements.id.value) $('button[type=submit]', f).textContent = co ? 'Ghi điều chỉnh → TĐ2' : 'Thêm dòng';
}

function resetRevForm(f) {
  f.reset();
  f.elements.id.value = '';
  if (f._hdAc) f._hdAc.clear();
  if (f.elements.ma_loai) {
    f._manualLoai = false;
    syncMaLoai(f);
  }
  $('button[type=submit]', f).textContent = 'Thêm dòng';
  showMsg($('.msg', f), '');
  f._manualTd = false; f._tdGoiY?.();
  updateRevPreview(f);
}

// V02.19.11.26: KHOÁ SỐ DỰ ÁN khi còn lại = 0 (đã thu đủ, chi đủ – cùng số Báo cáo mục III). V16.27.11.26: mở 1 lần cho cả dự án, giữ tới khi Khoá lại.
async function daKhoaBar(pid, infoId) {
  const info = document.getElementById(infoId); if (!info) return;
  let el = document.getElementById(infoId + '-khoa');
  if (!el) { el = document.createElement('div'); el.id = infoId + '-khoa'; info.before(el); }
  el.hidden = true; el.innerHTML = '';
  if (!pid) return;
  let s; try { s = (await api('/api/du-an-tinh-trang')).find((x) => x.id === pid); } catch { return; }
  if (!(s?.khoa || s?.mo) || pid !== (infoId === 'r-project-info' ? (revAll ? null : revProjectId) : (costAll ? null : revProjectId))) return;
  el.className = 'da-khoa' + (s.mo ? ' mo' : '');
  el.innerHTML = s.mo
    ? `<span>🔓 <b>Dự án đang mở khoá</b> – mọi khoá số (thu đủ chi đủ, HĐ / PL / nhóm đã quyết toán) đang mở. Sửa xong bấm Khoá lại.</span><button type="button" class="sm" data-dakhoa="${pid}">🔒 Khoá lại</button>`
    : `<span>🔒 <b>Dự án đã khoá số</b> – đã thu đủ, chi đủ (còn lại = 0), không nhập / sửa số liệu.</span><button type="button" class="sm" data-damk="${pid}">🔓 Mở khoá (Passcode)</button>`;
  el.hidden = false;
}
async function daKhoaLamMoi() {
  if (!$('#tab-revenue').hidden) await loadRevenue();
  else if (!$('#tab-cost').hidden) await loadCost();
  else if (typeof loadReport === 'function' && !$('#tab-report')?.hidden) await loadReport();
}
document.addEventListener('click', async (e) => {
  const mk = e.target.closest('[data-damk]'), kl = e.target.closest('[data-dakhoa]');
  if (!mk && !kl) return;
  e.preventDefault(); e.stopPropagation();
  const id = Number((mk || kl).dataset.damk || (mk || kl).dataset.dakhoa);
  try {
    if (mk) {
      const pc = await askPasscode('Mở khoá dự án?', 'Mở 1 lần cho CẢ dự án (mọi khoá số: thu đủ chi đủ, HĐ / PL / nhóm đã quyết toán). Giữ mở tới khi bấm 🔒 Khoá lại – số liệu giữ nguyên. Khoá TĐ đã trình / duyệt vẫn giữ riêng.', 'Mở khoá');
      if (pc === null) return;
      await api(`/api/du-an/${id}/mo-khoa-so`, { method: 'POST', body: JSON.stringify({ passcode: pc }) });
    } else await api(`/api/du-an/${id}/khoa-so`, { method: 'POST', body: '{}' });
    await daKhoaLamMoi();
  } catch (err) { alert(err.message); }
}, true);

async function loadRevenueTab() {
  buildRevenueSections();
  projects = await api('/api/du-an');
  const sel = $('#r-project');
  $('#r-empty').hidden = projects.length > 0;
  $('#r-body').hidden = true;
  sel.hidden = !projects.length;
  if (!projects.length) return;
  if (!projects.some((p) => p.id === revProjectId)) revProjectId = projects[0].id;
  sel.innerHTML = `<option value="all">Tất cả dự án (${projects.length}) – chỉ xem tổng hợp</option>` +
    projects.map((p) => `<option value="${p.id}">${esc(p.ma_du_an)} – ${esc(p.ten_du_an)}</option>`).join('');
  sel.value = revAll ? 'all' : revProjectId;
  await loadRevenue();
}

$('#r-project').addEventListener('change', (e) => {
  revAll = e.target.value === 'all';
  try { localStorage.setItem('revAll', revAll ? '1' : ''); } catch {}
  if (!revAll) { revProjectId = Number(e.target.value); costAll = false; try { localStorage.setItem('costAll', ''); } catch {} if (can('bao_cao')) baoCaoTheoDuAn(revProjectId); } // đồng bộ Chi phí + Báo cáo
  loadRevenue().catch((err) => alert(err.message));
});

let tvProject = null;
async function loadRevenue() {
  if (!revAll) try { localStorage.setItem('revProject', revProjectId); } catch {}
  const key = revAll ? 'all' : revProjectId;
  if (tvProject !== key) {
    // Đổi công trình: bỏ dữ liệu đang nhập dở của công trình trước
    tvProject = key;
    tvDrafts = null;
    tvEdits = {};
    $$('.rev-form').forEach(resetRevForm);
  }
  revData = await api(revAll ? '/api/doanh-thu-tong' : `/api/du-an/${revProjectId}/doanh-thu`);
  daKhoaBar(revAll ? null : revProjectId, 'r-project-info');
  const p = revData.du_an;
  $('#r-project-info').innerHTML = revAll
    ? `<b>Tổng hợp ${revData.so_du_an} dự án</b> · chỉ xem – muốn nhập, sửa doanh thu hãy chọn từng dự án`
    : `Mã: <b>${esc(p.ma_du_an)}</b> · Chủ đầu tư: <b>${esc(p.chu_dau_tu || '—')}</b>`;
  $('#tab-revenue').classList.toggle('rev-all', revAll);
  $('#r-body').hidden = false;
  renderRevenue();
  // Cập nhật ô chọn Loại theo dữ liệu mới, không xóa nội dung đang nhập
  const fHd = $('.rev-form[data-loai="hd"]');
  if (fHd && !fHd.elements.id.value) syncMaLoai(fHd);
}

// Tên đợt kế tiếp của 1 HĐ theo tên hồ sơ đã nhập (bỏ hồ sơ "Quyết toán"): "Hoàn thành đợt 2" -> "Hoàn thành đợt 3";
//  chưa có đợt nào -> "Hoàn thành đợt 1"
function tenDotKeTiep(hdId) {
  const ds = revData.items.filter((r) => r.loai === 'qt' && r.hd_id === hdId && !/quy[eế]t to[aá]n/i.test(r.so_hieu || ''));
  const coSo = ds.map((r) => String(r.so_hieu || '').trim().match(/^(.*?)(\d+)$/)).filter(Boolean);
  if (!coSo.length) return `Hoàn thành đợt ${ds.length + 1}`;
  const cuoi = ds.map((r, i) => ({ r, i })).filter((x) => /\d+$/.test(String(x.r.so_hieu || '').trim())).pop().r; // hồ sơ có số nhập sau cùng
  const tien = String(cuoi.so_hieu).trim().match(/^(.*?)(\d+)$/)[1];
  const max = Math.max(...coSo.filter((m) => m[1] === tien).map((m) => Number(m[2])));
  return `${tien}${max + 1}`;
}
// ---------- Thời điểm đang làm việc (TĐ1 / TĐ2 / TĐ3) – dùng chung Báo cáo (BST.i_td) và Nhập liệu ----------
const TD_PICK = [[1, 'Ký HĐ'], [2, 'Điều chỉnh'], [3, 'Quyết toán']];
const tdDangChon = () => { const n = Number(typeof BST !== 'undefined' ? BST.i_td : 1); return [1, 2, 3].includes(n) ? n : 1; };
// Chế độ nhập theo TĐ đang chọn: TĐ1 giá trị ký · TĐ2 điều chỉnh (nhiều lần) · TĐ3 số quyết toán (có số = khoá)
const TD_MODE_TXT = {
  1: '<b>TĐ1 – Giá trị ký ban đầu:</b> thêm / sửa HĐ, PL với giá trị lúc ký. Không ảnh hưởng TĐ2, TĐ3.',
  2: '<b>TĐ2 – Điều chỉnh:</b> chọn HĐ / PL, nhập tăng / giảm hoặc chốt giá trị mới – nhập được nhiều lần (mỗi lần 1 đợt). Chưa điều chỉnh = TĐ1. Bấm vào số TĐ2 để xem / sửa các đợt đã nhập.',
  3: '<b>TĐ3 – Quyết toán:</b> nhập số quyết toán từng HĐ / PL. Có số = <b>khoá</b> văn bản (cả TĐ1, TĐ2); HĐ và mọi PL có số = <b>đóng</b> HĐ. Chưa có số = TĐ2, vẫn nhập tiếp được. Mở khoá cần Passcode.',
};
function renderTdMode() {
  const k = tdDangChon();
  $$('[data-td-mode]').forEach((el) => { el.innerHTML = TD_MODE_TXT[k]; el.className = 'td-mode td-mode-' + k; });
}
function renderTdPick() {
  renderTdMode();
  const n = tdDangChon();
  document.body.dataset.tdk = String(n); // V24.01.12.26: màu theo TĐ đang nhập (TĐ1 navy · TĐ2 cà phê · TĐ3 teal) – như bảng Báo cáo
  $$('[data-td-pick]').forEach((el) => {
    el.innerHTML = TD_PICK.map(([k, t]) => `<button type="button" data-tdpick="${k}" class="td-b${k} ${k === n ? 'on' : ''}" title="Đang nhập cho TĐ${k} – ${t}. Dùng chung với Báo cáo"><b>TĐ${k}</b> ${t}</button>`).join('');
  });
}
// Chọn TĐ ở Nhập liệu: đổi luôn TĐ của Báo cáo; ô "Thuộc thời điểm" của dòng mới nhảy theo
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tdpick]'); if (!b) return;
  BST.i_td = Number(b.dataset.tdpick); try { bSave(); } catch { /* chưa tải Báo cáo */ }
  renderTdPick();
  $$('.rev-form[data-loai="hd"]').forEach((f) => { if (!f.elements.id.value) { f._manualTd = false; f._tdGoiY?.(); } });
  if (cForm?.elements.td && !cForm.elements.id.value) cForm.elements.td.value = String(tdDangChon());
  const tab = ['revenue', 'cost'].find((x) => !$('#tab-' + x).hidden);
  if (cForm && tab === 'cost') setCostMode();
  showMsg($(tab === 'cost' ? '#c-msg' : '#r-new-msg') || document.createElement('div'), '');
  // đổi chế độ nhập: vẽ lại bảng + hộp chi tiết đang mở
  if (tab === 'revenue' && revData) renderRevenue();
  if (tab === 'cost' && costData) renderCost();
  if ($('#tp-dlg')?.open) renderTpDlg();
  if ($('#dc-dlg')?.open) renderDc();
  if ($('#dtr-dlg')?.open) renderDtr();
});
function renderRevenue() {
  renderTdPick();
  const { items, tong } = revData;
  { // Mục 2: ô chọn HĐ cho thanh "Thêm cho HĐ" (+ Đợt thanh toán / + Quyết toán)
    const pick = $('#qt-hd-pick');
    if (pick) {
      const heads = items.filter((r) => r.loai === 'hd' && r.ma_loai === 'HĐ'), keep = Number(pick.value);
      pick.innerHTML = heads.map((h) => `<option value="${h.id}">${esc(h.so_hieu)}</option>`).join('');
      if (heads.some((h) => h.id === keep)) pick.value = keep;
      pick.closest('.qt-tools').hidden = revAll || !heads.length;
    }
  }
  const hd = tong.hd, qt = tong.qt;
  // 3 thẻ trên cùng chạy theo TĐ đang chọn: HĐ/PL sau VAT tại TĐk (± so TĐ trước); HT/QT, tiền về (số thực tế) so với HĐ tại TĐk
  const kT = tdDangChon(), hdR = items.filter((r) => r.loai === 'hd');
  const svK = (k) => hdR.reduce((a, r) => a + svVb(r, k), 0);
  const hdK = svK(kT), hdTruoc = kT > 1 ? svK(kT - 1) : null;
  const pctK = (v) => (hdK ? `${((v / hdK) * 100).toFixed(1).replace('.', ',')}%` : '—');
  $('#r-k-hd-lab').textContent = `HĐ/PL sau VAT · TĐ${kT} ${TD_TEN_NL[kT]}`;
  $('#r-k-hd').textContent = dvT(hdK);
  const dK = hdTruoc === null ? 0 : hdK - hdTruoc;
  $('#r-k-hd-sub').innerHTML = `${hd.so_dong} dòng${hdTruoc !== null ? ` · ${dK ? `<span class="${dK > 0 ? 'td-up' : 'td-down'}">${dK > 0 ? '▲ +' : '▼ '}${dvT(dK)}</span>` : '='} so TĐ${kT - 1}` : ''}${hd.tam_tinh ? ' · <span class="warn-text" title="HĐ chưa quyết toán">có HĐ tạm tính</span>' : ''}`;
  $('#r-k-qt-lab').textContent = 'HT/QT sau VAT';
  $('#r-k-qt').textContent = dvT(qt.sau_vat);
  $('#r-k-qt-sub').innerHTML = `${qt.so_dong} dòng · đạt <b>${pctK(qt.sau_vat)}</b> HĐ TĐ${kT}`;
  const tv = revData.tong_tien_ve;
  $('#r-k-tv').textContent = dvT(tv.tong);
  $('#r-k-tv-sub').innerHTML = `Đạt <b>${pctK(tv.tong)}</b> HĐ TĐ${kT} · còn phải thu <b>${dvT(hdK - tv.tong)}</b><br>Tạm ứng ${dvT(tv.tam_ung)} · Thanh toán ${dvT(tv.thanh_toan)} · Quyết toán ${dvT(tv.quyet_toan)}`;

  for (const loai of Object.keys(REV_LABEL)) {
    const cols = loai === 'hd' ? 3 + tdSoCot() + 4 + (canRv('hd') ? 1 : 0) : (canRv('hd') ? 10 : 9);
    const card = $(`.rev-card[data-loai="${loai}"]`);
    const rows = items.filter((r) => r.loai === loai);
    if (loai === 'hd') {
      const f = $('.rev-form', card); if (f) f.hidden = canRv('hd') && tdDangChon() !== 1;
      renderDcForm(rows);
      { const th = $('thead .td-th-slot', card) || $('thead th.td-col-on', card); if (th) { $$('thead th.td-col', card).forEach((x) => x !== th && x.remove()); th.outerHTML = tdThHtml(); } }
      $('tbody', card).innerHTML = rows.length ? hdGroupsHtml(rows) : `<tr><td colspan="${cols}" class="empty">Chưa có dữ liệu</td></tr>`;
    } else {
      $('tbody', card).innerHTML = rows.length || qtDraft ? qtGroupsHtml(rows) : `<tr><td colspan="${cols}" class="empty">Chưa có dữ liệu</td></tr>`;
      $$('tr.qt-draft input.money', card).forEach(attachMoneyInput); $$('tr.qt-draft input.date-dmy', card).forEach(attachDateInput);
    }
    const t = tong[loai];
    if (loai === 'hd') {
      const gs = hdGroups(rows), t1 = gs.reduce((a, g) => a + grpTd(g).t1, 0), t2 = gs.reduce((a, g) => a + grpTd(g).t2, 0), t3 = gs.reduce((a, g) => a + grpTd(g).t3, 0);
      const tk = [t1, t2, t3], k = tdDangChon();
      $('tfoot', card).innerHTML = `
      <tr>
        <td></td><td colspan="2">TỔNG ${REV_LABEL[loai].short}${t.tam_tinh ? ' <span class="st st-tam-tinh" title="Có HĐ chưa quyết toán">Có tạm tính</span>' : ''}</td>
        <td class="num td-col-on">${dvm(tk[k - 1])}</td>${k > 1 ? tdSoSanh(tk[k - 1], tk[k - 2]) : ''}<td></td>
        <td class="num">${dvm(rows.reduce((a2, r) => a2 + svVb(r, k), 0))}<div class="td-note">tại TĐ${k}</div></td>
        <td colspan="${canRv('hd') ? 3 : 2}"></td>
      </tr>`;
      $$('input.qt-in', card).forEach(attachMoneyInput);
      continue;
    }
    $('tfoot', card).innerHTML = `
      <tr>
        <td></td><td>TỔNG ${REV_LABEL[loai].short}${t.tam_tinh ? ' <span class="st st-tam-tinh" title="Có HĐ chưa quyết toán">Có tạm tính</span>' : ''}</td><td class="c-o"></td>
        <td class="num">${dvm(t.gia_tri)}</td><td class="c-o"></td>
        <td class="num">${dvm(t.tien_vat)}</td>
        <td class="num">${dvm(t.sau_vat)}</td>
        <td></td><td class="c-o"></td>${canRv('hd') ? '<td></td>' : ''}
      </tr>`;
    // Thu gọn hết các HĐ -> ẩn các cột chỉ có giá trị ở dòng chi tiết (Ngày, VAT, Người cập nhật); mở 1 HĐ -> hiện lại đủ
    { const ks = qtGroupList(rows); $('table', card).classList.toggle('qt-gon', !ks.some((g) => !g.k || qtOpen.has(g.k))); }
  }
  updateQtToggleAll();
  renderTienVe();
}

// ---------- Mục 2: gộp HT/QT theo hợp đồng (dòng tổng HĐ, các đợt là tập con, mặc định thu gọn) ----------
const qtOpen = new Set();
function qtGroupList(rows) {
  const heads = tvHeads();
  const order = new Map(heads.map((h, i) => [h.id, i]));
  const groups = new Map();
  for (const r of rows) {
    const k = r.hd_id && order.has(r.hd_id) ? r.hd_id : 0; // 0 = chưa gắn HĐ (dữ liệu cũ)
    if (!groups.has(k)) groups.set(k, { k, head: heads.find((h) => h.id === k) || null, rows: [] });
    groups.get(k).rows.push(r);
  }
  // HĐ đang mở dòng nhập nhanh mà chưa có đợt nào: vẫn hiện nhóm để nhập
  if (qtDraft && order.has(qtDraft.hd) && !groups.has(qtDraft.hd)) groups.set(qtDraft.hd, { k: qtDraft.hd, head: heads.find((h) => h.id === qtDraft.hd) || null, rows: [] });
  // Trong 1 HĐ: các đợt theo số thứ tự (đợt 2 trước đợt 10), Quyết toán luôn ở cuối, rồi theo ngày
  const coll = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });
  const isQt = (r) => normVn(r.so_hieu).includes('quyet toan');
  for (const g of groups.values()) {
    g.rows.sort((a, b) => isQt(a) - isQt(b) || coll.compare(a.so_hieu, b.so_hieu) ||
      String(a.ngay || '9999').localeCompare(String(b.ngay || '9999')) || a.id - b.id);
  }
  return [...groups.values()].sort((a, b) => (a.k ? order.get(a.k) : 1e6) - (b.k ? order.get(b.k) : 1e6));
}
let qtDraft = null; // dòng nhập nhanh đợt HT/QT ngay trong bảng: { hd, so_hieu }
function qtDraftRow(g, n) {
  const vat = revData.items.find((r) => r.id === g.k)?.vat ?? '';
  return `<tr class="tv-child tv-draft qt-draft" data-qtdraft="${g.k}">
    <td class="num muted">${n}.${g.rows.length + 1}</td>
    <td class="indent"><span class="tree">└</span><input class="tv-in" data-f="so_hieu" maxlength="150" value="${esc(qtDraft.so_hieu)}" title="Tên đợt / hồ sơ (đổi thành &quot;Quyết toán&quot; nếu là hồ sơ quyết toán)"></td>
    <td class="c-o"><input class="tv-in date-dmy" data-f="ngay" value="${esc(qtDraft.ngay || '')}"></td>
    <td class="num"><input class="tv-in money num" data-f="gia_tri" placeholder="Giá trị trước VAT"></td>
    <td class="num c-o"><input class="tv-in vat-in" data-f="vat" type="number" min="0" max="100" step="1" value="${esc(vat)}" style="width:58px"></td>
    <td class="num muted" data-qtd="tien_vat"></td><td class="num strong" data-qtd="sau_vat"></td>
    <td><input class="tv-in" data-f="ghi_chu" maxlength="500" placeholder="Ghi chú"></td><td class="c-o"></td>
    <td class="row-actions"><button type="button" class="primary sm" data-qtdsave="${g.k}">Lưu</button><button type="button" class="sm" data-qtdbo="1">Bỏ</button></td>
  </tr>`;
}
function qtGroupsHtml(rows) {
  const edit = canRv('hd');
  // Giá trị HĐ (gồm PL, sau VAT) của từng HĐ để tính % đã nghiệm thu
  const hdVal = new Map();
  for (const g of hdGroups(revData.items.filter((r) => r.loai === 'hd'))) {
    if (g.head) hdVal.set(g.head.id, [g.head, ...g.pls].reduce((s, r) => s + r.sau_vat, 0));
  }
  return qtGroupList(rows).map((g, gi) => {
    const n = gi + 1;
    const open = !g.k || qtOpen.has(g.k);
    const sum = (f) => g.rows.reduce((s, r) => s + r[f], 0);
    const daQt = g.rows.some((r) => normVn(r.so_hieu).includes('quyet toan'));
    const tamTinh = g.rows.some((r) => r.tam_tinh);
    const base = hdVal.get(g.k);
    // Ghi chú trực quan: thanh tiến độ % đạt so với giá trị HĐ (sau VAT) + phần còn lại
    const daSv = sum('sau_vat'), pHd = base ? (daSv / base) * 100 : null, conSv = base ? base - daSv : 0;
    const pctHd = pHd === null ? `<span class="muted small">${g.rows.length} đợt</span>` : `<div class="ht-prog" title="Đã hoàn thành / quyết toán ${dvT(daSv)} / giá trị HĐ + PL ${dvT(base)} (sau VAT)">
        <span class="ht-bar"><i class="${pHd >= 99.95 ? 'du' : daQt ? 'thieu' : ''}" style="width:${Math.min(100, Math.max(0, pHd)).toFixed(1)}%"></i></span>
        <b class="${pHd >= 99.95 ? 'ht-tot' : daQt ? 'ht-thieu' : ''}">${pHd.toFixed(1).replace('.', ',')}%</b>${conSv > 0
          ? (daQt ? `<span class="ht-thieu small" title="Đã quyết toán nhưng thấp hơn giá trị HĐ + PL – doanh thu giảm">QT thiếu ${dvm(conSv)}</span>` : `<span class="muted small">còn ${dvm(conSv)}</span>`)
          : conSv < 0 ? `<span class="ht-tot small">vượt ${dvm(-conSv)} ▲</span>${pHd > 110.05 ? '<span class="ht-kt" title="Vượt trên 110% giá trị HĐ + PL – kiểm tra phát sinh đã ký phụ lục chưa">⚠ kiểm tra PL</span>' : ''}`
          : '<span class="ht-tot small">đủ giá trị HĐ</span>'}</div>`;
    const head = `<tr class="tv-head-row ${g.k ? '' : 'tv-sub-warn'}">
      <td class="num">${n}</td>
      <td>${g.k ? `<button class="grp-toggle" data-qtgrp="${g.k}" title="${open ? 'Thu gọn' : 'Mở chi tiết'}">${open ? '▾' : '▸'}</button>
        <span class="kind-tag kind-hd">HĐ</span> <b>${esc(g.head.so_ma || g.head.so_hieu)}</b>` : '<span class="st st-tam-tinh">Chưa gắn HĐ</span>'}
        <span class="muted small">(${g.rows.length} đợt)</span>
        ${daQt ? ' <span class="st st-hoan-thanh">Đã quyết toán</span>' : ''}${tamTinh ? ' <span class="st st-tam-tinh">Có tạm tính</span>' : ''}</td>
      <td class="c-o"></td>
      <td class="num strong">${dvm(sum('gia_tri'))}</td><td class="c-o"></td>
      <td class="num strong">${dvm(sum('tien_vat'))}</td>
      <td class="num tv-head-sum">${dvm(sum('sau_vat'))}</td>
      <td>${pctHd}</td><td class="c-o"></td>
      ${edit ? `<td class="row-actions">${g.k && !daQt ? `<button class="sm" data-qtadd="${g.k}" title="Thêm đợt nghiệm thu / quyết toán cho HĐ này">+ Đợt</button>` : ''}</td>` : ''}
    </tr>`;
    return head + (open ? g.rows.map((r, i) => `
      <tr class="tv-child" data-rid="${r.id}">
        <td class="num muted">${n}.${i + 1}</td>
        <td class="indent"><span class="tree">└</span><b>${esc(r.so_hieu)}</b></td>
        <td class="c-o">${dmy(r.ngay)}</td>
        <td class="num">${dvm(r.gia_tri)}</td>
        <td class="num c-o">${vatBadge(r.vat)}</td>
        <td class="num">${dvm(r.tien_vat)}</td>
        <td class="num strong">${dvm(r.sau_vat)}</td>
        <td class="wrap">${esc(r.ghi_chu)}</td>
        <td class="muted c-o">${esc(r.nguoi_cap_nhat || '')}</td>
        ${edit ? `<td class="row-actions"><button data-redit="${r.id}">Sửa</button><button class="danger" data-rdel="${r.id}">Xóa</button></td>` : ''}
      </tr>`).join('') + (qtDraft && qtDraft.hd === g.k && edit ? qtDraftRow(g, n) : '') : '');
  }).join('');
}
function updateQtToggleAll() {
  const btn = $('#qt-toggle-all');
  if (!btn) return;
  const ks = qtGroupList(revData.items.filter((r) => r.loai === 'qt')).map((g) => g.k).filter(Boolean);
  btn.hidden = !ks.length;
  btn.textContent = ks.some((k) => !qtOpen.has(k)) ? 'Mở tất cả' : 'Thu gọn tất cả';
}

// ---------- Mục 1: nhóm PL theo Số mã HĐ (HĐ là dòng cha, PL là tập con) ----------
const hdCollapsed = new Set();
const hdKey = (r) => normVn(r.so_ma || r.so_hieu);

function hdGroups(rows) {
  const map = new Map();
  for (const r of rows) {           // rows đã sắp: HĐ trước, PL01, PL02...
    const k = hdKey(r);
    if (!map.has(k)) map.set(k, { key: k, so_ma: r.so_ma || r.so_hieu, head: null, pls: [] });
    const g = map.get(k);
    if (r.ma_loai === 'HĐ' && !g.head) g.head = r; else g.pls.push(r);
  }
  // Trong 1 HĐ: phụ lục theo ngày ký, rồi số PL
  const so = (m) => (String(m || '').startsWith('PL') ? Number(String(m).slice(2)) || 0 : 0);
  for (const g of map.values()) g.pls.sort((a, b) => String(a.ngay || '9999').localeCompare(String(b.ngay || '9999')) || so(a.ma_loai) - so(b.ma_loai));
  // Nhóm có HĐ đứng trước (theo ngày HĐ), nhóm chỉ có PL (chưa có HĐ) xếp sau
  return [...map.values()].sort((a, b) =>
    (a.head ? 0 : 1) - (b.head ? 0 : 1) ||
    String(a.head?.ngay || '9999').localeCompare(String(b.head?.ngay || '9999')) ||
    (a.head?.id || a.pls[0].id) - (b.head?.id || b.pls[0].id));
}

// Đợt A – mỗi văn bản HĐ / PL có 3 thời điểm độc lập: TĐ1 ký · TĐ2 = TĐ1 + các đợt điều chỉnh · TĐ3 = quyết toán (chưa có = TĐ2)
const nnV = (x) => (x === null || x === undefined || x === '' ? null : Number(x));
const vbTd = (r) => { const t1 = Number(r.gia_tri_ky ?? r.gia_tri) || 0, t2 = Number(r.gia_tri) || 0, q = nnV(r.gt_qt); return { t1, t2, t3: q ?? t2, coQt: q !== null }; };
// Mũi tên chênh lệch so với thời điểm trước (bằng nhau: không ghi gì)
const tdDeltaG = (v, truoc, f = dvm) => { const d = Math.round(v - truoc); return d ? `<div class="td-note ${d > 0 ? 'td-up' : 'td-down'}">${d > 0 ? '▲ +' : '▼ '}${f(d)}</div>` : ''; };
const tdDelta = (v, truoc) => tdDeltaG(v, truoc);
// Giá trị sau VAT của 1 số trước VAT (cùng cách làm tròn VAT của hệ thống)
const svTd = (gt, vat) => (Number(gt) || 0) + calcVat(Number(gt) || 0, Number(vat) || 0);
const svVb = (r, k) => { const x = vbTd(r); return k === 1 ? svTd(x.t1, r.vat) : k === 3 && x.coQt ? svTd(x.t3, r.vat) : Number(r.sau_vat) || 0; };
// Bảng nhập liệu: chỉ hiện cột TĐ đang chọn + cột "So với TĐ trước" (TĐ1: không có cột so sánh)
const TD_TEN_NL = { 1: 'Ký', 2: 'Điều chỉnh', 3: 'Quyết toán' };
const tdSoCot = () => (tdDangChon() === 1 ? 1 : 2);
const tdThHtml = () => { const k = tdDangChon();
  return `<th class="num td-col td-col-on" title="${TD_TEN_NL[k]} (trước VAT)">TĐ${k} · ${TD_TEN_NL[k]}</th>${k > 1 ? `<th class="num td-col" title="Tăng / giảm so với TĐ${k - 1}">± so TĐ${k - 1}</th>` : ''}`; };
// Ô so sánh: mũi tên + số + %; bằng nhau: "="
const tdSoSanh = (v, truoc) => { const d = Math.round(v - truoc);
  if (!d) return '<td class="num td-ss muted" title="Không đổi">=</td>';
  const pct = truoc ? ` <span class="td-pct">(${d > 0 ? '+' : '−'}${Math.abs((d / Math.abs(truoc)) * 100).toFixed(1).replace('.', ',')}%)</span>` : '';
  return `<td class="num td-ss ${d > 0 ? 'td-up' : 'td-down'}">${d > 0 ? '▲ +' : '▼ '}${dvm(d)}${pct}</td>`; };
// Hộp nhập liệu: mọi số hiện bằng ĐỒNG đầy đủ cho khớp với ô nhập (không theo đơn vị hiển thị của trang)
const dDong = (n) => fmt.format(Math.round(Number(n) || 0));
const NOTE_DONG = '<span class="dv-dong" title="Ô nhập và số trong hộp này luôn tính bằng đồng (không đổi theo ô Đơn vị)">Đơn vị: đồng</span>';
// Dòng thuộc HĐ đã chốt quyết toán (khoá toàn bộ HĐ)
const hdKhoa = (r) => r && r.loai === 'hd' && revData.items.some((h) => h.loai === 'hd' && h.ma_loai === 'HĐ' && h.qt_dong && hdKey(h) === hdKey(r));
function hdRowHtml(r, stt, { child = false, toggle = '', head = null, g = null } = {}) {
  const x = vbTd(r), dong = head?.qt_dong || r.qt_dong, khoa = hdKhoa(r) || x.coQt, md = tdDangChon();
  const ds = r.dot || [];
  const thieu = dong && !x.coQt;
  const t3 = !child && g && !g.pls.length ? grpTd(g).t3 : x.t3; // HĐ không có PL: TĐ3 theo cả HĐ (kể cả hồ sơ QT cũ ở mục 2)
  const qtTag = !child && r.qt_dong ? ` <span class="st st-hoan-thanh" title="HĐ và mọi PL đã có số quyết toán – đã đóng (khoá toàn bộ)">🔒 Đã đóng QT${r.ngay_qt ? ' ' + dmy(r.ngay_qt) : ''}</span>` : '';
  return `
    <tr class="${child ? 'hd-child' : 'hd-head'}" data-rid="${r.id}" ${child ? `data-grp-child="${esc(hdKey(r))}"` : ''}>
      <td class="num muted">${stt}</td>
      <td class="${child ? 'indent' : ''}">${toggle}${child ? '<span class="tree">└</span>' : ''}<span class="kind-tag ${r.ma_loai === 'HĐ' ? 'kind-hd' : ''}">${esc(r.ma_loai || '')}</span> ${can('hd') ? `<b class="so-ma-pick" data-soma="${esc(r.so_ma || '')}" data-vb="${r.id}" title="${tdDangChon() === 2 ? `Nhấp đúp để chọn ${esc(r.ma_loai || '')} ${esc(r.so_ma || '')} ở form điều chỉnh TĐ2 phía trên` : `Nhấp đúp để thêm phụ lục cho ${esc(r.so_ma || '')}`}">${esc(r.so_ma || r.so_hieu)}</b>` : `<b>${esc(r.so_ma || r.so_hieu)}</b>`}${qtTag}${!child && r.tam_tinh ? ' <span class="st st-tam-tinh" title="HĐ chưa quyết toán – giá trị tạm tính">Tạm tính</span>' : ''}</td>
      <td>${dmy(r.ngay)}</td>
      ${md === 1 ? `<td class="num td-col-on">${dvm(x.t1)}</td>`
        : md === 2 ? `<td class="num td-col-on">${canRv('hd') && !khoa ? `<button type="button" class="link-btn" data-rdot="${r.id}" title="${ds.length ? ds.length + ' đợt điều chỉnh – bấm để xem / thêm' : 'Bấm để thêm điều chỉnh'}">${dvm(x.t2)}</button>` : dvm(x.t2)}</td>${tdSoSanh(x.t2, x.t1)}`
          : `<td class="num td-col-on ${x.coQt || (g && !g.pls.length && t3 !== x.t2) ? '' : 'muted'}">${canRv('hd') && !x.coQt && !hdKhoa(r)
        ? `<input class="money num qt-in" data-qtin="${r.id}" placeholder="${dvNum(x.t2, 'dong')}" title="Nhập số quyết toán (đồng, trước VAT). Lưu xong văn bản bị khoá">`
        : `${x.coQt ? '🔒 ' : ''}${dvm(t3)}`}${thieu ? '<div class="td-note warn-text" title="Đã đóng quyết toán nhưng văn bản này chưa có số quyết toán – tạm lấy TĐ2">⚠ chưa có số QT</div>' : ''}</td>${tdSoSanh(t3, x.t2)}`}
      <td class="num">${vatBadge(r.vat)}</td>
      <td class="num strong" title="Sau VAT tại TĐ${md}">${dvm(md === 3 && g && !g.pls.length && !x.coQt && t3 !== x.t2 ? svTd(t3, r.vat) : svVb(r, md))}</td>
      <td class="wrap">${esc(r.ghi_chu)}</td>
      <td class="muted">${esc(r.nguoi_cap_nhat || '')}</td>
      ${canRv('hd') ? `<td class="row-actions">${khoa
        ? (x.coQt ? `<button class="sm" data-rmokhoa="${r.id}" title="Bỏ số quyết toán của văn bản này để sửa lại (cần Passcode). HĐ đang đóng quyết toán sẽ tự mở lại">🔓 Mở khoá</button>`
          : hdKhoa(r) ? `<button class="sm" data-rmochot="${revData.items.find((h) => h.loai === 'hd' && h.ma_loai === 'HĐ' && h.qt_dong && hdKey(h) === hdKey(r))?.id}" title="HĐ đã đóng quyết toán – mở khoá để sửa (cần Passcode)">🔓 Mở khoá</button>` : '<span class="muted small">🔒 Khoá</span>')
        : md === 1 ? `<button data-redit="${r.id}">Sửa</button><button class="danger" data-rdel="${r.id}">Xóa</button>`
          : md === 2 ? ''
            : `<button class="primary" data-rqtsave="${r.id}" title="Lưu số quyết toán – văn bản sẽ bị khoá">Lưu QT</button>`}</td>` : ''}
    </tr>${md !== 2 ? '' : ds.map((d, k) => `
    <tr class="dc-row" ${child ? `data-grp-child="${esc(hdKey(r))}"` : ''}>
      <td></td><td class="indent${child ? '2' : ''}" colspan="3"><span class="tree">↳</span> Đợt ${k + 1}${d.ngay ? ' · ' + dmy(d.ngay) : ''}${d.noi_dung ? ' · ' + esc(d.noi_dung) : ''}</td>
      <td class="num ${Number(d.so_tien) > 0 ? 'td-up' : 'td-down'}">${Number(d.so_tien) > 0 ? '+' : ''}${dvm(d.so_tien)}</td>
      <td colspan="${canRv('hd') ? 5 : 4}"></td>
    </tr>`).join('')}`;
}
// TĐ1 / TĐ2 / TĐ3 của 1 HĐ (HĐ + các PL) – cùng cách tính với Báo cáo
function grpTd(g) {
  const ms = [g.head, ...g.pls].filter(Boolean).map(vbTd);
  const t1 = ms.reduce((a, x) => a + x.t1, 0), t2 = ms.reduce((a, x) => a + x.t2, 0);
  const cu = g.head && !g.head.qt_dong && !ms.some((x) => x.coQt) ? k3Qt(g) : null; // dữ liệu cũ: TĐ3 = hồ sơ quyết toán ở mục 2
  const t3 = cu !== null ? cu : ms.reduce((a, x) => a + x.t3, 0);
  return { t1, t2, t3, cu: cu !== null, thieu: g.head?.qt_dong ? ms.filter((x) => !x.coQt).length : 0 };
}
// TĐ3 của 1 HĐ khi đã có hồ sơ quyết toán ở mục 2: tổng các đợt HT/QT của HĐ (như Báo cáo); chưa quyết toán -> null
function k3Qt(g) {
  if (!g.head) return null;
  const qts = revData.items.filter((q) => q.loai === 'qt' && q.hd_id === g.head.id);
  const daQt = qts.some((q) => /quy[eế]t to[aá]n/i.test(q.so_hieu || '')) || (revData.tien_ve || []).some((t) => t.hd_id === g.head.id && t.loai === 'quyet_toan');
  return daQt && qts.length ? qts.reduce((a, q) => a + q.gia_tri, 0) : null;
}
function hdGroupsHtml(rows) {
  return hdGroups(rows).map((g, gi) => {
    const n = gi + 1;
    const members = [g.head, ...g.pls].filter(Boolean);
    const closed = hdCollapsed.has(g.key);
    const toggle = g.pls.length
      ? `<button class="grp-toggle" data-grp="${esc(g.key)}" title="${closed ? 'Mở' : 'Thu gọn'} phụ lục">${closed ? '▸' : '▾'}</button>`
      : '<span class="grp-toggle-sp"></span>';
    let html = '';
    if (g.head) html += hdRowHtml(g.head, n, { toggle, g });
    else html += `<tr class="hd-head hd-orphan"><td class="num muted">${n}</td><td colspan="${2 + tdSoCot() + 4 + (canRv('hd') ? 1 : 0)}">${toggle}${canRv('hd') ? `<b class="so-ma-pick" data-soma="${esc(g.so_ma)}" title="Nhấp đúp để thêm dòng cho ${esc(g.so_ma)}">${esc(g.so_ma)}</b>` : `<b>${esc(g.so_ma)}</b>`} <span class="st st-tam-tinh">Chưa có HĐ gốc</span></td></tr>`;
    if (!closed) g.pls.forEach((r, i) => { html += hdRowHtml(r, `${n}.${i + 1}`, { child: true, head: g.head }); });
    // (bỏ dòng "Cộng <Số HĐ>" theo yêu cầu – tổng chung ở dòng TỔNG HĐ/PL cuối bảng)
    return html;
  }).join('');
}

async function saveRevenue(f) {
  const msgEl = $('.msg', f);
  const id = f.elements.id.value;
  const ngay = dmyToIso(f.elements.ngay.value);
  if (ngay === null) return showMsg(msgEl, 'Ngày không hợp lệ, nhập theo dạng dd/mm/yyyy', 'err');
  const body = {
    loai: f.dataset.loai,
    ...(f.elements.ma_loai
      ? { ma_loai: f.elements.ma_loai.value, so_ma: f.elements.so_ma.value }
      : { so_hieu: f.elements.so_hieu.value }),
    ngay,
    gia_tri: parseMoney(f.elements.gia_tri.value),
    vat: f.elements.vat.value,
    ghi_chu: f.elements.ghi_chu.value,
    ...(f.elements.td ? { td: f.elements.td.value } : {}),
  };
  if (f.elements.hd_id) {
    if (!f.elements.hd_id.value) return showMsg(msgEl, 'Chọn Số HĐ từ danh sách gợi ý (nhập HĐ ở mục 1 trước nếu chưa có)', 'err');
    body.hd_id = f.elements.hd_id.value;
  }
  // Văn bản đã có: ghi thành 1 đợt điều chỉnh TĐ2 (+ tăng / − giảm) rồi tự chuyển sang tab TĐ2
  const co = f.dataset.loai === 'hd' && vbDaCo(f);
  if (co) {
    if (!Number(body.gia_tri)) return showMsg(msgEl, `Nhập số tăng (+) hoặc giảm (−) cho ${co.so_hieu}`, 'err');
    try {
      await api('/api/dieu-chinh', { method: 'POST', body: JSON.stringify({ loai: 'dt', vb_id: co.id, ngay, noi_dung: body.ghi_chu || 'Điều chỉnh', so_tien: body.gia_tri }) });
      BST.i_td = 2; try { bSave(); } catch { /* chưa tải Báo cáo */ }
      resetRevForm(f);
      await loadRevenue();
      showMsg($('#td-hd-msg'), `Đã ghi điều chỉnh ${Number(body.gia_tri) > 0 ? '+' : ''}${money(body.gia_tri)} đ cho ${co.so_hieu} vào TĐ2 – đã chuyển sang tab TĐ2`);
    } catch (err) { showMsg(msgEl, err.message, 'err'); }
    return;
  }
  try {
    await api(id ? `/api/doanh-thu/${id}` : `/api/du-an/${revProjectId}/doanh-thu`,
      { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) });
    if (body.hd_id) qtOpen.add(Number(body.hd_id)); // mở nhóm HĐ vừa nhập
    resetRevForm(f);
    showMsg(msgEl, id ? 'Đã cập nhật' : 'Đã thêm dòng');
    await loadRevenue();
  } catch (err) {
    showMsg(msgEl, err.message, 'err');
  }
}

async function onRevTableClick(e) {
  const { redit, rdel, grp, qtgrp, qtadd, rdot, rqt, rqtsave, rmokhoa, rmochot, qtdsave, qtdbo } = e.target.dataset;
  if (qtdbo) { qtDraft = null; return renderRevenue(); }
  if (qtdsave) return qtLuuNhap(e.target);
  if (rmochot) { // HĐ đã đóng quyết toán: mở chốt (Passcode) – số quyết toán từng văn bản giữ nguyên
    const h = revData.items.find((x) => x.id === Number(rmochot)); if (!h) return;
    const pc = await askPasscode(`Mở khoá quyết toán HĐ ${h.so_ma || ''}?`, 'Bỏ chốt quyết toán để sửa HĐ / PL / đợt điều chỉnh. Số quyết toán đã nhập vẫn giữ (có ghi nhật ký).', '🔓 Mở khoá');
    if (pc === null) return;
    const items = revData.items.filter((r) => r.loai === 'hd' && hdKey(r) === hdKey(h)).map((r) => ({ id: r.id, gt_qt: r.gt_qt ?? '' }));
    try { await api(`/api/doanh-thu/${h.id}/quyet-toan`, { method: 'PUT', body: JSON.stringify({ ngay_qt: h.ngay_qt || null, dong: false, items, passcode: pc }) }); await loadRevenue(); showMsg($('#td-hd-msg'), `Đã mở khoá quyết toán HĐ ${h.so_ma}`); }
    catch (err) { showMsg($('#td-hd-msg'), err.message, 'err'); }
    return;
  }
  const tdMsg = (t, ty) => showMsg($('#td-hd-msg'), t, ty);
  if (rqtsave) {
    const el = $(`.rev-card [data-qtin="${rqtsave}"]`); el?.dispatchEvent(new Event('blur'));
    const v = parseMoney(el?.value), r = revData.items.find((x) => x.id === Number(rqtsave));
    if (v === '' || v === '-' || Number(v) < 0) return tdMsg(`Nhập số quyết toán cho ${r?.so_hieu || ''}`, 'err');
    if (!confirm(`Lưu số quyết toán ${money(v)} đ cho ${r?.so_hieu}? Văn bản sẽ bị KHOÁ (muốn sửa phải mở khoá bằng Passcode).`)) return;
    try { const o = await api(`/api/doanh-thu/${rqtsave}/qt`, { method: 'PUT', body: JSON.stringify({ gt_qt: v }) }); await loadRevenue(); tdMsg(o?.dong ? `Đã lưu – HĐ ${r?.so_ma} đã quyết toán hết, đã đóng (khoá toàn bộ)` : `Đã lưu số quyết toán ${r?.so_hieu} – văn bản đã khoá`); }
    catch (err) { tdMsg(err.message, 'err'); }
    return;
  }
  if (rmokhoa) {
    const r = revData.items.find((x) => x.id === Number(rmokhoa));
    const pc = await askPasscode(`Mở khoá quyết toán ${r?.so_hieu || ''}?`, 'Bỏ số quyết toán của văn bản này để sửa lại (có ghi nhật ký). HĐ sẽ mở lại nếu đang đóng.', '🔓 Mở khoá');
    if (pc === null) return;
    try { await api(`/api/doanh-thu/${rmokhoa}/qt`, { method: 'DELETE', body: JSON.stringify({ passcode: pc }) }); await loadRevenue(); tdMsg(`Đã mở khoá ${r?.so_hieu}`); }
    catch (err) { tdMsg(err.message, 'err'); }
    return;
  }
  if (rdot) { const df = $('#dc-form'); if (df && [...df.elements.vb_id.options].some((o) => o.value === rdot)) { df.elements.vb_id.value = rdot; dcFormPreview(); } return openDc('dt', Number(rdot)); }
  if (rqt) return openQtDt(Number(rqt));
  if (qtgrp !== undefined) {
    const k = Number(qtgrp);
    qtOpen.has(k) ? qtOpen.delete(k) : qtOpen.add(k);
    return renderRevenue();
  }
  if (e.target.id === 'qt-toggle-all') {
    const ks = qtGroupList(revData.items.filter((r) => r.loai === 'qt')).map((g) => g.k).filter(Boolean);
    const close = ks.every((k) => qtOpen.has(k));
    ks.forEach((k) => (close ? qtOpen.delete(k) : qtOpen.add(k)));
    return renderRevenue();
  }
  if (e.target.dataset.qtq) {
    // Thanh "Thêm cho HĐ" mục 2: + Đợt thanh toán (đặt tên đợt kế tiếp) / + Quyết toán – điền sẵn form
    const k = Number($('#qt-hd-pick')?.value); if (!k) return;
    return qtMoNhap(k, e.target.dataset.qtq === 'qt' ? 'Quyết toán' : tenDotKeTiep(k));
  }
  if (qtadd) {
    // Thêm đợt cho HĐ: mở dòng nhập ngay dưới HĐ trong bảng (giữ nguyên chỗ đang xem), tên đợt kế tiếp điền sẵn
    return qtMoNhap(Number(qtadd), tenDotKeTiep(Number(qtadd)));
  }
  if (grp !== undefined) {
    hdCollapsed.has(grp) ? hdCollapsed.delete(grp) : hdCollapsed.add(grp);
    return renderRevenue();
  }
  if (redit) {
    const r = revData.items.find((x) => x.id === Number(redit));
    const f = $(`.rev-form[data-loai="${r.loai}"]`);
    f.elements.id.value = r.id;
    if (f.elements.ma_loai) {
      f._manualLoai = true;
      f.elements.so_ma.value = r.so_ma || '';
      fillMaLoaiOptions(f, r.ma_loai);
      updateSoPreview(f);
    } else {
      f.elements.so_hieu.value = r.so_hieu;
    }
    f.elements.ngay.value = isoToDmy(r.ngay);
    f.elements.gia_tri.value = money(r.gia_tri_ky ?? r.gia_tri); // sửa giá trị KÝ (TĐ1); tăng / giảm sau ký sửa ở ± Đợt
    f.elements.vat.value = r.vat;
    f.elements.ghi_chu.value = r.ghi_chu || '';
    if (f._hdAc) f._hdAc.set(r.hd_id);
    $('button[type=submit]', f).textContent = 'Lưu thay đổi';
    showMsg($('.msg', f), 'Đang sửa: ' + r.so_hieu);
    updateRevPreview(f);
    f.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  if (rdel) {
    const r = revData.items.find((x) => x.id === Number(rdel));
    if (!r) return;
    let body;
    if (r.loai === 'hd') {
      // Xóa Số HĐ/PL: bắt buộc Passcode; HĐ có dữ liệu kèm theo -> liệt kê và xóa toàn bộ
      let im;
      try { im = await api(`/api/doanh-thu/${r.id}/impact`); } catch (err) { return alert(err.message); }
      const cascade = r.ma_loai === 'HĐ' && (im.pls.length || im.qt.n || im.tv.n);
      const lines = [`${r.so_hieu}: ${money(im.sau_vat)} đ sau VAT`];
      if (cascade) {
        if (im.pls.length) lines.push(`${im.pls.length} phụ lục: ${im.pls.map((p) => `${p.so_hieu} (${money(p.sau_vat)} đ)`).join(', ')}`);
        if (im.qt.n) lines.push(`${im.qt.n} dòng Hoàn thành/Quyết toán: ${money(im.qt.sau_vat)} đ`);
        if (im.tv.n) lines.push(`${im.tv.n} dòng Tiền về: ${money(im.tv.so_tien)} đ`);
      }
      if (im.tp) lines.push(`${im.tp} HĐ đầu vào (thầu phụ, vật tư…) đang gắn HĐ này sẽ KHÔNG bị xóa, chỉ chuyển về nhóm "Chưa gắn HĐ CĐT"`);
      const pc = await askPasscode(
        cascade ? `Xóa toàn bộ hợp đồng "${r.so_hieu}"?` : `Xóa "${r.so_hieu}"?`,
        (cascade ? 'Sẽ xóa tất cả dữ liệu sau:\n• ' : '') + lines.join('\n• ') + '\nThao tác này không hoàn tác được.');
      if (pc === null) return;
      body = JSON.stringify({ passcode: pc, cascade: Boolean(cascade) });
    } else if (!confirm(`Xóa dòng "${r.so_hieu}"?`)) return;
    try {
      await api(`/api/doanh-thu/${rdel}`, { method: 'DELETE', body });
      tvDrafts = null;
      tvEdits = {};
      await loadRevenue();
    } catch (err) {
      alert(err.message);
    }
  }
}

// ---------------------------------------------------------------------
// 3. GIÁ TRỊ TIỀN VỀ – theo từng HĐ, bảng sửa trực tiếp, chèn dòng
// ---------------------------------------------------------------------
const TV_ORDER = { tam_ung: 0, dot: 1, quyet_toan: 2 };
const tvLabel = (r) => (r.loai === 'dot' ? 'TT Đợt' : r.loai === 'tam_ung' ? 'Tạm ứng' : 'Quyết toán');
let tvDrafts = null;   // dòng chưa lưu: [{key, loai, dot, hd_id}]
let tvEdits = {};      // nội dung đang sửa chưa lưu: key -> {so_tien, ngay, ghi_chu, dot, hd_id}
let tvSeq = 0;
const tvOpen = new Set();  // nhóm HĐ đang mở (mặc định thu gọn)

function tienVeCardHtml() {
  return `
    <div class="card" id="tv-card">
      <div class="toolbar tv-head">
        <h2>3. Giá trị tiền về</h2>
        <button type="button" class="sm" id="tv-toggle-all">Mở tất cả</button>
        <div class="tv-total">Tổng: <b id="tv-total">0</b></div>
      </div>
      <div class="table-wrap">
        <table class="tv-table">
          <thead><tr>
            <th class="num">#</th><th>Nội dung</th><th class="num">Giá trị tiền về</th><th class="c-o">Ngày (dd/mm/yyyy)</th>
            <th>Ghi chú</th><th class="c-o">Người cập nhật</th>${can('tien') ? '<th></th>' : ''}
          </tr></thead>
          <tbody id="tv-body"></tbody>
          <tfoot id="tv-foot"></tfoot>
        </table>
      </div>
      ${can('tien') ? `
      <div class="tv-tools">
        <label class="tv-hd-pick">Thêm cho HĐ <select id="tv-hd-pick"></select></label>
        <button type="button" data-tvadd="tam_ung">+ Tạm ứng</button>
        <button type="button" data-tvadd="dot">+ Chèn đợt thanh toán</button>
        <button type="button" data-tvadd="quyet_toan" id="tv-add-qt">+ Quyết toán</button>
        <span class="spacer"></span>
        <button type="button" class="primary" id="tv-save-all" hidden>Lưu tất cả (<span id="tv-dirty">0</span>)</button>
      </div>
      <div class="msg" id="tv-msg" role="alert"></div>` : ''}
    </div>`;
}

// Danh sách hợp đồng gốc (HĐ) theo thứ tự ở mục 1
function tvHeads() {
  return hdGroups((revData?.items || []).filter((r) => r.loai === 'hd')).filter((g) => g.head).map((g) => g.head);
}
const tvPickHd = () => Number($('#tv-hd-pick')?.value) || tvHeads()[0]?.id || null;

// Giá trị đang hiển thị của 1 dòng (ưu tiên nội dung đang sửa)
function tvVal(r) {
  const e = tvEdits[r.key] || {};
  return {
    so_tien: e.so_tien ?? (r.id ? money(r.so_tien) : ''),
    ngay: e.ngay ?? isoToDmy(r.ngay),
    ghi_chu: e.ghi_chu ?? (r.ghi_chu || ''),
    dot: e.dot ?? (r.dot ?? ''),
    hd_id: e.hd_id ?? (r.hd_id ?? ''),
  };
}
const tvDirty = (r) => !r.id || Boolean(tvEdits[r.key]);

// Dòng hiển thị = dòng đã lưu + dòng nháp; nhóm theo HĐ (thứ tự mục 1), trong nhóm: Tạm ứng → Đợt → Quyết toán
function tvRows() {
  const heads = tvHeads();
  const saved = revData.tien_ve.map((r) => ({ ...r, key: 'id' + r.id }));
  if (tvDrafts === null && (saved.length || !canRv('tien') || heads.length)) {
    // Công trình chưa có dữ liệu: gợi ý sẵn mẫu Tạm ứng / TT Đợt 1 / Quyết toán cho HĐ đầu tiên
    const hd_id = heads[0]?.id;
    tvDrafts = saved.length || !canRv('tien') ? [] : [
      { key: 'd' + ++tvSeq, loai: 'tam_ung', hd_id },
      { key: 'd' + ++tvSeq, loai: 'dot', dot: 1, hd_id },
      { key: 'd' + ++tvSeq, loai: 'quyet_toan', hd_id },
    ];
  }
  const order = new Map(heads.map((h, i) => [h.id, i]));
  const gOrd = (r) => (r.hd_id && order.has(r.hd_id) ? order.get(r.hd_id) : 1e6);
  return [...saved, ...(tvDrafts || [])].sort((a, b) =>
    gOrd(a) - gOrd(b) ||
    TV_ORDER[a.loai] - TV_ORDER[b.loai] || (a.loai === 'dot' ? (a.dot || 0) - (b.dot || 0) : 0) ||
    String(a.ngay || '9999').localeCompare(String(b.ngay || '9999')) || (a.id || 1e9) - (b.id || 1e9));
}

function renderTienVe() {
  const heads = tvHeads();
  const rows = tvRows();
  const edit = canRv('tien');
  const cols = edit ? 7 : 6;
  const hdName = (id) => heads.find((h) => h.id === Number(id))?.so_hieu;
  $('#tv-total').textContent = dvT(revData.tong_tien_ve.tong);

  // Gom nhóm theo HĐ (dòng chưa chọn HĐ / HĐ không còn -> nhóm "Chưa chọn HĐ")
  const groups = [];
  for (const r of rows) {
    const k = r.hd_id && hdName(r.hd_id) ? Number(r.hd_id) : 0;
    let g = groups[groups.length - 1];
    if (!g || g.k !== k) groups.push(g = { k, rows: [] });
    g.rows.push(r);
  }

  const childHtml = (r, stt, orphan) => {
    const v = tvVal(r);
    const label = r.loai === 'dot'
      ? (edit ? `TT Đợt <input class="tv-dot" data-f="dot" type="number" min="1" max="999" step="1" value="${esc(v.dot)}">` : `TT Đợt ${esc(r.dot)}`)
      : tvLabel(r);
    const hdSel = orphan && edit ? `<select class="tv-in tv-hd" data-f="hd_id">
        <option value="">— Chọn HĐ —</option>
        ${heads.map((h) => `<option value="${h.id}" ${Number(v.hd_id) === h.id ? 'selected' : ''}>${esc(h.so_hieu)}</option>`).join('')}
      </select>` : '';
    if (!edit) {
      return `<tr class="tv-child"><td class="num muted">${stt}</td>
        <td class="indent"><span class="tree">└</span><b>${label}</b></td><td class="num">${dvm(r.so_tien)}</td>
        <td class="c-o">${isoToDmy(r.ngay)}</td><td class="wrap">${esc(r.ghi_chu)}</td><td class="muted c-o">${esc(r.nguoi_cap_nhat || '')}</td></tr>`;
    }
    const cls = !r.id ? 'tv-draft' : tvEdits[r.key] ? 'tv-dirty' : '';
    return `<tr class="tv-child ${cls}" data-key="${r.key}">
      <td class="num muted">${stt}</td>
      <td class="indent"><span class="tree">└</span>${hdSel}<b>${label}</b>${!r.id ? ' <span class="st st-tam-tinh">Chưa lưu</span>' : ''}</td>
      <td class="num"><input class="tv-in money num" data-f="so_tien" value="${esc(v.so_tien)}" placeholder="Nhập giá trị"></td>
      <td class="c-o"><input class="tv-in date-dmy" data-f="ngay" value="${esc(v.ngay)}"></td>
      <td><input class="tv-in" data-f="ghi_chu" maxlength="500" value="${esc(v.ghi_chu)}"></td>
      <td class="muted c-o">${esc(r.nguoi_cap_nhat || '')}</td>
      <td class="row-actions">
        <button class="primary sm" data-tvsave="${r.key}" ${tvDirty(r) ? '' : 'hidden'}>Lưu</button>
        <button class="danger sm" data-tvdel="${r.key}">${r.id ? 'Xóa' : 'Bỏ'}</button>
      </td>
    </tr>`;
  };

  $('#tv-body').innerHTML = groups.length ? groups.map((g, gi) => {
    const n = gi + 1;
    const saved = g.rows.filter((r) => r.id);
    const sum = (f) => saved.filter(f).reduce((s, r) => s + r.so_tien, 0);
    const orphan = g.k === 0;
    // Nhóm đang nhập dở hoặc "Chưa chọn HĐ" luôn mở
    const busy = g.rows.some((r) => !r.id || tvEdits[r.key]);
    const open = orphan || busy || tvOpen.has(g.k);
    const hasQt = g.rows.some((r) => r.loai === 'quyet_toan');
    const parts = [['Tạm ứng', (r) => r.loai === 'tam_ung'], ['Thanh toán', (r) => r.loai === 'dot'], ['Quyết toán', (r) => r.loai === 'quyet_toan']]
      .filter(([, f]) => saved.some(f)).map(([t, f]) => `${t} ${dvm(sum(f))}`).join(' · ');
    const head = `<tr class="tv-head-row ${orphan ? 'tv-sub-warn' : ''}">
      <td class="num">${n}</td>
      <td>${orphan ? '' : `<button class="grp-toggle" data-tvgrp="${g.k}" title="${open ? 'Thu gọn' : 'Mở chi tiết'}">${open ? '▾' : '▸'}</button>`}
        ${orphan ? '<span class="st st-tam-tinh">Chưa chọn HĐ</span>' : `<span class="kind-tag kind-hd">HĐ</span> <b>${esc(hdName(g.k).replace(/^HĐ\s+/, ''))}</b>`}
        <span class="muted small">(${g.rows.length} dòng)</span></td>
      <td class="num tv-head-sum">${dvm(sum(() => true))}</td>
      <td class="c-o"></td><td class="muted small">${parts}</td><td class="c-o"></td>
      ${cols > 6 ? `<td class="row-actions">${edit && !orphan ? `
        <button class="sm" data-tvadd="tam_ung" data-hd="${g.k}" title="Thêm Tạm ứng">+ TƯ</button>
        <button class="sm" data-tvadd="dot" data-hd="${g.k}" title="Chèn đợt thanh toán">+ Đợt</button>
        <button class="sm" data-tvadd="quyet_toan" data-hd="${g.k}" ${hasQt ? 'disabled title="HĐ đã có Quyết toán"' : 'title="Thêm Quyết toán"'}>+ QT</button>` : ''}</td>` : ''}
    </tr>`;
    return head + (open ? g.rows.map((r, i) => childHtml(r, `${n}.${i + 1}`, orphan)).join('') : '');
  }).join('') : `<tr><td colspan="${cols}" class="empty">${heads.length ? 'Chưa có dữ liệu' : 'Chưa có HĐ ở mục 1 – hãy nhập HĐ trước'}</td></tr>`;

  const t = revData.tong_tien_ve;
  $('#tv-foot').innerHTML = `<tr><td></td><td>TỔNG TIỀN VỀ</td><td class="num">${dvm(t.tong)}</td><td class="c-o"></td><td></td><td class="c-o"></td>${cols > 6 ? '<td></td>' : ''}</tr>`;
  // Thu gọn hết các HĐ -> ẩn cột chỉ có ở dòng chi tiết (Ngày, Người cập nhật); mở 1 HĐ -> hiện lại
  $('#tv-body').closest('table').classList.toggle('tv-gon', !groups.some((g) => g.k === 0 || tvOpen.has(g.k) || g.rows.some((r) => !r.id || tvEdits[r.key])));
  const anyClosed = groups.some((g) => g.k && !tvOpen.has(g.k));
  $('#tv-toggle-all').textContent = anyClosed ? 'Mở tất cả' : 'Thu gọn tất cả';
  $('#tv-toggle-all').hidden = !groups.some((g) => g.k);

  if (edit) {
    $$('#tv-body input.money').forEach(attachMoneyInput);
    $$('#tv-body input.date-dmy').forEach(attachDateInput);
    // Ô chọn HĐ để thêm dòng (dùng khi HĐ chưa có dòng tiền về nào)
    const pick = $('#tv-hd-pick');
    const keep = Number(pick.value);
    pick.innerHTML = heads.map((h) => `<option value="${h.id}">${esc(h.so_hieu)}</option>`).join('');
    if (heads.some((h) => h.id === keep)) pick.value = keep;
    const none = !heads.length;
    pick.disabled = none;
    $$('.tv-tools [data-tvadd]').forEach((b) => (b.disabled = none));
    updateTvButtons();
    updateTvSaveAll();
  }
}

// Mỗi HĐ chỉ 1 dòng Quyết toán
function updateTvButtons() {
  const hd = tvPickHd();
  const hasQt = tvRows().some((r) => r.loai === 'quyet_toan' && Number(tvVal(r).hd_id) === hd);
  const btn = $('#tv-add-qt');
  btn.disabled = !hd || hasQt;
  btn.title = hasQt ? 'HĐ này đã có dòng Quyết toán' : '';
}

function updateTvSaveAll() {
  const n = tvRows().filter((r) => tvDirty(r) && (r.id || tvEdits[r.key])).length;
  $('#tv-dirty').textContent = n;
  $('#tv-save-all').hidden = n === 0;
}

function tvFind(key) { return tvRows().find((r) => r.key === key); }

// Lưu 1 dòng; trả về true nếu thành công
async function tvSave(key, { silent = false } = {}) {
  const r = tvFind(key);
  if (!r) return false;
  const v = tvVal(r);
  const msg = $('#tv-msg');
  const label = r.loai === 'dot' ? `TT Đợt ${v.dot}` : tvLabel(r);
  const ngay = dmyToIso(v.ngay);
  const so = parseMoney(v.so_tien);
  if (!v.hd_id) { showMsg(msg, `${label}: chưa chọn Số HĐ`, 'err'); return false; }
  if (!so || so === '-') { showMsg(msg, `${label}: chưa nhập giá trị`, 'err'); return false; }
  if (ngay === null) { showMsg(msg, `${label}: ngày không hợp lệ, nhập dd/mm/yyyy`, 'err'); return false; }
  const body = { loai: r.loai, dot: r.loai === 'dot' ? v.dot : null, so_tien: so, ngay, ghi_chu: v.ghi_chu, hd_id: v.hd_id };
  try {
    await api(r.id ? `/api/tien-ve/${r.id}` : `/api/du-an/${revProjectId}/tien-ve`,
      { method: r.id ? 'PUT' : 'POST', body: JSON.stringify(body) });
    delete tvEdits[key];
    tvOpen.add(Number(v.hd_id));
    if (!r.id) tvDrafts = tvDrafts.filter((d) => d.key !== key);
    if (!silent) showMsg(msg, `Đã lưu: ${label}`);
    return true;
  } catch (err) {
    showMsg(msg, `${label}: ${err.message}`, 'err');
    return false;
  }
}

async function tvReload() {
  revData = await api(`/api/du-an/${revProjectId}/doanh-thu`);
  renderRevenue();
}

function bindTienVe() {
  const card = $('#tv-card');
  if (!canRv('tien')) return;
  $('#tv-hd-pick').addEventListener('change', updateTvButtons);
  // Ghi nhận nội dung đang sửa
  card.addEventListener('input', (e) => {
    const tr = e.target.closest('tr[data-key]');
    if (!tr || !e.target.dataset.f) return;
    const key = tr.dataset.key;
    tvEdits[key] = { ...tvVal(tvFind(key)), ...(tvEdits[key] || {}), [e.target.dataset.f]: e.target.value };
    if (!tr.classList.contains('tv-draft')) tr.classList.add('tv-dirty');
    $(`[data-tvsave="${key}"]`, tr).hidden = false;
    updateTvSaveAll();
    if (e.target.dataset.f === 'hd_id') updateTvButtons();
  });
  // Enter = lưu dòng
  card.addEventListener('keydown', (e) => {
    const tr = e.target.closest('tr[data-key]');
    if (e.key === 'Enter' && tr) { e.preventDefault(); $(`[data-tvsave="${tr.dataset.key}"]`, tr).click(); }
  });
  card.addEventListener('click', async (e) => {
    const { tvsave, tvdel, tvadd, tvgrp } = e.target.dataset;
    if (tvgrp !== undefined) {
      const k = Number(tvgrp);
      tvOpen.has(k) ? tvOpen.delete(k) : tvOpen.add(k);
      return renderTienVe();
    }
    if (e.target.id === 'tv-toggle-all') {
      const ks = [...new Set(tvRows().map((r) => Number(r.hd_id)).filter(Boolean))];
      const close = ks.every((k) => tvOpen.has(k));
      ks.forEach((k) => (close ? tvOpen.delete(k) : tvOpen.add(k)));
      return renderTienVe();
    }
    if (tvsave) {
      e.target.disabled = true;
      if (await tvSave(tvsave)) await tvReload();
      else e.target.disabled = false;
    }
    if (tvdel) {
      const r = tvFind(tvdel);
      if (!r) return;
      if (!r.id) {
        tvDrafts = tvDrafts.filter((d) => d.key !== tvdel);
        delete tvEdits[tvdel];
        return renderTienVe();
      }
      const label = r.loai === 'dot' ? `TT Đợt ${r.dot}` : tvLabel(r);
      if (!confirm(`Xóa dòng "${label}" của ${r.hd_so_hieu || 'chưa chọn HĐ'} (${money(r.so_tien)})?`)) return;
      try {
        await api(`/api/tien-ve/${r.id}`, { method: 'DELETE' });
        delete tvEdits[tvdel];
        showMsg($('#tv-msg'), `Đã xóa: ${label}`);
        await tvReload();
      } catch (err) { showMsg($('#tv-msg'), err.message, 'err'); }
    }
    if (tvadd) {
      const hd_id = Number(e.target.dataset.hd) || tvPickHd();
      if (!hd_id) return;
      tvOpen.add(hd_id);
      const rows = tvRows().filter((r) => Number(tvVal(r).hd_id) === hd_id);
      const d = { key: 'd' + ++tvSeq, loai: tvadd, hd_id };
      if (tvadd === 'dot') d.dot = Math.max(0, ...rows.filter((r) => r.loai === 'dot').map((r) => Number(tvVal(r).dot) || 0)) + 1;
      tvDrafts = tvDrafts || [];
      tvDrafts.push(d);
      renderTienVe();
      $(`tr[data-key="${d.key}"] input[data-f="so_tien"]`)?.focus();
    }
  });
  $('#tv-save-all').addEventListener('click', async (e) => {
    e.target.disabled = true;
    const keys = tvRows().filter((r) => tvDirty(r) && (r.id || tvEdits[r.key])).map((r) => r.key);
    let okN = 0;
    for (const k of keys) if (await tvSave(k, { silent: true })) okN++;
    await tvReload();
    if (okN === keys.length) showMsg($('#tv-msg'), `Đã lưu ${okN} dòng`);
    e.target.disabled = false;
  });
}

// =====================================================================
// CHI PHÍ theo công trình (dùng chung công trình đang chọn với tab Doanh thu)
// =====================================================================
let costData = null;
let costAll = (() => { try { return localStorage.getItem('costAll') === '1'; } catch { return false; } })(); // Chi phí: xem tổng hợp tất cả dự án
const costOpen = new Set();
// 3 khối chi phí (trực tiếp / gián tiếp / tài chính): mặc định thu gọn, chỉ hiện tiêu đề + Tổng; bấm tiêu đề để mở
const cKhoiMo = new Set();
const khoiOfNhom = (code) => NHOM().find((n) => n.code === code)?.khoi;
let cBlocksOn = false; // cả 3 khối chi tiết: mặc định ẩn, bấm "Hiện bảng chi tiết chi phí" để xem
function cBlocksShow(on) {
  cBlocksOn = on;
  const w = $('#c-blocks'), b = $('#c-blocks-toggle'); if (!w || !b) return;
  w.hidden = !on; b.setAttribute('aria-expanded', String(on));
  b.textContent = on ? 'Ẩn bảng chi tiết chi phí ▴' : 'Hiện bảng chi tiết chi phí ▾';
  b.classList.toggle('primary', !on);
}
const moKhoiCua = (code) => { const k = khoiOfNhom(code); if (k) cKhoiMo.add(k); cBlocksShow(true); }; // vừa thêm / mở nhóm -> hiện bảng, mở khối chứa nhóm          // nhóm / hạng mục đang mở: 'thau_phu', 'vat_tu', 'vat_tu:chinh'...
const cForm = $('#c-form');
const NHOM = () => META.nhom_chi_phi || [];
const KHOI = () => META.khoi_chi_phi || [];
const nhomOf = (khoi) => NHOM().filter((n) => n.khoi === khoi);
const BANKS = ['Vietcombank', 'VietinBank', 'BIDV', 'Agribank', 'Techcombank', 'MB Bank', 'ACB', 'VPBank', 'Sacombank',
  'SHB', 'TPBank', 'HDBank', 'VIB', 'OCB', 'MSB', 'SeABank', 'Eximbank', 'LPBank', 'NCB', 'Nam A Bank', 'Bac A Bank', 'PVcomBank', 'ABBANK', 'KienlongBank'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const stt = (k, i) => (k.danh_so === 'la_ma' ? ROMAN[i] || String(i + 1) : String(i + 1));

async function loadCostTab() {
  projects = await api('/api/du-an');
  const sel = $('#c-project');
  $('#c-empty').hidden = projects.length > 0;
  $('#c-body').hidden = true;
  sel.hidden = !projects.length;
  if (!projects.length) return;
  if (!projects.some((p) => p.id === revProjectId)) revProjectId = projects[0].id;
  sel.innerHTML = `<option value="all">Tất cả dự án (${projects.length}) – chỉ xem tổng hợp</option>` +
    projects.map((p) => `<option value="${p.id}">${esc(p.ma_du_an)} – ${esc(p.ten_du_an)}</option>`).join('');
  sel.value = costAll ? 'all' : revProjectId;
  if (cForm?.isConnected && !cForm.dataset.ready) initCostForm(); // vai trò chỉ xem: form đã gỡ khỏi trang -> bỏ qua
  await loadCost();
}

$('#c-project').addEventListener('change', (e) => {
  costAll = e.target.value === 'all'; // "Tất cả dự án": chỉ xem, không đổi dự án đang chọn của tab Doanh thu
  try { localStorage.setItem('costAll', costAll ? '1' : ''); } catch {}
  if (!costAll) { revProjectId = Number(e.target.value); revAll = false; try { localStorage.setItem('revAll', ''); } catch {} if (can('bao_cao')) baoCaoTheoDuAn(revProjectId); } // đồng bộ Doanh thu + Báo cáo
  if (cForm?.isConnected) resetCostForm();
  loadCost().catch((err) => alert(err.message));
});

let pvCost = []; // V06.01.12.26: phần việc của dự án đang xem
const pvCuaGoi = (gid) => pvCost.filter((x) => x.goi_id === gid);
const PV_TT = { chua: 'Chưa có', du_kien: 'Dự kiến', da_ky: 'Đã ký HĐ' };
async function loadCost() {
  if (!costAll) try { localStorage.setItem('revProject', revProjectId); } catch {}
  costData = await api(costAll ? '/api/chi-phi-tong' : `/api/du-an/${revProjectId}/chi-phi`);
  // V06.01.12.26: phần việc (khu Gói & Thầu phụ) – hiện dưới gói ở bảng HĐ đầu vào, chọn khi + HĐ cho gói
  pvCost = costAll ? [] : await fetch(`/api/phan-viec?du_an=${revProjectId}`, { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => d?.pv || []).catch(() => []);
  daKhoaBar(costAll ? null : revProjectId, 'c-project-info');
  const p = costData.du_an;
  $('#c-project-info').innerHTML = costAll
    ? `<b>Tổng hợp ${costData.so_du_an} dự án</b> · chỉ xem – muốn nhập, sửa chi phí hãy chọn từng dự án`
    : `Mã: <b>${esc(p.ma_du_an)}</b> · Chủ đầu tư: <b>${esc(p.chu_dau_tu || '—')}</b>`;
  const fc = cForm?.closest('.card'); if (fc) fc.hidden = costAll; // ẩn form nhập khi xem tổng hợp
  $('#tab-cost').classList.toggle('cost-all', costAll);
  $('#c-body').hidden = false;
  renderCost();
}

// ---------- Form nhập ----------
// Nhóm Thầu phụ (thêm mới) -> form tạo hợp đồng thầu phụ; các nhóm khác -> dòng chi phí
// Hợp đồng đầu vào: thầu phụ luôn theo HĐ; vật tư, MMTB, nhân công chọn Hình thức = Hợp đồng
const HDV = ['thau_phu', 'vat_tu', 'nhan_cong', 'may_moc']; // thứ tự hiển thị: Thầu phụ, Vật tư, Nhân công, MMTB
const TPN = () => META.tp_nhom || { thau_phu: 'Thầu phụ', vat_tu: 'Vật tư', may_moc: 'Máy móc thiết bị', nhan_cong: 'Nhân công giao khoán' };
const TP_DT = { thau_phu: 'Nhà thầu phụ', vat_tu: 'Nhà cung cấp', may_moc: 'Đơn vị cho thuê / cung cấp', nhan_cong: 'Tổ đội / nhà thầu nhân công' };
const LE_NHOM = ['vat_tu', 'may_moc', 'nhan_cong']; // nhóm có thể vừa có HĐ vừa có chi phí mua lẻ
const TP_NGAN = { thau_phu: 'Thầu phụ', vat_tu: 'Vật tư', may_moc: 'MMTB', nhan_cong: 'Nhân công' };
const tpTen = (c) => (TPN()[c?.nhom || 'thau_phu'] || 'Thầu phụ').toLowerCase();
const costTpMode = () => {
  const e = cForm.elements;
  return !e.id.value && (e.nhom.value === 'thau_phu' || (HDV.includes(e.nhom.value) && e.hinh_thuc.value === 'hd'));
};
// Ô Hình thức: chỉ hiện ở vật tư, MMTB, nhân công khi thêm mới; lựa chọn theo quyền (HĐ: QS · dòng chi phí: Kế toán)
function fillHinhThuc() {
  const e = cForm.elements, hdv = !e.id.value && HDV.includes(e.nhom.value) && e.nhom.value !== 'thau_phu';
  // Có cả 2 quyền mới cho chọn; chỉ 1 quyền -> tự chọn đúng hình thức được phép
  const td = tdDangChon(), caHai = can('hd') && can('tien');
  // TĐ1: Vật tư / Nhân công / MMTB chọn bằng 1 ô "Cách nhập" (Gói · HĐ · mua lẻ) -> ẩn ô Hình thức, suy ra từ Cách nhập
  // TĐ2: cho chọn HĐ (gắn gói / phát sinh) hoặc dòng mua lẻ – nhóm có gói đang tạm tính thì mặc định HĐ · TĐ3: chỉ mua lẻ
  $('#c-ht-wrap').hidden = !(hdv && caHai && td === 2);
  if (hdv && !caHai) e.hinh_thuc.value = can('hd') ? 'hd' : 'le';
  else if (hdv && td === 1) e.hinh_thuc.value = e.cach?.value === 'le' ? 'le' : 'hd';
  else if (hdv && td === 2 && e.nhom.dataset.htNhom !== e.nhom.value) {
    const gan = new Set((costData?.thau_phu || []).map((c) => c.goi_id).filter(Boolean));
    e.hinh_thuc.value = (costData?.du_tru || []).some((r) => r.loai === 'ky' && r.nhom === e.nhom.value && r.tinh_trang !== 'dong' && !gan.has(r.id)) ? 'hd' : 'le';
  } else if (hdv && td === 3) e.hinh_thuc.value = 'le';
  if (hdv) e.nhom.dataset.htNhom = e.nhom.value;
}
function setCostMode() {
  fillHinhThuc();
  const tp = costTpMode();
  // TĐ2 / TĐ3: không tạo HĐ đầu vào mới (thầu phụ chỉ có dạng HĐ -> ẩn ô nhập, hướng dẫn)
  const chan = tp && tdDangChon() === 3 && Number(cForm.dataset.ps) !== 3; // TĐ3 chỉ quyết toán HĐ đã có (trừ "+ HĐ" phát sinh TĐ3 ở hộp nhóm); TĐ2 tạo được HĐ khi gắn gói hoặc ghi phát sinh
  [...cForm.children].forEach((el) => { if ((el.tagName === 'LABEL' || el.classList.contains('actions') || el.classList.contains('tp-hint')) && !el.querySelector('[name=nhom]')) el.classList.toggle('td-an', chan); });
  const note = $('#c-td-note');
  if (note) {
    const td2Tp = tp && tdDangChon() === 2;
    note.hidden = !chan && !td2Tp && !(tdDangChon() !== 1 && !cForm.elements.id.value);
    const psTxt = ` Dòng chi phí thêm ở đây = <b>phát sinh TĐ${tdDangChon()}</b> – không tính vào ${tdDangChon() === 2 ? 'TĐ1' : 'TĐ1, TĐ2'}.`;
    note.innerHTML = td2Tp
      ? `<b>Đang ở TĐ2:</b> HĐ ${esc((TPN()[cForm.elements.nhom.value] || '').toLowerCase())} mới phải chọn <b>Gói chi phí</b>: gắn vào 1 gói dự trù TĐ1 (HĐ <b>thay</b> giá trị tạm tính của gói). Phát sinh ngoài TĐ1: mở HĐ đã có (nhấp đúp Số HĐ), bấm <b>+ Thêm PL</b> hoặc <b>+ Chi phí khác</b>.`
      : chan
      ? `<b>Đang ở TĐ${tdDangChon()}:</b> HĐ ${esc((TPN()[cForm.elements.nhom.value] || '').toLowerCase())} mới chỉ tạo ở tab <b>TĐ1</b>. Điều chỉnh / quyết toán HĐ đã có: nhấp đúp Số HĐ ở bảng "1. Hợp đồng đầu vào".`
      : tdDangChon() === 2 ? (HDV.includes(cForm.elements.nhom.value) ? `<b>Đang ở TĐ2:</b> chọn Hình thức <b>Hợp đồng</b> để tạo HĐ thật và gắn vào gói (như thầu phụ), hoặc <b>Dòng chi phí</b> để ghi mua lẻ.` : '<b>Đang ở TĐ2:</b>') + psTxt
        : (HDV.includes(cForm.elements.nhom.value) ? `<b>Đang ở TĐ3:</b> chỉ thêm dòng chi phí mua lẻ. HĐ mới tạo ở tab <b>TĐ1</b> / <b>TĐ2</b>.` : '<b>Đang ở TĐ3:</b>') + psTxt;
  }
  $$('.c-tp', cForm).forEach((el) => (el.hidden = !tp));
  { const gw = $('#c-goi-wrap'); if (gw) { gw.hidden = !(tp && tdDangChon() === 2); if (!gw.hidden) { const sel = cForm.elements.goi, keep = sel.value; sel.innerHTML = goiOptions(cForm.elements.nhom.value); if ([...sel.options].some((o) => o.value === keep)) sel.value = keep; } } }
  $$('.c-gen', cForm).forEach((el) => (el.hidden = tp));
  { const lw = $('#c-legoi-wrap'); if (lw) { const sel = cForm.elements.le_goi, keep = Number(sel.dataset.keep || sel.value) || null, nh = cForm.elements.nhom.value;
    const co = !tp && !costGoiMode() && (costData?.du_tru || []).some((r) => r.loai === 'ky' && r.nhom === nh);
    lw.hidden = !co; if (co) { sel.innerHTML = leGoiOptions(nh, keep); sel.value = [...sel.options].some((o) => Number(o.value) === keep) ? String(keep) : ''; } else sel.value = ''; delete sel.dataset.keep; } }
  if (tp) $('#c-sub-wrap').hidden = true;
  updateNoiDungHint();
  if (cForm.elements.sau_vat) updateCostPreview();
  const req = NHOM().find((n) => n.code === cForm.elements.nhom.value)?.bat_buoc_doi_tac;
  $('#c-dt-label').textContent = tp ? TP_DT[cForm.elements.nhom.value] : req ? `${req} *` : 'Đối tác / Nhà cung cấp';
  $('#c-so-label').textContent = `Số HĐ ${(TPN()[cForm.elements.nhom.value] || '').toLowerCase()} *`;
  // Trả nợ vay ngân hàng: gợi ý tên ngân hàng (đã nhập trước đó + ngân hàng phổ biến)
  const dt = cForm.elements.doi_tac;
  if (req && !tp) {
    const used = (costData?.items || []).filter((r) => r.nhom === cForm.elements.nhom.value && r.doi_tac).map((r) => r.doi_tac);
    const banks = [...new Set([...used, ...BANKS])];
    $('#bank-list').innerHTML = banks.map((b) => `<option value="${esc(b)}">`).join('');
    dt.setAttribute('list', 'bank-list');
    dt.placeholder = 'Gõ hoặc chọn tên ngân hàng';
  } else if (tp) {
    dt.removeAttribute('list'); // gợi ý nhà thầu bằng danh sách tự làm (attachCombo)
    dt.placeholder = 'Gõ tên – gợi ý từ các HĐ đã nhập';
    tpGoiYLoad();
  } else {
    dt.removeAttribute('list');
    dt.placeholder = '';
  }
  $('#c-ngay-label').textContent = tp ? 'Ngày ký HĐ' : 'Ngày';
  $('#c-gt-label').textContent = tp ? 'Giá trị HĐ (trước VAT) *' : 'Giá trị (trước VAT) *';
  $('button[type=submit]', cForm).textContent = cForm.elements.id.value ? 'Lưu thay đổi' : tp ? `Tạo HĐ ${(TPN()[cForm.elements.nhom.value] || '').toLowerCase()}` : 'Thêm dòng';
  // TĐ1: chọn Cách nhập – HĐ đầu vào: Gói (mặc định) / HĐ đã có nhà thầu · nhóm khác: Dòng chi phí (mặc định) / Gói dự trù
  const cw = $('#c-cach-wrap'), cs = cForm.elements.cach;
  cw.hidden = !(tdDangChon() === 1 && !cForm.elements.id.value);
  if (!cw.hidden) {
    const le3 = LE_NHOM.includes(cForm.elements.nhom.value) && can('hd') && can('tien'); // vật tư / nhân công / MMTB: 3 cách
    const want = le3 ? 'goi,hd,le' : tp ? 'goi,hd' : 'le,goi', keep = cs.value;
    if ([...cs.options].map((o) => o.value).join() !== want) {
      cs.innerHTML = le3
        ? '<option value="goi">Gói chi phí – chưa rõ nhà cung cấp / HĐ (tạm tính)</option><option value="hd">HĐ đã có nhà cung cấp (đã xác định)</option><option value="le">Dòng chi phí mua lẻ (chứng từ thực tế)</option>'
        : tp ? '<option value="goi">Gói chi phí – chưa rõ nhà thầu / HĐ (tạm tính)</option><option value="hd">HĐ đã có nhà thầu (đã xác định)</option>'
          : '<option value="le">Dòng chi phí (chứng từ thực tế)</option><option value="goi">Gói chi phí – dự trù (tạm tính)</option>';
      if ([...cs.options].some((o) => o.value === keep)) cs.value = keep;
    }
  }
  const goiMode = costGoiMode();
  $('#c-goiten-wrap').hidden = !goiMode;
  ['so_tp', 'doi_tac', 'hang_muc', 'noi_dung', 'so_ct', 'nhom_con'].forEach((n) => cForm.elements[n]?.closest('label')?.classList.toggle('goi-an', goiMode));
  if (goiMode && cForm.elements.hd_cdt) cForm.elements.hd_cdt.closest('label').hidden = false; // gói chi phí: chọn HĐ CĐT
  $('.tp-hint', cForm)?.classList.toggle('goi-an', goiMode);
  if (goiMode) {
    const nhom = cForm.elements.nhom.value, ten = cForm.elements.ten_goi;
    if (!ten.value.trim()) ten.placeholder = `VD: ${TPN()[nhom] || NHOM().find((x) => x.code === nhom)?.ten || 'Gói'} ${(costData?.du_tru || []).filter((r) => r.loai === 'ky' && r.nhom === nhom).length + 1}${tp ? ' – Kết cấu' : ''}`;
    $('#c-ngay-label').textContent = 'Ngày dự trù';
    $('#c-gt-label').textContent = 'Giá trị tạm tính (trước VAT) *';
    $('button[type=submit]', cForm).textContent = 'Tạo gói chi phí (tạm tính)';
  }
}
const costGoiMode = () => tdDangChon() === 1 && !cForm.elements.id.value && cForm.elements.cach?.value === 'goi' && !$('#c-cach-wrap').hidden;

// ---------- Bộ nhớ gợi ý HĐ đầu vào: nhà thầu đã có + hạng mục từng thi công (mọi dự án) ----------
let tpGoiY = null, tpGoiYAt = 0;
async function tpGoiYLoad(force) {
  if (!force && tpGoiY && Date.now() - tpGoiYAt < 60000) return tpGoiY;
  try { tpGoiY = await api('/api/thau-phu-goi-y'); tpGoiYAt = Date.now(); } catch { tpGoiY = tpGoiY || []; }
  return tpGoiY;
}
const tpGoiYOf = (ten) => (tpGoiY || []).find((x) => x.doi_tac.toLowerCase() === String(ten || '').trim().toLowerCase());
// Danh sách gợi ý: nhà thầu (cùng loại HĐ lên trước) · hạng mục (của nhà thầu đang nhập lên trước)
const tpDtItems = () => {
  if (!cForm || !costTpMode()) return [];
  const nhom = cForm.elements.nhom.value;
  return (tpGoiY || []).slice().sort((a, b) => (b.nhom === nhom) - (a.nhom === nhom))
    .map((x) => ({ v: x.doi_tac, sub: `${x.so_hd} HĐ${x.hang_muc[0] ? ' · ' + x.hang_muc.map((h) => h.ten).slice(0, 2).join(', ') : ''}` }));
};
const tpHmItems = (ten) => {
  const g = tpGoiYOf(ten);
  const mine = (g?.hang_muc || []).map((h) => ({ v: h.ten, sub: h.du_an.slice(0, 3).join(', '), top: true }));
  const seen = new Set(mine.map((x) => x.v.toLowerCase()));
  const other = [];
  for (const x of tpGoiY || []) for (const h of x.hang_muc) if (!seen.has(h.ten.toLowerCase())) { seen.add(h.ten.toLowerCase()); other.push({ v: h.ten, sub: x.doi_tac }); }
  return [...mine, ...other];
};
// Gõ / chọn nhà thầu đã có -> tự điền hạng mục gần nhất (chỉ khi ô hạng mục trống hoặc đang là số tự điền trước đó)
function tpHmAuto(input, hm) {
  const g = tpGoiYOf(input.value);
  if (!hm || !g?.hang_muc.length) return;
  if (!hm.value.trim() || hm.dataset.auto === '1') { hm.value = g.hang_muc[0].ten; hm.dataset.auto = '1'; }
}

// Gợi ý ô Nội dung đúng theo nhóm / hạng mục đang chọn
function updateNoiDungHint() {
  const n = NHOM().find((x) => x.code === cForm.elements.nhom.value);
  const sc = n?.sub.find((x) => x.code === cForm.elements.nhom_con.value);
  cForm.elements.noi_dung.placeholder = sc?.goi_y || n?.goi_y || '';
}

function fillSubOptions(nhomCode, keep) {
  const n = NHOM().find((x) => x.code === nhomCode);
  const has = Boolean(n?.sub.length);
  $('#c-sub-wrap').hidden = !has;
  cForm.elements.nhom_con.innerHTML = has ? n.sub.map((s) => `<option value="${s.code}">${esc(s.ten)}</option>`).join('') : '';
  if (has && keep && n.sub.some((s) => s.code === keep)) cForm.elements.nhom_con.value = keep;
  setCostMode();
}

function updateCostPreview() {
  const raw = parseMoney(cForm.elements.gia_tri.value);
  const gt = raw && raw !== '-' ? Number(raw) : 0;
  const vs = cForm.elements.vat.value.trim();
  const vat = vs === '' ? 0 : Number(vs);
  const note = $('.vat-note', cForm);
  if (!Number.isInteger(vat) || vat < 0 || vat > 100) {
    cForm.elements.sau_vat.value = '—';
    note.textContent = 'VAT phải là số nguyên 0–100';
    note.className = 'calc-note vat-note err';
    return;
  }
  const tv = calcVat(gt, vat);
  cForm.elements.sau_vat.value = money(gt + tv);
  const noVat = NHOM().find((n) => n.code === cForm.elements.nhom.value)?.khong_vat;
  note.textContent = vat ? `Tiền VAT: ${money(tv)}` : noVat ? 'Không chịu VAT' : 'Chưa có VAT';
  note.className = 'calc-note vat-note' + (vat || noVat ? '' : ' warn');
}

// V06.01.12.26: ô "Phần việc" – hiện khi tạo HĐ gắn gói có phần việc chưa ký HĐ; chọn thì tự điền đối tác, giá trị, hạng mục
function napPvChon() {
  const e = cForm?.elements, w = $('#c-pv-wrap'); if (!e?.pv || !w) return;
  const gid = Number(e.goi?.value) || 0, ds = !$('#c-goi-wrap').hidden && gid && costTpMode() ? pvCuaGoi(gid).filter((x) => !(x.trang_thai === 'da_ky' && x.hd_id)) : [];
  const cu = e.pv.value;
  e.pv.innerHTML = '<option value="">— không chọn —</option>' + ds.map((x) => `<option value="${x.id}">${esc(x.ten)}${x.doi_tac ? ' · ' + esc(x.doi_tac) : ''}${x.gia_tri === null || x.gia_tri === undefined ? '' : ' · ' + money(x.gia_tri)}</option>`).join('');
  e.pv.value = ds.some((x) => String(x.id) === cu) ? cu : '';
  w.hidden = !ds.length;
}
function initCostForm() {
  cForm.dataset.ready = '1';
  cForm.addEventListener('change', (ev) => {
    if (ev.target.name !== 'pv') return napPvChon();
    // V18.01.12.26: đổi phần việc -> thay các ô do phần việc trước tự điền (ô người dùng tự gõ thì giữ); tính lại giá trị sau VAT
    const x = pvCost.find((y) => y.id === Number(ev.target.value)), e = cForm.elements;
    let cu = {}; try { cu = JSON.parse(cForm.dataset.pvAuto || '{}'); } catch {}
    const moi = x ? { doi_tac: x.doi_tac || '', gia_tri: x.gia_tri === null || x.gia_tri === undefined ? '' : money(x.gia_tri), hang_muc: x.ten || '' } : { doi_tac: '', gia_tri: '', hang_muc: '' };
    for (const f of ['doi_tac', 'gia_tri', 'hang_muc']) { const o = e[f]; if (!o) continue; if (!o.value.trim() || o.value === (cu[f] ?? '')) o.value = moi[f]; }
    cForm.dataset.pvAuto = JSON.stringify(moi);
    e.gia_tri.dispatchEvent(new Event('input', { bubbles: true }));
  });
  // Nhóm Thầu phụ (tạo HĐ thầu phụ) thuộc quyền QS; các nhóm chi phí còn lại thuộc quyền Kế toán
  const duocNhap = (code) => (code === 'thau_phu' ? can('hd') : HDV.includes(code) ? can('tien') || can('hd') : can('tien'));
  cForm.elements.nhom.innerHTML = KHOI().map((k) => {
    const opts = nhomOf(k.code).map((n, i) => (duocNhap(n.code) ? `<option value="${n.code}">${stt(k, i)}. ${esc(n.ten)}</option>` : '')).join('');
    return opts ? `<optgroup label="${esc(k.ten)}">${opts}</optgroup>` : '';
  }).join('');
  fillSubOptions(cForm.elements.nhom.value);
  cForm.elements.nhom.addEventListener('change', () => fillSubOptions(cForm.elements.nhom.value));
  cForm.elements.nhom_con.addEventListener('change', updateNoiDungHint);
  cForm.elements.hinh_thuc.addEventListener('change', () => fillSubOptions(cForm.elements.nhom.value, cForm.elements.nhom_con.value));
  attachMoneyInput(cForm.elements.gia_tri);
  attachDateInput(cForm.elements.ngay);
  cForm.elements.gia_tri.addEventListener('input', updateCostPreview);
  cForm.elements.vat.addEventListener('input', updateCostPreview);
  cForm.addEventListener('submit', (e) => { e.preventDefault(); saveCost(); });
  attachQuickPicker(cForm.elements.so_tp,
    () => (costData?.thau_phu || []).map((c) => ({ value: c.id, label: c.so_ma, sub: `${TPN()[c.nhom] || ''} · ${c.doi_tac || '—'} · HĐ ${money(c.hd_sau_vat)} đ · Còn lại ${money(c.con_lai)} đ` })),
    (o) => openTp(o.value), 'Chưa có hợp đồng nào – hãy gõ số mới');
  $('#c-cancel').addEventListener('click', () => { resetCostForm(); showMsg($('#c-msg'), ''); });
  updateCostPreview();
}

if (cForm?.elements.hang_muc) {
  const e0 = cForm.elements;
  attachCombo(e0.doi_tac, tpDtItems, () => tpHmAuto(e0.doi_tac, e0.hang_muc));
  attachCombo(e0.hang_muc, () => (costTpMode() ? tpHmItems(e0.doi_tac.value) : []));
  e0.doi_tac.addEventListener('input', () => { if (costTpMode()) tpHmAuto(e0.doi_tac, e0.hang_muc); });
  // bấm vào ô: nạp lại bộ nhớ gợi ý nếu đã cũ rồi vẽ lại danh sách
  [e0.doi_tac, e0.hang_muc].forEach((el) => el.addEventListener('focus', () => { if (costTpMode()) tpGoiYLoad().then(() => document.activeElement === el && el._cbRender?.()); }));
  e0.hang_muc.addEventListener('input', (ev) => { if (ev.isTrusted) delete e0.hang_muc.dataset.auto; }); // tự gõ -> không tự điền đè
}
function resetCostForm(nhom, sub) {
  setTimeout(napPvChon, 0);
  delete cForm.dataset.pvAuto;
  const keepNhom = nhom || cForm.elements.nhom.value;
  const keepSub = sub || cForm.elements.nhom_con.value;
  cForm.reset();
  if (cForm.elements.td) cForm.elements.td.value = String(tdDangChon()); // HĐ đầu vào mới: thuộc TĐ đang chọn
  cForm.elements.id.value = '';
  cForm.elements.nhom.value = keepNhom;
  fillSubOptions(keepNhom, keepSub);
  $('#c-form-title').textContent = 'Nhập chi phí';
  setCostMode();
  updateCostPreview();
}

async function saveCost() {
  const msg = $('#c-msg');
  if (costGoiMode()) { // TĐ1: tạo gói chi phí tạm tính (dòng dự trù TĐ1 của nhóm)
    const e = cForm.elements, ten = e.ten_goi.value.trim(), ngayG = dmyToIso(e.ngay.value), gt = parseMoney(e.gia_tri.value);
    if (!ten) return showMsg(msg, 'Nhập Tên gói (VD: Thầu phụ 1 – Kết cấu)', 'err');
    if (ngayG === null) return showMsg(msg, 'Ngày không hợp lệ, nhập theo dạng dd/mm/yyyy', 'err');
    if (!(gt > 0)) return showMsg(msg, 'Nhập giá trị tạm tính của gói', 'err');
    try {
      const nhom = e.nhom.value;
      await api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom, loai: 'ky', noi_dung: ten + (e.ghi_chu.value.trim() ? ' · ' + e.ghi_chu.value.trim() : ''), so_tien: gt, vat: e.vat.value || 0, ngay: ngayG, hd_cdt_id: e.hd_cdt?.value || '' }) });
      e.ten_goi.value = ''; e.gia_tri.value = ''; e.ghi_chu.value = '';
      showMsg(msg, `Đã tạo gói "${ten}" (tạm tính). Sang TĐ2: tạo HĐ thật và chọn gói này ở ô "Gói chi phí".`);
      await loadCost(); setCostMode();
    } catch (err) { showMsg(msg, err.message, 'err'); }
    return;
  }
  const id = cForm.elements.id.value;
  const ngay = dmyToIso(cForm.elements.ngay.value);
  if (ngay === null) return showMsg(msg, 'Ngày không hợp lệ, nhập theo dạng dd/mm/yyyy', 'err');
  const e = cForm.elements;
  const reqDt = NHOM().find((n) => n.code === e.nhom.value)?.bat_buoc_doi_tac;
  if (reqDt && !costTpMode() && !e.doi_tac.value.trim()) return showMsg(msg, `Nhập ${reqDt.toLowerCase()}`, 'err');
  const psK = Number(cForm.dataset.ps) || 0; // V10.26.11.26: + HĐ ở hộp nhóm -> HĐ phát sinh tại TĐ đang xem
  if (costTpMode() && tdDangChon() === 3 && !psK) return showMsg(msg, 'TĐ3: không tạo HĐ đầu vào mới (chỉ quyết toán HĐ đã có). Tạo ở TĐ1, hoặc TĐ2 khi gắn gói / phát sinh', 'err');
  let goi = {};
  if (costTpMode() && psK === 2 && !(e.goi?.value)) goi = { phat_sinh: true };
  else if (costTpMode() && tdDangChon() === 2) {
    const g = e.goi?.value || '';
    if (!g) return showMsg(msg, 'Ở TĐ2: chọn Gói chi phí (gắn vào gói dự trù TĐ1). Phát sinh ngoài TĐ1: mở HĐ đã có, bấm "+ Thêm PL" hoặc "+ Chi phí khác"', 'err');
    goi = g === 'ps' ? { phat_sinh: true } : { goi_id: Number(g) };
  }
  if (costTpMode()) {
    // Tạo hợp đồng thầu phụ kèm dòng HĐ gốc
    try {
      const so = e.so_tp.value.trim(), nhom = e.nhom.value;
      await api(`/api/du-an/${revProjectId}/thau-phu`, { method: 'POST', body: JSON.stringify({
        nhom, so_ma: so, doi_tac: e.doi_tac.value, hang_muc: e.hang_muc?.value || '', ghi_chu: e.ghi_chu.value, hd_cdt_id: e.hd_cdt.value, ...goi,
        ...(goi.goi_id && e.pv?.value && !$('#c-pv-wrap').hidden ? { pv_id: Number(e.pv.value) } : {}),
        hd: { ngay, gia_tri: parseMoney(e.gia_tri.value), vat: e.vat.value, td: Number(e.td?.value) || 1, ...(psK > 1 && !goi.goi_id ? { td_ps: psK } : {}) }, // ký ở TĐ1 / TĐ2 (HĐ ký thêm) / TĐ3 · phát sinh tại TĐ
      }) });
      costOpen.add(nhom); moKhoiCua(nhom);
      tpOpen.add(Number(e.hd_cdt.value) || 0); // mở nhóm HĐ CĐT vừa thêm
      const hinh = e.hinh_thuc.value;
      tpGoiYAt = 0; // nạp lại bộ nhớ gợi ý (có nhà thầu / hạng mục mới)
      resetCostForm(nhom);
      e.hinh_thuc.value = hinh; setCostMode();
      showMsg(msg, `Đã tạo HĐ ${(TPN()[nhom] || '').toLowerCase()} ${so}. Nhấp đúp vào số HĐ ở bảng "1. Hợp đồng đầu vào" để nhập PL, HT/QT, thanh toán.`);
      await loadCost();
    } catch (err) {
      showMsg(msg, err.message, 'err');
    }
    return;
  }
  const body = {
    nhom: e.nhom.value, nhom_con: e.nhom_con.value, noi_dung: e.noi_dung.value, doi_tac: e.doi_tac.value,
    so_ct: e.so_ct.value, ngay, gia_tri: parseMoney(e.gia_tri.value), vat: e.vat.value, ghi_chu: e.ghi_chu.value,
    goi_id: $('#c-legoi-wrap')?.hidden ? null : Number(e.le_goi?.value) || null, // V27.12: gắn mua lẻ vào gói
    ...(!id && tdDangChon() > 1 ? { td_ps: tdDangChon() } : {}), // V02.18: thêm ở tab TĐ2 / TĐ3 = phát sinh tại TĐ đó (không tính TĐ trước)
  };
  { const c = canhBaoChi(body, id); // V01.26: ngày tương lai -> chặn · trùng chứng từ -> hỏi · vượt dự trù -> báo, vẫn lưu
    if (c.chan.length) { veCanhBao(); return showMsg(msg, 'Ngày chứng từ ở tương lai – sửa lại ngày', 'err'); }
    if (c.hoi.length && !confirm('Có thể TRÙNG chứng từ đã ghi (cùng số CT, đối tác, số tiền).\nĐây là chứng từ khác, vẫn lưu?')) return showMsg(msg, 'Chưa lưu – kiểm tra lại chứng từ', 'err'); }
  try {
    await api(id ? `/api/chi-phi/${id}` : `/api/du-an/${revProjectId}/chi-phi`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) });
    costOpen.add(body.nhom); moKhoiCua(body.nhom);
    if (body.nhom_con) costOpen.add(`${body.nhom}:${body.nhom_con}`);
    resetCostForm(body.nhom, body.nhom_con);
    showMsg(msg, id ? 'Đã cập nhật' : 'Đã thêm dòng');
    await loadCost(); veCanhBao();
  } catch (err) {
    showMsg(msg, err.message, 'err');
  }
}

// ---------- Bảng cây: Nhóm -> Hạng mục -> Chi tiết ----------
function renderCost() {
  renderDuTru();
  const { items, tong } = costData;
  const edit = can('tien') && !costAll;
  const daTag = (r) => (costAll && r.ma_du_an ? `<span class="c-da">${esc(r.ma_du_an)}</span>` : ''); // xem tổng hợp: ghi mã dự án
  const pct = (v) => (tong.sau_vat ? ((v / tong.sau_vat) * 100).toFixed(1) + '%' : '—');
  // Cột Tỷ trọng ở bảng chi tiết chi phí: % so với DOANH THU sau VAT của TĐ đang chọn (Báo cáo), hiện ở mọi dòng
  const kDt = tdDangChon(), dtK = Number(costData.dt_td?.[kDt - 1]) || 0;
  const pctDt = (v) => (dtK ? ((v / dtK) * 100).toFixed(1).replace('.', ',') + '%' : '—');
  // Rê chuột vào ô %: tỷ trọng so với doanh thu cả 3 thời điểm
  const pctAll = (v) => esc([1, 2, 3].map((k) => { const d = Number(costData.dt_td?.[k - 1]) || 0; return `TĐ${k}: ${d ? ((v / d) * 100).toFixed(1).replace('.', ',') + '%' : '—'}`; }).join(' · ') + ' (so với doanh thu sau VAT)');
  $('#c-k-sau').textContent = dvT(tong.sau_vat);
  $('#c-k-sub').innerHTML = `Trước VAT ${dvT(tong.gia_tri)} · VAT ${dvT(tong.tien_vat)}${tong.tam_tinh ? ' · <span class="warn-text" title="Có HĐ đầu vào chưa quyết toán">có HĐ tạm tính</span>' : ''}` +
    (tong.ngoai_cp.so_dong ? `<br>Không gồm trả nợ gốc vay: ${dvT(tong.ngoai_cp.sau_vat)}` : '') +
    (tong.vay?.so_dong ? `<br>Không gồm tiền vay nhận về (tiền vào): ${dvT(tong.vay.sau_vat)}` : '');
  for (const k of KHOI()) {
    const t = tong.theo_khoi[k.code];
    $(`#c-k-${k.code}`).textContent = dvT(t.sau_vat);
    $(`#c-k-${k.code}-sub`).textContent = `${pct(t.sau_vat)} tổng chi phí · ${t.so_dong} dòng`;
  }
  if (!costAll && !(tpFilter.nhom || tpFilter.loc)) costKpiTd(); // 4 thẻ theo TĐ đang chọn + so sánh TĐ trước

  const sumCells = (t, cls = '') => `
      <td class="num ${cls}">${dvm(t.gia_tri)}</td>
      <td class="num ${cls}">${dvm(t.sau_vat)}</td>
      <td class="num ${cls === 'strong' ? '' : 'muted'}" title="${pctAll(t.sau_vat)}">${pctDt(t.sau_vat)}</td>`;
  const toggle = (key, n) => (n ? `<button class="grp-toggle" data-cgrp="${key}">${costOpen.has(key) ? '▾' : '▸'}</button>` : '<span class="grp-toggle-sp"></span>');
  const addBtn = (nhom, sub) => (edit ? `<button class="sm" data-cadd="${nhom}" data-csub="${sub || ''}" title="Thêm chi phí vào mục này">+</button>` : '');
  const ngoaiCp = (r) => Boolean(NHOM().find((n) => n.code === r.nhom)?.sub.find((sc) => sc.code === r.nhom_con)?.khong_tinh_cp);
  const detail = (r, no, indent, gc = '') => `
    <tr class="c-row ${gc}${ngoaiCp(r) ? ' ngoai-cp' : ''}" data-cid="${r.id}" title="${esc(r.nguoi_cap_nhat ? 'Cập nhật bởi ' + r.nguoi_cap_nhat : '')}">
      <td class="num muted">${no}</td>
      <td class="indent-${indent}"><span class="tree">└</span>${daTag(r)}${esc(r.noi_dung)}${Number(r.td_ps) > 1 ? ` <span class="tp-ps" title="Phát sinh tại TĐ${r.td_ps}: không tính vào ${Number(r.td_ps) === 2 ? 'TĐ1' : 'TĐ1, TĐ2'}">Phát sinh TĐ${r.td_ps}</span>` : ''}${r.goi_id ? ` <span class="tp-ps le-goi-tag" title="Mua lẻ gắn gói: không cộng thêm ở TĐ1, trừ dần phần tạm tính của gói">Gói: ${esc((costData.du_tru || []).find((x) => x.id === r.goi_id)?.noi_dung || '#' + r.goi_id)}</span>` : ''}</td>
      <td class="c-dt">${esc(r.doi_tac)}${r.so_ct ? `<div class="muted small">${esc(r.so_ct)}</div>` : ''}</td><td>${dmy(r.ngay)}</td>
      <td class="num">${dvm(r.gia_tri)}</td>
      <td class="num strong">${dvm(r.sau_vat)}<div class="c-vat">${r.vat ? `VAT ${r.vat}%` : r.khong_vat ? 'Không VAT' : vatBadge(0)}</div></td>
      <td class="num muted" title="${ngoaiCp(r) ? '' : pctAll(r.sau_vat)}">${ngoaiCp(r) ? '' : pctDt(r.sau_vat)}</td>
      <td class="c-note" title="${esc(r.ghi_chu)}">${esc(r.ghi_chu)}</td>
      <td class="row-actions">${edit ? `<button class="sm" data-cedit="${r.id}">Sửa</button><button class="danger sm" data-cdel="${r.id}">Xóa</button>` : ''}</td>
    </tr>`;

  // Bảng cây cho 1 khối: Nhóm -> Hạng mục -> Chi tiết
  const blockRows = (k) => {
    let html = '';
    const gon = !nhomOf(k.code).some((n) => costOpen.has(n.code)); // chưa mở nhóm nào: chỉ hiện cột có số
    nhomOf(k.code).forEach((n, i) => {
      const no = stt(k, i);
      const g = tong.theo_nhom[n.code];
      const rows = items.filter((r) => r.nhom === n.code);
      const tps = HDV.includes(n.code) ? costData.thau_phu.filter((c) => (c.nhom || 'thau_phu') === n.code) : [];
      const open = costOpen.has(n.code), gc = `c-gc${i % 6}`; // màu nền riêng cho từng nhóm (nhóm, hạng mục, chi tiết cùng tông)
      html += `<tr class="c-g1 ${gc}${open ? ' c-open' : ''}${(g.so_dong || tps.length) ? '' : ' c-empty'}"><td class="num">${no}</td>
        <td ${gon ? '' : 'colspan="3"'}>${toggle(n.code, rows.length || n.sub.length || tps.length)}<b>${esc(n.ten)}</b> <span class="muted small">(${tps.length ? `${new Set(tps.map((c) => c.hd_cdt_id || 0)).size} HĐ CĐT · ${tps.length} HĐ` + (rows.length ? ' + ' + rows.length + ' dòng lẻ' : '') : g.so_dong + ' dòng'})</span>${g.tam_tinh ? ' <span class="st st-tam-tinh">Có tạm tính</span>' : ''}</td>
        ${sumCells(g, 'strong')}${gon ? '' : '<td></td>'}<td class="row-actions">${addBtn(n.code, n.sub[0]?.code)}</td></tr>`;
      if (!open) return;
      // Hợp đồng đầu vào (thầu phụ, vật tư, MMTB, nhân công): gộp theo HĐ chủ đầu tư (cấp 2), từng HĐ là cấp 3
      const tpGs = tps.length ? tpGroups(tps) : [];
      tpGs.forEach((tg, j) => {
        const key = `${n.code}:hd${tg.k}`;
        const st = tg.rows.reduce((a, c) => ({ gia_tri: a.gia_tri + c.qt_gia_tri, tien_vat: a.tien_vat + c.qt_tien_vat, sau_vat: a.sau_vat + c.qt_sau_vat }), { gia_tri: 0, tien_vat: 0, sau_vat: 0 });
        html += `<tr class="c-g2 ${gc}${tg.k ? '' : ' tv-sub-warn'}"><td class="num muted">${no}.${j + 1}</td>
          <td colspan="3" class="indent-1">${toggle(key, tg.rows.length)}${tg.k ? `<span class="kind-tag kind-hd">HĐ CĐT</span> ${esc(hdCdtName(tg.k).replace(/^HĐ\s+/, ''))}` : '<span class="st st-tam-tinh">Chưa gắn HĐ CĐT</span>'}
            <span class="muted small">(${tg.rows.length} HĐ)</span></td>
          ${sumCells(st)}<td></td><td></td></tr>`;
        if (!costOpen.has(key)) return;
        tg.rows.forEach((c, x) => {
          html += `<tr class="c-row ${gc}">
            <td class="num muted">${no}.${j + 1}.${x + 1}</td>
            <td class="indent-2"><span class="tree">└</span><b class="tp-open" data-tp="${c.id}" title="Nhấp đúp để mở chi tiết">${esc(c.so_ma)}</b>${c.so_pl ? ` <span class="muted small">(+${c.so_pl} PL)</span>` : ''}</td>
            <td class="c-dt">${esc(c.doi_tac)}</td><td></td>
            <td class="num">${dvm(c.qt_gia_tri)}</td>
            <td class="num strong">${dvm(c.qt_sau_vat)}<div class="c-vat">HT/QT</div></td>
            <td class="num muted" title="${pctAll(c.qt_sau_vat)}">${pctDt(c.qt_sau_vat)}</td><td class="c-note" title="${esc([c.hang_muc, c.ghi_chu].filter(Boolean).join(' · '))}">${esc(c.hang_muc || c.ghi_chu)}</td>
            <td class="row-actions"><button class="sm" data-tpopen="${c.id}">Chi tiết</button></td>
          </tr>`;
        });
      });
      if (!n.sub.length) {
        rows.forEach((r, x) => { html += detail(r, `${no}.${tpGs.length + x + 1}`, 1, gc); });
        return;
      }
      n.sub.forEach((sc, j) => {
        const key = `${n.code}:${sc.code}`;
        const sr = rows.filter((r) => r.nhom_con === sc.code);
        const st = g.sub[sc.code];
        html += `<tr class="c-g2 ${gc}${sc.khong_tinh_cp ? ' ngoai-cp' : ''}${st.so_dong ? '' : ' c-empty'}"><td class="num muted">${no}.${tpGs.length + j + 1}</td>
          <td colspan="3" class="indent-1">${toggle(key, sr.length)}${esc(sc.ten)} <span class="muted small">(${st.so_dong} dòng)</span></td>
          ${sumCells(st)}<td></td><td class="row-actions">${addBtn(n.code, sc.code)}</td></tr>`;
        if (costOpen.has(key)) sr.forEach((r, x) => { html += detail(r, `${no}.${tpGs.length + j + 1}.${x + 1}`, 2, gc); });
      });
      // Dòng cũ chưa chọn hạng mục (vd: Trả nợ vay nhập trước khi tách gốc/lãi) -> cần Sửa để phân loại
      const orphan = rows.filter((r) => !n.sub.some((sc) => sc.code === r.nhom_con));
      if (orphan.length) {
        const key = `${n.code}:_`;
        html += `<tr class="c-g2 ${gc}"><td class="num muted">${no}.${n.sub.length + 1}</td>
          <td colspan="3" class="indent-1">${toggle(key, orphan.length)}<span class="warn-text">Chưa phân loại hạng mục – bấm Sửa để chọn</span> <span class="muted small">(${orphan.length} dòng)</span></td>
          <td colspan="3"></td><td></td><td></td></tr>`;
        if (costOpen.has(key)) orphan.forEach((r, x) => { html += detail(r, `${no}.${n.sub.length + 1}.${x + 1}`, 2, gc); });
      }
    });
    return html;
  };

  const wrap = $('#c-blocks');
  if (!wrap.dataset.built) {
    wrap.dataset.built = '1';
    wrap.innerHTML = KHOI().map((k) => `
      <div class="card c-block" data-khoi="${k.code}">
        <div class="toolbar tv-head">
          <h2 class="c-khoi-h" data-ckhoi="${k.code}" role="button" tabindex="0" title="Bấm để mở / thu gọn"><span class="c-khoi-car">▸</span>${esc(k.ten)}</h2>
          <button type="button" class="sm" data-ctoggle="${k.code}">Mở tất cả</button>
          <div class="tv-total">Tổng: <b data-ktotal>0</b></div>
        </div>
        <div class="table-wrap">
          <table class="cost-table">
            <thead><tr>
              <th class="num">#</th><th>Nội dung</th><th class="c-o">Đối tác / Số HĐ-CT</th><th class="c-o">Ngày</th>
              <th class="num">Trước VAT</th><th class="num">Sau VAT</th><th class="num c-pdt">% DT</th><th class="c-o">Ghi chú</th><th></th>
            </tr></thead>
            <tbody></tbody><tfoot></tfoot>
          </table>
        </div>
      </div>`).join('');
  }
  $$('#c-blocks .cost-table thead th.c-pdt').forEach((th) => { th.innerHTML = `% DT TĐ${kDt}`; th.title = dtK ? `Tỷ trọng so với doanh thu TĐ${kDt} (sau VAT): ${money(Math.round(dtK))} đ` : `Chưa có doanh thu TĐ${kDt}`; });
  for (const k of KHOI()) {
    const card = $(`.c-block[data-khoi="${k.code}"]`);
    card.classList.toggle('c-thu', !cKhoiMo.has(k.code));
    cBlocksShow(cBlocksOn);
    if ($('#c-blocks-sum')) $('#c-blocks-sum').textContent = `Trực tiếp · Gián tiếp · Tài chính – ${tong.so_dong} dòng chi phí`;
    const t = tong.theo_khoi[k.code];
    $('[data-ktotal]', card).textContent = dvT(t.sau_vat);
    $('tbody', card).innerHTML = blockRows(k) + khoanRows(k.code);
    // V15.17: gián tiếp / tài chính – "Tổng" = chi phí của khối tại TĐ đang chọn (cùng thẻ trên, báo cáo); chi phí đã ghi ghi kèm
    const kk = tdDangChon(), cpK = costData.cp_khoi?.[k.code]?.[kk - 1];
    if (['B2', 'B3'].includes(k.code) && cpK !== undefined && !costAll) { const tt = $('[data-ktotal]', card); tt.textContent = dvT(cpK); tt.title = `Chi phí ${k.ten.toLowerCase()} TĐ${kk} (sau VAT, cùng thẻ trên và Báo cáo) · chi phí đã ghi: ${dvT(t.sau_vat)}`; }
    const gon = !nhomOf(k.code).some((n) => costOpen.has(n.code));
    $('table', card).classList.toggle('c-gon', gon);
    $('tfoot', card).innerHTML = `<tr><td></td><td ${gon ? '' : 'colspan="3"'}>${['B2', 'B3'].includes(k.code) && !costAll ? `CHI PHÍ ĐÃ GHI (THỰC CHI) – ${esc(k.ten)}` : `TỔNG ${esc(k.ten)}`}${t.tam_tinh ? ' <span class="st st-tam-tinh">Có tạm tính</span>' : ''}</td>${sumCells(t)}<td colspan="${gon ? 1 : 2}"></td></tr>`;
    $('[data-ctoggle]', card).textContent = blockKeys(k.code).every((x) => costOpen.has(x)) ? 'Thu gọn tất cả' : 'Mở tất cả';
  }
  renderTpCard();
  if (tpDlgId) renderTpDlg();
}
// V15.17: dưới bảng gián tiếp / tài chính: các khoản dự trù (giá trị tại TĐ đang chọn, đã chi) + dự trù theo % / số nhập – để bảng nối với thẻ và báo cáo
function khoanRows(kh) {
  if (!['B2', 'B3'].includes(kh) || costAll || !costData?.du_tru) return '';
  const k = tdDangChon(), KS = ptKhoan().filter((x) => x.khoi === kh), pt = costData.pt_td?.[kh];
  const cpK = costData.cp_khoi?.[kh]?.[k - 1];
  if (!KS.length && !(pt?.gt && !pt.bo_qua && k < 3)) return '';
  const svOf = (x, r) => x + Math.round((x * (Number(r?.vat) || 0)) / 100);
  const co = nhomOf(kh).some((n) => costOpen.has(n.code)) ? '<td class="c-o"></td><td class="c-o"></td>' : '', co1 = co ? '<td class="c-o"></td>' : ''; // bảng gọn: không có cột đối tác / ngày / ghi chú
  const row = (ten, sub, gt, sv, cls = '') => `<tr class="c-khoan ${cls}"><td></td><td>${ten}${sub ? `<div class="muted small">${sub}</div>` : ''}</td>${co}<td class="num">${dvT(gt)}</td><td class="num">${dvT(sv)}</td><td class="num c-pdt"></td>${co1}<td></td></tr>`;
  let h = `<tr class="c-khoan-h"><td></td><td colspan="1"><b>Dự trù theo khoản · TĐ${k}</b> <span class="muted small">(nhập ở khung "Khoản chi phí gián tiếp, tài chính" phía trên)</span></td>${co}<td class="num"></td><td class="num"></td><td class="num c-pdt"></td>${co1}<td></td></tr>`;
  h += KS.map((x) => row(`└ <b>${esc(x.r.noi_dung || 'Khoản')}</b>`, `${esc(NHOM().find((n) => n.code === x.r.nhom)?.ten || '')} · đã chi ${dvT(x.le)}${x.dong ? ' · đã đóng' : x.chot !== null ? ' · đã chốt' : ''}`, x.t[k - 1], svOf(x.t[k - 1], x.r))).join('');
  if (pt?.gt && !pt.bo_qua && k < 3) h += row('<b>Dự trù đang dùng (% / số nhập)</b>', `TĐ${k} của khối lấy số này thay cho cộng các khoản`, pt.gt[k - 1], pt.gt[k - 1], 'c-khoan-pt');
  if (cpK !== undefined) h += row(`<b>Chi phí khối TĐ${k} (= thẻ phía trên, báo cáo)</b>`, k === 3 ? 'TĐ3 = thực chi (khoản đã chốt lấy số chốt)' : 'dự trù chưa chi hết + chi phí đã ghi', cpK, cpK, 'c-khoan-tong');
  return h;
}
const blockKeys = (khoi) => nhomOf(khoi).flatMap((n) => [n.code, ...n.sub.map((sc) => `${n.code}:${sc.code}`),
  ...(HDV.includes(n.code) && costData ? [...new Set(costData.thau_phu.filter((c) => (c.nhom || 'thau_phu') === n.code).map((c) => c.hd_cdt_id || 0))].map((k) => `${n.code}:hd${k}`) : [])]);

$('#tab-cost').addEventListener('dblclick', (e) => {
  const el = e.target.closest('.tp-open');
  if (el) { window.getSelection?.().removeAllRanges(); return openTp(Number(el.dataset.tp)); }
  if (e.target.closest('button, select, input')) return;
  const nh = e.target.closest('#tp-tbody tr[data-tpn]'); // nhóm chính -> hộp chi tiết đầy đủ
  if (nh) { window.getSelection?.().removeAllRanges(); return openTpNhom(nh.dataset.tpn, nh.dataset.tpncode || ''); }
  if (e.target.closest('#tp-tbody tr[data-tple]')) { const k = LE_NHOM.find((x) => (costData.items || []).some((r) => r.nhom === x)); if (k) { window.getSelection?.().removeAllRanges(); const b = document.createElement('i'); b.dataset.leopen = k; onTpTableClick({ target: b }); } }
});

$('#tab-cost').addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-ckhoi]')) { e.preventDefault(); e.target.click(); } });
$('#tab-cost').addEventListener('click', async (e) => {
  if (e.target.closest('#c-blocks-toggle')) return cBlocksShow(!cBlocksOn);
  const kh = e.target.closest('[data-ckhoi]');
  if (kh) { const k = kh.dataset.ckhoi; cKhoiMo.has(k) ? cKhoiMo.delete(k) : cKhoiMo.add(k); kh.closest('.c-block').classList.toggle('c-thu', !cKhoiMo.has(k)); return; }
  const { cgrp, cadd, csub, cedit, cdel, tpopen, tpdel } = e.target.dataset;
  if (tpopen) return openTp(Number(tpopen));
  if (tpdel) return deleteTp(Number(tpdel));
  if (cgrp) { costOpen.has(cgrp) ? costOpen.delete(cgrp) : costOpen.add(cgrp); return renderCost(); }
  if (e.target.dataset.ctoggle) {
    const keys = blockKeys(e.target.dataset.ctoggle);
    const close = keys.every((k) => costOpen.has(k));
    keys.forEach((k) => (close ? costOpen.delete(k) : costOpen.add(k)));
    return renderCost();
  }
  if (cadd) {
    costOpen.add(cadd);
    resetCostForm(cadd, csub);
    moFormChi();
    showMsg($('#c-msg'), `Thêm vào: ${NHOM().find((n) => n.code === cadd).ten}${csub ? ' › ' + NHOM().find((n) => n.code === cadd).sub.find((s) => s.code === csub).ten : ''}`);
    cForm.elements.noi_dung.focus({ preventScroll: true });
  }
  if (cedit) {
    const r = costData.items.find((x) => x.id === Number(cedit));
    if (!r) return;
    const el = cForm.elements;
    el.id.value = r.id;
    el.nhom.value = r.nhom;
    fillSubOptions(r.nhom, r.nhom_con);
    el.noi_dung.value = r.noi_dung; el.doi_tac.value = r.doi_tac || ''; el.so_ct.value = r.so_ct || '';
    el.ngay.value = isoToDmy(r.ngay); el.gia_tri.value = money(r.gia_tri); el.vat.value = r.vat; el.ghi_chu.value = r.ghi_chu || '';
    if (el.le_goi) el.le_goi.dataset.keep = r.goi_id || '';
    $('#c-form-title').textContent = 'Sửa chi phí';
    setCostMode();
    moFormChi('Sửa khoản đã chi');
    showMsg($('#c-msg'), 'Đang sửa: ' + r.noi_dung);
    updateCostPreview();
  }
  if (cdel) {
    const r = costData.items.find((x) => x.id === Number(cdel));
    if (!r || !confirm(`Xóa chi phí "${r.noi_dung}" (${money(r.sau_vat)} đ)?`)) return;
    try {
      await api(`/api/chi-phi/${r.id}`, { method: 'DELETE' });
      await loadCost();
    } catch (err) { alert(err.message); }
  }
});

// ---------------------------------------------------------------------
// 1. THẦU PHỤ theo hợp đồng
// ---------------------------------------------------------------------
// Bộ lọc bảng thầu phụ: từ khóa + trạng thái quyết toán
const tpFilter = { q: '', loc: '', nhom: '' };
// Tình trạng quyết toán HĐ đầu vào: chua = chưa QT (đang thực hiện) · con = đã QT, còn phải trả (giữ bảo hành, chưa trả hết)
// · du = đã QT/đã trả đủ (còn lại = 0, khóa số) · vuot = trả vượt giá trị HT/QT
const tpTT = (c) => (c.con_lai < 0 ? 'vuot' : !c.da_qt ? 'chua' : c.con_lai === 0 ? 'du' : 'con');
const TP_TT = {
  chua: ['tp-st-chua', 'Chưa QT', 'Chưa quyết toán – đang thực hiện'],
  con: ['tp-st-con', 'Đã QT · còn phải trả', 'Đã quyết toán, còn tiền chưa trả (giữ bảo hành / chưa thanh toán hết)'],
  du: ['tp-st-lock', '🔒 Đã QT · trả đủ', 'Đã quyết toán và trả đủ (còn lại = 0) – khóa số'],
  vuot: ['tp-st-vuot', 'Trả vượt', 'Đã trả nhiều hơn giá trị HT/QT – cần kiểm tra'],
};
const tpDaQt = (c) => Boolean(c.da_qt);
// Nhóm theo HĐ chủ đầu tư (0 = chưa gắn); mặc định thu gọn, đang lọc/tìm thì tự mở
const tpOpen = new Set();
const hdCdtName = (id) => costData?.hd_cdt?.find((h) => h.id === id)?.so_hieu || '';
function hdCdtOptions(sel) {
  return `<option value="">— Chưa gắn HĐ CĐT —</option>` +
    (costData?.hd_cdt || []).map((h) => `<option value="${h.id}" ${h.id === sel ? 'selected' : ''}>${esc(h.so_hieu)}</option>`).join('');
}
function tpGroups(list) {
  const order = new Map((costData.hd_cdt || []).map((h, i) => [h.id, i]));
  const map = new Map();
  for (const c of list) {
    const k = c.hd_cdt_id && order.has(c.hd_cdt_id) ? c.hd_cdt_id : 0;
    if (!map.has(k)) map.set(k, { k, rows: [] });
    map.get(k).rows.push(c);
  }
  return [...map.values()].sort((a, b) => (a.k ? order.get(a.k) : 1e6) - (b.k ? order.get(b.k) : 1e6));
}
// Bảng HĐ đầu vào: số gọn theo triệu đồng (giữ phần lẻ nghìn nếu có), rê chuột xem số đồng đầy đủ
const mtr = (n) => `<span title="${money(n)} đồng">${dvNum(n, 'trieu', [0, 3])}</span>`;
// 4 thẻ tổng trên cùng: khi lọc Hợp đồng đầu vào (Loại / Quyết toán) -> hiện số của nhóm đang lọc (số chạy);
// bỏ lọc (Tất cả) -> trở về 4 thẻ chi phí trực tiếp / gián tiếp / tài chính / tổng
const C_KPI_GOC = {};
function kpiCount(el, to, fmt) {
  const from = Number(el.dataset.v || 0); el.dataset.v = to;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), dur = 550;
  const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - (1 - k) ** 3; el.textContent = fmt(Math.round(from + (to - from) * e)); if (k < 1 && el.dataset.v == to) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
// 4 thẻ trên cùng theo TĐ đang chọn – cùng cách tính Báo cáo (sau VAT): HĐ đầu vào tại TĐ (gắn gói / phát sinh: TĐ1 = 0)
//  + chi phí đã ghi (tính ở mọi TĐ) + gói / dự trù theo nhóm tại TĐ (gói gắn HĐ / đã đóng chỉ tính ở TĐ1); ▲▼ so với TĐ trước
function costKpiTd() {
  const k = tdDangChon();
  const khoiOf = (code) => NHOM().find((n) => n.code === code)?.khoi || 'B1';
  const ngoai = (r) => Boolean(NHOM().find((n) => n.code === r.nhom)?.sub.find((sc) => sc.code === r.nhom_con)?.khong_tinh_cp);
  const svL = (r) => { const v = Number(r.so_tien) || 0; return v + Math.round((v * (Number(r.vat) || 0)) / 100); };
  const gan = new Set((costData.thau_phu || []).map((c) => c.goi_id).filter(Boolean));
  const tai = (kk) => {
    const o = { B1: 0, B2: 0, B3: 0, hd: 0, ghi: 0, goi: 0 };
    for (const c of costData.thau_phu || []) { const v = tpTdSv(c, kk); o[khoiOf(c.nhom || 'thau_phu')] += v; o.hd += v; }
    // V15.27.11.26: chi gắn gói / khoản tính theo TĐ của khoản (khớp máy chủ projectReport0), không theo tab lúc ghi
    const tdG = new Map((costData.du_tru || []).filter((g) => g.loai === 'ky').map((g) => [g.id, Number(g.td_ps) || 1])), tdChi = (r) => Math.max(Number(r.td_ps) || 1, r.goi_id && tdG.has(r.goi_id) ? tdG.get(r.goi_id) : 1); // V21.27.11.26: theo TĐ ghi chi
    for (const r of costData.items || []) if (!ngoai(r) && !(kk === 1 && r.goi_id) && tdChi(r) <= kk) { const v = Number(r.sau_vat) || 0; o[khoiOf(r.nhom)] += v; o.ghi += v; } // mua lẻ gắn gói: TĐ1 lấy giá trị gói
    const dt = costData.du_tru || [];
    for (const code of new Set(dt.map((r) => r.nhom))) {
      const rs = dt.filter((r) => r.nhom === code), S = (l, f = () => true) => rs.filter((r) => r.loai === l && f(r)).reduce((t, r) => t + svL(r), 0);
      const kyIds = new Set(rs.filter((r) => r.loai === 'ky').map((r) => r.id)); // V02.27.11.26: gói mở = MAX(gói ± điều chỉnh, HĐ + mua lẻ) – khớp máy chủ
      const tK = (x) => rs.filter((r) => r.loai === 'ky').reduce((t, r) => t + dtrRem(r, x, 'sv'), 0) + S('dc', (r) => !kyIds.has(r.goi_ref));
      const v = kk === 1 ? rs.filter((r) => r.loai === 'ky').reduce((t, r) => t + dtrRem(r, 1, 'sv') + (Number(r.td_ps) > 1 ? 0 : leGoi(r.id, 'sau_vat', 1)), 0) : kk === 3 && rs.some((r) => r.loai === 'qt') ? S('qt') : tK(kk);
      o[khoiOf(code)] += v; o.goi += v;
    }
    // V10.16: gián tiếp / tài chính theo % doanh thu (TĐ1, TĐ2) hoặc thực chi (TĐ3) – lấy đúng số máy chủ (như Báo cáo)
    for (const kh of ['B2', 'B3']) if (costData.cp_khoi?.[kh]) { const v = costData.cp_khoi[kh][kk - 1]; o.goi += v - o[kh]; o[kh] = v; } // V04.17: gián tiếp / tài chính luôn lấy số máy chủ (khoản, %, thực chi – như Báo cáo)
    o.tong = o.B1 + o.B2 + o.B3;
    return o;
  };
  const a = tai(k), b = k > 1 ? tai(k - 1) : null;
  ptHtml(k);
  const ss = (x, y) => { if (!b) return ''; const d = Math.round(x - y);
    return d ? `<span class="${d > 0 ? 'neg' : 'pos'} kpi-ss" title="So với TĐ${k - 1}: ${dvT(y)}">${d > 0 ? '▲ +' : '▼ −'}${dvT(Math.abs(d))}</span> so TĐ${k - 1}` : `<span class="muted">= TĐ${k - 1}</span>`; };
  const pc = (x) => (a.tong ? ((x / a.tong) * 100).toFixed(1).replace('.', ',') + '%' : '—');
  // % so với DOANH THU sau VAT cùng TĐ (Báo cáo); rê chuột: % tổng chi phí
  const dtK = Number(costData.dt_td?.[k - 1]) || 0, pdt = (x) => (dtK ? ((x / dtK) * 100).toFixed(1).replace('.', ',') + '%' : '—');
  const pDt = (x) => `<span class="kpi-pdt" title="${pc(x)} tổng chi phí TĐ${k}${dtK ? ` · doanh thu TĐ${k}: ${dvT(dtK)}` : ''}">${pdt(x)} doanh thu</span>`;
  for (const kh of KHOI()) {
    const el = $(`#c-k-${kh.code}`); if (!el) continue;
    const lab = el.closest('.kpi').querySelector('.label'); lab.dataset.goc ||= lab.textContent;
    lab.textContent = `${lab.dataset.goc} · TĐ${k}`;
    el.textContent = dvT(a[kh.code]);
    $(`#c-k-${kh.code}-sub`).innerHTML = `${pDt(a[kh.code])}${b ? ' · ' + ss(a[kh.code], b[kh.code]) : ''}`;
  }
  const t = $('#c-k-sau'); if (!t) return;
  const lab = t.closest('.kpi').querySelector('.label'); lab.dataset.goc ||= lab.textContent;
  lab.textContent = `Tổng chi phí TĐ${k} · sau VAT`;
  t.textContent = dvT(a.tong);
  const tong = costData.tong;
  const coPt = k < 3 && ['B2', 'B3'].some((kh) => costData.pt_td?.[kh]); // V10.16: đang dự trù % -> bỏ dòng tách (không cộng ra tổng)
  $('#c-k-sub').innerHTML = `${pDt(a.tong)}${b ? ' · ' + ss(a.tong, b.tong) : ''}${coPt ? '' : `<br>HĐ đầu vào ${dvT(a.hd)} · chi phí đã ghi ${dvT(a.ghi)}${a.goi ? ` · dự trù ${dvT(a.goi)}` : ''}`}` +
    (tong.ngoai_cp?.so_dong ? `<br>Không gồm trả nợ gốc vay: ${dvT(tong.ngoai_cp.sau_vat)}` : '') +
    (tong.vay?.so_dong ? `<br>Không gồm tiền vay nhận về (tiền vào): ${dvT(tong.vay.sau_vat)}` : '');
}
// V10.16 + V04.17: chi phí gián tiếp / tài chính – (1) khoản chi tiết nhập như thầu phụ: TĐ1 dự trù · TĐ2 điều chỉnh theo khoản · TĐ3 = thực chi / số chốt;
//  (2) khối chưa có khoản nào thì dùng % × doanh thu cùng TĐ (TĐ1, TĐ2). Số tiền ở đây là trước VAT.
let ptEdit = null;
// ===== V01.26: ① BẢNG DT-CP TĐ1 (khung chuẩn: khối → nhóm) · ② trình / duyệt / khoá TĐ1 =====
//  Mỗi nhóm: Thành tiền TĐ1 = phần TỰ ĐỘNG (gói, HĐ đầu vào, khoản, chi đã ghi) + ô NHẬP (số / % doanh thu / công thức) -> lưu 1 dòng dự trù "DT-CP" của nhóm
// V01.26 TĐ1 · V06.26.11.26: TĐ2, TĐ3 cùng cách – Lập → Trình → Duyệt · khoá (TĐk trình khi TĐ(k−1) đã duyệt)
function tdInfo(k = 1) {
  const d = costData?.du_an || {}, tt = d[`td${k}_tt`] || '';
  const so = (() => { try { return JSON.parse(d[`td${k}_so`] || 'null'); } catch { return null; } })();
  return { tt, khoa: tt === 'trinh' || tt === 'duyet', d, so, truoc: k === 1 || d[`td${k - 1}_tt`] === 'duyet', sau: k < 3 && ['trinh', 'duyet'].includes(d[`td${k + 1}_tt`]) };
}
function tdBar(k = 1) {
  const { tt, d, so, truoc, sau } = tdInfo(k), T = 'TĐ' + k, laDuyet = ['admin', 'lanh_dao'].includes(ME.role), tuMinh = d[`td${k}_trinh_by`] === ME.id && ME.role !== 'admin'; // Quản trị tự duyệt được
  const chip = { '': `<span class="td1-chip td1-lap">✏ Đang lập · chưa trình</span>`, trinh: `<span class="td1-chip td1-cho">⏳ Chờ duyệt · ${esc(d[`td${k}_trinh_ten`] || '')} trình ${esc(d[`td${k}_trinh_at`] || '')}</span>`,
    duyet: `<span class="td1-chip td1-ok">🔒 Đã duyệt · ${esc(d[`td${k}_duyet_ten`] || '')} · ${esc(d[`td${k}_duyet_at`] || '')}</span>`, tra: `<span class="td1-chip td1-tra">↩ Bị trả lại: ${esc(d[`td${k}_ly_do`] || '')}</span>` }[tt];
  const nut = [can('hd') && ['', 'tra'].includes(tt) ? (truoc ? `<button type="button" class="primary sm" data-td1="trinh" data-tdk="${k}">Trình duyệt ${T} →</button>` : `<span class="muted small">Trình được khi TĐ${k - 1} đã duyệt</span>`) : '',
    laDuyet && tt === 'trinh' ? (tuMinh ? '<span class="muted small">Bạn là người trình – nhờ người khác duyệt</span>' : `<button type="button" class="primary sm" data-td1="duyet" data-tdk="${k}">✓ Duyệt & khoá</button><button type="button" class="sm" data-td1="tra" data-tdk="${k}">↩ Trả lại</button>`) : '',
    laDuyet && tt === 'duyet' ? (sau ? `<span class="muted small">TĐ${k + 1} đã trình – mở khoá TĐ${k + 1} trước</span>` : `<button type="button" class="sm" data-td1="mo" data-tdk="${k}">Mở khoá</button>`) : ''].join('');
  const buoc = `<span class="td1-b ${tt ? 'ok' : 'now'}">${tt ? '✓' : '1'} Lập</span>→<span class="td1-b ${tt === 'trinh' ? 'now' : tt === 'duyet' ? 'ok' : ''}">${tt === 'duyet' ? '✓' : '2'} Trình · chờ duyệt</span>→<span class="td1-b ${tt === 'duyet' ? 'ok' : ''}">${tt === 'duyet' ? '✓' : '3'} Duyệt · khoá</span>`;
  const soTxt = so && tt === 'duyet' ? `<span class="muted small">Số đã duyệt ${T}: DT ${dvT(so.dt)} · CP ${dvT(so.cp)} · LN ${dvT(so.ln)} (${so.dt ? ((so.ln / so.dt) * 100).toFixed(1).replace('.', ',') : 0}%)</span>` : '';
  return `<div class="td1-bar">${chip}<span class="td1-steps">${buoc}</span>${soTxt}<span class="td1-nut">${nut}</span></div>`;
}
const DTCP_TACH = { vat_tu: ['chinh', 'phu'], gt_luong: ['luong', 'thuong_le', 'thuong_dot'] }; // V03.26: nhóm tách hạng mục trong bảng DT-CP · V05.27.11.26: + lương / thưởng
// Khoản cũ chưa ghi hạng mục: đoán theo tên (chỉ khoản nhập tay, dòng bảng DT-CP cũ vào hạng mục đầu)
const DTCP_DOAN = { gt_luong: (t) => (/thưởng|thuong/i.test(t) ? (/tết|tet|lễ|le\b|30\/4|2\/9/i.test(t) ? 'thuong_le' : 'thuong_dot') : 'luong') };
const dtcpConOf = (x, code = x.nhom) => x.nhom_con || (!x.dtcp && DTCP_DOAN[code] ? DTCP_DOAN[code](String(x.noi_dung || '')) : DTCP_TACH[code]?.[0] || '');
// Bảng DT-CP theo TĐ: TĐ1 ô nhập = dự trù cộng thêm · TĐ2 ô nhập = điều chỉnh ± cả nhóm so với TĐ1 · TĐ3 chỉ xem (quyết toán HĐ, số chốt khoản, thực chi)
function dtcpHtml(k = 1) {
  const dt = Number(costData.dt_td_gt?.[k - 1]) || 0, { khoa } = tdInfo(k), edit = can('hd') && !costAll && k < 3, moO = edit && !khoa;
  const loaiN = k === 1 ? 'ky' : 'dc', T = 'TĐ' + k, TP = 'TĐ' + (k - 1);
  const cpN = new Map((costData.cp_nhom || []).map((n) => [n.code, n]));
  const dong = (code, con = '') => (costData.du_tru || []).find((r) => r.loai === loaiN && r.dtcp && r.nhom === code && (r.nhom_con || (DTCP_TACH[code] ? DTCP_TACH[code][0] : '')) === con);
  const pdt = (x) => (dt ? `${((x / dt) * 100).toFixed(1).replace('.', ',')}%` : '—');
  const TEN_K = { B1: 'CHI PHÍ TRỰC TIẾP', B2: 'CHI PHÍ GIÁN TIẾP', B3: 'CHI PHÍ TÀI CHÍNH' }, SO_K = { B1: 'I', B2: 'II', B3: 'III' };
  // V11.27.11.26: TĐ2 / TĐ3 bỏ cột nhập – số điều chỉnh nhập trong chi tiết từng mục (HĐ ›, Chi tiết ›), bảng tự cộng
  const oNhap = (goc, ten) => (k !== 1 ? '' : `<input class="dtcp-in" value="${esc(goc)}" data-goc="${esc(goc)}" ${moO ? '' : 'disabled'} autocomplete="off" aria-label="${esc(ten)}">`);
  const cTruoc = (v) => (k > 1 ? `<td class="num muted c-truoc">${dvT(v)}</td>` : ''), cLech = () => (k > 1 ? '<td class="num dtcp-lech"></td>' : '');
  const cIn = (h = '') => (k === 1 ? `<td class="num">${h}</td>` : ''); // V03.28.11.26: cột nhập chỉ ở TĐ1 – TĐ2 / TĐ3 không còn ô trống ẩn (3 bảng cùng khung)
  const src = (auto, nguon) => (Math.abs(auto) >= 1 ? ` title="Tự động ${money(Math.round(auto))} đ (${nguon})"` : ''); // V03.28.11.26: phần tự động -> rê chuột vào số
  const SRC = { 1: 'gói, HĐ, khoản, chi đã ghi', 2: 'gói, HĐ, khoản, điều chỉnh, chi đã ghi', 3: 'quyết toán HĐ, số chốt, thực chi' }[k];
  const lsBtn = (code) => { const n = (costData.du_tru || []).filter((r) => r.nhom === code && !(Number(r.td_ps) > k)).length; return n && !costAll ? `<button type="button" class="link-btn dtcp-ls" data-dtcpls="${code}" title="Xem các lần nhập / điều chỉnh / chốt của nhóm (ngày, nội dung, số tiền, người cập nhật)">Lịch sử (${n}) ›</button> ` : ''; }; // V04.27.11.26
  let body = '', stt = 0;
  const PT = { B1: 0, B2: 0, B3: 0 };
  for (const kh of ['B1', 'B2', 'B3']) {
    const ns = NHOM().filter((n) => n.khoi === kh);
    body += `<tr class="dtcp-k dtcp-${kh}" data-khoi="${kh}"><td>${SO_K[kh]}</td><td><b>${TEN_K[kh]}</b></td>${k > 1 ? '<td class="num muted c-truoc" data-tkp="' + kh + '"></td>' : ''}${cIn()}<td class="num" data-tk="${kh}"></td>${k > 1 ? `<td class="num" data-lk="${kh}"></td>` : ''}<td class="num" data-pk="${kh}"></td><td class="dtcp-src"></td></tr>`;
    for (const n of ns) {
      stt++;
      const gtN = cpN.get(n.code)?.gt || [0, 0, 0];
      if (DTCP_TACH[n.code]) { // tách hạng mục (Vật tư chính / phụ): phần tự động của mua lẻ "phụ" vào dòng phụ, còn lại vào dòng chính
        const cons = DTCP_TACH[n.code], tien = Number(gtN[k - 1]) || 0, nhapAll = k === 1 ? cons.reduce((a, c) => a + (Number(dong(n.code, c)?.so_tien) || 0), 0) : 0, autoAll = tien - nhapAll;
        // V05.27.11.26: tách N hạng mục – các dòng sau = gói / khoản + HĐ + mua lẻ của hạng mục đó; dòng đầu = tổng nhóm − các dòng sau
        const autoC = cons.map((c, i) => (i === 0 ? 0 : k === 1 ? dtcpCon(n.code, c, 1) - (Number(dong(n.code, c)?.so_tien) || 0) : dtcpCon(n.code, c, k)));
        const prevAll = Number(gtN[k - 2]) || 0, prevC0 = cons.map((c, i) => (i === 0 || k === 1 ? 0 : dtcpCon(n.code, c, k - 1)));
        autoC[0] = autoAll - autoC.reduce((a, x) => a + x, 0); prevC0[0] = prevAll - prevC0.reduce((a, x) => a + x, 0);
        body += `<tr class="dtcp-cha" data-cha="${n.code}" data-khoi="${kh}" data-prev="${prevAll}"><td class="muted">${stt}</td><td><b>${esc(n.ten)}</b></td>${cTruoc(prevAll)}${cIn()}<td class="num dtcp-tt" title="Tổng các dòng con"></td>${cLech()}<td class="num muted dtcp-pdt"></td><td class="dtcp-src">${lsBtn(n.code)}</td></tr>`;
        cons.forEach((c, i) => { const r = k === 1 ? dong(n.code, c) : null, auto = autoC[i], goc = r ? (r.ct_nhap || money(Number(r.so_tien) || 0)) : '', prevC = prevC0[i];
          const ten = n.sub.find((x) => x.code === c)?.ten || c;
          body += `<tr class="dtcp-n dtcp-con" data-nhom="${n.code}" data-con="${c}" data-cha-of="${n.code}" data-khoi="${kh}" data-auto="${auto}" data-prev="${prevC}" data-id="${r ? r.id : ''}">
            <td class="muted">${stt}.${i + 1}</td><td class="dtcp-ten2">${esc(ten)}${kh === 'B1' && !costAll ? `<button type="button" class="sm dtcp-hd" data-dtcphd="${n.code}" data-con="${c}" title="Mở gói / HĐ đầu vào của ${esc(ten.toLowerCase())}: phụ lục, điều chỉnh, quyết toán, thanh toán">HĐ ›</button>` : ''}${kh !== 'B1' && !costAll ? `<button type="button" class="sm dtcp-hd" data-dtcpkh="${n.code}|${c}" title="Nhập / xem từng khoản của hạng mục (VD Lương tháng 10, 11…) theo TĐ1 · TĐ2 · TĐ3">Chi tiết ›</button>` : ''}</td>${cTruoc(prevC)}
            ${cIn(`${oNhap(goc, ten)}<small class="dtcp-cach"></small>`)}
            <td class="num dtcp-tt"${src(auto, kh === 'B1' ? (i === 0 ? 'HĐ, gói, mua lẻ ' + esc(ten.toLowerCase()) : 'gói, HĐ, mua lẻ ' + esc(ten.toLowerCase())) : k === 3 ? 'số chốt / thực chi' : 'khoản, điều chỉnh, đã chi')}></td>${cLech()}<td class="num muted dtcp-pdt"></td><td class="dtcp-src"></td></tr>`; });
        continue;
      }
      const r = k === 1 ? dong(n.code) : null, tien = Number(gtN[k - 1]) || 0, nhap = Number(r?.so_tien) || 0, auto = tien - nhap, prev = Number(gtN[k - 2]) || 0;
      const goc = r ? (r.ct_nhap || money(nhap)) : '';
      body += `<tr class="dtcp-n" data-nhom="${n.code}" data-khoi="${kh}" data-auto="${auto}" data-prev="${prev}" data-id="${r ? r.id : ''}">
        <td class="muted">${stt}</td><td>${esc(n.code === 'tc_tra_no' ? 'Lãi vay' : n.ten)}${kh !== 'B1' && !costAll ? `<button type="button" class="sm dtcp-hd" data-dtcpkh="${n.code}|" title="Nhập / xem từng khoản của nhóm theo TĐ1 · TĐ2 · TĐ3">Chi tiết ›</button>` : ''}${kh === 'B1' && !costAll ? `<button type="button" class="sm dtcp-hd" data-dtcphd="${n.code}" title="Mở chi tiết gói / HĐ đầu vào của nhóm: phụ lục, điều chỉnh, quyết toán, thanh toán, còn lại">HĐ ›</button>` : ''}</td>${cTruoc(prev)}
        ${cIn(`${oNhap(goc, n.ten)}<small class="dtcp-cach"></small>`)}
        <td class="num dtcp-tt"${src(auto, SRC)}></td>${cLech()}<td class="num muted dtcp-pdt"></td><td class="dtcp-src">${lsBtn(n.code)}</td></tr>`;
    }
    const pt = (costData.cp_nhom || []).find((x) => x.code === '_pt_' + kh);
    if (pt) { const pv = Number(pt.gt[k - 2]) || 0; body += `<tr class="dtcp-n dtcp-pt" data-khoi="${kh}" data-auto="${Number(pt.gt[k - 1]) || 0}" data-prev="${pv}"><td></td><td>Dự trù nhanh (số cũ)${moO && k < 3 ? ` <button type="button" class="sm dtcp-hd" data-ptbo="${kh}" title="Bỏ số dự trù nhanh cũ – nhập trực tiếp ở ô của từng nhóm">Bỏ</button>` : ''}</td>${cTruoc(pv)}${cIn()}<td class="num dtcp-tt" title="Số nhập nhanh trước đây (% / số)"></td>${cLech()}<td class="num muted dtcp-pdt"></td><td class="dtcp-src"></td></tr>`; }
  }
  const dtP = Number(costData.dt_td_gt?.[k - 2]) || 0, cP = k > 1 ? `<td class="num muted c-truoc">${dvT(dtP)}</td>` : '', lP = k > 1 ? `<td class="num">${dtcpLech(dt - dtP, true)}</td>` : '';
  const HDR = `<th>STT</th><th>Nội dung</th>${k > 1 ? `<th class="num c-truoc">${TP}</th>` : '<th class="num">Nhập (số · % · công thức)</th>'}<th class="num">Thành tiền ${T}${hintI(`Nguồn số ${T}: ${SRC}${k === 1 ? ' + ô nhập' : ''}. Rê chuột vào số để xem phần tự động. Lịch sử ›: các lần nhập / điều chỉnh / chốt của nhóm. ${{ 1: 'Gõ 150tr · 1,2 tỷ · 6% (× doanh thu) · 150tr+20tr; để trống = chỉ lấy phần tự động. Xong bấm Lưu bảng rồi Trình duyệt TĐ1.', 2: 'TĐ2 tự cộng từ chi tiết: điều chỉnh HĐ / gói ở HĐ › (khối I), khoản gián tiếp / tài chính ở Chi tiết ›. Xong bấm Trình duyệt TĐ2.', 3: 'TĐ3: HĐ / PL đã quyết toán lấy số quyết toán (chưa QT lấy TĐ2); khoản gián tiếp / tài chính lấy số chốt → thực chi → (chưa chi) TĐ2. Xong bấm Trình duyệt TĐ3.' }[k]}`)}</th>${k > 1 ? `<th class="num">± so ${TP}</th>` : ''}<th class="num">% DT</th><th class="dtcp-src">Lịch sử</th>`;
  const COLS = `<colgroup><col class="cw-stt"><col class="cw-nd">${k > 1 ? '<col class="cw-so3 c-truoc"><col class="cw-so3"><col class="cw-so3">' : '<col class="cw-so2"><col class="cw-so2">'}<col class="cw-pdt"><col class="cw-ls"></colgroup>`;
  const goiY = 'Gõ 150tr · 1,2 tỷ · 6% (× doanh thu) · 150tr+20tr. Để trống = chỉ lấy phần tự động.';
  const tg = costData.tong_tp || {}, soHd = (costData.thau_phu || []).length;
  const hdLine = costAll ? '' : `<div class="dtcp-hdline"><span>HĐ đầu vào: <b>${soHd}</b> HĐ · còn lại phải trả <b>${dvT(tg.con_lai || 0)}</b> <small class="muted">(sau VAT)</small></span>${hintI('Bấm HĐ › ở dòng nhóm (khối I) để mở gói / HĐ: phụ lục, điều chỉnh, quyết toán, thanh toán.')}</div>`;
  return `${tdBar(k)}${hdLine}
    <div class="table-wrap"><table class="dtcp-table" data-dt="${dt}" data-k="${k}">${COLS}<thead><tr>${HDR}</tr></thead>
    <tbody><tr class="dtcp-a"><td>A</td><td><b>DOANH THU ${T}</b> <small class="muted">(trước VAT, theo HĐ chủ đầu tư${k === 2 ? ' + đợt điều chỉnh' : k === 3 ? ' – quyết toán, chưa QT lấy TĐ2' : ''})</small></td>${cP}${cIn()}<td class="num">${dvT(dt)}</td>${lP}<td class="num">100%</td><td class="dtcp-src"></td></tr>
      <tr class="dtcp-a"><td>B</td><td><b>CHI PHÍ ${T}</b></td>${k > 1 ? '<td class="num muted c-truoc" data-tbp></td>' : ''}${cIn()}<td class="num" data-tb></td>${k > 1 ? '<td class="num" data-lb></td>' : ''}<td class="num" data-pb></td><td class="dtcp-src"></td></tr>${body}
      <tr class="dtcp-ln"><td></td><td><b>LỢI NHUẬN DỰ KIẾN (A − B)</b></td>${k > 1 ? '<td class="num muted c-truoc" data-tlnp></td>' : ''}${cIn()}<td class="num" data-tln></td>${k > 1 ? '<td class="num" data-lln></td>' : ''}<td class="num" data-pln></td><td class="dtcp-src"></td></tr></tbody></table></div>
    ${moO && k === 1 ? `<div class="dtcp-act"><button type="button" class="primary" data-dtcpluu title="${esc(goiY)}">Lưu bảng</button><span class="msg" id="dtcp-msg"></span></div>`
    : khoa ? `<p class="muted small">🔒 ${T} đang khoá – xem số, không sửa.${k < 3 ? ` Thay đổi sau đó nhập ở tab TĐ${k + 1}.` : ''}</p>`
    : ''}`;
}
// ± so TĐ trước: tốt = xanh (DT tăng / CP giảm), xấu = đỏ
const dtcpLech = (x, dtTang) => (Math.abs(x) < 1 ? '<span class="muted">=</span>' : `<span class="${(x > 0) === dtTang ? 'pos' : 'neg'}">${x > 0 ? '▲ +' : '▼ −'}${dvT(Math.abs(x))}</span>`);
function dtcpTinh() { // tính lại cả bảng khi gõ (xem trước, chưa lưu)
  const t = $('.dtcp-table'); if (!t) return;
  const dt = Number(t.dataset.dt) || 0, k = Number(t.dataset.k) || 1, pdt = (x) => (dt ? `${((x / dt) * 100).toFixed(1).replace('.', ',')}%` : '—'), K = { B1: 0, B2: 0, B3: 0 }, KP = { B1: 0, B2: 0, B3: 0 };
  const nhapCua = (ip) => { const r = ip ? magicSo(ip.value) : { trong: true }; return { r, v: r.trong || r.loi ? 0 : r.pt !== undefined ? Math.round((r.pt / 100) * dt) : r.tien }; };
  let loi = false;
  for (const tr of t.querySelectorAll('tr.dtcp-n')) {
    const ip = tr.querySelector('.dtcp-in'), auto = Number(tr.dataset.auto) || 0, { r, v: nhap } = nhapCua(ip);
    const v = k === 2 && ip && !r.trong && !r.loi ? nhap : auto + nhap; K[tr.dataset.khoi] += v; if (!tr.classList.contains('dtcp-con')) KP[tr.dataset.khoi] += Number(tr.dataset.prev) || 0; // TĐ2: ô = số cuối
    tr.querySelector('.dtcp-tt').innerHTML = r.loi ? `<span class="neg" title="${esc(r.loi)}">lỗi</span>` : dvT(v);
    tr.querySelector('.dtcp-pdt').textContent = pdt(v);
    const lc = tr.querySelector('.dtcp-lech'); if (lc) lc.innerHTML = dtcpLech(v - (Number(tr.dataset.prev) || 0), false);
    if (ip) { ip.classList.toggle('err', Boolean(r.loi)); loi ||= Boolean(r.loi);
      const c = tr.querySelector('.dtcp-cach'), raw = ip.value.trim(); // V03.27.11.26: bỏ cột "Cách điền" – chỉ ghi chú nhỏ dưới ô khi gõ % / công thức
      if (c) c.textContent = r.trong || r.loi ? '' : r.pt !== undefined ? `= ${String(r.pt).replace('.', ',')}% doanh thu` : /[+\-*/()×÷x]/i.test(raw.replace(/^[=+]/, '').replace(/^-/, '').replace(/[.,]/g, '')) ? `= ${money(nhap)}` : ''; }
  }
  for (const tr of t.querySelectorAll('tr.dtcp-cha')) { // dòng cha = tổng dòng con
    let v = 0; for (const c of t.querySelectorAll(`tr[data-cha-of="${tr.dataset.cha}"]`)) { const ip = c.querySelector('.dtcp-in'), q = nhapCua(ip); v += k === 2 && ip && !q.r.trong && !q.r.loi ? q.v : (Number(c.dataset.auto) || 0) + q.v; }
    KP[tr.dataset.khoi] += Number(tr.dataset.prev) || 0;
    tr.querySelector('.dtcp-tt').textContent = dvT(v); tr.querySelector('.dtcp-pdt').textContent = pdt(v);
    const lc = tr.querySelector('.dtcp-lech'); if (lc) lc.innerHTML = dtcpLech(v - (Number(tr.dataset.prev) || 0), false); }
  const B = K.B1 + K.B2 + K.B3, BP = KP.B1 + KP.B2 + KP.B3, set = (q, h) => { const e = t.querySelector(q); if (e) e.innerHTML = h; };
  for (const kh of ['B1', 'B2', 'B3']) { set(`[data-tk="${kh}"]`, dvT(K[kh])); set(`[data-pk="${kh}"]`, pdt(K[kh])); set(`[data-tkp="${kh}"]`, dvT(KP[kh])); set(`[data-lk="${kh}"]`, dtcpLech(K[kh] - KP[kh], false)); }
  set('[data-tb]', dvT(B)); set('[data-pb]', pdt(B)); set('[data-tbp]', dvT(BP)); set('[data-lb]', dtcpLech(B - BP, false));
  const dtP = Number(costData.dt_td_gt?.[k - 2]) || 0;
  set('[data-tln]', dvT(dt - B)); set('[data-pln]', pdt(dt - B)); set('[data-tlnp]', dvT(dtP - BP)); set('[data-lln]', dtcpLech((dt - B) - (dtP - BP), true));
  return !loi;
}
document.addEventListener('input', (e) => { if (e.target.closest('.dtcp-table .dtcp-in')) dtcpTinh(); });
// V06.27.11.26: hộp "Chi tiết ›" của 1 hạng mục gián tiếp / tài chính (VD Lương) – danh sách khoản theo TĐ1 · TĐ2 · TĐ3 + thêm khoản ngay tại TĐ đang xem
//  TĐ1: dự trù · TĐ2: khoản phát sinh TĐ2 (TĐ1 = 0) · TĐ3: khoản phát sinh TĐ3 (số chốt tuỳ chọn; trống = tiền đã chi gắn khoản). Bấm tên khoản -> hộp khoản (điều chỉnh, chốt, ghi chi, xoá).
document.addEventListener('click', (e) => { const b = e.target.closest('[data-dtcpkh]'); if (!b) return; const [code, con] = b.dataset.dtcpkh.split('|'); openKhoanDs(code, con || ''); });
function openKhoanDs(code, con) {
  const k = tdDangChon(), nN = NHOM().find((x) => x.code === code), tenHm = con ? nN?.sub.find((x) => x.code === con)?.ten || con : nN?.ten || code;
  const cua = (r) => !con || dtcpConOf(r, code) === con, edit = can('hd') && !costAll, chiOk = can('tien') && !costAll;
  const chiCua = (id) => (costData.items || []).filter((c) => c.goi_id === id).sort((a, b) => String(a.ngay || '').localeCompare(String(b.ngay || '')) || a.id - b.id);
  const ds = ptKhoan().filter((x) => x.r.nhom === code && cua(x.r)).sort((a, b) => (b.r.dtcp && !b.r.la_cp ? 1 : 0) - (a.r.dtcp && !a.r.la_cp ? 1 : 0) || (Number(a.r.td_ps) || 1) - (Number(b.r.td_ps) || 1) || String(a.r.ngay || '').localeCompare(String(b.r.ngay || '')) || a.r.id - b.r.id);
  const o = (x, kk) => (Number(x.r.td_ps) > kk ? (laCT(x) ? '<span class="muted small" title="Đã nằm trong dự trù chung TĐ1">trong dự trù</span>' : '<span class="muted" title="Phát sinh sau – không tính ở TĐ này">—</span>')
    : x === chung && ds.some(laCT) && ctK(kk) > 0 ? `${dvT(x.t[kk - 1])}<div class="muted small">${x.t[kk - 1] > 0 ? 'còn chưa chia' : 'đã chia hết'}</div>` : dvT(x.t[kk - 1]));
  // V19.27.11.26: chi CHƯA GẮN khoản của hạng mục (VD còn lại sau khi xoá khoản) – trước đây không hiện nhưng vẫn tính vào TĐ của lần chi -> bảng DT-CP lệch hộp này
  const ngoaiCp = (c) => Boolean(nN?.sub.find((sc) => sc.code === c.nhom_con)?.khong_tinh_cp);
  const moCoi = (costData.items || []).filter((c) => c.nhom === code && !c.goi_id && !ngoaiCp(c) && (!con || (c.nhom_con || DTCP_TACH[code]?.[0] || '') === con)).sort((a, b) => String(a.ngay || '').localeCompare(String(b.ngay || '')) || a.id - b.id);
  const moK = (kk) => moCoi.reduce((a, c) => a + ((Number(c.td_ps) || 1) <= kk ? Number(c.gia_tri) || 0 : 0), 0);
  const T = [1, 2, 3].map((kk) => ds.reduce((a, x) => a + (Number(x.r.td_ps) > kk ? 0 : x.t[kk - 1]), 0) + moK(kk)), L = ds.reduce((a, x) => a + x.le, 0) + moCoi.reduce((a, c) => a + (Number(c.gia_tri) || 0), 0);
  // V09.27.11.26: dự trù chung (dòng nhập ở bảng DT-CP) + các khoản chia từ dự trù – trình bày rõ: còn chưa chia / vượt dự trù
  const chung = ds.find((x) => x.r.dtcp && !x.r.la_cp), laCT = (x) => chung && x !== chung && !x.r.dtcp && !x.r.la_cp;
  const goc1 = chung ? Number(chung.r.so_tien) || 0 : 0, gocK = chung ? goc1 + (costData.du_tru || []).filter((y) => y.loai === 'dc' && y.goi_ref === chung.r.id).reduce((a, y) => a + (Number(y.so_tien) || 0), 0) : 0;
  const ctK = (kk) => ds.filter(laCT).reduce((a, x) => a + (Number(x.r.td_ps) > kk ? 0 : x.t[kk - 1]), 0);
  // tên gợi ý: "… tháng N+1" theo khoản đã có
  let goc = '', max = 0; for (const x of ds) { const m = String(x.r.noi_dung || '').match(/^(.*?th[áa]ng)\s*(\d{1,2})\b/i); if (m && Number(m[2]) >= max) { max = Number(m[2]); goc = m[1]; } }
  const goiY = max ? `${goc} ${max % 12 + 1}` : '';
  const dlg = dlgShell('khds-dlg', async (ev) => {
    const t = ev.target; if (t.dataset.close !== undefined) return dlg.close();
    const kid = t.closest('[data-khopen]')?.dataset.khopen; if (kid) { dlg.close(); return openKhoan(Number(kid)); }
    // V18.27.11.26: 1 bảng – ghi chi / xoá lần chi / xoá khoản ngay tại đây
    const lai = async () => { await loadCost(); openKhoanDs(code, con); };
    if (await suaChiXuLy(t, lai)) return;
    if (t.dataset.khchi) { $$('tr.khds-new', dlg).forEach((x) => x.remove()); const tr = t.closest('tr'); let sau = tr; while (sau.nextElementSibling?.classList.contains('khds-chi')) sau = sau.nextElementSibling;
      const r = (costData.du_tru || []).find((y) => y.id === Number(t.dataset.khchi)), hom = new Date().toISOString().slice(0, 10);
      sau.insertAdjacentHTML('afterend', `<tr class="khds-chi khds-new" data-k="new" data-goi="${r.id}"><td colspan="2"><input data-f="nd" maxlength="300" value="${esc(String(r.noi_dung || '').replace(/^DT-CP · /, ''))}" aria-label="Nội dung chi"></td><td><input data-f="ngay" type="date" value="${hom}" max="${hom}" aria-label="Ngày chi"></td><td colspan="2"><input data-f="so" class="money num" placeholder="Số tiền đã chi" aria-label="Số tiền đã chi"></td><td class="row-actions"><button type="button" class="sm primary" data-save data-khchiluu>Lưu</button><button type="button" class="sm" data-khchihuy>Huỷ</button></td></tr>`);
      const nr = sau.nextElementSibling; $$('input.money', nr).forEach(attachMoneyInput); $('[data-f="so"]', nr).focus(); return; }
    if (t.dataset.khchihuy !== undefined) return t.closest('tr').remove();
    if (t.dataset.khchiluu !== undefined) { const tr = t.closest('tr'), r = (costData.du_tru || []).find((y) => y.id === Number(tr.dataset.goi)); const nd = $('[data-f="nd"]', tr).value.trim(), so = parseMoney($('[data-f="so"]', tr).value), ngay = $('[data-f="ngay"]', tr).value;
      if (!nd || !(so > 0)) return alert('Nhập nội dung và số tiền đã chi');
      if (tr.dataset.dangLuu) return; tr.dataset.dangLuu = '1';
      try { await api(`/api/du-an/${revProjectId}/chi-phi`, { method: 'POST', body: JSON.stringify({ nhom: r.nhom, nhom_con: r.nhom_con || con || nN?.sub?.[0]?.code || '', noi_dung: nd, gia_tri: so, vat: Number(r.vat) || 0, ngay, goi_id: r.id, ...(k > 1 ? { td_ps: k } : {}) }) }); await lai(); } catch (err) { delete tr.dataset.dangLuu; alert(err.message); }
      return; }
    if (t.dataset.chixoa) { if (!confirm('Xoá lần chi này?')) return; try { await api(`/api/chi-phi/${t.dataset.chixoa}`, { method: 'DELETE' }); await lai(); } catch (err) { alert(err.message); } return; }
    if (t.dataset.khxoa) { const r = (costData.du_tru || []).find((y) => y.id === Number(t.dataset.khxoa)), n = (costData.items || []).filter((y) => y.goi_id === r?.id).length;
      const v = await hoiXoaKhoan(r?.noi_dung || '', n); if (!v) return;
      try { if (v === 'xoa') await xoaChiCua(r.id);
        await api(`/api/du-tru/${r.id}`, { method: 'DELETE' }); await lai(); } catch (err) { alert(err.message); } return; }
  });
  dlg.innerHTML = `<div class="tp-dlg-head"><div><div class="muted small">${esc(nN?.ten || '')} · đang xem TĐ${k} · đồng, trước VAT</div><h3>${esc(tenHm)} ${hintI({ 1: 'TĐ1: dự trù từng khoản (VD Lương BCH, thưởng đợt). Trả tiền thì bấm + Chi ở khoản.', 2: 'TĐ2 mỗi khoản = số dự kiến, đã chi nhiều hơn thì lấy đã chi. Trả tiền: bấm + Chi ở khoản. Ghi sai: bấm Xoá ở dòng đó.', 3: 'TĐ3 mỗi khoản = số chốt → chưa chốt = tổng thực chi → chưa chi đồng nào = TĐ2. Trả tiền: bấm + Chi ở khoản. Ghi sai: bấm Xoá ở dòng đó.' }[k])}</h3></div><button class="ghost-dark" data-close title="Đóng (Esc)">✕</button></div>
    <div class="table-wrap"><table class="khds-t"><thead><tr><th>Khoản</th><th class="num">TĐ1 · Dự trù</th><th class="num">TĐ2 · Điều chỉnh</th><th class="num">TĐ3 · Quyết toán</th><th class="num">Đã chi</th><th></th></tr></thead><tbody>
    ${ds.length ? ds.map((x) => `<tr class="${x === chung ? 'khds-chung' : laCT(x) ? 'khds-ct' : ''}"><td>${laCT(x) ? '<span class="muted">↳</span> ' : ''}<button type="button" class="link-btn" data-khopen="${x.r.id}" title="Mở khoản: điều chỉnh, chốt số, ghi chi, xoá">${x === chung ? 'Dự trù chung (chưa chia khoản)' : esc(x.r.noi_dung || 'Khoản')}</button>${x === chung ? ` <span class="muted small">nhập ở bảng DT-CP${ds.some(laCT) ? ' · chia dần cho các khoản bên dưới' : ''}</span>` : laCT(x) && Number(x.r.td_ps) > 1 ? ' <span class="tp-cpk-tag" title="Khoản xác định ở TĐ sau, chia từ dự trù chung TĐ1 (không cộng thêm, trừ khi vượt dự trù)">Chia từ dự trù</span>' : Number(x.r.td_ps) > 1 ? ` <span class="tp-ps">Phát sinh TĐ${x.r.td_ps}</span>` : ''}${x.dong ? ' <span class="st st-tam-dung">Đã đóng</span>' : ''}${x.chot !== null ? ' <span class="muted small">· đã chốt</span>' : ''}</td>
      <td class="num ${k === 1 ? 'strong' : 'muted'}">${o(x, 1)}</td><td class="num ${k === 2 ? 'strong' : 'muted'}">${o(x, 2)}</td><td class="num ${k === 3 ? 'strong' : 'muted'}">${o(x, 3)}</td><td class="num">${dvT(x.le)}</td>
      <td class="row-actions">${chiOk && !dtrChungDaChia(x.r) ? `<button type="button" class="sm" data-khchi="${x.r.id}" title="Ghi số tiền đã trả cho khoản này">+ Chi</button>` : ''}${edit && !x.khoa && x !== chung ? `<button type="button" class="sm danger" data-khxoa="${x.r.id}" title="Xoá khoản ghi sai">Xoá</button>` : ''}</td></tr>
      ${chiCua(x.r.id).map((c) => `<tr class="khds-chi"><td colspan="2"><span class="muted">↳ Đã chi:</span> ${esc(c.noi_dung || '')}</td><td class="muted small">${c.ngay ? isoToDmy(c.ngay) : ''}${c.doi_tac ? ' · ' + esc(c.doi_tac) : ''}${(Number(c.td_ps) || 1) > 1 ? ` · tính từ TĐ${c.td_ps}` : ''}</td><td></td><td class="num">${dvT(Number(c.gia_tri) || 0)}</td><td class="row-actions">${chiOk ? `<button type="button" class="sm" data-chisua="${c.id}" title="Sửa nội dung / ngày / số tiền">Sửa</button><button type="button" class="sm danger" data-chixoa="${c.id}" title="Xoá lần chi ghi sai">Xoá</button>` : ''}</td></tr>`).join('')}`).join('') : (moCoi.length ? '' : '<tr><td colspan="6" class="empty">Chưa có khoản nào</td></tr>')}
    ${moCoi.length ? `<tr class="khds-moc"><td colspan="6"><b>Chi chưa gắn khoản</b> <span class="muted small">– vẫn tính vào chi phí (từ TĐ ghi chi). Ghi trùng / sai thì bấm Xoá.</span></td></tr>${moCoi.map((c) => { const ps = Number(c.td_ps) || 1; return `<tr class="khds-chi"><td><span class="muted">↳</span> ${esc(c.noi_dung || '')}${c.ngay ? ` <span class="muted small">· ${isoToDmy(c.ngay)}</span>` : ''}</td>${[1, 2, 3].map((kk) => `<td class="num ${kk === k ? 'strong' : 'muted'}">${ps > kk ? '—' : dvT(Number(c.gia_tri) || 0)}</td>`).join('')}<td class="num">${dvT(Number(c.gia_tri) || 0)}</td><td class="row-actions">${chiOk ? `<button type="button" class="sm" data-chisua="${c.id}" title="Sửa nội dung / ngày / số tiền">Sửa</button><button type="button" class="sm danger" data-chixoa="${c.id}" title="Xoá lần chi ghi sai / trùng">Xoá</button>` : ''}</td></tr>`; }).join('')}` : ''}
    </tbody><tfoot><tr><td><b>Cộng</b></td>${T.map((v, i) => `<td class="num ${i + 1 === k ? 'strong' : ''}">${dvT(v)}</td>`).join('')}<td class="num">${dvT(L)}</td><td></td></tr></tfoot></table></div>
    ${chung && k === 3 && ds.some((x) => x.le > 0) ? '<p class="khds-tom">TĐ3 tính theo <b>số chốt / thực chi</b> từng khoản – phần dự trù chung chưa chia không còn tính khi hạng mục đã có chi.</p>' : chung && k > 1 && ds.some(laCT) ? (() => { const c = ctK(k), g = k === 3 ? goc1 : gocK, d = c - g; return `<p class="khds-tom ${d > 0 ? 'vuot' : ''}">Dự trù chung TĐ1 <b>${dvT(goc1)}</b>${g !== goc1 ? ` (sau điều chỉnh ${dvT(g)})` : ''} · đã chia cho các khoản <b>${dvT(c)}</b> · ${d > 0 ? `<b>vượt dự trù ${dvT(d)}</b> – phần vượt làm tăng chi phí TĐ${k}` : d < 0 ? `còn chưa chia <b>${dvT(-d)}</b> – vẫn tính trong TĐ${k} tới khi chia hết hoặc giảm dự trù` : 'đã chia hết dự trù'}</p>`; })() : ''}
    ${edit ? `<form class="grid-form khds-f"><label>Tên khoản *<input name="ten" maxlength="300" value="${esc(goiY)}" placeholder="VD: Lương tháng 10"></label>
      <label>${k === 1 ? 'Dự trù TĐ1' : k === 2 ? 'Số TĐ2' : 'Số chốt TĐ3'} (trước VAT) *<input name="so" class="money num" placeholder="0"></label>
      <div class="actions"><button type="submit" class="primary">＋ Khoản mới${chung ? ' (chia từ dự trù chung)' : k > 1 ? ` (phát sinh TĐ${k})` : ''}</button><span class="msg" id="khds-msg"></span></div></form>
` : ''}`;
  const f = $('.khds-f', dlg);
  if (f) {
    $$('input.money', f).forEach(attachMoneyInput);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault(); const E = f.elements, ten = E.ten.value.trim(), raw = E.so.value.trim(), so = raw === '' ? 0 : parseMoney(raw), ngay = new Date().toISOString().slice(0, 10), vat = nN?.khong_vat ? 0 : 10;
      if (!ten) return showMsg($('#khds-msg'), 'Nhập tên khoản', 'err');
      if (k < 3 ? !(so > 0) : raw === '') return showMsg($('#khds-msg'), 'Nhập số tiền', 'err'); // V12.27.11.26: TĐ3 cũng bắt buộc số (tránh Enter lần 2 thêm khoản trống)
      try {
        const g = await api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom: code, nhom_con: con, loai: 'ky', noi_dung: ten, so_tien: k === 3 ? 0 : so, vat, ngay, ...(k > 1 ? { td_ps: k } : {}) }) });
        if (k === 3 && raw !== '' && g?.id) await api(`/api/du-tru/${g.id}`, { method: 'PUT', body: JSON.stringify({ gt_chot: so }) });
        await loadCost(); openKhoanDs(code, con); showMsg($('#khds-msg'), g?.id ? `Đã thêm "${ten}"` : 'Khoản đang chờ duyệt');
      } catch (err) { showMsg($('#khds-msg'), err.message, 'err'); }
    });
  }
  if (!dlg.open) dlg.showModal();
  setTimeout(() => f?.elements.so?.focus(), 80);
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-dtcpls]'); if (b) openDtr(b.dataset.dtcpls, false); }); // V04.27.11.26: lịch sử nhóm
// V04.27.11.26: gộp đợt "Điều chỉnh cả nhóm" (gõ ở bảng DT-CP TĐ2 kiểu cũ) vào gói cùng hạng mục – tổng nhóm không đổi
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-gopdc]'); if (!b) return; e.stopPropagation();
  const code = b.dataset.gopdc, dt = costData.du_tru || [], goc = DTCP_TACH[code]?.[0] || '';
  const goiCua = (con) => dt.find((r) => r.loai === 'ky' && r.dtcp && !r.la_cp && r.nhom === code && (r.nhom_con || goc) === con && r.tinh_trang !== 'dong');
  const ds = dt.filter((x) => x.loai === 'dc' && x.dtcp && x.nhom === code && !dt.some((g) => g.loai === 'ky' && g.id === x.goi_ref)).map((x) => ({ x, g: goiCua(x.nhom_con || goc) })).filter((y) => y.g);
  if (!ds.length) return alert('Không có đợt nào gộp được (chưa có gói DT-CP cùng hạng mục).');
  if (!confirm(`Gộp ${ds.length} đợt "Điều chỉnh cả nhóm" vào gói cùng hạng mục? Tổng nhóm không đổi; hộp chi tiết sẽ hiện điều chỉnh ngay trong gói.`)) return;
  try {
    for (const { x, g } of ds) {
      const cu = (costData.du_tru || []).find((y) => y.loai === 'dc' && y.dtcp && y.goi_ref === g.id), moi = (Number(cu?.so_tien) || 0) + (Number(x.so_tien) || 0), ngay = new Date().toISOString().slice(0, 10);
      if (cu && moi) await api(`/api/du-tru/${cu.id}`, { method: 'PUT', body: JSON.stringify({ so_tien: moi, noi_dung: cu.noi_dung, ngay, vat: cu.vat }) });
      else if (cu) await api(`/api/du-tru/${cu.id}`, { method: 'DELETE' });
      else if (moi) await api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom: code, nhom_con: x.nhom_con || '', loai: 'dc', goi_ref: g.id, dtcp: true, noi_dung: x.noi_dung || 'DT-CP TĐ2', so_tien: moi, vat: g.vat, ngay }) });
      await api(`/api/du-tru/${x.id}`, { method: 'DELETE' });
      await loadCost();
    }
    if ($('#tpn-dlg')?.open) renderTpNhom();
  } catch (err) { alert(err.message); }
});
// V12.26.11.26: hộp chi tiết 1 khoản "CP khác" – theo quy tắc phát sinh: TĐ1 -> TĐ2 = TĐ1 (± điều chỉnh) -> TĐ3 = TĐ2 (quyết toán / chốt)
//  phát sinh TĐ2: TĐ1 = 0 · phát sinh TĐ3: TĐ1 = TĐ2 = 0. Giá trị trước VAT.
document.addEventListener('click', (e) => { const b = e.target.closest('[data-cpkopen]'); if (b) { e.stopPropagation(); openCpk(Number(b.dataset.cpkopen)); } }, true);
function openCpk(id) {
  const r = (costData.du_tru || []).find((x) => x.id === id); if (!r) return;
  const k = tdDangChon(), ps = Number(r.td_ps) || 1, nh = NHOM().find((x) => x.code === r.nhom)?.ten || r.nhom, edit = can('hd') && !costAll;
  const dcs = (costData.du_tru || []).filter((x) => x.loai === 'dc' && x.goi_ref === id), g = Number(r.so_tien) || 0, dc = dcs.reduce((a, x) => a + (Number(x.so_tien) || 0), 0);
  const chot = r.gt_chot === null || r.gt_chot === undefined || r.gt_chot === '' ? null : Number(r.gt_chot), le = leGoi(id, 'gia_tri');
  const t = [ps > 1 ? null : g, ps > 2 ? null : g + dc, chot ?? g + dc];
  const dlg = dlgShell('cpk-dlg', async (ev) => {
    const tg = ev.target, xong = async (m) => { await loadCost(); openCpk(id); showMsg($('#cpk-msg'), m); }, loi = (err) => showMsg($('#cpk-msg'), err.message, 'err');
    if (tg.dataset.close !== undefined) return dlg.close();
    if (await suaChiXuLy(tg, () => xong('Đã sửa lần thanh toán'))) return;
    try {
      if (tg.dataset.cpkso !== undefined) { const v = parseMoney($('#cpk-so').value); if (!(v > 0)) return showMsg($('#cpk-msg'), 'Nhập giá trị', 'err');
        await api(`/api/du-tru/${id}`, { method: 'PUT', body: JSON.stringify({ so_tien: v, noi_dung: r.noi_dung, ngay: r.ngay, vat: r.vat }) }); return xong('Đã lưu giá trị'); }
      if (tg.dataset.cpkdc !== undefined) { const v = parseMoney($('#cpk-dc').value); if (!v) return showMsg($('#cpk-msg'), 'Nhập số tăng (+) / giảm (−)', 'err');
        await api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom: r.nhom, loai: 'dc', goi_ref: id, so_tien: v, vat: r.vat, noi_dung: $('#cpk-dcnd').value.trim() || 'Điều chỉnh TĐ2', ngay: new Date().toISOString().slice(0, 10) }) }); return xong('Đã ghi đợt điều chỉnh'); }
      if (tg.dataset.cpkxdc) { if (!confirm('Xoá đợt điều chỉnh này?')) return; await api(`/api/du-tru/${tg.dataset.cpkxdc}`, { method: 'DELETE' }); return xong('Đã xoá đợt điều chỉnh'); }
      if (tg.dataset.cpkchot !== undefined) { const raw = $('#cpk-chot').value.trim(); await api(`/api/du-tru/${id}`, { method: 'PUT', body: JSON.stringify({ gt_chot: raw === '' ? '' : String(parseMoney(raw)) }) }); return xong(raw === '' ? 'Bỏ số chốt – TĐ3 = TĐ2' : 'Đã chốt / quyết toán TĐ3'); }
      if (tg.dataset.cpkttluu !== undefined) { // V22.28.11.26: thanh toán CP khác ngay trong hộp
        const nd = $('#cpk-ttnd').value.trim(), so = parseMoney($('#cpk-ttso').value), ngay = $('#cpk-ttngay').value;
        if (!nd || !(so > 0)) return showMsg($('#cpk-msg'), 'Nhập nội dung và số tiền thanh toán', 'err');
        if (tg.dataset.dangLuu) return; tg.dataset.dangLuu = '1';
        try { await api(`/api/du-an/${revProjectId}/chi-phi`, { method: 'POST', body: JSON.stringify({ nhom: r.nhom, nhom_con: r.nhom_con || NHOM().find((x) => x.code === r.nhom)?.sub?.[0]?.code || '', noi_dung: nd, gia_tri: so, vat: Number(r.vat) || 0, ngay, goi_id: id, ...(k > 1 ? { td_ps: k } : {}) }) }); }
        finally { delete tg.dataset.dangLuu; }
        return xong('Đã ghi thanh toán'); }
      if (tg.dataset.cpkxtt) { if (!confirm('Xoá lần thanh toán này?')) return; await api(`/api/chi-phi/${tg.dataset.cpkxtt}`, { method: 'DELETE' }); return xong('Đã xoá lần thanh toán'); }
      if (tg.dataset.cpkxoa !== undefined) { const v = await hoiXoaKhoan(r.noi_dung || '', (costData.items || []).filter((y) => y.goi_id === id).length); if (!v) return; if (v === 'xoa') await xoaChiCua(id);
        await api(`/api/du-tru/${id}`, { method: 'DELETE' }); dlg.close(); await loadCost(); return; }
    } catch (err) { loi(err); }
  });
  const o = (v) => (v === null ? '<span class="muted" title="Phát sinh sau – không tính ở TĐ này">—</span>' : dvT(v));
  const the = (lab, v, on) => `<div class="kpi ${on ? 'on' : ''}"><div class="label">${lab}</div><div class="value">${o(v)}</div></div>`;
  const moSo = edit && k === ps, moDc = edit && k === 2 && ps <= 2, moChot = edit && k === 3;
  if (!dlg.open || dlg.dataset.cpk !== String(id)) THE_HOP['cpk-dlg'] = 'gt'; // mở mới -> thẻ Giá trị; vẽ lại sau khi lưu -> giữ thẻ
  dlg.dataset.cpk = String(id); const th = THE_HOP['cpk-dlg'] || 'gt';
  dlg.innerHTML = `<div class="tp-dlg-head"><div><div class="muted small">CP khác · ${esc(nh)} · ${r.hd_cdt_id ? esc(hdCdtName(r.hd_cdt_id)) : 'Chưa gắn HĐ CĐT'} · phát sinh TĐ${ps} · trước VAT (VAT ${Number(r.vat) || 0}%)</div><h3>${esc((r.noi_dung || '').replace(/^CP khác · /, '') || 'CP khác')}</h3></div><button class="ghost-dark" data-close title="Đóng (Esc)">✕</button></div>
    <div class="kpis cpk-kpis">${the('TĐ1 · Ký HĐ', t[0], k === 1)}${the('TĐ2 · Điều chỉnh', t[1], k === 2)}${the(`TĐ3 · ${chot !== null ? 'Đã chốt' : 'Quyết toán'}`, t[2], k === 3)}${the('Đã chi', le, false)}</div>
    <div class="tp-tabs" role="tablist"><button type="button" role="tab" data-tptab="gt" class="${th === 'gt' ? 'on' : ''}">Giá trị</button><button type="button" role="tab" data-tptab="tt" class="${th === 'tt' ? 'on' : ''}">Thanh toán</button></div>
    <div class="tp-pane" data-pane="gt" ${th === 'gt' ? '' : 'hidden'}>
    <div class="table-wrap"><table class="cpk-t"><tbody>
      <tr><td><b>Giá trị phát sinh TĐ${ps}</b></td><td class="num">${moSo ? `<input id="cpk-so" class="money num" value="${money(g)}">` : dvT(g)}</td><td class="row-actions">${moSo ? '<button class="primary sm" data-cpkso>Lưu</button>' : `<span class="muted small">${edit ? `sửa ở tab TĐ${ps}` : ''}</span>`}</td></tr>
      ${dcs.map((x, i) => `<tr><td class="muted">└ Đợt ${i + 1} · ${esc(x.noi_dung || '')} · ${x.ngay ? isoToDmy(x.ngay) : ''}</td><td class="num ${Number(x.so_tien) < 0 ? 'neg' : ''}">${Number(x.so_tien) > 0 ? '+' : ''}${dvT(Number(x.so_tien) || 0)}</td><td class="row-actions">${moDc ? `<button class="danger sm" data-cpkxdc="${x.id}">Xoá</button>` : ''}</td></tr>`).join('')}
      ${moDc ? '<tr><td><input id="cpk-dcnd" maxlength="200" placeholder="Nội dung điều chỉnh TĐ2"></td><td class="num"><input id="cpk-dc" class="money num" placeholder="+ tăng / − giảm"></td><td class="row-actions"><button class="primary sm" data-cpkdc>+ Đợt</button></td></tr>' : ''}
      <tr><td><b>Quyết toán / chốt TĐ3</b> <span class="muted small">(trống = TĐ2)</span></td><td class="num">${moChot ? `<input id="cpk-chot" class="money num" value="${chot === null ? '' : money(chot)}" placeholder="= TĐ2 ${money(g + dc)}">` : chot === null ? '<span class="muted">= TĐ2</span>' : dvT(chot)}</td><td class="row-actions">${moChot ? '<button class="primary sm" data-cpkchot>Lưu</button>' : `<span class="muted small">${edit ? 'nhập ở tab TĐ3' : ''}</span>`}</td></tr>
    </tbody></table></div>
    </div>
    ${(() => { const tt = (costData.items || []).filter((c) => c.goi_id === id).sort((a, b) => String(a.ngay || '').localeCompare(String(b.ngay || '')) || a.id - b.id), mo = can('tien') && !costAll;
      const tong = tt.reduce((a, c) => a + (Number(c.gia_tri) || 0), 0), conLai = (t[k - 1] ?? 0) - tong;
      return `<div class="tp-pane" data-pane="tt" ${th === 'tt' ? '' : 'hidden'}><h4 class="cpk-h">Thanh toán <span class="muted small">(trước VAT) · đã trả ${dvT(tong)} · còn lại ${dvT(conLai)}</span></h4>
      <div class="table-wrap"><table class="cpk-t cpk-tt"><thead><tr><th>Đợt · nội dung</th><th>Ngày</th><th class="num">Số tiền</th><th></th></tr></thead><tbody>
      ${tt.map((c, i) => `<tr><td>Đợt ${i + 1} · ${esc(c.noi_dung || '')}</td><td class="muted small">${c.ngay ? isoToDmy(c.ngay) : ''}${(Number(c.td_ps) || 1) > 1 ? ` · TĐ${c.td_ps}` : ''}</td><td class="num">${dvT(Number(c.gia_tri) || 0)}</td><td class="row-actions">${mo ? `<button class="sm" data-chisua="${c.id}" title="Sửa nội dung / ngày / số tiền">Sửa</button><button class="danger sm" data-cpkxtt="${c.id}" title="Xoá lần thanh toán ghi sai">Xoá</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Chưa thanh toán lần nào</td></tr>'}
      ${mo ? `<tr data-k="new"><td><input id="cpk-ttnd" maxlength="300" value="${esc('Thanh toán ' + ((r.noi_dung || '').replace(/^CP khác · /, '') || 'CP khác'))}" aria-label="Nội dung thanh toán"></td><td><input id="cpk-ttngay" type="date" value="${new Date().toISOString().slice(0, 10)}" max="${new Date().toISOString().slice(0, 10)}" aria-label="Ngày"></td><td class="num"><input id="cpk-ttso" class="money num" placeholder="Số tiền" aria-label="Số tiền thanh toán"></td><td class="row-actions"><button class="primary sm" data-save data-cpkttluu>+ Thanh toán</button></td></tr>` : ''}
      </tbody></table></div></div>`; })()}
    <div class="tv-tools">${edit ? '<button class="danger sm" data-cpkxoa>Xoá khoản</button>' : ''}<span class="msg" id="cpk-msg"></span></div>`;
  $$('input.money', dlg).forEach(attachMoneyInput);
  if (!dlg.open) dlg.showModal();
}
// V10.26.11.26: hộp chi tiết nhóm (Thầu phụ / Vật tư / MMTB…) -> + HĐ (nhà thầu mới) · + CP khác (chi phí của nhóm, gắn HĐ CĐT, không thuộc thầu phụ)
document.addEventListener('click', async (e) => {
  const bh = e.target.closest('[data-nhhd]'), bc = e.target.closest('[data-nhcp]'); if (!bh && !bc) return;
  const [code, bb] = (bh || bc).dataset[bh ? 'nhhd' : 'nhcp'].split('|'), b = Number(bb) || 0, k = tdDangChon(), ten = NHOM().find((x) => x.code === code)?.ten || code;
  if (bh) {
    $('#tpn-dlg')?.close(); if (!cForm) return;
    resetCostForm(code); if (k > 1) cForm.dataset.ps = String(k); const el = cForm.elements;
    el.nhom.value = code; el.nhom.dispatchEvent(new Event('change', { bubbles: true })); setCostMode(); setCostMode();
    if (el.hinh_thuc) { el.hinh_thuc.value = 'hd'; el.hinh_thuc.dispatchEvent(new Event('change', { bubbles: true })); setCostMode(); setCostMode(); }
    if (el.hd_cdt) el.hd_cdt.value = b ? String(b) : '';
    if (el.goi) el.goi.value = '';
    setCostMode(); setCostMode();
    moFormChi(`Thêm HĐ ${ten}${k > 1 ? ` – phát sinh TĐ${k}` : ''}`);
    showMsg($('#c-msg'), `HĐ ${ten} mới${b ? ' · ' + hdCdtName(b) : ''}${k > 1 ? ` · phát sinh tại TĐ${k} (${k === 2 ? 'TĐ1' : 'TĐ1, TĐ2'} = 0)` : ''}: nhập Số HĐ, nhà thầu, giá trị rồi bấm Thêm`);
    return;
  }
  let dlg = $('#nhcp-dlg');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'nhcp-dlg'; dlg.className = 'tp-dlg nhcp-dlg'; document.body.appendChild(dlg); dlg.addEventListener('click', (ev) => { if (ev.target.dataset.close !== undefined) dlg.close(); }); }
  dlg.innerHTML = `<div class="tp-dlg-head"><div><div class="muted small">${esc(ten)} · ${b ? esc(hdCdtName(b)) : 'Chưa gắn HĐ CĐT'}${k > 1 ? ` · phát sinh tại TĐ${k} (${k === 2 ? 'TĐ1' : 'TĐ1, TĐ2'} = 0)` : ' · TĐ1'}</div><h3>+ Chi phí khác của nhóm</h3></div><button class="ghost-dark" data-close title="Đóng (Esc)">✕</button></div>
    <form class="grid-form nhcp-f"><label>Nội dung *<input name="nd" maxlength="250" required placeholder="VD: Vệ sinh công nghiệp"></label>
    <label>Giá trị (trước VAT) *<input name="so" class="money num" required placeholder="0"></label><label>VAT (%)<input name="vat" type="number" min="0" max="100" value="10"></label>
    <div class="actions"><button type="submit" class="primary">Thêm</button><span class="msg" id="nhcp-msg"></span></div></form>
    <p class="muted small">Ghi như một khoản dự kiến của nhóm (không phải tiền đã chi). Tiền chi thật: bấm tên khoản → bảng "Thanh toán".</p>`;
  $$('input.money', dlg).forEach(attachMoneyInput);
  $('form', dlg).addEventListener('submit', async (ev) => {
    ev.preventDefault(); const f = ev.target.elements, so = parseMoney(f.so.value);
    if (!f.nd.value.trim() || !(so > 0)) return showMsg($('#nhcp-msg'), 'Nhập nội dung và giá trị', 'err');
    try {
      await api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom: code, loai: 'ky', noi_dung: 'CP khác · ' + f.nd.value.trim(), so_tien: so, vat: Number(f.vat.value) || 0, hd_cdt_id: b || '', td_ps: k > 1 ? k : null, la_cp: true, ngay: new Date().toISOString().slice(0, 10) }) });
      dlg.close(); await loadCost(); openTpNhom(b, code);
    } catch (err) { showMsg($('#nhcp-msg'), err.message, 'err'); }
  });
  dlg.showModal(); setTimeout(() => $('[name=nd]', dlg)?.focus(), 60);
});
// V09.26.11.26: bỏ số "Dự trù nhanh" cũ của 1 khối (gián tiếp / tài chính) tại TĐ đang xem
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-ptbo]'); if (!b) return;
  const k = Number($('.dtcp-table')?.dataset.k) || 1, x = b.dataset.ptbo === 'B2' ? 'gt' : 'tc';
  if (!confirm(`Bỏ số dự trù nhanh ${x === 'gt' ? 'gián tiếp' : 'tài chính'} TĐ${k}? Sau đó nhập trực tiếp ở ô từng nhóm.`)) return;
  const body = { [`pt_${x}${k}`]: '', [`tien_${x}${k}`]: '', [`ct_${x}${k}`]: '' }; if (k === 1) body[x === 'gt' ? 'cach_gt' : 'cach_tc'] = '';
  try { await api(`/api/du-an/${revProjectId}/ty-le`, { method: 'PUT', body: JSON.stringify(body) }); await loadCost(); } catch (err) { alert(err.message); }
});
// V07.26.11.26: "HĐ ›" ở bảng DT-CP -> chi tiết gói / HĐ đầu vào của nhóm (1 HĐ CĐT: mở ngay; nhiều: chọn)
document.addEventListener('click', (e) => {
  const bt = e.target.closest('[data-dtcphd]'); if (!bt) return;
  const code = bt.dataset.dtcphd, bs = TPV?.bsCua ? TPV.bsCua(code) : [], ten = NHOM().find((x) => x.code === code)?.ten || code;
  if (!bs.length) return alert(`Nhóm "${ten}" chưa có gói / HĐ đầu vào.\nThêm ở ① Chi thật › Cách nhập: Gói hoặc HĐ đã có nhà cung cấp.`);
  const con = bt.dataset.con || '';
  if (bs.length === 1) return openTpNhom(bs[0], code, con);
  let dlg = $('#dtcp-hd-dlg');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'dtcp-hd-dlg'; dlg.className = 'tp-dlg dtcp-hd-dlg'; document.body.appendChild(dlg);
    dlg.addEventListener('click', (ev) => { const x = ev.target.closest('[data-hdb]'); if (ev.target.dataset.close !== undefined) return dlg.close(); if (x) { dlg.close(); openTpNhom(Number(x.dataset.hdb), x.dataset.code, x.dataset.con || ''); } }); }
  dlg.innerHTML = `<div class="tp-dlg-head"><div><div class="muted small">HĐ đầu vào · chọn HĐ chủ đầu tư</div><h3>${esc(ten)}</h3></div><button class="ghost-dark" data-close title="Đóng (Esc)">✕</button></div>
    <div class="dtcp-hd-list">${bs.map((b) => `<button type="button" class="sm" data-hdb="${b}" data-code="${code}" data-con="${con}">${b ? esc(hdCdtName(b)) : 'Chưa gắn HĐ CĐT'} ›</button>`).join('')}</div>`;
  dlg.showModal();
});
document.addEventListener('click', async (e) => {
  const luu = e.target.closest('[data-dtcpluu]'), td = e.target.closest('[data-td1]');
  if (luu) {
    const t = $('.dtcp-table'); if (!t) return; if (!dtcpTinh()) return showMsg($('#dtcp-msg'), 'Có ô gõ chưa đúng (ô đỏ) – sửa lại', 'err');
    const dt = Number(t.dataset.dt) || 0, k = Number(t.dataset.k) || 1, loai = k === 2 ? 'dc' : 'ky', ngay = new Date().toISOString().slice(0, 10); let n = 0;
    try {
      for (const tr of t.querySelectorAll('tr.dtcp-n[data-nhom]')) {
        const ip = tr.querySelector('.dtcp-in'); if (!ip) continue; const raw = ip.value.trim(); if (raw === (ip.dataset.goc || '')) continue;
        const r = magicSo(raw), so = r.trong ? 0 : r.pt !== undefined ? Math.round((r.pt / 100) * dt) : r.tien, nhom = tr.dataset.nhom, con = tr.dataset.con || '', id = Number(tr.dataset.id) || 0;
        const nN = NHOM().find((x) => x.code === nhom), ten = con ? nN?.sub.find((x) => x.code === con)?.ten || con : nN?.ten || nhom, vat = nN?.khong_vat ? 0 : 10;
        const nd = `${k === 2 ? 'DT-CP TĐ2 · điều chỉnh' : 'DT-CP'} · ${ten}`;
        if (!so && id) await api(`/api/du-tru/${id}`, { method: 'DELETE' });
        else if (so && id) await api(`/api/du-tru/${id}`, { method: 'PUT', body: JSON.stringify({ so_tien: so, noi_dung: nd, ngay, vat, ct_nhap: raw }) });
        else if (so) await api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom, nhom_con: con, loai, dtcp: true, ct_nhap: raw, noi_dung: nd, so_tien: so, vat, ngay }) });
        n++;
      }
      await loadCost(); showMsg($('#dtcp-msg'), n ? `Đã lưu ${n} dòng` : 'Không có gì thay đổi');
    } catch (err) { showMsg($('#dtcp-msg'), err.message, 'err'); }
    return;
  }
  if (td) {
    const viec = td.dataset.td1, k = Number(td.dataset.tdk) || 1, T = 'TĐ' + k, body = { viec };
    if (viec === 'trinh' && $('.dtcp-table [data-tb]') && Number(($('.dtcp-table').dataset.k)) === k && !/[1-9]/.test($('.dtcp-table [data-tb]').textContent)) return alert(`Chi phí ${T} đang = 0 – chưa trình được. Nhập chi phí (gói, HĐ, khoản hoặc ô nhập ở bảng) trước.`);
    if (viec === 'trinh' && !confirm(`Trình duyệt ${T}? Khi đã trình, số ${T} khoá lại chờ người duyệt.`)) return;
    if (viec === 'tra') { const ly = prompt(`Lý do trả lại ${T}:`); if (!ly) return; body.ly_do = ly; }
    if (viec === 'duyet' && !confirm(`Duyệt và KHOÁ ${T}?`)) return;
    if (viec === 'mo') { const pc = await askPasscode(`Mở khoá ${T} đã duyệt?`, `${T} sẽ về trạng thái đang lập (có ghi nhật ký).`, '🔓 Mở khoá'); if (pc === null) return; body.passcode = pc; }
    try { await api(k === 1 ? `/api/du-an/${revProjectId}/td1` : `/api/du-an/${revProjectId}/td/${k}`, { method: 'POST', body: JSON.stringify(body) }); await loadCost(); }
    catch (err) { alert(err.message); }
  }
});
// ===== V01.26: ③ Kiểm tra khi ghi chi thật: ngày tương lai (chặn) · trùng chứng từ (hỏi) · vượt dự trù gói / khoản (báo, vẫn lưu) =====
const homNayVN = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const normCt = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
function canhBaoChi(b, id) {
  const out = { chan: [], hoi: [], bao: [] };
  if (b.ngay && b.ngay > homNayVN()) out.chan.push(`<b>Ngày chứng từ ở tương lai</b> (${isoToDmy(b.ngay)} &gt; hôm nay ${isoToDmy(homNayVN())}). Sửa lại ngày trước khi lưu.`);
  if (normCt(b.so_ct) && b.gia_tri) {
    const tr = (costData?.items || []).find((r) => r.id !== Number(id) && normCt(r.so_ct) === normCt(b.so_ct) && normCt(r.doi_tac) === normCt(b.doi_tac) && Math.abs((Number(r.gia_tri) || 0) - b.gia_tri) < 1);
    if (tr) out.hoi.push(`<b>Có thể trùng chứng từ:</b> đã ghi <b>${esc(tr.so_ct)} · ${esc(tr.doi_tac || '—')} · ${money(tr.gia_tri)}</b>${tr.ngay ? ` ngày ${isoToDmy(tr.ngay)}` : ''} (“${esc(tr.noi_dung || '')}”).`);
  }
  // V03.28.11.26: gián tiếp / tài chính đã có khoản / dự trù mà không chọn khoản -> số cộng THÊM (dễ trùng với dự trù)
  if (!b.goi_id && b.gia_tri && (NHOM().find((n) => n.code === b.nhom)?.khoi || 'B1') !== 'B1' && (costData?.du_tru || []).some((r) => r.loai === 'ky' && r.nhom === b.nhom && (!b.nhom_con || dtcpConOf(r) === b.nhom_con)))
    out.bao.push('<b>Chưa chọn "Thuộc gói / khoản":</b> số này được <b>cộng thêm</b> vào chi phí nhóm, không trừ vào dự trù / khoản đã có. Nếu là tiền trả cho 1 khoản (VD lương tháng 11) thì chọn khoản đó.');
  if (b.goi_id && b.gia_tri) {
    const g = (costData?.du_tru || []).find((r) => r.id === b.goi_id);
    if (g) {
      const dtru = (Number(g.so_tien) || 0) + (costData.du_tru || []).filter((y) => y.loai === 'dc' && y.goi_ref === g.id).reduce((a, y) => a + (Number(y.so_tien) || 0), 0);
      const cu = id ? Number((costData.items || []).find((r) => r.id === Number(id) && r.goi_id === g.id)?.gia_tri) || 0 : 0;
      const daChi = leGoi(g.id, 'gia_tri') - cu, tong = daChi + b.gia_tri;
      if (tong > dtru) out.bao.push(`<b>Vượt dự trù "${esc(g.noi_dung || 'gói')}":</b> dự trù ${money(dtru)} · đã chi ${money(daChi)} · dòng này ${money(b.gia_tri)} → tổng <b>${money(tong)}, vượt ${money(tong - dtru)}</b>${dtru ? ` (${(((tong - dtru) / dtru) * 100).toFixed(0)}%)` : ''}. Vẫn lưu được; TĐ2 tự lấy số chi thật.`);
      else if (dtru) out.ok = `Sau khi lưu: "${esc(g.noi_dung || 'gói')}" đã chi ${money(tong)} / dự trù ${money(dtru)} · còn ${money(dtru - tong)}.`;
    }
  }
  return out;
}
function cfBody() { // dữ liệu đang gõ ở form chi thật (không phải HĐ / gói)
  const e = cForm?.elements; if (!e || costTpMode() || costGoiMode()) return null;
  const ngay = dmyToIso(e.ngay.value);
  return { ngay: ngay || null, so_ct: e.so_ct?.value || '', doi_tac: e.doi_tac?.value || '', gia_tri: parseMoney(e.gia_tri.value) || 0, nhom: e.nhom?.value || '', nhom_con: e.nhom_con?.value || '', // V03.28.11.26: cho cảnh báo chưa chọn khoản
    goi_id: $('#c-legoi-wrap')?.hidden ? null : Number(e.le_goi?.value) || null };
}
function veCanhBao() {
  if (!cForm) return; let el = $('#c-canh-bao');
  if (!el) { el = document.createElement('div'); el.id = 'c-canh-bao'; el.className = 'c-canh-bao'; cForm.after(el); }
  const b = cfBody(); if (!b || cForm.hidden) { el.innerHTML = ''; return; }
  const c = canhBaoChi(b, cForm.elements.id.value);
  el.innerHTML = c.chan.map((t) => `<div class="cb cb-do">⛔ <div>${t}</div></div>`).join('') + c.hoi.map((t) => `<div class="cb cb-do">⛔ <div>${t} Bấm Lưu sẽ hỏi lại.</div></div>`).join('')
    + c.bao.map((t) => `<div class="cb cb-vang">⚠ <div>${t}</div></div>`).join('') + (c.ok && !c.bao.length ? `<div class="cb cb-xanh">✓ <div>${c.ok}</div></div>` : '');
}
if (cForm) { cForm.addEventListener('input', () => veCanhBao()); cForm.addEventListener('change', () => setTimeout(veCanhBao, 0)); }
// V14.27.11.26: chọn "Thuộc gói / khoản" -> Nội dung tự lấy theo tên khoản (VD Lương tháng 12); người dùng đã gõ nội dung riêng thì giữ nguyên
function chiTheoKhoan() {
  const sel = cForm?.elements.le_goi, nd = cForm?.elements.noi_dung; if (!sel || !nd) return;
  const r = (costData?.du_tru || []).find((x) => x.id === Number(sel.value)), ten = r ? String(r.noi_dung || '').replace(/^DT-CP · /, '') : '';
  if (!ten || (nd.value.trim() && nd.value !== nd.dataset.tuDong)) return;
  nd.value = ten; nd.dataset.tuDong = ten; nd.dispatchEvent(new Event('input', { bubbles: true }));
}
cForm?.addEventListener('change', (e) => { if (e.target.name === 'le_goi') chiTheoKhoan(); });
// V16.17: đọc ô dự trù "thông minh": số (150tr, 1,2 tỷ, 150.000.000), % (7%) hoặc công thức (150tr+155tr, 1900tr*7%, (100+50)*2)
//  -> { pt } (phần trăm × doanh thu) · { tien } (số tiền) · { trong } · { loi }. Không dùng eval (an toàn).
const k1Of = (name) => /1$/.test(name); // ô TĐ1
function magicSo(raw) {
  let t = String(raw ?? '').trim().replace(/^=/, '').toLowerCase().replace(/\s+/g, '');
  if (!t) return { trong: true };
  const pure = t.match(/^(\d+(?:[.,]\d+)?)%$/); if (pure) { const v = Number(pure[1].replace(',', '.')); return v <= 100 ? { pt: v } : { loi: 'Tỷ lệ phải từ 0 đến 100%' }; }
  t = t.replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1').replace(/,/g, '.');
  t = t.replace(/(tỷ|tỉ|ty)/g, '*1e9').replace(/(triệu|trieu|tr)/g, '*1e6').replace(/(nghìn|ngàn|ngan|k)/g, '*1e3').replace(/[×x]/g, '*').replace(/[÷:]/g, '/');
  t = t.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');
  const tok = t.match(/\d+(?:\.\d+)?(?:e\d+)?|[-+*/()]/g);
  if (!tok || tok.join('') !== t) return { loi: 'Không hiểu ô này – gõ số, % hoặc công thức (+ − × ÷)' };
  let i = 0;
  const so = () => { const x = tok[i]; if (x === '(') { i++; const v = cong(); if (tok[i++] !== ')') throw 0; return v; } if (x === '-') { i++; return -so(); } if (x === '+') { i++; return so(); } if (x === undefined || !/^\d/.test(x)) throw 0; i++; return Number(x); };
  const nhan = () => { let v = so(); while (tok[i] === '*' || tok[i] === '/') { const o = tok[i++], w = so(); v = o === '*' ? v * w : v / w; } return v; };
  const cong = () => { let v = nhan(); while (tok[i] === '+' || tok[i] === '-') { const o = tok[i++], w = nhan(); v = o === '+' ? v + w : v - w; } return v; };
  let v; try { v = cong(); if (i !== tok.length) throw 0; } catch { return { loi: 'Công thức chưa đúng' }; }
  if (!Number.isFinite(v) || v < 0) return { loi: 'Kết quả phải là số ≥ 0' };
  if (/^\d+(\.\d+)?$/.test(t) && v <= 100) return { pt: v }; // chỉ gõ số nhỏ (≤ 100) = phần trăm
  return { tien: Math.round(v) };
}
document.addEventListener('input', (e) => { // xem trước kết quả khi đang gõ
  const ip = e.target.closest('#pt-form .pt-in'); if (!ip) return;
  const r = magicSo(ip.value), dt = Number(ip.form.dataset.dt) || 0, out = ip.form.querySelector(`[data-pv="${ip.name}"]`); if (!out) return;
  out.innerHTML = r.trong ? '<i class="muted">trống → theo khoản / chi phí đã ghi</i>' : r.loi ? `<span class="neg">${esc(r.loi)}</span>` : r.pt !== undefined ? `= <b>${dvT(Math.round((r.pt / 100) * dt))}</b> <small>${String(r.pt).replace('.', ',')}% doanh thu</small>` : `= <b>${dvT(r.tien)}</b>`;
});
document.addEventListener('click', async (e) => { // chọn cách tính khối: theo khoản / số nhập
  const b = e.target.closest('#c-pt [data-ptcach]'); if (!b) return;
  try { await api(`/api/du-an/${revProjectId}/ty-le`, { method: 'PUT', body: JSON.stringify({ [b.dataset.ptcach === 'B2' ? 'cach_gt' : 'cach_tc']: b.dataset.v }) }); await loadCost(); }
  catch (err) { alert(err.message); }
});
 // { id, kind: 'dc' | 'chot' } – dòng đang mở ô nhập
const PK_GOI_Y = { gt_luong: ['Lương ban chỉ huy', 'Thưởng', 'BHXH, BHYT'], gt_tien_ich: ['Lán trại, tiện ích', 'Điện nước thi công', 'Văn phòng phẩm'], gt_ngoai_giao: ['Tiếp khách', 'Ngoại giao'],
  tc_chi_phi: ['Phí bảo lãnh', 'Phí ngân hàng'], tc_tra_no: ['Lãi vay'], tc_phat: ['Phạt chậm tiến độ'] };
function ptKhoan() {
  const kh = (code) => NHOM().find((n) => n.code === code)?.khoi;
  const ds = (costData.du_tru || []).filter((r) => ['B2', 'B3'].includes(kh(r.nhom)));
  const ky = ds.filter((r) => r.loai === 'ky');
  return ky.map((r) => {
    const dcs = ds.filter((x) => x.loai === 'dc' && x.goi_ref === r.id), dc = dcs.reduce((a, x) => a + (Number(x.so_tien) || 0), 0);
    const le = leGoi(r.id, 'gia_tri'), g = Number(r.so_tien) || 0, dong = r.tinh_trang === 'dong';
    const chot = r.gt_chot === null || r.gt_chot === undefined ? null : Number(r.gt_chot);
    const lk = (kk) => leGoi(r.id, 'gia_tri', kk); // V21.27.11.26: đã chi tới TĐ kk
    const t = [dtrRem(r, 1, 'gt') + lk(1), dong ? lk(2) : lk(2) + dtrRem(r, 2, 'gt'), chot ?? lk(3) + dtrRem(r, 3, 'gt')]; // V10.27.11.26: chưa chốt TĐ3 = TĐ2 · V07.27.11.26: dự trù chung = phần còn lại sau khoản chi tiết
    return { r, khoi: kh(r.nhom), dcs, dc, le, dong, chot, t, khoa: ds.some((x) => x.loai === 'qt' && x.nhom === r.nhom) };
  });
}
function ptHtml(k) {
  const el = $('#c-pt'); if (!el) return;
  const d = costData?.du_an; if (!d || costAll) { el.hidden = true; return; }
  el.hidden = false;
  const num = (x) => (x === null || x === undefined ? '' : String(x).replace('.', ','));
  const dt = Number(costData.dt_td_gt?.[k - 1]) || 0, pt = costData.pt_td || {}, edit = can('hd');
  const KS = ptKhoan(), coKhoan = (kh) => KS.some((x) => x.khoi === kh) || (costData.du_tru || []).some((r) => NHOM().find((n) => n.code === r.nhom)?.khoi === kh);
  const thuc = (kh) => (costData.items || []).filter((r) => NHOM().find((n) => n.code === r.nhom)?.khoi === kh && !NHOM().find((n) => n.code === r.nhom)?.sub.find((sc) => sc.code === r.nhom_con)?.khong_tinh_cp).reduce((a, r) => a + (Number(r.gia_tri) || 0), 0);
  // ---- (2) % doanh thu ----
  let phan1;
  if (k === 3) phan1 = `<div class="pt-head"><b>TĐ3 – Quyết toán</b><small>Gián tiếp, tài chính = <b>thực chi</b> (khoản đã chốt số lấy số chốt) · thực chi gián tiếp ${dvT(thuc('B2'))} · tài chính ${dvT(thuc('B3'))}</small></div>`;
  else {
    const f = (key) => d[key] ?? null;
    // V16.17: ô thông minh – gõ số (150tr, 1,2 tỷ, 150.000.000), % (7%) hoặc công thức (150tr+155tr, 1900tr*7%); khối có khoản: chọn Theo khoản / Số nhập
    const tk = (key) => 'tien_' + key.slice(3), ck = (key) => 'ct_' + key.slice(3);
    const hien0 = (key) => f(ck(key)) ?? (f(tk(key)) !== null ? money(f(tk(key))) : f(key) !== null ? num(f(key)) + '%' : '');
    const hien = (key) => (theoKhoan(key.includes('gt') ? 'B2' : 'B3') ? '' : hien0(key)); // đang theo khoản: ô để trống
    const gt = k === 1 ? 'pt_gt1' : 'pt_gt2', tc = k === 1 ? 'pt_tc1' : 'pt_tc2';
    const ph = (k1) => (k === 2 && hien(k1) ? `theo TĐ1: ${hien(k1)}` : '');
    const theoKhoan = (kh) => coKhoan(kh) && d[kh === 'B2' ? 'cach_gt' : 'cach_tc'] !== 'nhap';
    const box = (cls, ten, key, k1, kh) => {
      const tkh = theoKhoan(kh), cpK = costData.cp_khoi?.[kh]?.[k - 1], nv = pt[kh]?.nhap?.[k - 1];
      return `<div class="pt-box ${cls}"><span class="pt-ten">${ten}</span><span class="pt-ip"><input class="pt-in" name="${key}" data-kh="${kh}" data-goc="${esc(hien(key))}" value="${esc(hien(key))}" placeholder="${esc(ph(k1))}" ${edit ? '' : 'disabled'} aria-label="${ten}" autocomplete="off"></span>
        <span class="pt-val" data-pv="${key}">${tkh ? `= <b>${dvT(cpK ?? 0)}</b> <small>theo khoản</small>` : nv !== null && nv !== undefined ? `= <b>${dvT(nv)}</b>` : '<i class="muted">chưa nhập</i>'}</span></div>`; };
    phan1 = `<form id="pt-form" class="pt-form" data-dt="${dt}">
    <div class="pt-head"><b>Dự trù gián tiếp, tài chính · TĐ${k}</b><small>Doanh thu TĐ${k} (trước VAT): <b>${dvT(dt)}</b></small></div>
    ${box('pt-b2', 'Chi phí gián tiếp', gt, 'pt_gt1', 'B2')}${box('pt-b3', 'Chi phí tài chính', tc, 'pt_tc1', 'B3')}
    ${edit ? '<button type="submit" class="primary pt-save">Lưu</button>' : ''}<span class="msg" id="pt-msg"></span>
    <small class="pt-note">Gõ số (150tr, 1,2 tỷ), % (7% = × doanh thu) hoặc công thức (150tr+155tr) · ô có số → dùng số này; để trống → cộng theo khoản bên dưới${k === 2 ? ' (TĐ2 trống = theo TĐ1)' : ''} · TĐ3 = thực chi</small></form>`;
  }
  // ---- (1) khoản chi tiết ----
  const nhB = NHOM().filter((n) => ['B2', 'B3'].includes(n.khoi));
  const TEN_K = { B2: 'Chi phí gián tiếp', B3: 'Chi phí tài chính' };
  const c = (i) => (i + 1 === k ? 'num td-col-on' : 'num');
  const row = (x) => {
    const r = x.r, nTen = NHOM().find((n) => n.code === r.nhom)?.ten || r.nhom, con = x.t[k - 1] - x.le;
    const chip = x.dong ? ' <span class="st st-tam-dung">Đã đóng</span>' : x.chot !== null ? ' <span class="st st-hoan-thanh" title="TĐ3 lấy số chốt">Đã chốt</span>' : '';
    const tip2 = x.dcs.length ? ` title="${esc(x.dcs.map((y) => `${y.ngay ? isoToDmy(y.ngay) + ' ' : ''}${y.noi_dung || 'Điều chỉnh'}: ${Number(y.so_tien) > 0 ? '+' : ''}${dvT(Number(y.so_tien))}`).join('\n'))}"` : '';
    let act = '';
    if (edit && !x.khoa) act = k === 1 ? `<button type="button" class="sm" data-pk="sua" data-id="${r.id}">Sửa</button>`
      : k === 2 ? (x.dong ? `<button type="button" class="sm" data-pk="mo" data-id="${r.id}">Mở lại</button>` : `<button type="button" class="sm" data-pk="dc" data-id="${r.id}">± Điều chỉnh</button><button type="button" class="sm" data-pk="dong" data-id="${r.id}" title="Không dùng nữa: TĐ2 = đã chi">Đóng khoản</button>`)
        : `<button type="button" class="sm" data-pk="chot" data-id="${r.id}">${x.chot !== null ? 'Sửa chốt' : 'Chốt số'}</button>${x.chot !== null ? `<button type="button" class="sm" data-pk="bochot" data-id="${r.id}">Bỏ chốt</button>` : ''}`;
    let o = `<tr><td><b>${esc(r.noi_dung || 'Khoản')}</b>${chip}<div class="muted small">${esc(nTen)}</div></td>
      <td class="${c(0)}">${dvT(x.t[0])}</td><td class="${c(1)}"${tip2}>${dvT(x.t[1])}${x.dcs.length ? ` <small class="muted">(${x.dcs.length} đợt)</small>` : ''}</td><td class="${c(2)}">${dvT(x.t[2])}</td>
      <td class="num">${dvT(x.le)}</td><td class="num ${con < 0 ? 'neg' : ''}">${Math.abs(con) < 1 ? '–' : dvT(con)}</td><td class="row-actions no-print">${act}</td></tr>`;
    if (ptEdit && ptEdit.id === r.id) o += `<tr class="pk-edit"><td colspan="7"><form class="pk-form" data-id="${r.id}" data-kind="${ptEdit.kind}">
      ${ptEdit.kind === 'dc' ? `<label>Tăng (+) / giảm (−) <input name="so_tien" class="money num" placeholder="VD: 15.000.000 hoặc -5.000.000" required></label><label>Nội dung <input name="noi_dung" maxlength="300" placeholder="VD: Theo bảng lương thật"></label>`
        : `<label>Số chốt TĐ3 (trước VAT) <input name="so_tien" class="money num" value="${x.chot !== null ? money(x.chot) : ''}" placeholder="VD: thưởng chốt thực tế" required></label><small class="muted">Đã chi ${dvT(x.le)} – phần còn lại là phải trả</small>`}
      <button type="submit" class="primary sm">Lưu</button><button type="button" class="sm" data-pk="bo">Bỏ</button><span class="msg" id="pk-msg"></span></form></td></tr>`;
    return o;
  };
  // chi đã ghi của khối nhưng không gắn khoản nào -> tính ở cả 3 TĐ (để cộng khối = thẻ phía trên)
  const kyIds = new Set(KS.map((x) => x.r.id));
  const ngoai = (kh, i = 2) => (costData.items || []).filter((r) => { const n = NHOM().find((x) => x.code === r.nhom); return n?.khoi === kh && !n.sub.find((sc) => sc.code === r.nhom_con)?.khong_tinh_cp && !kyIds.has(r.goi_id) && (Number(r.td_ps) || 1) <= i + 1; }).reduce((a, r) => a + (Number(r.gia_tri) || 0), 0);
  // V15.17: khối có nhập % / số tiền dự trù -> TĐ1, TĐ2 của khối lấy số này (thẻ, báo cáo); dòng này cho thấy chênh với cộng các khoản
  const ptRow = (kh, s) => { const g = pt[kh]?.bo_qua ? null : pt[kh]?.gt; if (!g) return '';
    const ch = (i) => (i < 2 ? g[i] - s(i) : 0), o = (i) => `<td class="${c(i)}">${i < 2 ? dvT(g[i]) : '<span class="muted">= thực chi</span>'}</td>`;
    return `<tr class="pk-dung"><td><b>Dự trù đang dùng (% / số nhập)</b><div class="muted small">TĐ1, TĐ2 của khối lấy dòng này · chênh so với cộng khoản: TĐ1 ${dvT(ch(0))} · TĐ2 ${dvT(ch(1))}</div></td>${o(0)}${o(1)}${o(2)}<td></td><td></td><td></td></tr>`; };
  const tong = (kh) => { const ks = KS.filter((x) => x.khoi === kh); if (!ks.length) return '';
    const ng = ngoai(kh), s = (i) => ks.reduce((a, x) => a + x.t[i], 0) + ngoai(kh, i), le = ks.reduce((a, x) => a + x.le, 0) + ng;
    const ngR = Math.abs(ng) >= 1 ? `<tr class="pk-ngoai"><td><i>Chi chưa gắn khoản</i><div class="muted small">chi phí đã ghi của khối, không chọn khoản – tính ở cả 3 TĐ</div></td><td class="${c(0)}">${dvT(ng)}</td><td class="${c(1)}">${dvT(ng)}</td><td class="${c(2)}">${dvT(ng)}</td><td class="num">${dvT(ng)}</td><td class="num">–</td><td></td></tr>` : '';
    return `<tr class="pk-khoi pk-${kh}"><td colspan="7"><b>${TEN_K[kh]}</b></td></tr>${ks.map(row).join('')}${ngR}
      <tr class="pk-tong"><td>Cộng ${TEN_K[kh].toLowerCase()}</td><td class="${c(0)}">${dvT(s(0))}</td><td class="${c(1)}">${dvT(s(1))}</td><td class="${c(2)}">${dvT(s(2))}</td><td class="num">${dvT(le)}</td><td class="num">${dvT(s(k - 1) - le)}</td><td></td></tr>${ptRow(kh, s)}`; };
  // V19.17: TĐ1 thêm khoản dự trù; TĐ2 thêm khoản PHÁT SINH (VD: lương các tháng tiếp theo) – TĐ1 = 0, TĐ2 = số nhập
  const them = edit && k < 3 ? `<form class="pk-add" id="pk-add" data-td="${k}"><b>+ Thêm khoản${k === 2 ? ' phát sinh TĐ2' : ''}</b>
      <select name="nhom" aria-label="Nhóm">${nhB.map((n) => `<option value="${n.code}">${n.khoi === 'B2' ? 'Gián tiếp' : 'Tài chính'} · ${esc(n.ten)}</option>`).join('')}</select>
      <input name="noi_dung" list="pk-goi-y" maxlength="300" placeholder="${k === 2 ? 'Tên khoản (VD: Lương tháng 11)' : 'Tên khoản (VD: Lương tháng 10)'}" required><datalist id="pk-goi-y"></datalist>
      <input name="so_tien" class="money num" placeholder="${k === 2 ? 'Số tiền TĐ2 (trước VAT)' : 'Dự trù TĐ1 (trước VAT)'}" required>
      <button type="submit" class="primary sm">Thêm</button><span class="msg" id="pk-add-msg"></span></form>` : '';
  const bang = KS.length ? `<div class="table-wrap"><table class="pk-table"><thead><tr><th>Khoản</th><th class="${c(0)}">TĐ1 dự trù</th><th class="${c(1)}">TĐ2 điều chỉnh</th><th class="${c(2)}">TĐ3 quyết toán</th><th class="num">Đã chi</th><th class="num">Còn</th><th class="no-print"></th></tr></thead>
    <tbody>${tong('B2')}${tong('B3')}</tbody></table></div>` : '';
  const huongDan = `<small class="pt-note">Ghi tiền chi thật (trả lương, lãi…) ở form chi phí, chọn <b>Gắn vào gói</b> = khoản → vào cột Đã chi. TĐ2 khoản chưa có số giữ dự trù; TĐ3 = số chốt, chưa chốt thì = TĐ2.</small>`;
  // V05.17: nút mở / thu gọn bảng khoản (mặc định gọn, nhớ theo máy); đang nhập điều chỉnh / chốt thì luôn mở
  const mo = false;
  const tomTat = KS.length ? ['B2', 'B3'].map((kh) => { const ks = KS.filter((x) => x.khoi === kh); return ks.length ? `${kh === 'B2' ? 'Gián tiếp' : 'Tài chính'} <b>${dvT(k < 3 && pt[kh]?.gt && !pt[kh]?.bo_qua ? pt[kh].gt[k - 1] : ks.reduce((a, x) => a + x.t[k - 1], 0) + ngoai(kh))}</b> (${ks.length} khoản${k < 3 && pt[kh]?.gt && !pt[kh]?.bo_qua ? ', đang theo số nhập' : ''})` : ''; }).filter(Boolean).join(' · ') : '<span class="muted">chưa có khoản</span>';
  // V18.17: bảng khoản chuyển vào bảng "Nhóm chi phí" (khối II, III); khung này nằm trong "Thêm chi phí": ô dự trù + thêm khoản
  // ---- V20.17: 1 khung "Nhập chi phí" – ① Chi thật (form gốc) · ② Dự trù / khoản (theo TĐ) · ③ Dự trù nhanh % / số ----
  void them; void huongDan; void bang; void tong; void mo;
  const nhOpt = nhB.map((n) => `<option value="${n.code}">${n.khoi === 'B2' ? 'Gián tiếp' : 'Tài chính'} · ${esc(n.ten)}</option>`).join('');
  const khOpt = (moi) => `<option value="">— Chọn khoản —</option>${moi ? `<option value="moi">＋ Khoản mới (phát sinh TĐ${k})</option>` : ''}` + ['B2', 'B3'].map((kh) => { const ks = KS.filter((x) => x.khoi === kh); return ks.length ? `<optgroup label="${kh === 'B2' ? 'Chi phí gián tiếp' : 'Chi phí tài chính'}">${ks.map((x) => `<option value="${x.r.id}" ${pk2Sel === x.r.id ? 'selected' : ''}>${esc(x.r.noi_dung || 'Khoản')} · ${esc(NHOM().find((n) => n.code === x.r.nhom)?.ten || '')} · ${dvT(x.t[k - 1], 'trieu')}${x.dong ? ' (đã đóng)' : x.chot !== null ? ' (đã chốt)' : ''}</option>`).join('')}</optgroup>` : ''; }).join('');
  const lab = (t, inner, cls = '') => `<label class="${cls}">${t}${inner}</label>`;
  let panel2;
  const conLab = (cls = '') => lab('Hạng mục', '<select name="nhom_con"></select>', 'pk-con ' + cls); // V05.27.11.26: lương / thưởng tách hạng mục
  if (k === 1) panel2 = dtcpHtml(); // V03.28.11.26: thêm khoản chi tiết chỉ ở hộp Chi tiết › (bỏ form trùng)
  else if (k === 2) panel2 = `${dtcpHtml(2)}<details class="pk-them"><summary>± Điều chỉnh / đóng từng khoản (gián tiếp, tài chính)</summary><form id="pk-f" class="grid-form pk-f" data-k="2">
      ${lab('Khoản *', `<select name="khoan">${khOpt(false)}</select>`)}
      ${lab('Việc *', '<select name="viec"><option value="dc">± Điều chỉnh số</option><option value="dong">Đóng khoản (không dùng nữa: TĐ2 = đã chi)</option><option value="mo">Mở lại khoản đã đóng</option></select>', 'pk-cu')}
      ${lab('Nhóm chi phí *', `<select name="nhom">${nhOpt}</select>`, 'pk-moi')}${conLab('pk-moi')}${lab('Tên khoản *', '<input name="ten" list="pk-goi-y" maxlength="300" placeholder="VD: Lương tháng 11"><datalist id="pk-goi-y"></datalist>', 'pk-moi')}
      ${lab('Số tiền TĐ2 (trước VAT) *', '<input name="so_tien" class="money num" placeholder="nhập số cuối">', 'pk-so')}<span class="pk-lech muted small" data-pklech></span>${lab('Nội dung', '<input name="noi_dung" maxlength="300" placeholder="VD: Theo bảng lương thật">', 'pk-nd')}
      <div class="actions"><button type="submit" class="primary">Lưu</button><span class="msg" id="pk-f-msg"></span></div></form></details>`;
  else panel2 = `${dtcpHtml(3)}<details class="pk-them"><summary>Chốt số TĐ3 từng khoản (gián tiếp, tài chính)</summary><form id="pk-f" class="grid-form pk-f" data-k="3">
      ${lab('Khoản *', `<select name="khoan">${khOpt(false)}</select>`)}${lab('Nhóm chi phí *', `<select name="nhom">${nhOpt}</select>`, 'pk-moi')}${conLab('pk-moi')}${lab('Tên khoản *', '<input name="ten" list="pk-goi-y" maxlength="300" placeholder="VD: Lương tháng 12"><datalist id="pk-goi-y"></datalist>', 'pk-moi')}${lab('Số chốt TĐ3 (trước VAT)', '<input name="so_tien" class="money num" placeholder="để trống = theo đã chi">')}
      <div class="actions"><button type="submit" class="primary">Lưu chốt số</button><span class="msg" id="pk-f-msg"></span></div></form></details>`;
  const HINT = { 1: 'Ghi tiền đã chi thật (trả thầu phụ, mua vật tư, trả lương, lãi…). Chọn "Thuộc gói / khoản" để trừ vào dự trù.',
    2: k === 1 ? 'Bảng DT-CP TĐ1 theo khung chuẩn: mỗi nhóm = phần tự động (gói, HĐ, khoản, chi đã ghi) + ô nhập (số / % doanh thu / công thức). Xong bấm "Trình duyệt TĐ1".' : k === 2 ? 'Bảng DT-CP TĐ2 tự cộng từ chi tiết: điều chỉnh HĐ / gói ở HĐ › (khối I), khoản gián tiếp / tài chính ở Chi tiết ›. Gói còn mở giữ phần chưa ký HĐ; ký đủ thì bấm "Đóng gói" (HĐ ›). Xong bấm "Trình duyệt TĐ2".' : 'Bảng DT-CP TĐ3 (quyết toán) tự động – so với TĐ2. Chốt số từng khoản ở mục bên dưới. Kiểm tra xong bấm "Trình duyệt TĐ3" (TĐ2 phải đã duyệt).',
    3: 'Nhập nhanh tổng gián tiếp / tài chính: số (150tr), % (7% × doanh thu) hoặc công thức. Để trống = cộng theo các khoản.' };
  const seg = edit ? `<div class="cf-seg"><span class="cf-tab on">Bảng DT-CP TĐ${k}</span>${hintI(HINT[cfMode])}${k < 3 ? '<button type="button" class="primary sm cf-open" data-cfopen title="Thêm chi phí: gói dự trù (TĐ1), HĐ đầu vào, mua lẻ / khoản đã chi (vật tư lẻ, lương, lãi vay…). Trả tiền theo HĐ thì vào HĐ ›">＋ Thêm chi phí</button>' : ''}<span class="cf-td">Đang nhập cho <b>TĐ${k}</b></span></div>` : '';
  const card = cfAnchor()?.closest('.card');
  if (card && el.parentElement !== card) card.insertBefore(el, cfAnchor());
  if (cForm) cForm.hidden = edit && !cfDlgMo(); // V09.26.11.26: phần ghi khoản đã chi nằm trong hộp nhỏ
  void phan1; el.innerHTML = seg + (edit ? panel2 : '');
  { const tt = $('#c-form-title'); if (tt && edit) tt.hidden = true; }
  $$('input.money', el).forEach(attachMoneyInput);
  if ($('.dtcp-table', el)) dtcpTinh();
  { const tc = $('#tp-tbody')?.closest('.card'); if (tc) tc.hidden = Boolean($('.dtcp-table', el)); } // V07.26.11.26: gộp vào bảng DT-CP
  setTimeout(veCanhBao, 0);
  const pf = $('#pk-f', el);
  if (pf) {
    const goiY = () => { const dl = $('#pk-goi-y', pf); if (dl) dl.innerHTML = (PK_GOI_Y[pf.elements.nhom?.value] || []).map((t) => `<option value="${esc(t)}">`).join(''); };
    const hien = () => { if (pf.dataset.k === '3') { const moi = pf.elements.khoan.value === 'moi'; $$('.pk-moi', pf).forEach((x) => (x.hidden = !moi)); return; }
      if (pf.dataset.k !== '2') return; const moi = pf.elements.khoan.value === 'moi', cu = /^\d+$/.test(pf.elements.khoan.value), viec = pf.elements.viec.value;
      $$('.pk-moi', pf).forEach((x) => (x.hidden = !moi)); $$('.pk-cu', pf).forEach((x) => (x.hidden = !cu)); $$('.pk-so', pf).forEach((x) => (x.hidden = !(moi || (cu && viec === 'dc')))); $$('.pk-nd', pf).forEach((x) => (x.hidden = !(cu && viec === 'dc'))); };
    const lech = () => { const o = $('[data-pklech]', pf); if (!o) return; const id = Number(pf.elements.khoan?.value) || 0, r = (costData.du_tru || []).find((y) => y.id === id);
      if (!r) { o.textContent = ''; return; }
      const ht = (Number(r.so_tien) || 0) + (costData.du_tru || []).filter((y) => y.loai === 'dc' && y.goi_ref === id).reduce((a, y) => a + (Number(y.so_tien) || 0), 0), v = pf.elements.so_tien.value.trim(), d0 = v === '' ? null : parseMoney(v) - ht;
      if (!pf.elements.so_tien.value && document.activeElement !== pf.elements.so_tien) pf.elements.so_tien.placeholder = `hiện tại ${money(ht)}`;
      o.textContent = `Hiện tại ${money(ht)}${d0 ? ` → chênh ${d0 > 0 ? '+' : '−'}${money(Math.abs(d0))}` : ''}`; };
    // V04.27.11.26: lương phát sinh liên tục – gợi ý tên "… tháng N+1" theo khoản cùng nhóm đã có (vẫn sửa được)
    const tenTiep = () => { const E = pf.elements, o = E.ten || (pf.dataset.k === '1' ? E.noi_dung : null); if (!o || (o.value && o.dataset.auto !== '1')) return;
      if (E.khoan && E.khoan.value !== 'moi') return;
      const ds = (costData.du_tru || []).filter((r) => r.loai === 'ky' && r.nhom === E.nhom?.value).map((r) => String(r.noi_dung || ''));
      let goc = '', max = 0; for (const t of ds) { const m = t.match(/^(.*?th[áa]ng)\s*(\d{1,2})\b/i); if (m && Number(m[2]) >= max) { max = Number(m[2]); goc = m[1]; } }
      if (!max) { if (o.dataset.auto === '1') { o.value = ''; delete o.dataset.auto; } return; }
      o.value = `${goc} ${max % 12 + 1}`; o.dataset.auto = '1'; };
    pf.addEventListener('input', (ev) => { if (ev.target.name === 'ten' || ev.target.name === 'noi_dung') delete ev.target.dataset.auto; });
    // ô Hạng mục: chỉ hiện ở nhóm có tách (lương / thưởng); tự chọn theo tên gõ (thưởng tết / lễ, thưởng đợt…)
    const hangMuc = (theoTen) => { const E = pf.elements, sl = E.nhom_con; if (!sl) return; const cons = DTCP_TACH[E.nhom?.value], wrap = sl.closest('.pk-con');
      if (!cons) { wrap.style.display = 'none'; sl.value = ''; return; } wrap.style.display = '';
      const nN = NHOM().find((x) => x.code === E.nhom.value), cu = sl.value;
      if (sl.dataset.nhom !== E.nhom.value) { sl.innerHTML = cons.map((c) => `<option value="${c}">${esc(nN?.sub.find((x) => x.code === c)?.ten || c)}</option>`).join(''); sl.dataset.nhom = E.nhom.value; }
      const ten = (E.ten?.value || E.noi_dung?.value || '').trim();
      sl.value = theoTen && ten && DTCP_DOAN[E.nhom.value] ? DTCP_DOAN[E.nhom.value](ten) : cons.includes(cu) ? cu : cons[0]; };
    pf.addEventListener('input', (ev) => { if (ev.target.name === 'ten' || ev.target.name === 'noi_dung') hangMuc(true); });
    pf.addEventListener('change', (ev) => { goiY(); hien(); lech(); tenTiep(); hangMuc(ev.target.name !== 'nhom_con'); }); pf.addEventListener('input', lech); goiY(); hien(); lech(); tenTiep(); hangMuc(true);
  }
}
let cfMode = '2', pk2Sel = null; // V09.26.11.26: luôn hiện bảng DT-CP; ghi khoản đã chi trong hộp nhỏ
// Hộp "Thêm chi phí" (trước: "Chi tiền", "Ghi khoản đã chi"): chuyển form chi phí vào hộp khi mở, trả về chỗ cũ khi đóng (giữ nguyên xử lý của form)
let cfMoc = null;
const cfAnchor = () => { if (!cfMoc && cForm) { cfMoc = document.createElement('span'); cfMoc.className = 'cf-moc'; cForm.before(cfMoc); } return cfMoc; };
const cfDlgMo = () => Boolean($('#cf-dlg')?.open);
function moFormChi(tieuDe) {
  if (!cForm) return; cfAnchor();
  let dlg = $('#cf-dlg');
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.id = 'cf-dlg'; dlg.className = 'tp-dlg cf-dlg'; document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => { if (e.target.dataset.close !== undefined) dlg.close(); });
    dlg.addEventListener('close', () => { delete cForm.dataset.ps; cfMoc.after(cForm); const c = $('#c-msg'); if (c) c.textContent = ''; if (cForm.elements.id?.value && typeof resetCostForm === 'function') resetCostForm(); costKpiTd(); });
  }
  dlg.innerHTML = `<div class="tp-dlg-head"><div><div class="muted small to-hint">Gói dự trù (TĐ1), HĐ đầu vào, mua lẻ / khoản đã chi (vật tư lẻ, lương, lãi vay…). Khoản đã chi chọn "Thuộc gói / khoản" để trừ vào dự trù.</div><h3>${esc(tieuDe || (cForm.elements.id?.value ? 'Sửa chi phí' : 'Thêm chi phí'))}</h3></div><button class="ghost-dark" data-close title="Đóng (Esc)">✕</button></div>`;
  dlg.appendChild(cForm); cForm.hidden = false;
  if (!dlg.open) dlg.showModal();
  setTimeout(() => cForm.elements.noi_dung?.focus({ preventScroll: true }), 80);
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-cfopen]')) { if (cForm?.elements.id?.value && typeof resetCostForm === 'function') resetCostForm(); moFormChi(); } });
document.addEventListener('click', (e) => {
  const b = e.target.closest('#c-pt [data-cfmode]'); if (!b) return;
  cfMode = b.dataset.cfmode; try { localStorage.setItem('cf_mode', cfMode); } catch {}
  costKpiTd();
});
// Hộp chi tiết 1 khoản (bấm tên khoản ở bảng): dự trù, các đợt điều chỉnh, các lần chi, số chốt + nút đi tới chỗ nhập
function openKhoan(id) {
  const k = tdDangChon(), x = ptKhoan().find((y) => y.r.id === id); if (!x) return;
  const chi = (costData.items || []).filter((r) => r.goi_id === id), n = NHOM().find((y) => y.code === x.r.nhom), sv = (v0) => v0 + Math.round((v0 * (Number(x.r.vat) || 0)) / 100);
  const dlg = dlgShell('pk-dlg', async (e) => {
    const t = e.target;
    if (t.dataset.close !== undefined) return dlg.close();
    if (t.dataset.pkgo) { dlg.close(); pk2Sel = id; costKpiTd(); if (t.dataset.pkgo === 'chi') moFormChi();
      if (t.dataset.pkgo === 'chi' && cForm) { cForm.elements.nhom.value = x.r.nhom; cForm.elements.nhom.dispatchEvent(new Event('change', { bubbles: true })); setTimeout(() => { const s = cForm.elements.le_goi; if (s) { s.value = String(id); s.dataset.keep = String(id); } chiTheoKhoan(); cForm.elements.noi_dung?.focus(); }, 60); }
      return $('#c-pt')?.closest('.card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    if (t.dataset.pksua !== undefined) { dlg.close(); return openDtr(x.r.nhom); }
    // V22.17: xoá khoản ghi sai (kèm các đợt điều chỉnh của khoản; các lần chi giữ lại -> thành "chi chưa gắn khoản") · xoá 1 đợt điều chỉnh
    if (t.dataset.pkxoa !== undefined) {
      const v = await hoiXoaKhoan(x.r.noi_dung || '', chi.length); if (!v) return;
      try { if (v === 'xoa') await xoaChiCua(id); await api(`/api/du-tru/${id}`, { method: 'DELETE' }); dlg.close(); await loadCost(); } catch (err) { alert(err.message); }
      return;
    }
    if (await suaChiXuLy(t, async () => { await loadCost(); openKhoan(id); })) return;
    if (t.dataset.pkxoachi) { // V18.27.11.26: xoá 1 lần chi ghi sai ngay trong hộp khoản
      if (!confirm('Xoá lần chi này?')) return;
      try { await api(`/api/chi-phi/${t.dataset.pkxoachi}`, { method: 'DELETE' }); await loadCost(); openKhoan(id); } catch (err) { alert(err.message); }
      return;
    }
    if (t.dataset.pkxoadc) {
      if (!confirm('Xoá đợt điều chỉnh này?')) return;
      try { await api(`/api/du-tru/${t.dataset.pkxoadc}`, { method: 'DELETE' }); await loadCost(); openKhoan(id); } catch (err) { alert(err.message); }
      return;
    }
  });
  const sua = can('hd') && !costAll && !x.khoa;
  const dong = (a, b, v0, cls = '', xoa = '') => `<tr class="${cls}"><td>${a}</td><td class="muted">${b || ''}</td><td class="num">${dvT(v0)}</td><td class="row-actions">${xoa}</td></tr>`;
  dlg.innerHTML = `<div class="tp-dlg-head"><div><div class="muted small">${esc(n?.khoi === 'B2' ? 'Chi phí gián tiếp' : 'Chi phí tài chính')} · ${esc(n?.ten || '')}</div><h3>${esc(x.r.noi_dung || 'Khoản')}</h3></div><button class="ghost-dark" data-close title="Đóng (Esc)">✕</button></div>
    <div class="kpis tp-kpis">${['TĐ1 · Dự trù', 'TĐ2 · Điều chỉnh', 'TĐ3 · Quyết toán'].map((t, i) => `<div class="kpi ${i + 1 === k ? 'kpi-on' : ''}"><div class="label">${t}</div><div class="value">${dvT(x.t[i])}</div></div>`).join('')}<div class="kpi"><div class="label">Đã chi</div><div class="value">${dvT(x.le)}</div><div class="sub">${chi.length} lần chi</div></div></div>
    <div class="table-wrap"><table class="tp-dtl"><thead><tr><th>Nội dung</th><th>Ngày · đối tác</th><th class="num">Số tiền (trước VAT)</th><th></th></tr></thead><tbody>
      ${dong('<b>Dự trù TĐ1</b>', x.r.ngay ? isoToDmy(x.r.ngay) : '', Number(x.r.so_tien) || 0)}
      ${x.dcs.map((y, i) => dong(`Điều chỉnh TĐ2 · đợt ${i + 1}: ${esc(y.noi_dung || '')}`, y.ngay ? isoToDmy(y.ngay) : '', Number(y.so_tien) || 0, '', sua ? `<button class="danger sm" data-pkxoadc="${y.id}" title="Xoá đợt điều chỉnh ghi sai">Xoá</button>` : '')).join('')}
      ${chi.map((r) => dong(`Đã chi: ${esc(r.noi_dung || '')}`, [r.ngay ? isoToDmy(r.ngay) : '', esc(r.doi_tac || '')].filter(Boolean).join(' · '), Number(r.gia_tri) || 0, 'pk-chi', can('tien') && !costAll ? `<button class="sm" data-chisua="${r.id}" title="Sửa nội dung / ngày / số tiền">Sửa</button><button class="danger sm" data-pkxoachi="${r.id}" title="Xoá lần chi ghi sai">Xoá</button>` : '')).join('') || '<tr><td colspan="4" class="muted">Chưa có lần chi nào thuộc khoản này</td></tr>'}
      ${x.chot !== null ? dong('<b>Số chốt TĐ3</b>', '', x.chot, 'pk-chot') : ''}
    </tbody></table></div>
    ${dtrChungDaChia(x.r) ? '<p class="muted small khds-tom">Dự trù chung đã chia cho các khoản chi tiết (VD Lương tháng 10, 11…) – <b>ghi chi và chốt số ở từng khoản</b>, không ghi vào dự trù chung.</p>' : ''}
    ${can('hd') && !costAll ? `<div class="tv-tools">${dtrChungDaChia(x.r) ? '' : `<button class="primary sm" data-pkgo="dc">${k === 3 ? 'Chốt số khoản này' : k === 2 ? 'Điều chỉnh / đóng khoản này' : 'Sửa ở ② Dự trù / khoản'}</button><button class="sm" data-pkgo="chi">Ghi chi cho khoản này</button>`}${k === 1 ? '<button class="sm" data-pksua>Sửa dự trù TĐ1</button>' : ''}${sua ? '<button class="danger sm pk-xoa" data-pkxoa title="Xoá khoản ghi sai">Xoá khoản</button>' : ''}</div>` : ''}
    ${x.khoa ? '<p class="muted small">🔒 Nhóm đã quyết toán – muốn sửa / xoá: mở khoá nhóm ở tab TĐ3 (cần Passcode).</p>' : ''}`;
  void sv;
  if (!dlg.open) dlg.showModal();
}
document.addEventListener('click', (e) => { const b = e.target.closest('#tab-cost [data-pkxem]'); if (b) openKhoan(Number(b.dataset.pkxem)); });
document.addEventListener('click', async (e) => {
  if (e.target.closest('#c-pt [data-pktog]')) { let mo = false; try { mo = localStorage.getItem('pk_mo') === '1'; localStorage.setItem('pk_mo', mo ? '0' : '1'); } catch {} if (mo) ptEdit = null; return costKpiTd(); }
  const b = e.target.closest('#tab-cost [data-pk]'); if (!b) return;
  const id = Number(b.dataset.id), r = (costData.du_tru || []).find((x) => x.id === id), act = b.dataset.pk;
  try {
    if (act === 'bo') { ptEdit = null; return renderCost(); }
    if (act === 'sua') return openDtr(r.nhom);
    if (act === 'dc' || act === 'chot') { ptEdit = { id, kind: act }; return renderCost(); }
    if (act === 'dong' || act === 'mo') await api(`/api/du-tru/${id}`, { method: 'PUT', body: JSON.stringify({ tinh_trang: act === 'dong' ? 'dong' : '' }) });
    if (act === 'bochot') await api(`/api/du-tru/${id}`, { method: 'PUT', body: JSON.stringify({ gt_chot: '' }) });
    ptEdit = null; await loadCost();
  } catch (err) { alert(err.message); }
});
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (f.id === 'pt-form') {
    e.preventDefault();
    const body = {};
    for (const i of f.querySelectorAll('.pt-in')) {
      const v = i.value.trim(), r = magicSo(v), t = 'tien_' + i.name.slice(3), c = 'ct_' + i.name.slice(3);
      if (r.loi) { i.focus(); return showMsg($('#pt-msg'), `${i.getAttribute('aria-label')}: ${r.loi}`, 'err'); }
      body[i.name] = r.pt !== undefined ? String(r.pt) : ''; body[t] = r.tien !== undefined ? String(r.tien) : ''; body[c] = r.trong ? '' : v;
      const cachK = i.dataset.kh === 'B2' ? 'cach_gt' : 'cach_tc';
      if (r.trong) { if (k1Of(i.name)) body[cachK] = ''; } else if (v !== (i.dataset.goc || '')) body[cachK] = 'nhap'; // có số mới -> dùng số nhập; ô TĐ1 trống -> theo khoản
    }
    try { await api(`/api/du-an/${revProjectId}/ty-le`, { method: 'PUT', body: JSON.stringify(body) }); await loadCost(); showMsg($('#pt-msg'), 'Đã lưu'); }
    catch (err) { showMsg($('#pt-msg'), err.message, 'err'); }
    return;
  }
  if (f.id === 'pk-f') { // V20.17: ② Dự trù / khoản – TĐ1 thêm khoản · TĐ2 điều chỉnh / đóng / mở / khoản mới phát sinh · TĐ3 chốt số
    e.preventDefault();
    const msg = (t, err) => showMsg($('#pk-f-msg'), t, err ? 'err' : undefined), k = Number(f.dataset.k), ngay = new Date().toISOString().slice(0, 10);
    const E = f.elements, so = E.so_tien ? parseMoney(E.so_tien.value) : 0, id = /^\d+$/.test(E.khoan?.value || '') ? Number(E.khoan.value) : null;
    const r = id ? (costData.du_tru || []).find((x) => x.id === id) : null, vatOf = (nh) => (NHOM().find((x) => x.code === nh)?.khong_vat ? 0 : 10);
    try {
      if (k === 1) {
        if (!E.noi_dung.value.trim()) return msg('Nhập tên khoản', 1); if (!(so > 0)) return msg('Nhập số tiền dự trù', 1);
        await api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom: E.nhom.value, nhom_con: E.nhom_con?.value || '', loai: 'ky', noi_dung: E.noi_dung.value.trim(), so_tien: so, vat: vatOf(E.nhom.value), ngay }) });
        await loadCost(); return msg('Đã thêm khoản');
      }
      if (k === 2 && E.khoan.value === 'moi') {
        const ten = E.ten.value.trim(); if (!ten) return msg('Nhập tên khoản', 1); if (!(so > 0)) return msg('Nhập số tiền', 1);
        const g = await api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom: E.nhom.value, nhom_con: E.nhom_con?.value || '', loai: 'ky', noi_dung: ten, so_tien: 0, vat: vatOf(E.nhom.value), ngay }) });
        if (g?.id) await api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom: E.nhom.value, loai: 'dc', noi_dung: `Phát sinh TĐ2 – ${ten}`, so_tien: so, vat: vatOf(E.nhom.value), ngay, goi_ref: g.id }) });
        await loadCost(); return msg(g?.id ? 'Đã thêm khoản phát sinh TĐ2' : 'Khoản đang chờ duyệt – sau khi duyệt, chọn khoản và điều chỉnh số');
      }
      if (!r && !(k === 3 && E.khoan.value === 'moi')) return msg('Chọn khoản', 1);
      pk2Sel = id;
      if (k === 2) {
        const viec = E.viec.value;
        if (viec === 'dong' || viec === 'mo') await api(`/api/du-tru/${id}`, { method: 'PUT', body: JSON.stringify({ tinh_trang: viec === 'dong' ? 'dong' : '' }) });
        else { // V21.17: nhập SỐ CUỐI của khoản tại TĐ2 – hệ thống tự tính phần chênh so với số hiện tại (không cộng dồn)
          if (E.so_tien.value.trim() === '' || so < 0) return msg('Nhập số TĐ2 mới của khoản (số cuối, ≥ 0)', 1);
          const hienTai = (Number(r.so_tien) || 0) + (costData.du_tru || []).filter((y) => y.loai === 'dc' && y.goi_ref === id).reduce((a, y) => a + (Number(y.so_tien) || 0), 0), lech = so - hienTai;
          if (!lech) return msg('Số không đổi so với hiện tại', 1);
          await api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom: r.nhom, loai: 'dc', so_tien: lech, vat: r.vat || 0, noi_dung: E.noi_dung.value.trim() || `Điều chỉnh thành ${money(so)} (${lech > 0 ? '+' : '−'}${money(Math.abs(lech))})`, ngay, goi_ref: id }) }); }
        await loadCost(); return msg('Đã lưu');
      }
      if (!r && k === 3 && E.khoan.value === 'moi') { // V04.27.11.26: khoản mới phát sinh TĐ3 (TĐ1 = TĐ2 = 0); TĐ3 = số chốt hoặc tiền đã chi gắn khoản
        const ten = E.ten.value.trim(); if (!ten) return msg('Nhập tên khoản', 1);
        const g = await api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom: E.nhom.value, nhom_con: E.nhom_con?.value || '', loai: 'ky', noi_dung: ten, so_tien: 0, vat: vatOf(E.nhom.value), ngay, td_ps: 3 }) });
        if (g?.id && E.so_tien.value.trim() !== '') await api(`/api/du-tru/${g.id}`, { method: 'PUT', body: JSON.stringify({ gt_chot: so }) });
        await loadCost(); return msg(g?.id ? `Đã thêm khoản phát sinh TĐ3${E.so_tien.value.trim() === '' ? ' – TĐ3 theo tiền đã chi gắn khoản' : ''}` : 'Khoản đang chờ duyệt');
      }
      await api(`/api/du-tru/${id}`, { method: 'PUT', body: JSON.stringify({ gt_chot: E.so_tien.value.trim() === '' ? '' : so }) });
      await loadCost(); return msg(E.so_tien.value.trim() === '' ? 'Đã bỏ chốt – TĐ3 theo đã chi' : 'Đã chốt số');
    } catch (err) { return msg(err.message, 1); }
  }
  if (f.id === 'pk-add') {
    e.preventDefault();
    const nhom = f.elements.nhom.value, n = NHOM().find((x) => x.code === nhom), so = parseMoney(f.elements.so_tien.value);
    if (!(so > 0)) return showMsg($('#pk-add-msg'), 'Nhập số tiền dự trù', 'err');
    const td2 = f.dataset.td === '2', ngay = new Date().toISOString().slice(0, 10), ten = f.elements.noi_dung.value.trim(), vat = n?.khong_vat ? 0 : 10;
    try { const g = await api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom, loai: 'ky', noi_dung: ten, so_tien: td2 ? 0 : so, vat, ngay }) });
      let note = 'Đã thêm khoản';
      if (td2) { if (g?.id) await api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom, loai: 'dc', noi_dung: `Phát sinh TĐ2 – ${ten}`, so_tien: so, vat, ngay, goi_ref: g.id }) });
        else note = 'Khoản đang chờ duyệt – sau khi duyệt, bấm ± Điều chỉnh để nhập số TĐ2'; }
      await loadCost(); showMsg($('#pk-add-msg'), note); }
    catch (err) { showMsg($('#pk-add-msg'), err.message, 'err'); }
    return;
  }
  if (f.classList.contains('pk-form')) {
    e.preventDefault();
    const id = Number(f.dataset.id), r = (costData.du_tru || []).find((x) => x.id === id), so = parseMoney(f.elements.so_tien.value);
    try {
      if (f.dataset.kind === 'dc') {
        if (!so) return showMsg($('#pk-msg'), 'Nhập số tăng (+) hoặc giảm (−)', 'err');
        await api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom: r.nhom, loai: 'dc', so_tien: so, vat: r.vat || 0, noi_dung: f.elements.noi_dung.value.trim() || `Điều chỉnh ${r.noi_dung}`, ngay: new Date().toISOString().slice(0, 10), goi_ref: id }) });
      } else await api(`/api/du-tru/${id}`, { method: 'PUT', body: JSON.stringify({ gt_chot: so }) });
      ptEdit = null; await loadCost();
    } catch (err) { showMsg($('#pk-msg'), err.message, 'err'); }
  }
});
function costKpiByTp(list, leSv) {
  const box = $('#c-k-sau')?.closest('.kpis'); if (!box) return;
  const cards = [...box.querySelectorAll('.kpi')];
  if (!C_KPI_GOC.lab) C_KPI_GOC.lab = cards.map((k) => k.querySelector('.label').textContent);
  const on = Boolean(tpFilter.nhom || tpFilter.loc), was = box.classList.contains('kpi-tp');
  box.classList.toggle('kpi-tp', on);
  box.dataset.tk = tpFilter.nhom || 'all';
  if (!on) { // trả lại thẻ gốc: nhãn + số chi phí (vẽ lại 1 lần khi vừa bỏ lọc)
    cards.forEach((k, i) => { k.querySelector('.label').textContent = C_KPI_GOC.lab[i]; const v = k.querySelector('.value'); v.dataset.v = 0; v.classList.remove('neg'); });
    box.querySelector('.kpi-tp-tag')?.remove();
    if (was) renderCost();
    else if (!costAll) costKpiTd(); // thẻ theo TĐ đang chọn (không để nhãn cũ ghi đè)
    return;
  }
  const S = (f) => list.reduce((a, c) => a + c[f], 0);
  const ten = tpFilter.nhom ? TP_NGAN[tpFilter.nhom] : 'HĐ đầu vào';
  const loc = { chua: 'chưa QT', con: 'đã QT · còn phải trả', du: 'đã QT · trả đủ' }[tpFilter.loc];
  const nQt = list.filter((c) => c.da_qt).length, nPl = list.reduce((a, c) => a + (c.so_pl || 0), 0);
  const data = [
    [`Giá trị HĐ · ${ten}`, S('hd_sau_vat') + leSv, `${list.length} HĐ · ${nPl} PL${leSv ? ` + mua lẻ ${dvT(leSv)}` : ''} · sau VAT`],
    ['Giá trị HT/QT', S('qt_sau_vat') + leSv, `${nQt}/${list.length} HĐ đã quyết toán${leSv ? ' · gồm mua lẻ' : ''}`],
    ['Đã thanh toán', S('da_tt') + leSv, leSv ? `gồm mua lẻ ${dvT(leSv)}` : `${list.reduce((a, c) => a + c.pays.length, 0)} lần thanh toán`],
    ['Còn lại phải trả', S('con_lai'), '= HT/QT − đã thanh toán'],
  ];
  cards.forEach((k, i) => {
    k.querySelector('.label').textContent = data[i][0];
    const v = k.querySelector('.value'); v.classList.toggle('neg', data[i][1] < 0);
    kpiCount(v, data[i][1], (x) => dvT(x));
    k.querySelector('.sub').textContent = data[i][2];
  });
  let tag = box.querySelector('.kpi-tp-tag');
  if (!tag) { tag = document.createElement('button'); tag.type = 'button'; tag.className = 'kpi-tp-tag'; box.prepend(tag); }
  tag.innerHTML = `Đang xem: <b>${esc(ten)}</b>${loc ? ` · ${loc}` : ''} <span>× Xem tất cả chi phí</span>`;
}

// Gói chi phí (dòng dự trù TĐ1): tên, nhãn tình trạng, danh sách chọn ở form TĐ2
const goiTen = (id) => { const r = (costData?.du_tru || []).find((x) => x.id === id); return r ? r.noi_dung || `Gói #${r.id}` : `Gói #${id}`; };
function goiChip(r) {
  const hd = (costData?.thau_phu || []).filter((c) => c.goi_id === r.id);
  if (r.tinh_trang === 'dong') return ' <span class="st st-tam-dung" title="Gói không dùng nữa: TĐ2, TĐ3 = 0 (TĐ1 giữ nguyên)">Đã đóng</span>';
  if (hd.length) return ` <span class="st st-hoan-thanh" title="TĐ2 / TĐ3 lấy theo HĐ: ${esc(hd.map((c) => c.so_ma).join(', '))}">Đã có HĐ${hd.length > 1 ? ` (${hd.length})` : ''}</span>`;
  return ' <span class="st st-tam-tinh" title="Chưa có HĐ – giá trị tạm tính">Tạm tính</span>';
}
// V27.12: mua lẻ gắn gói – tổng dòng chi phí đã gắn vào gói (f: 'sau_vat' | 'gia_tri')
// V21.27.11.26: đã chi của gói / khoản tới TĐ k (lần chi tính từ TĐ ghi chi, không sớm hơn TĐ của khoản) – khớp máy chủ goiLeOf
function leGoi(id, f = 'sau_vat', k = 3) { const g = (costData?.du_tru || []).find((x) => x.id === id), gp = Number(g?.td_ps) || 1;
  return (costData?.items || []).reduce((a, r) => a + (r.goi_id === id && Math.max(Number(r.td_ps) || 1, gp) <= k ? Number(r[f]) || 0 : 0), 0); }
// V13.27.11.26: dự trù chung (dòng bảng DT-CP) đã chia cho các khoản chi tiết cùng hạng mục -> tiền chi ghi vào khoản chi tiết, không ghi vào dự trù chung
const dtrChungDaChia = (r) => r.loai === 'ky' && r.dtcp && !r.la_cp && (costData?.du_tru || []).some((d) => d.loai === 'ky' && !d.dtcp && !d.la_cp && d.nhom === r.nhom && dtcpConOf(d) === dtcpConOf(r));
function leGoiOptions(nhom, keep) {
  const ds = (costData?.du_tru || []).filter((r) => r.loai === 'ky' && r.nhom === nhom && ((r.tinh_trang !== 'dong' && !dtrChungDaChia(r)) || r.id === keep))
    .sort((a, b) => (a.dtcp ? 1 : 0) - (b.dtcp ? 1 : 0)); // khoản cụ thể (Lương tháng 10…) lên đầu
  return '<option value="">— Không gắn gói —</option>' + ds.map((r) => `<option value="${r.id}">${esc(r.noi_dung || 'Gói #' + r.id)} · ${dtrB1(r) ? `gói ${money(r.so_tien)} đ` : r.gt_chot !== null && r.gt_chot !== undefined && r.gt_chot !== '' ? `chốt ${money(r.gt_chot)} đ` : `dự trù ${money(r.so_tien)} đ`}${leGoi(r.id, 'gia_tri') ? ` · đã mua lẻ ${money(leGoi(r.id, 'gia_tri'))} đ` : ''}</option>`).join('');
}
function goiOptions(nhom) {
  const ds = (costData?.du_tru || []).filter((r) => r.loai === 'ky' && r.nhom === nhom && r.tinh_trang !== 'dong' && !r.la_cp);
  const nHd = (id) => (costData?.thau_phu || []).filter((c) => c.goi_id === id).length;
  return '<option value="">— Chọn gói chi phí —</option>' + ds.map((r) => `<option value="${r.id}">${esc(r.noi_dung || 'Gói #' + r.id)} · tạm tính ${money(r.so_tien)} đ${nHd(r.id) ? ` · đã gắn ${nHd(r.id)} HĐ` : ''}</option>`).join('')
    + (ds.length ? '' : '<option value="" disabled>(Nhóm này chưa có gói dự trù TĐ1)</option>');
}
// Giá trị 1 HĐ đầu vào tại TĐ k (sau VAT): TĐ1 ký (HĐ gắn gói / phát sinh = 0) · TĐ2 = ký + đợt · TĐ3 = HT/QT (trống = TĐ2)
// Mục phát sinh tại TĐ (td_ps): TĐ2 -> TĐ1 = 0 · TĐ3 -> TĐ1 = TĐ2 = 0, TĐ3 = giá trị (hoặc số QT). HĐ gắn gói / phát sinh: TĐ1 = 0
function tpLV(c, l) {
  const ps = Number(l.td_ps) || 1, g2 = Number(l.gia_tri) || 0;
  const qt = l.gia_tri_qt === null || l.gia_tri_qt === undefined || l.gia_tri_qt === '' ? null : Number(l.gia_tri_qt);
  const t1 = c.goi_id || c.phat_sinh || ps > 1 ? 0 : Number(l.gia_tri_ky ?? l.gia_tri) || 0, t2 = ps > 2 ? 0 : g2;
  return [t1, t2, qt ?? g2];
}
// V02.27.11.26: phần dự trù còn lại của 1 gói / khoản tại TĐ k (không gồm HĐ, mua lẻ đã gắn – các phần đó tính riêng) – khớp máy chủ duTruNhom
//  TĐ1: gói − mua lẻ · TĐ2/3: gói mở = MAX(0, gói ± điều chỉnh − mua lẻ − HĐ gắn) · gói đóng = 0 · phát sinh tại TĐ sau = 0 · CP khác có số chốt (TĐ3) -> số chốt
function dtrRem(r, k, f = 'sv', boChung = false) {
  if (Number(r.td_ps) > k) return 0;
  const V = (x, vat) => { const n = Number(x) || 0; return f === 'sv' ? n + Math.round((n * (Number(vat) || 0)) / 100) : n; };
  const le = leGoi(r.id, f === 'sv' ? 'sau_vat' : 'gia_tri', k);
  // V07.27.11.26: dự trù chung của hạng mục (dòng bảng DT-CP) chỉ giữ PHẦN CÒN LẠI sau các khoản chi tiết đã xác định cùng hạng mục (khớp máy chủ duTruNhom)
  const ds = costData?.du_tru || [], conR = dtcpConOf(r);
  const laChung = !boChung && r.loai === 'ky' && r.dtcp && !r.la_cp && !ds.some((x) => x.loai === 'ky' && x.dtcp && !x.la_cp && x.nhom === r.nhom && dtcpConOf(x) === conR && x.id < r.id);
  const D = !laChung ? 0 : ds.filter((d) => d.loai === 'ky' && !d.dtcp && !d.la_cp && d.nhom === r.nhom && dtcpConOf(d) === conR && !(Number(d.td_ps) > k))
    .reduce((a, d) => a + (k === 1 ? V(d.so_tien, d.vat) : leGoi(d.id, f === 'sv' ? 'sau_vat' : 'gia_tri', k) + dtrHd(d, k, f) + dtrRem(d, k, f, true)), 0);
  if (k === 1) return Math.max(0, V(r.so_tien, r.vat) - D) - le;
  // V10.27.11.26: gián tiếp / tài chính đã chốt TĐ3 -> đúng số chốt (khớp máy chủ); chưa chốt -> như TĐ2
  if (k === 3 && !r.la_cp && !dtrB1(r) && r.gt_chot !== null && r.gt_chot !== undefined && r.gt_chot !== '') return V(r.gt_chot, r.vat) - le - dtrHd(r, k, f);
  // V20.27.11.26: chưa chốt mà đã có chi -> TĐ3 = thực chi (không giữ phần dự trù còn lại); dự trù chung: hạng mục đã có chi -> 0 (khớp máy chủ)
  if (k === 3 && !r.la_cp && !dtrB1(r) && (le + dtrHd(r, k, f) > 0 || (laChung && ds.some((d) => d.loai === 'ky' && !d.dtcp && !d.la_cp && d.nhom === r.nhom && dtcpConOf(d) === conR && leGoi(d.id, f === 'sv' ? 'sau_vat' : 'gia_tri', 3) + dtrHd(d, 3, f) > 0)))) return 0;
  if (r.tinh_trang === 'dong') return 0;
  const dc = ds.filter((x) => x.loai === 'dc' && x.goi_ref === r.id).reduce((a, x) => a + V(x.so_tien, x.vat), 0);
  const chot = k === 3 && r.la_cp && r.gt_chot !== null && r.gt_chot !== undefined && r.gt_chot !== '' ? V(r.gt_chot, r.vat) : null;
  return Math.max(0, (chot ?? V(r.so_tien, r.vat) + dc) - le - dtrHd(r, k, f) - D);
}
const dtrHd = (r, k, f) => (costData?.thau_phu || []).filter((c) => c.goi_id === r.id).reduce((a, c) => a + (f === 'sv' ? tpTdSv(c, k) : (c.lines || []).reduce((b, l) => b + tpLV(c, l)[k - 1], 0)), 0);
// Giá trị (trước VAT) 1 hạng mục con của nhóm tách (VD Vật tư phụ) tại TĐ k: gói / khoản của hạng mục (gồm HĐ, mua lẻ gắn) + mua lẻ hạng mục không gắn gói + điều chỉnh cả nhóm ghi cho hạng mục
function dtcpCon(code, con, k) {
  const cua = (x) => dtcpConOf(x, code) === con;
  const ky = (costData?.du_tru || []).filter((r) => r.loai === 'ky' && r.nhom === code && cua(r) && !(Number(r.td_ps) > k));
  const hdGt = (r) => (costData?.thau_phu || []).filter((c) => c.goi_id === r.id).reduce((a, c) => a + (c.lines || []).reduce((b, l) => b + tpLV(c, l)[k - 1], 0), 0);
  const goi = ky.reduce((a, r) => a + (k === 1 ? dtrRem(r, 1, 'gt') + leGoi(r.id, 'gia_tri', 1) : hdGt(r) + leGoi(r.id, 'gia_tri', k) + dtrRem(r, k, 'gt')), 0); // V10.27.11.26: gián tiếp / tài chính TĐ3: số chốt, chưa chốt = TĐ2 (dtrRem)
  const le = (costData?.items || []).filter((x) => x.nhom === code && cua(x) && !x.goi_id && (Number(x.td_ps) || 1) <= k).reduce((a, x) => a + (Number(x.gia_tri) || 0), 0);
  const dcN = k === 1 ? 0 : (costData?.du_tru || []).filter((x) => x.loai === 'dc' && x.nhom === code && !x.goi_ref && cua(x)).reduce((a, x) => a + (Number(x.so_tien) || 0), 0);
  return goi + le + dcN;
}
function tpTdSv(c, k) {
  return (c.lines || []).reduce((a, l) => {
    const v = tpLV(c, l)[k - 1];
    return a + v + Math.round((v * (Number(l.vat) || 0)) / 100);
  }, 0);
}
// ---------- Form điều chỉnh TĐ2 cho HĐ đầu vào (nhiều lần, giống Doanh thu): chọn văn bản HĐ / PL -> ± hoặc chốt giá trị mới ----------
function tpDcVanBan() {
  const out = [];
  for (const c of costData?.thau_phu || []) {
    if (c.khoa_so) continue;
    for (const l of c.lines || []) {
      if (l.gia_tri_qt !== null && l.gia_tri_qt !== undefined && l.gia_tri_qt !== '') continue; // đã có số QT -> khoá
      out.push({ id: l.id, c, l, t2: Number(l.gia_tri) || 0, vat: l.vat });
    }
  }
  return out;
}
function renderTpDcForm() {
  let df = $('#tp-dc-form');
  if (!df) {
    const card = $('#tp-card'), anchor = card?.querySelector('.tp-filter'); if (!anchor) return;
    df = document.createElement('form');
    df.id = 'tp-dc-form'; df.className = 'grid-form dc-form'; df.noValidate = true; df.hidden = true;
    df.innerHTML = `<div class="span-2 dc-tieu-de"><b>TĐ2 – Điều chỉnh HĐ đầu vào</b> <span class="muted small">nhập nhiều lần, mỗi lần 1 đợt (thầu phụ, vật tư, nhân công, MMTB)</span></div>
      <label class="span-2">Văn bản (HĐ / PL đầu vào) *<select name="vb_id"></select></label>
      <label>Cách nhập<select name="kieu"><option value="dc">Tăng / giảm (±)</option><option value="chot">Chốt giá trị mới</option></select></label>
      <label><span class="dc-so-lab">Số tiền tăng (+) / giảm (−) *</span><input name="so_tien" class="money" placeholder="VD: +50tr hoặc -30.000.000"><span class="calc-note dc-preview"></span></label>
      <label>VAT (%)<input name="vat" type="number" min="0" max="100" step="1" placeholder="theo HĐ / PL"></label>
      <label>Ngày<input name="ngay" class="date-dmy"></label>
      <label class="span-2">Nội dung<input name="noi_dung" maxlength="300" placeholder="VD: Phát sinh tăng khối lượng cốt thép"></label>
      <div class="actions"><button type="submit" class="primary">Ghi điều chỉnh</button><button type="button" class="dc-form-xem" title="Xem / sửa / xóa các đợt đã nhập của văn bản này">Các đợt</button></div>
      <div class="msg span-2" id="tp-dc-msg" role="alert"></div>`;
    anchor.before(df);
    attachMoneyInput(df.elements.so_tien); attachDateInput(df.elements.ngay);
    ['input', 'change'].forEach((ev) => df.addEventListener(ev, tpDcPreview));
    df.addEventListener('submit', (e) => { e.preventDefault(); saveTpDc(); });
    $('.dc-form-xem', df).addEventListener('click', () => { const id = Number(df.elements.vb_id.value); if (id) openDc('tp', id); });
  }
  df.hidden = !(can('hd') && !costAll && tdDangChon() === 2);
  if (df.hidden) return;
  const keep = df.elements.vb_id.value, ds = tpDcVanBan();
  const nhomTen = (k) => TPN()[k] || k;
  const byNhom = HDV.map((k) => [k, ds.filter((x) => (x.c.nhom || 'thau_phu') === k)]).filter(([, a]) => a.length);
  df.elements.vb_id.innerHTML = ds.length ? byNhom.map(([k, a]) => `<optgroup label="${esc(nhomTen(k))}">${a.map((x) => `<option value="${x.id}">${esc(x.c.so_ma)} · ${esc(x.l.ma_loai)}${x.c.doi_tac ? ' · ' + esc(x.c.doi_tac) : ''}${x.c.goi_id ? ' · gói ' + esc(goiTen(x.c.goi_id)) : ''} — TĐ2 hiện tại ${money(x.t2)} đ</option>`).join('')}</optgroup>`).join('')
    : '<option value="">(chưa có HĐ đầu vào nào nhập được – tạo HĐ ở form trên)</option>';
  if (ds.some((x) => String(x.id) === keep)) df.elements.vb_id.value = keep;
  tpDcPreview();
}
function tpDcPreview() {
  const df = $('#tp-dc-form'); if (!df) return;
  const x = tpDcVanBan().find((y) => y.id === Number(df.elements.vb_id.value));
  if (x && df.dataset.vatVb !== String(x.id)) { df.elements.vat.value = x.vat ?? ''; df.dataset.vatVb = String(x.id); }
  const chot = df.elements.kieu.value === 'chot';
  $('.dc-so-lab', df).textContent = chot ? 'Giá trị chốt mới (TĐ2) *' : 'Số tiền tăng (+) / giảm (−) *';
  df.elements.so_tien.placeholder = chot ? 'VD: 1.050tr' : 'VD: +50tr hoặc -30.000.000';
  const v = parseMoney(df.elements.so_tien.value), el = $('.dc-preview', df);
  if (!x || v === '' || v === '-') { el.textContent = x ? `TĐ2 hiện tại: ${money(x.t2)} đ` : ''; return; }
  const moi = chot ? Number(v) : x.t2 + Number(v), d = moi - x.t2;
  el.innerHTML = `TĐ2 mới = <b>${money(moi)}</b> đ · ${d > 0 ? '<span class="td-up">▲ +' : d < 0 ? '<span class="td-down">▼ ' : '<span>'}${money(d)}</span> so với hiện tại`;
}
async function saveTpDc() {
  const df = $('#tp-dc-form'), msg = (t, ty) => showMsg($('#tp-dc-msg'), t, ty);
  const x = tpDcVanBan().find((y) => y.id === Number(df.elements.vb_id.value));
  if (!x) return msg('Chọn văn bản HĐ / PL đầu vào', 'err');
  df.elements.so_tien.dispatchEvent(new Event('blur'));
  const ngay = dmyToIso(df.elements.ngay.value);
  if (ngay === null) return msg('Ngày không hợp lệ, nhập theo dạng dd/mm/yyyy', 'err');
  const v = parseMoney(df.elements.so_tien.value);
  if (v === '' || v === '-') return msg(df.elements.kieu.value === 'chot' ? 'Nhập giá trị chốt mới' : 'Nhập số tiền tăng (+) hoặc giảm (−)', 'err');
  const chot = df.elements.kieu.value === 'chot', d = chot ? Number(v) - x.t2 : Number(v);
  if (!d) return msg(chot ? 'Giá trị chốt bằng TĐ2 hiện tại – không có thay đổi' : 'Số tiền phải khác 0', 'err');
  const noi_dung = df.elements.noi_dung.value.trim() || (chot ? `Chốt giá trị mới ${money(v)}` : 'Điều chỉnh');
  try {
    const vt = df.elements.vat.value.trim(), vat = vt === '' || Number(vt) === Number(x.vat || 0) ? null : vt;
    await api('/api/dieu-chinh', { method: 'POST', body: JSON.stringify({ loai: 'tp', vb_id: x.id, ngay, noi_dung, so_tien: String(d), vat }) });
    df.elements.so_tien.value = ''; df.elements.noi_dung.value = ''; delete df.dataset.vatVb;
    const ten = `${x.l.ma_loai} ${x.c.so_ma}`;
    await loadCost();
    msg(`Đã ghi điều chỉnh ${d > 0 ? '+' : ''}${money(d)} đ cho ${ten} (TĐ2)`);
  } catch (err) { msg(err.message, 'err'); }
}
// ---------- V33: hộp chi tiết đầy đủ của 1 nhóm chính (HĐ CĐT, hoặc 1 loại trong HĐ CĐT) ----------
let TPV = null, tpFullOpen = false, tpnCur = null;
let tpnCon = ''; // V07.28.11.26: hạng mục con đang lọc khi vẽ hộp nhóm
function openTpNhom(b, code, con = '') {
  tpnCur = { b: Number(b) || 0, code: code || '', con: con || '' };
  let dlg = $('#tpn-dlg');
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.id = 'tpn-dlg'; dlg.className = 'tp-dlg tpn-dlg';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => { if (e.target.dataset.close !== undefined) return dlg.close(); onTpTableClick(e); });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); dlg.close(); });
  }
  renderTpNhom();
  if (!dlg.open) dlg.showModal();
}
// V23.01.12.26: dòng có từ 2 nút trở lên -> gộp vào 1 nút "Thao tác ▾" (danh sách thả xuống); 1 nút thì giữ nguyên
function gopNut(root) {
  $$('td.tp-act', root).forEach((td) => {
    const bs = [...td.querySelectorAll(':scope > button')]; if (bs.length < 2) return;
    const wrap = document.createElement('div'); wrap.className = 'act-menu';
    wrap.innerHTML = '<button type="button" class="sm act-toggle" aria-haspopup="true" aria-expanded="false" title="Các thao tác của dòng này">Thao tác ▾</button><div class="act-list" role="menu" hidden></div>';
    const list = wrap.querySelector('.act-list');
    bs.forEach((b) => { if (/HĐ/.test(b.textContent)) b.textContent = b.textContent.replace(/HĐ/g, 'Hợp đồng'); b.classList.add('act-item'); b.setAttribute('role', 'menuitem'); list.appendChild(b); });
    td.appendChild(wrap);
  });
}
function dongMenuNut() { $$('.act-list:not([hidden])').forEach((l) => { l.hidden = true; l.previousElementSibling?.setAttribute('aria-expanded', 'false'); }); }
document.addEventListener('click', (e) => {
  const t = e.target.closest('.act-toggle');
  if (!t) { if (!e.target.closest('.act-list')) dongMenuNut(); else setTimeout(dongMenuNut, 0); return; }
  const l = t.nextElementSibling, mo = l.hidden; dongMenuNut(); if (!mo) return;
  l.hidden = false; t.setAttribute('aria-expanded', 'true');
  const r = t.getBoundingClientRect(), h = l.offsetHeight, w = l.offsetWidth; // đặt cố định theo nút (không bị khung bảng cắt)
  l.style.top = `${r.bottom + 4 + h > innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4}px`; l.style.left = `${Math.max(8, Math.min(r.right - w, innerWidth - w - 8))}px`;
}, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.querySelector('.act-list:not([hidden])')) { e.stopPropagation(); dongMenuNut(); } }, true);
addEventListener('scroll', dongMenuNut, true);
function renderTpNhom() {
  const dlg = $('#tpn-dlg'); if (!dlg || !TPV || !tpnCur) return;
  const { kTd, loaiCodes, loaiData, loaiBlock, so3, tt2, nhTen } = TPV, { b, code } = tpnCur;
  const codes = code ? [code] : loaiCodes(b);
  tpFullOpen = true; tpnCon = (code && tpnCur.con) || '';
  let rows = '', ds = [];
  try { rows = codes.map((cd, i) => loaiBlock(b, cd, `${i + 1}`)).join(''); ds = codes.map((cd) => loaiData(b, cd)); } finally { tpFullOpen = false; tpnCon = ''; }
  const v = (k) => ds.reduce((t, d) => t + d.v(k), 0), conTen = code && tpnCur.con ? NHOM().find((n) => n.code === code)?.sub.find((x) => x.code === tpnCur.con)?.ten || '' : '';
  const ten = `${b ? esc(hdCdtName(b)) : 'Chưa gắn HĐ CĐT'}${code ? ' · ' + esc(conTen || nhTen(code)) : ''}`;
  dlg.innerHTML = `<div class="tp-dlg-head"><div><div class="muted small">Chi tiết HĐ đầu vào · TĐ${kTd} · ${esc(dvU('trieu').ten)}, sau VAT</div><h3>${ten}</h3></div>
      <button class="ghost-dark" data-close title="Đóng (Esc)">✕</button></div>
    <div class="table-wrap"><table class="tp-table tp-full ${kTd === 1 ? 'tp-k1' : ''}"><thead><tr><th class="num">#</th><th>Hạng mục / Hợp đồng</th><th>Đối tác</th>
      <th class="num c-prev">${kTd > 1 ? `TĐ${kTd - 1}<br><span class="muted small">sau VAT</span>` : ''}</th><th class="num td-col-on">TĐ${kTd} · ${TD_TEN_NL[kTd]}<br><span class="muted small">sau VAT</span></th>
      <th class="num">${kTd === 1 ? 'Tỷ trọng' : `± so TĐ${kTd - 1}`}</th><th class="num">Đã thanh toán</th><th class="num">Còn lại</th><th></th></tr></thead>
      <tbody>${rows || '<tr><td colspan="9" class="empty">Chưa có gói / HĐ</td></tr>'}</tbody>
      <tfoot><tr class="tp-grand"><td></td><td class="tp-hd tp-hd0">TỔNG</td><td></td>${so3(v(kTd), kTd > 1 ? v(kTd - 1) : 0, 'strong')}${tt2(ds.reduce((t, d) => t + d.tt, 0), ds.reduce((t, d) => t + d.cl, 0), 'strong')}<td></td></tr></tfoot></table></div>
    ${TPV.edit && code ? `<div class="tpn-them"><button type="button" class="sm primary" data-nhhd="${esc(code)}|${b}">+ HĐ</button><button type="button" class="sm" data-nhcp="${esc(code)}|${b}">+ CP khác</button>${hintI(`${kTd === 1 ? 'Thêm vào TĐ1 (ký HĐ)' : `Phát sinh tại TĐ${kTd}: ${kTd === 2 ? 'TĐ1' : 'TĐ1, TĐ2'} = 0`}. CP khác: chi phí của nhóm không thuộc HĐ thầu phụ nào. Bấm số HĐ (hoặc Chi tiết) để mở bảng nhập HĐ/PL, điều chỉnh, thanh toán; ▸ ở gói: thu gọn / mở các HĐ; nút ở dòng nhóm: sửa gói / điều chỉnh / quyết toán cả nhóm.`)}</div>` : ''}
`;
  if (kTd === 1) $$('td.c-tt', dlg).forEach((td) => { td.innerHTML = '<span class="muted">—</span>'; });
  gopNut(dlg);
}
function renderTpCard() {
  const tatCa = costData.thau_phu;
  const kTd = tdDangChon();
  renderTpDcForm();
  { const fg = $('#tp-loc')?.closest('.tp-fg'); if (fg) fg.hidden = kTd !== 3; if (kTd !== 3) tpFilter.loc = ''; } // lọc quyết toán = việc của TĐ3
  const tdSum = (rows, k) => rows.reduce((a, c) => a + tpTdSv(c, k), 0);
  // Ô thứ 2: TĐ1 -> giá trị HT/QT như cũ; TĐ2 / TĐ3 -> tăng / giảm so với TĐ trước (chi phí tăng = đỏ)
  const ssCell = (a, b, strong = '') => { const d = Math.round(a - b);
    return d ? `<td class="num ${strong} ${d > 0 ? 'neg' : 'pos'}" title="So với TĐ${kTd - 1}">${d > 0 ? '▲ ' : '▼ '}${mtr(Math.abs(d))}</td>` : `<td class="num muted ${strong}" title="Không đổi so với TĐ${kTd - 1}">=</td>`; };
  const tong1 = () => tdSum(listHd, 1) + (gCodes.length ? gSum(1) : 0) + leTot; // tổng TĐ1 để tính tỷ trọng
  const pc1 = (x) => { const t = tong1(); return t ? ((x / t) * 100).toFixed(1).replace('.', ',') + '%' : '—'; };
  const c45 = (rows, qtSv, strong = '') => `<td class="num ${strong}">${mtr(tdSum(rows, kTd))}</td>` + (kTd === 1 ? `<td class="num muted ${strong}">${pc1(tdSum(rows, 1))}</td>` : ssCell(tdSum(rows, kTd), tdSum(rows, kTd - 1), strong));
  { const th = $('#tp-card .tp-table thead tr'); if (th) { const c = th.cells; // bảng chính: Nhóm · TĐk · ± · Còn lại
    c[1].innerHTML = `TĐ${kTd}<span class="tp-c-tdten"> · ${TD_TEN_NL[kTd]}</span><br><span class="muted small">sau VAT</span>`; c[1].className = 'num td-col-on';
    c[2].innerHTML = kTd === 1 ? 'Tỷ trọng' : `± so TĐ${kTd - 1}`; } }
  const daTag = (c) => (costAll && c.ma_du_an ? `<span class="c-da">${esc(c.ma_du_an)}</span>` : '');
  // Lọc theo loại HĐ: luôn hiện đủ 4 loại (kèm số lượng) để người dùng biết có thể tạo / chuyển loại
  const nhoms = HDV;
  const dem = (k) => (k ? tatCa.filter((c) => (c.nhom || 'thau_phu') === k).length : tatCa.length);
  // Chi phí mua lẻ (không HĐ) của vật tư / MMTB / nhân công – hiện kèm để bảng trên khớp cây chi phí bên dưới
  const leOf = (k) => (costData.items || []).filter((r) => r.nhom === k && !r.goi_id); // mua lẻ gắn gói nằm trong gói
  const coLe = (k) => (k ? leOf(k).length : LE_NHOM.some((x) => leOf(x).length));
  $('#tp-nhom').innerHTML = ['', ...nhoms].map((k) => `<button type="button" data-v="${k}" class="${tpFilter.nhom === k ? 'on' : ''} ${dem(k) || coLe(k) ? '' : 'zero'}" title="${k ? esc(TPN()[k]) : 'Tất cả loại'}${k && leOf(k).length ? ` · ${dem(k)} HĐ + ${leOf(k).length} dòng mua lẻ` : ''}">${k ? TP_NGAN[k] : 'Tất cả'} <span class="cnt">${dem(k)}${k && leOf(k).length ? '<i>+lẻ</i>' : ''}</span></button>`).join('');
  const all = tpFilter.nhom ? tatCa.filter((c) => (c.nhom || 'thau_phu') === tpFilter.nhom) : tatCa;
  const edit = can('hd') && !costAll;
  const nTT = (k) => all.filter((c) => (k === 'con' ? ['con', 'vuot'].includes(tpTT(c)) : tpTT(c) === k)).length;
  $$('#tp-loc button').forEach((b) => {
    b.classList.toggle('on', b.dataset.v === tpFilter.loc);
    b.innerHTML = { '': `Tất cả <span class="cnt">${all.length}</span>`, chua: `<i class="tp-dot d-chua"></i>Chưa QT <span class="cnt">${nTT('chua')}</span>`,
      con: `<i class="tp-dot d-con"></i>Đã QT · còn phải trả <span class="cnt">${nTT('con')}</span>`, du: `<i class="tp-dot d-du"></i>Đã QT · trả đủ <span class="cnt">${nTT('du')}</span>` }[b.dataset.v];
  });
  const q = normVn(tpFilter.q);
  const list = all.filter((c) =>
    (!tpFilter.loc || (tpFilter.loc === 'con' ? ['con', 'vuot'].includes(tpTT(c)) : tpTT(c) === tpFilter.loc)) &&
    (!q || normVn(`${c.so_ma} ${c.doi_tac} ${c.hang_muc || ''} ${c.ghi_chu} ${hdCdtName(c.hd_cdt_id)}`).includes(q)));
  const filtered = list.length !== tatCa.length;
  // HĐ đã gắn vào gói đang hiện ở khối Gói -> hiện ngay dưới gói của nó (không lặp ở nhóm HĐ CĐT); đang tìm / lọc QT thì để như thường
  const goiHienIds = q || tpFilter.loc ? new Set() : new Set((costData.du_tru || []).filter((r) => r.loai === 'ky' && dtrB1(r) && (!tpFilter.nhom || r.nhom === tpFilter.nhom)).map((r) => r.id));
  const listHd = list.filter((c) => !(c.goi_id && goiHienIds.has(c.goi_id)) && !(kTd === 1 && (c.goi_id || c.phat_sinh)));
  const sumOf = (rows, f) => rows.reduce((s, c) => s + c[f], 0);
  const T = { so_hd: listHd.length, hd_sau_vat: sumOf(listHd, 'hd_sau_vat'), qt_sau_vat: sumOf(listHd, 'qt_sau_vat'), da_tt: sumOf(listHd, 'da_tt'), con_lai: sumOf(listHd, 'con_lai') };
  $('#tp-total').innerHTML = `${mtr(costData.tong_tp.con_lai)} <small>${dvKey('trieu') === 'trieu' ? 'triệu' : dvU('trieu').ngan}</small>`;
  if ($('#tp-unit')) $('#tp-unit').textContent = `Đơn vị: ${dvU('trieu').ten} · sau VAT`;

  const groups = tpGroups(listHd);
  // V32: bảng gọn 3 tầng – HĐ CĐT -> Loại (nhóm chi phí) -> Gói / HĐ ngoài gói (HĐ đã gắn gói nằm dưới gói, thu gọn)
  const cdtOrd = new Map((costData.hd_cdt || []).map((h, i) => [h.id, i]));
  const cdtOf = (r) => (r.hd_cdt_id && cdtOrd.has(r.hd_cdt_id) ? r.hd_cdt_id : 0);
  const kyHien = q || tpFilter.loc ? [] : (costData.du_tru || []).filter((r) => r.loai === 'ky' && dtrB1(r) && (!tpFilter.nhom || r.nhom === tpFilter.nhom));
  const autoOpen = Boolean(q) || Boolean(tpFilter.loc);
  costKpiByTp(list, !tpFilter.loc && tpFilter.nhom && LE_NHOM.includes(tpFilter.nhom) ? leOf(tpFilter.nhom).reduce((a, r) => a + r.sau_vat, 0) : 0);
  // Mua lẻ – không HĐ: theo bộ lọc loại; ẩn khi đang lọc quyết toán / tìm kiếm
  const leNhoms = q || tpFilter.loc ? [] : LE_NHOM.filter((k) => (!tpFilter.nhom || tpFilter.nhom === k) && leOf(k).length);
  const leSv = (k) => leOf(k).reduce((a, r) => a + r.sau_vat, 0);
  const leTot = leNhoms.reduce((a, k) => a + leSv(k), 0);
  // ---- Gói chi phí / dự trù theo nhóm (cách tính giống Báo cáo: gói gắn HĐ / đã đóng chỉ tính ở TĐ1) ----
  const nhTen = (code) => TPN()[code] || NHOM().find((x) => x.code === code)?.ten || code;
  const svL = (r) => { const v = Number(r.so_tien) || 0; return v + Math.round((v * (Number(r.vat) || 0)) / 100); };
  const hdCua = (r) => tatCa.filter((c) => c.goi_id === r.id);
  const dtrAll = q || tpFilter.loc ? [] : (costData.du_tru || []).filter((r) => dtrB1(r) && (!tpFilter.nhom || r.nhom === tpFilter.nhom) && !(Number(r.td_ps) > kTd)); // V10.26.11.26: phát sinh tại TĐ sau -> ẩn
  const okK = (r, k) => !(Number(r.td_ps) > k);
  const nhomIdx = (x) => { const i = NHOM().findIndex((n) => n.code === x); return i < 0 ? 99 : i; };
  const gCodes = [...new Set(dtrAll.map((r) => r.nhom))].sort((x, y) => nhomIdx(x) - nhomIdx(y));
  // V27.12: gói TĐ2/3 = HĐ gắn + mua lẻ gắn + phần gói chưa chi hết (gói còn mở)
  const conG = (r, k = 3) => (k === 1 ? 0 : dtrRem(r, k, 'sv')); // V02.27.11.26: phần gói còn lại (gói mở = MAX(gói ± đ/c, HĐ + mua lẻ))
  const goiSv = (r, k) => { if (!okK(r, k)) return 0; const hd = hdCua(r); if (k === 1) return dtrRem(r, 1, 'sv') + leGoi(r.id, 'sau_vat', 1); return hd.reduce((t, c) => t + tpTdSv(c, k), 0) + leGoi(r.id, 'sau_vat', k) + conG(r, k); };
  const nhomSv = (code, k) => { const rs = dtrAll.filter((r) => r.nhom === code), S = (l, f = () => true) => rs.filter((r) => r.loai === l && f(r)).reduce((t, r) => t + svL(r), 0);
    if (k === 1) return rs.filter((r) => r.loai === 'ky').reduce((t, r) => t + goiSv(r, 1), 0);
    const kyR = rs.filter((r) => r.loai === 'ky'), kyI = new Set(kyR.map((r) => r.id)), t2 = kyR.reduce((t, r) => t + conG(r, k), 0) + S('dc', (x) => !kyI.has(x.goi_ref)), hdK = kyR.reduce((t, r) => t + hdCua(r).reduce((u, c) => u + tpTdSv(c, k), 0) + leGoi(r.id, 'sau_vat', k), 0);
    return (k === 2 ? t2 : rs.some((r) => r.loai === 'qt') ? S('qt') : t2) + hdK; };
  const nhomHd = (code) => dtrAll.filter((r) => r.nhom === code && r.loai === 'ky').flatMap(hdCua);
  // Theo HĐ CĐT (b): đợt điều chỉnh / quyết toán cả nhóm thuộc HĐ CĐT chung của các gói trong nhóm (khác nhau -> "chưa gắn")
  const chuNhom = (code) => { const ks = [...new Set(dtrAll.filter((r) => r.nhom === code && r.loai === 'ky').map(cdtOf))]; return ks.length === 1 ? ks[0] : 0; };
  const nhomSvB = (code, k, b) => { const rs = dtrAll.filter((r) => r.nhom === code), own = chuNhom(code) === b, kyB = rs.filter((r) => r.loai === 'ky' && cdtOf(r) === b);
    const S = (arr) => arr.reduce((t, r) => t + svL(r), 0), hdK = kyB.reduce((t, r) => t + hdCua(r).reduce((u, c) => u + tpTdSv(c, k), 0) + leGoi(r.id, 'sau_vat', k), 0);
    if (k === 1) return kyB.reduce((t, r) => t + goiSv(r, 1), 0);
    const kyI = new Set(rs.filter((r) => r.loai === 'ky').map((r) => r.id)), t2 = kyB.reduce((t, r) => t + conG(r, k), 0) + (own ? S(rs.filter((r) => r.loai === 'dc' && !kyI.has(r.goi_ref))) : 0);
    return (k === 3 && rs.some((r) => r.loai === 'qt') ? (own ? S(rs.filter((r) => r.loai === 'qt')) : 0) : t2) + hdK; };
  const bks = [...new Set([...groups.map((g) => g.k), ...kyHien.map(cdtOf), ...dtrAll.filter((r) => r.loai !== 'ky').map((r) => chuNhom(r.nhom))])]
    .sort((a, b) => (a ? cdtOrd.get(a) : 1e6) - (b ? cdtOrd.get(b) : 1e6));
  const gSum = (k) => gCodes.reduce((t, c) => t + nhomSv(c, k), 0);
  const gTT = gCodes.reduce((t, c) => t + sumOf(nhomHd(c), 'da_tt'), 0), gCL = gCodes.reduce((t, c) => t + sumOf(nhomHd(c), 'con_lai'), 0);
  const kySv = (c) => (c.lines || []).filter((l) => (Number(l.td_ps) || 1) < 3).reduce((a, l) => { const v = Number(l.gia_tri_ky ?? l.gia_tri) || 0; return a + v + Math.round((v * (Number(l.vat) || 0)) / 100); }, 0);
  // ---- Ô số dùng chung: TĐ trước | TĐ đang chọn | ± (TĐ1: tỷ trọng) ----
  const so3 = (cur, prev, strong = '', prevTxt = null) => `<td class="num muted c-prev ${strong}">${prevTxt ?? mtr(prev)}</td><td class="num ${strong}">${mtr(cur)}</td>` +
    (kTd === 1 ? `<td class="num muted ${strong}">${pc1(cur)}</td>` : ssCell(cur, prev, strong));
  const tt2 = (tt, cl, strong = '') => `<td class="num c-tt ${strong}">${mtr(tt)}</td><td class="num c-tt ${strong} ${cl < 0 ? 'neg' : ''}">${mtr(cl)}</td>`;
  const ttNone = '<td class="num muted">—</td><td class="num muted">—</td>';
  const plTag = (c) => (c.so_pl ? `<span class="tp-pl" title="HĐ có ${c.so_pl} phụ lục">+${c.so_pl} PL</span>` : '');
  const stTd3 = (c) => (kTd === 3 ? (([cls, lab, tip]) => `<span class="tp-st ${cls}" title="${tip}">${lab}</span>`)(TP_TT[tpTT(c)]) : '');
  const soMa = (c) => `<b class="tp-open so-ma-pick" data-tp="${c.id}" title="${esc([c.hang_muc, c.ghi_chu].filter(Boolean).join(' · ') || 'Chưa ghi hạng mục')} – nhấp đúp để mở chi tiết">${esc(c.so_ma)}</b>`;
  const actHd = (c) => `<td class="row-actions tp-act"><button class="sm" data-tpopen="${c.id}">Chi tiết</button></td>`;
  // HĐ nằm dưới gói: TĐ1 của HĐ = giá trị ký (gói giữ tạm tính); ± ở TĐ2 = so giá trị ký
  const hdGoiRow = (c) => { const cur = tpTdSv(c, kTd), prev = kTd === 2 ? kySv(c) : tpTdSv(c, kTd - 1);
    return `<tr class="tv-child tp-r-hd tp-r-in" data-tpid="${c.id}"><td class="num muted"></td>
      <td class="tp-hd"><div class="tp-l1"><span class="muted tp-arr">↳</span>${daTag(c)}${soMa(c)}${plTag(c)}${stTd3(c)}${pvCost.filter((x) => x.hd_id === c.id).map((x) => ` <button type="button" class="tp-pv-tag" data-pvsua="${x.id}" title="Phần việc của gói – giá trị lấy theo HĐ này (HĐ + PL). Bấm để xem / sửa">${esc(x.ten)}</button>`).join('')}</div><div class="tp-m-dt">${esc(c.doi_tac)}</div></td>
      <td class="c-dt tp-dt">${esc(c.doi_tac)}</td>
      ${so3(cur, prev, '', kTd === 2 ? `<span class="tp-ky" title="Giá trị ký của HĐ (TĐ1 của gói là giá trị tạm tính)">ký</span> ${mtr(prev)}` : null)}
      ${tt2(c.da_tt, c.con_lai)}${actHd(c)}</tr>`; };
  // HĐ không thuộc gói (có từ TĐ1, hoặc phát sinh ngoài TĐ1)
  const hdRow = (c, stt) => { const cur = tpTdSv(c, kTd), prev = kTd > 1 ? tpTdSv(c, kTd - 1) : 0;
    return `<tr class="tv-child tp-r-hd" data-tpid="${c.id}"><td class="num muted">${stt}</td>
      <td class="tp-hd"><div class="tp-l1"><span class="grp-sp"></span>${daTag(c)}${soMa(c)}${plTag(c)}${c.phat_sinh ? '<span class="tp-ps" title="Phát sinh ngoài TĐ1 (tạo ở TĐ2): TĐ1 = 0">Phát sinh</span>' : ''}${stTd3(c)}</div><div class="tp-m-dt">${esc(c.doi_tac)}</div></td>
      <td class="c-dt tp-dt">${esc(c.doi_tac)}</td>
      ${so3(cur, prev, '', kTd === 2 && c.phat_sinh ? '—' : null)}
      ${tt2(c.da_tt, c.con_lai)}${actHd(c)}</tr>`; };
  const goiRow = (r, stt, coQt) => {
    const hd = hdCua(r), qtNhom = kTd === 3 && coQt && !hd.length, coCon = kTd > 1 && hd.length > 0, mo = coCon && (autoOpen || (tpFullOpen ? !tpOpen.has('grc:' + r.id) : tpOpen.has('gr:' + r.id)));
    const tam = !r.la_cp && (kTd === 1 || (!hd.length && r.tinh_trang !== 'dong')), dong = kTd > 1 && r.tinh_trang === 'dong';
    const chip = (leGoi(r.id) ? `<span class="tp-ps" title="Mua lẻ đã gắn gói (sau VAT)${kTd > 1 ? ' – TĐ' + kTd + ' = mua lẻ + phần gói chưa mua hết' : ''}">Mua lẻ ${mtr(leGoi(r.id))}</span> ` : '') + (r.la_cp ? ' <span class="tp-cpk-tag" title="Chi phí khác của nhóm (không thuộc HĐ thầu phụ nào)">CP khác</span>' : '') + (Number(r.td_ps) > 1 ? ` <span class="tp-ps" title="Phát sinh tại TĐ${r.td_ps}: TĐ trước = 0">Phát sinh TĐ${r.td_ps}</span>` : '') + (tam ? '<span class="st st-tam-tinh">Tạm tính</span>' : dong ? '<span class="st st-tam-dung" title="Gói không dùng nữa: TĐ2, TĐ3 = 0 (TĐ1 giữ nguyên)">Đã đóng</span>' : '');
    // V20.27.11.26: gói còn mở, đã có HĐ – phần dự trù CHƯA KÝ HĐ (vẫn tính vào TĐ2 / TĐ3; không ký thêm: Đóng gói)
    const chuaKy = kTd > 1 && hd.length && !r.la_cp && r.tinh_trang !== 'dong' ? conG(r, kTd) : 0;
    const dt = coCon ? (hd.length === 1 ? esc(hd[0].doi_tac || hd[0].so_ma) : `<button type="button" class="link-btn" data-tpgr="${r.id}" title="${esc([...new Set(hd.map((c) => c.doi_tac || c.so_ma))].join(', '))}">${hd.length} HĐ ${mo ? '▾' : '▸'}</button>`)
      : `<span class="muted">${kTd === 1 ? '' : 'Chưa có HĐ'}</span>`;
    return `<tr class="tv-child tp-r-goi ${tam && kTd > 1 ? 'tp-r-tam' : ''}"><td class="num muted">${stt}</td>
      <td class="tp-hd"><div class="tp-l1">${coCon ? `<button class="grp-toggle" data-tpgr="${r.id}" title="${mo ? 'Thu gọn các HĐ của gói' : 'Mở các HĐ của gói'}">${mo ? '▾' : '▸'}</button>` : '<span class="grp-sp"></span>'}${r.la_cp ? `<button type="button" class="link-btn tp-cpk-ten" data-cpkopen="${r.id}" title="Mở CP khác: giá trị, điều chỉnh, quyết toán, thanh toán"><b>${esc(r.noi_dung || 'CP khác')}</b></button>` : `<b title="Gói chi phí · tạm tính trước VAT ${money(r.so_tien)} đ · VAT ${Number(r.vat) || 0}%">${esc(r.noi_dung || 'Gói #' + r.id)}</b>`}${chip}${chuaKy > 0 ? ` <span class="tp-ps tp-chuaky" title="Gói còn mở: phần dự trù chưa ký HĐ vẫn tính vào chi phí TĐ${kTd}. Ký đủ rồi thì bấm Đóng gói (TĐ = HĐ đã ký + mua lẻ)">chưa ký HĐ ${mtr(chuaKy)}</span>` : ''}</div><div class="tp-m-dt">${dt}</div></td>
      <td class="c-dt tp-dt">${dt}</td>
      ${qtNhom ? `<td class="num muted c-prev">${mtr(goiSv(r, 2))}</td><td class="num muted" title="Nhóm đã quyết toán – TĐ3 theo số quyết toán của nhóm">theo QT nhóm</td><td class="num muted">—</td>` : so3(goiSv(r, kTd), kTd > 1 ? goiSv(r, kTd - 1) : 0)}
      ${r.la_cp ? tt2(leGoi(r.id), goiSv(r, kTd) - leGoi(r.id)) : hd.length ? tt2(sumOf(hd, 'da_tt'), sumOf(hd, 'con_lai')) : ttNone}
      <td class="row-actions tp-act">${edit && !r.la_cp && kTd < 3 && r.tinh_trang !== 'dong' ? `<button class="sm" data-pvthem="${r.id}" title="Chia gói thành phần việc (thầu phụ / nhà cung cấp dự kiến → ký HĐ). Tổng phần việc vượt gói thì gói tự tăng">+ Phần việc</button>` : ''}${r.la_cp ? `<button class="sm" data-cpkopen="${r.id}" title="Sửa giá trị, điều chỉnh TĐ2, quyết toán / chốt TĐ3, ghi chi, xoá">Chi tiết</button>` : ''}${edit && kTd === 2 && !coQt && r.tinh_trang !== 'dong' && !r.la_cp ? `<button class="sm primary" data-goihd="${r.id}" title="Thêm HĐ thật cho gói này (nhiều nhà thầu: thêm nhiều HĐ; HĐ thay giá trị tạm tính của gói)">+ HĐ</button><button class="sm" data-goidc="${r.id}" title="Điều chỉnh số dự trù TĐ2 của riêng gói này (gõ số mới)">± Gói</button>` : ''}${edit && kTd === 2 && !coQt && !r.la_cp ? `<button class="sm" data-goidong="${r.id}" data-tt="${r.tinh_trang === 'dong' ? '' : 'dong'}" title="${r.tinh_trang === 'dong' ? 'Tính lại gói vào TĐ2' : 'Không ký thêm: TĐ2 = HĐ đã ký + mua lẻ (chưa có HĐ thì = 0) · TĐ1 giữ nguyên'}">${r.tinh_trang === 'dong' ? 'Mở lại' : 'Đóng gói'}</button>` : ''}</td></tr>` +
      (mo ? hd.map(hdGoiRow).join('') : '') + pvRows(r, coQt, mo ? new Set(hd.map((c) => c.id)) : new Set());
  };
  // V06.01.12.26: phần việc chưa ký HĐ của gói (khu Gói & Thầu phụ) + còn lại chưa giao – chỉ để xem; + HĐ: tạo HĐ cho phần việc
  const pvRows = (r, coQt, hdHien = new Set()) => { // hdHien: HĐ đang hiện ngay dưới gói (phần việc đã ký của HĐ đó hiện bằng nhãn trên dòng HĐ)
    const ds = r.la_cp ? [] : pvCuaGoi(r.id); if (!ds.length) return '';
    // V20.01.12.26: đã ký + nối HĐ -> giá trị HĐ sau VAT tại TĐ đang xem (TĐ1 = giá trị ký, TĐ2 = sau điều chỉnh, TĐ3 = quyết toán; VAT theo HĐ); chưa ký -> giá trị phần việc × VAT gói
    const vat = 1 + (Number(r.vat) || 0) / 100, hdOf = (x) => (x.trang_thai === 'da_ky' && x.hd_id ? (costData.thau_phu || []).find((c) => c.id === x.hd_id) : null);
    const svK = (x, k) => { const h = hdOf(x); return h ? (k === 1 ? kySv(h) : tpTdSv(h, k)) : Math.round((Number(x.gia_tri) || 0) * vat); }, sv = (x) => svK(x, kTd);
    const coHd = edit && kTd === 2 && !coQt && r.tinh_trang !== 'dong';
    const goiDong = kTd > 1 && r.tinh_trang === 'dong'; // V11.01.12.26: gói đã đóng -> phần việc chưa ký không tính (chỉ HĐ đã ký + mua lẻ)
    const le = leGoi(r.id, 'sau_vat', kTd); // mua lẻ đã gắn gói (đã chi, không phải phần việc)
    const G = goiSv(r, kTd), giao = ds.reduce((a, x) => a + sv(x), 0), con = G - giao - le;
    // phần việc chưa ký của gói đã đóng: mờ, không giá trị, không tính
    const pvDong = (x) => `<tr class="tv-child tp-r-pv tp-r-pv-dong"><td class="num muted"></td>
      <td class="tp-hd"><div class="tp-l1"><span class="muted tp-arr">·</span><span class="tp-pv-ten">${esc(x.ten)}</span> <span class="pv-st pv-s0" title="Gói đã đóng – không ký thêm HĐ; phần việc này không tính vào chi phí (Mở lại gói thì tính lại)">Không ký (gói đóng)</span></div><div class="tp-m-dt">${esc(x.doi_tac || '')}</div></td>
      <td class="c-dt tp-dt">${x.doi_tac ? esc(x.doi_tac) : '<span class="muted">—</span>'}</td>
      <td class="num muted c-prev"><s>${x.gia_tri === null || x.gia_tri === undefined ? '' : mtr(Math.round((Number(x.gia_tri) || 0) * (1 + (Number(r.vat) || 0) / 100)))}</s></td><td class="num muted" title="Không tính – gói đã đóng">—</td><td class="num muted"></td>
      <td class="num muted">—</td><td class="num muted">—</td>
      <td class="row-actions tp-act"><button class="sm" data-pvls="${x.id}" title="Lịch sử phần việc (không xoá được)">Lịch sử</button></td></tr>`;
    const gtPv = (x) => (x.gia_tri === null || x.gia_tri === undefined ? 'chưa có giá' : mtr(sv(x))), pcG = (x) => (G && x.gia_tri ? Math.round((sv(x) / G) * 100) + '%' : '');
    // V19.01.12.26: phần việc đã ký HĐ mà HĐ không hiện dưới gói (TĐ1, gói thu gọn) -> vẫn hiện (nền xanh, "Đã ký HĐ · số HĐ") để cộng đủ, khớp "còn lại chưa giao"
    const pvKy = (x) => { const h = (costData.thau_phu || []).find((c) => c.id === x.hd_id); return `<tr class="tv-child tp-r-pv tp-r-pv-ky"><td class="num muted"></td>
      <td class="tp-hd"><div class="tp-l1"><span class="muted tp-arr">·</span><span class="tp-pv-ten">${esc(x.ten)}</span>${kTd > 1 && G && x.gia_tri ? ` <span class="muted small">${pcG(x)} gói</span>` : ''} <span class="pv-st pv-s2" title="Phần việc đã ký HĐ – giá trị theo HĐ (HĐ + PL)">✓ Đã ký HĐ</span>${h ? ` <button type="button" class="link-btn small" data-tpopen="${h.id}" title="Mở HĐ đầu vào">${esc(h.so_ma)}</button>` : ''}</div><div class="tp-m-dt">${esc(x.doi_tac || '')}</div></td>
      <td class="c-dt tp-dt">${x.doi_tac ? esc(x.doi_tac) : '<span class="muted">—</span>'}</td>
      <td class="num c-prev">${kTd > 1 ? mtr(svK(x, kTd - 1)) : ''}</td><td class="num" title="Đã ký HĐ – giá trị HĐ sau VAT tại TĐ${kTd}${h ? ' (HĐ ' + esc(h.so_ma) + ')' : ''}">${gtPv(x)}</td>${kTd === 1 ? `<td class="num muted small">${pcG(x)}</td>` : ssCell(svK(x, kTd), svK(x, kTd - 1))}
      <td class="num muted">—</td><td class="num muted">—</td>
      <td class="row-actions tp-act">${edit && kTd < 3 ? `<button class="sm" data-pvsua="${x.id}" title="Xem / sửa phần việc">Sửa</button>` : ''}<button class="sm" data-pvls="${x.id}" title="Lịch sử phần việc (không xoá được)">Lịch sử</button></td></tr>`; };
    const dong = ds.filter((x) => !(x.trang_thai === 'da_ky' && x.hd_id && hdHien.has(x.hd_id))).map((x) => x.trang_thai === 'da_ky' && x.hd_id ? pvKy(x) : goiDong ? pvDong(x) : `<tr class="tv-child tp-r-pv"><td class="num muted"></td>
      <td class="tp-hd"><div class="tp-l1"><span class="muted tp-arr">·</span><span class="tp-pv-ten">${esc(x.ten)}</span>${kTd > 1 && G && x.gia_tri ? ` <span class="muted small">${pcG(x)} gói</span>` : ''} <span class="pv-st ${{ chua: 'pv-s0', du_kien: 'pv-s1', da_ky: 'pv-s2' }[x.trang_thai] || ''}">${PV_TT[x.trang_thai] || ''}</span></div><div class="tp-m-dt">${esc(x.doi_tac || '')}</div></td>
      <td class="c-dt tp-dt">${x.doi_tac ? esc(x.doi_tac) : '<span class="muted">—</span>'}</td>
      <td class="num muted c-prev">${kTd > 1 ? gtPv(x) : ''}</td><td class="num muted" title="Phần việc · trước VAT ${x.gia_tri === null || x.gia_tri === undefined ? 'chưa có giá' : money(x.gia_tri)} · phần việc là 1 số chung cho TĐ1 → TĐ3">${gtPv(x)}</td><td class="num muted small">${kTd === 1 ? pcG(x) : '='}</td>
      <td class="num muted">—</td><td class="num muted">—</td>
      <td class="row-actions tp-act">${coHd ? `<button class="sm" data-pvhd="${x.id}" data-goi="${r.id}" title="Tạo HĐ cho phần việc này: tự điền đối tác, giá trị; lưu xong phần việc chuyển Đã ký HĐ">+ HĐ</button>` : ''}${edit && kTd < 3 ? `<button class="sm" data-pvsua="${x.id}" title="Sửa tên, trạng thái, đối tác, giá trị">Sửa</button>` : ''}<button class="sm" data-pvls="${x.id}" title="Lịch sử phần việc (không xoá được)">Lịch sử</button>${edit && kTd < 3 ? `<button class="sm danger" data-pvxoa="${x.id}" title="Xoá phần việc (giữ lịch sử)">Xoá</button>` : ''}</td></tr>`).join('');
    if (goiDong) return dong + `<tr class="tv-child tp-r-pv tp-r-pvcon"><td class="num muted"></td><td class="tp-hd"><div class="tp-l1"><span class="muted tp-arr">·</span><i>Gói đã đóng: chỉ tính HĐ đã ký + mua lẻ – phần việc chưa ký không tính</i></div></td><td class="c-dt tp-dt"></td>
      <td class="num muted c-prev"></td><td class="num muted"></td><td class="num muted"></td><td class="num muted"></td><td class="num muted"></td><td class="row-actions tp-act"><button class="sm" data-pvlsg="${r.id}" title="Lịch sử mọi phần việc của gói">Lịch sử gói</button></td></tr>`;
    const leRow = le ? `<tr class="tv-child tp-r-pv tp-r-pvle"><td class="num muted"></td><td class="tp-hd"><div class="tp-l1"><span class="muted tp-arr">·</span><span class="tp-pv-ten">Mua lẻ đã chi</span> <span class="muted small">(gắn gói, không qua HĐ)</span></div></td><td class="c-dt tp-dt"></td>
      <td class="num muted c-prev">${kTd > 1 ? mtr(leGoi(r.id, 'sau_vat', kTd - 1)) : ''}</td><td class="num">${mtr(le)}</td><td class="num muted small">${kTd === 1 && G ? Math.round((le / G) * 100) + '%' : ''}</td><td class="num muted"></td><td class="num muted"></td><td class="row-actions tp-act"></td></tr>` : '';
    return dong + leRow + `<tr class="tv-child tp-r-pv tp-r-pvcon"><td class="num muted"></td><td class="tp-hd"><div class="tp-l1"><span class="muted tp-arr">·</span><i>${con < 0 ? 'Phần việc vượt gói' : 'Còn lại chưa giao'}</i></div></td><td class="c-dt tp-dt"></td>
      <td class="num muted c-prev"></td><td class="num muted ${con < 0 ? 'neg' : ''}"><i>${mtr(Math.abs(con))}</i></td><td class="num muted small">${kTd === 1 && G ? Math.round((Math.abs(con) / G) * 100) + '%' : ''}</td><td class="num muted"></td><td class="num muted"></td><td class="row-actions tp-act"><button class="sm" data-pvlsg="${r.id}" title="Lịch sử mọi phần việc của gói">Lịch sử gói</button></td></tr>`;
  };
  // Số liệu 1 loại (nhóm) trong 1 HĐ CĐT: gói + đợt điều chỉnh nhóm + HĐ ngoài gói
  const loaiData = (b, code) => {
    let rows = (groups.find((g) => g.k === b)?.rows || []).filter((c) => (c.nhom || 'thau_phu') === code);
    const rs = dtrAll.filter((r) => r.nhom === code), own = chuNhom(code) === b;
    let ky = rs.filter((r) => r.loai === 'ky' && cdtOf(r) === b), dc = own && kTd > 1 ? rs.filter((r) => r.loai === 'dc' && !rs.some((g) => g.loai === 'ky' && g.id === r.goi_ref)) : [];
    const coQt = rs.some((r) => r.loai === 'qt');
    // V07.28.11.26: hộp mở từ dòng con (VD Vật tư phụ) -> chỉ gói / HĐ của hạng mục đó; dòng con đầu (Vật tư chính) gồm cả HĐ không gắn gói và điều chỉnh cả nhóm
    const con = tpnCon && DTCP_TACH[code] ? tpnCon : '', dau = con && con === DTCP_TACH[code][0];
    if (con) { ky = ky.filter((r) => dtcpConOf(r, code) === con); dc = dc.filter((r) => (r.nhom_con || DTCP_TACH[code][0]) === con); if (!dau) rows = []; } // điều chỉnh cả nhóm theo hạng mục ghi trên dòng
    const hdG = ky.flatMap(hdCua);
    return { rows, ky, dc, coQt, own, hdG, v: (k) => (con ? ky.reduce((a, r) => a + goiSv(r, k), 0) + dc.reduce((a, r) => a + svL(r), 0) : nhomSvB(code, k, b)) + tdSum(rows, k),
      // V03.28.11.26: cộng cả CP khác (đã trả = lần thanh toán, còn lại = giá trị TĐ − đã trả) – khớp dòng CP khác
      tt: sumOf(rows, 'da_tt') + sumOf(hdG, 'da_tt') + ky.filter((r) => r.la_cp).reduce((a, r) => a + leGoi(r.id), 0),
      cl: sumOf(rows, 'con_lai') + sumOf(hdG, 'con_lai') + ky.filter((r) => r.la_cp).reduce((a, r) => a + goiSv(r, kTd) - leGoi(r.id), 0) };
  };
  const loaiCodes = (b) => [...new Set([...gCodes.filter((code) => dtrAll.some((r) => r.nhom === code && r.loai === 'ky' && cdtOf(r) === b) || (chuNhom(code) === b && dtrAll.some((r) => r.nhom === code && r.loai !== 'ky'))),
    ...(groups.find((g) => g.k === b)?.rows || []).map((c) => c.nhom || 'thau_phu')])].sort((x, y) => nhomIdx(x) - nhomIdx(y));
  const loaiBlock = (b, code, stt) => {
    const d = loaiData(b, code), key = `loai:${b}:${code}`, mo = autoOpen || !tpOpen.has(key + ':dong');
    const nHd = d.hdG.length + d.rows.length, dcSv = d.dc.reduce((t, r) => t + svL(r), 0);
    const nut = gCodes.includes(code) ? `<button class="sm" data-goinhom="${esc(code)}" title="${kTd === 1 ? 'Thêm / sửa / xóa gói của nhóm' : kTd === 2 ? 'Điều chỉnh cả nhóm (nhiều đợt)' : 'Quyết toán cả nhóm'}">${!(can('hd') && !costAll) ? 'Xem gói' : kTd === 1 ? 'Sửa gói' : kTd === 2 ? '± Nhóm' : 'QT nhóm'}</button>` : '';
    return `<tr class="tv-sub-row tp-r-loai"><td class="num muted">${stt}</td>
      <td class="tp-hd tp-hd0"><div class="tp-l1"><button class="grp-toggle" data-tploai="${esc(key)}" title="${mo ? 'Thu gọn' : 'Mở'}">${mo ? '▾' : '▸'}</button><span class="tp-kind tp-k-${esc(code)}">${esc(nhTen(code))}</span></div></td>
      <td class="c-dt tp-dt muted small">${[d.ky.length ? `${d.ky.length} gói` : '', nHd ? `${nHd} HĐ` : ''].filter(Boolean).join(' · ') || 'chưa có gói / HĐ'}${d.coQt && kTd === 3 ? ' · 🔒 đã QT nhóm' : ''}</td>
      ${so3(d.v(kTd), kTd > 1 ? d.v(kTd - 1) : 0, 'strong')}${tt2(d.tt, d.cl, 'strong')}
      <td class="row-actions tp-act">${nut}</td></tr>` +
      (!mo ? '' : d.ky.map((r, i) => goiRow(r, `${stt}.${i + 1}`, d.coQt)).join('') +
        (d.dc.length ? `<tr class="tv-child tp-r-goi"><td class="num muted">${stt}.±</td>
      <td class="tp-hd"><div class="tp-l1"><span class="grp-sp"></span><b title="Đợt điều chỉnh không gắn gói nào (cộng thẳng vào nhóm). Đợt gõ ở bảng DT-CP TĐ2 trước đây (kiểu ± cộng thêm) nằm ở đây">Điều chỉnh cả nhóm</b><span class="muted small">${d.dc.length} đợt</span>${edit && kTd === 2 && d.dc.some((x) => x.dtcp) ? `<button class="sm" data-gopdc="${esc(code)}" title="Chuyển các đợt gõ ở bảng DT-CP vào gói cùng hạng mục (VD DT-CP · Vật tư phụ)">Gộp vào gói</button>` : ''}</div></td><td></td>
      ${kTd === 3 && d.coQt ? `<td class="num muted c-prev">${mtr(dcSv)}</td><td class="num muted">theo QT nhóm</td><td class="num muted">—</td>` : so3(dcSv, kTd === 2 ? 0 : dcSv)}
      ${ttNone}<td></td></tr>` : '') +
        d.rows.map((c, i) => hdRow(c, `${stt}.${d.ky.length + i + 1}`)).join(''));
  };
  // V33: bảng chính chỉ hiện NHÓM CHÍNH (HĐ CĐT -> Loại). Nhấp đúp nhóm -> hộp chi tiết đầy đủ (gói, HĐ, TĐ trước, ±, đã TT, còn lại).
  //  Trong hộp: bấm số HĐ -> bảng nhập liệu HĐ. Đang tìm / lọc QT: hiện luôn các HĐ khớp dưới nhóm.
  const tienCl = (cl, strong = '') => (kTd === 1 ? '<td class="num muted">—</td>' : `<td class="num ${strong} ${cl < 0 ? 'neg' : ''}">${mtr(cl)}</td>`);
  const ss2 = (cur, prev, strong = '') => (kTd === 1 ? `<td class="num muted ${strong}">${pc1(cur)}</td>` : ssCell(cur, prev, strong).replace('<td ', `<td title="TĐ${kTd - 1}: ${dvT(prev, 'trieu')} → TĐ${kTd}: ${dvT(cur, 'trieu')}" `));
  const hdGon = (c) => `<tr class="tp-c-hd" data-tpid="${c.id}"><td class="tp-c-ten"><span class="tp-c-in2"></span><b class="tp-open so-ma-pick" data-tp="${c.id}" title="Nhấp đúp để mở bảng nhập">${esc(c.so_ma)}</b><span class="muted"> · ${esc(c.doi_tac || '')}</span></td>
      <td class="num">${mtr(tpTdSv(c, kTd))}</td>${ss2(tpTdSv(c, kTd), kTd > 1 ? tpTdSv(c, kTd - 1) : 0)}${tienCl(c.con_lai)}</tr>`;
  const bodyHtml = bks.map((b) => {
    const codes = loaiCodes(b), ds = codes.map((code) => loaiData(b, code)), open = autoOpen || !tpOpen.has(`cdt:${b}:dong`);
    const vB = (k) => ds.reduce((t, d) => t + d.v(k), 0), clB = ds.reduce((t, d) => t + d.cl, 0);
    const nGoi = ds.reduce((t, d) => t + d.ky.length, 0), nHd = ds.reduce((t, d) => t + d.hdG.length + d.rows.length, 0);
    return `<tr class="tp-c-cdt ${b ? '' : 'tp-c-warn'}" data-tpn="${b}" title="Nhấp đúp để xem chi tiết đầy đủ"><td class="tp-c-ten"><button class="grp-toggle" data-tpcdt="${b}" title="${open ? 'Thu gọn' : 'Mở'}">${open ? '▾' : '▸'}</button>${b ? `<span class="kind-tag kind-hd">HĐ CĐT</span><b>${esc(hdCdtName(b).replace(/^HĐ\s+/, ''))}</b>` : '<span class="st st-tam-tinh">Chưa gắn HĐ CĐT</span>'}<span class="tp-c-dem">${[nGoi ? `${nGoi} gói` : '', nHd ? `${nHd} HĐ` : ''].filter(Boolean).join(' · ')}</span></td>
      <td class="num strong">${mtr(vB(kTd))}</td>${ss2(vB(kTd), kTd > 1 ? vB(kTd - 1) : 0, 'strong')}${tienCl(clB, 'strong')}</tr>` +
      (!open ? '' : codes.map((code, i) => { const d = ds[i], nTam = kTd > 1 ? d.ky.filter((r) => !hdCua(r).length && r.tinh_trang !== 'dong').length : 0;
        return `<tr class="tp-c-loai" data-tpn="${b}" data-tpncode="${esc(code)}" title="Nhấp đúp để xem chi tiết ${esc(nhTen(code))}"><td class="tp-c-ten"><span class="tp-c-in"></span><span class="tp-kind tp-k-${esc(code)}">${esc(nhTen(code))}</span>${nTam ? `<span class="st st-tam-tinh" title="${nTam} gói chưa có HĐ – giá trị tạm tính">${nTam} tạm tính</span>` : ''}${d.rows.some((c) => c.phat_sinh) ? '<span class="tp-ps" title="Có HĐ phát sinh ngoài TĐ1">Phát sinh</span>' : ''}<span class="tp-c-xem">Chi tiết ›</span></td>
      <td class="num">${mtr(d.v(kTd))}</td>${ss2(d.v(kTd), kTd > 1 ? d.v(kTd - 1) : 0)}${tienCl(d.cl)}</tr>` +
        (autoOpen ? [...d.hdG, ...d.rows].map(hdGon).join('') : ''); }).join(''));
  }).join('');
  const leHtml = !leNhoms.length ? '' : `<tr class="tp-c-cdt tp-c-le" data-tple="1" title="Nhấp đúp để xem các dòng mua lẻ ở bảng chi phí"><td class="tp-c-ten"><span class="grp-sp"></span><span class="kind-tag tp-le-tag">Mua lẻ</span><b>Không có HĐ</b><span class="tp-c-dem">${leNhoms.reduce((a, k) => a + leOf(k).length, 0)} dòng</span></td>
      <td class="num strong">${mtr(leTot)}</td>${ss2(leTot, leTot, 'strong')}${tienCl(0, 'strong')}</tr>`;
  const gT = (k) => (gCodes.length ? gSum(k) : 0), totK = (k) => tdSum(listHd, k) + gT(k) + leTot;
  // V18.17: chia 3 khối như Báo cáo – I. Trực tiếp (HĐ CĐT → loại) · II. Gián tiếp · III. Tài chính (từng khoản: dự trù TĐ, ± so TĐ trước, còn lại; nút điều chỉnh / đóng / chốt)
  const coKhoi = !q && !tpFilter.loc && !tpFilter.nhom && !costAll;
  const KSall = coKhoi ? ptKhoan() : [], kyAll = new Set(KSall.map((x) => x.r.id));
  const cpK = (kh, k) => costData.cp_khoi?.[kh]?.[k - 1] || 0;
  const itemsK = (kh) => (costData.items || []).filter((r) => { const n = NHOM().find((x) => x.code === r.nhom); return n?.khoi === kh && !n.sub.find((sc) => sc.code === r.nhom_con)?.khong_tinh_cp; });
  const svX = (x, v0) => v0 + Math.round((v0 * (Number(x.r.vat) || 0)) / 100);
  // V20.17: bảng CHỈ ĐỂ XEM, mặc định gọn: Khối (I / II / III) ▸ Nhóm ▸ Khoản (1 dòng); bấm tên khoản -> hộp chi tiết (nhập ở form "Nhập chi phí")
  const khoiSec = (kh, no) => {
    const ks = KSall.filter((x) => x.khoi === kh), its = itemsK(kh), daChi = its.reduce((a, r) => a + (Number(r.sau_vat) || 0), 0);
    const pt = costData.pt_td?.[kh], dung = pt?.gt && !pt.bo_qua && kTd < 3, open = tpOpen.has(`khoi:${kh}:mo`);
    let h = `<tr class="tp-c-cdt tp-c-khoi tp-k-${kh}"><td class="tp-c-ten"><button class="grp-toggle" data-tpkhoi="${kh}" title="${open ? 'Thu gọn' : 'Xem các nhóm'}">${open ? '▾' : '▸'}</button><span class="tp-khoi-no">${no}</span><b>${kh === 'B2' ? 'CHI PHÍ GIÁN TIẾP' : 'CHI PHÍ TÀI CHÍNH'}</b><span class="tp-c-dem">${ks.length ? `${ks.length} khoản` : 'chưa có khoản'}${dung ? ' · theo dự trù nhanh' : ''}</span></td>
      <td class="num strong">${mtr(cpK(kh, kTd))}</td>${ss2(cpK(kh, kTd), kTd > 1 ? cpK(kh, kTd - 1) : 0, 'strong')}${tienCl(cpK(kh, kTd) - daChi, 'strong')}</tr>`;
    if (!open) return h;
    if (dung) h += `<tr class="tp-c-loai tp-c-pt"><td class="tp-c-ten"><span class="tp-c-in"></span><b>Theo dự trù nhanh</b> <small class="muted">khối lấy số nhập ở ③ thay cho cộng các khoản</small></td><td class="num muted">${mtr(pt.gt[kTd - 1])}</td><td class="num muted">—</td><td class="num muted">—</td></tr>`;
    for (const n of NHOM().filter((x) => x.khoi === kh)) {
      const kn = ks.filter((x) => x.r.nhom === n.code), le0 = its.filter((r) => r.nhom === n.code && !kyAll.has(r.goi_id)), ng = le0.reduce((a, r) => a + (Number(r.sau_vat) || 0), 0);
      if (!kn.length && Math.abs(ng) < 1) continue;
      const vN = (k) => kn.reduce((a, x) => a + svX(x, x.t[k - 1]), 0) + ng, chiN = kn.reduce((a, x) => a + leGoi(x.r.id), 0) + ng, moN = tpOpen.has(`knhom:${n.code}:mo`);
      h += `<tr class="tp-c-loai tp-c-knhom"><td class="tp-c-ten"><span class="tp-c-in"></span><button class="grp-toggle" data-tpknhom="${n.code}" title="${moN ? 'Thu gọn' : 'Xem các khoản'}">${moN ? '▾' : '▸'}</button><span class="tp-kind tp-k-${kh}">${esc(n.ten)}</span><span class="tp-c-dem">${[kn.length ? `${kn.length} khoản` : '', le0.length ? `${le0.length} lần chi chưa gắn khoản` : ''].filter(Boolean).join(' · ')}</span></td>
        <td class="num">${mtr(vN(kTd))}</td>${ss2(vN(kTd), kTd > 1 ? vN(kTd - 1) : 0)}${tienCl(vN(kTd) - chiN)}</tr>`;
      if (!moN) continue;
      for (const x of kn) {
        const tv = (k) => svX(x, x.t[k - 1]), le = leGoi(x.r.id);
        const tags = [!Number(x.r.so_tien) && x.dc ? '<span class="tp-tag tp-tag-ps" title="Không có ở TĐ1 – phát sinh ở TĐ2">phát sinh TĐ2</span>' : '',
          x.dong ? '<span class="tp-tag tp-tag-dong">đã đóng</span>' : x.chot !== null && kTd === 3 ? '<span class="tp-tag tp-tag-chot">đã chốt</span>' : kTd > 1 && le < tv(kTd) ? '<span class="tp-tag tp-tag-dt" title="Còn phần dự trù chưa chi">còn dự trù</span>' : ''].filter(Boolean).join('');
        h += `<tr class="tp-c-hd tp-c-khoan"><td class="tp-c-ten"><span class="tp-c-in2"></span><button type="button" class="tp-khoan-link" data-pkxem="${x.r.id}" title="Xem chi tiết khoản: dự trù, điều chỉnh, các lần chi">${esc(x.r.noi_dung || 'Khoản')}</button>${tags}<small class="muted tp-khoan-sub">đã chi ${dvT(le, 'trieu')}</small></td>
          <td class="num">${mtr(tv(kTd))}</td>${ss2(tv(kTd), kTd > 1 ? tv(kTd - 1) : 0)}${tienCl(tv(kTd) - le)}</tr>`;
      }
      if (Math.abs(ng) >= 1) h += `<tr class="tp-c-hd"><td class="tp-c-ten"><span class="tp-c-in2"></span><i>Chi chưa gắn khoản</i> <small class="muted">${le0.length} lần chi – tính ở cả 3 TĐ</small></td><td class="num">${mtr(ng)}</td>${ss2(ng, ng)}${tienCl(0)}</tr>`;
    }
    return h;
  };
  // khối I = số thẻ / báo cáo; phần chi phí trực tiếp đã ghi không thuộc HĐ / gói / mua lẻ (VD: chi phí khác, tổ chức thi công) -> 1 dòng riêng để cộng khớp
  const b1K = (k) => (coKhoi && costData.cp_khoi?.B1 ? cpK('B1', k) : totK(k)), b1Khac = (k) => b1K(k) - totK(k);
  const moB1 = !coKhoi || tpOpen.has('khoi:B1:mo');
  const b1Head = coKhoi ? `<tr class="tp-c-cdt tp-c-khoi tp-k-B1"><td class="tp-c-ten"><button class="grp-toggle" data-tpkhoi="B1" title="${moB1 ? 'Thu gọn' : 'Xem theo HĐ chủ đầu tư'}">${moB1 ? '▾' : '▸'}</button><span class="tp-khoi-no">I</span><b>CHI PHÍ TRỰC TIẾP</b><span class="tp-c-dem">HĐ đầu vào, gói, mua lẻ – theo HĐ chủ đầu tư</span></td>
      <td class="num strong">${mtr(b1K(kTd))}</td>${ss2(b1K(kTd), kTd > 1 ? b1K(kTd - 1) : 0, 'strong')}${tienCl(T.con_lai + gCL, 'strong')}</tr>` : '';
  const b1KhacRow = coKhoi && Math.abs(b1Khac(kTd)) >= 1 ? `<tr class="tp-c-cdt tp-c-le"><td class="tp-c-ten"><span class="grp-sp"></span><span class="kind-tag tp-le-tag">Khác</span><b>Chi phí trực tiếp khác</b><span class="tp-c-dem">chi phí đã ghi không thuộc HĐ / gói (xem bảng chi tiết chi phí)</span></td>
      <td class="num strong">${mtr(b1Khac(kTd))}</td>${ss2(b1Khac(kTd), kTd > 1 ? b1Khac(kTd - 1) : 0, 'strong')}${tienCl(0, 'strong')}</tr>` : '';
  const k23 = coKhoi ? khoiSec('B2', 'II') + khoiSec('B3', 'III') : '';
  $('#tp-tbody').innerHTML = (b1Head + (moB1 ? bodyHtml + leHtml + b1KhacRow : '') + k23) || `<tr><td colspan="4" class="empty">${all.length ? 'Không có hợp đồng phù hợp bộ lọc' : `Chưa có hợp đồng. ${edit ? 'Ở form trên chọn nhóm Thầu phụ, hoặc Vật tư / MMTB / Nhân công với Hình thức = Hợp đồng để tạo.' : ''}`}</td></tr>`;
  const totAll = (k) => (coKhoi ? b1K(k) + cpK('B2', k) + cpK('B3', k) : totK(k));
  const clAll = T.con_lai + gCL + (coKhoi ? ['B2', 'B3'].reduce((a, kh) => a + cpK(kh, kTd) - itemsK(kh).reduce((t, r) => t + (Number(r.sau_vat) || 0), 0), 0) : 0);
  $('#tp-tfoot').innerHTML = `<tr class="tp-grand"><td class="tp-c-ten" title="HĐ đầu vào ngoài gói ${dvT(tdSum(listHd, kTd), 'trieu')} · ${kTd === 1 ? 'dự trù (gói)' : 'gói chi phí'} ${dvT(gT(kTd), 'trieu')}${leTot ? ` · mua lẻ ${dvT(leTot, 'trieu')}` : ''}">${filtered ? `TỔNG ĐANG LỌC` : coKhoi ? `TỔNG CHI PHÍ TĐ${kTd} (I + II + III)` : `TỔNG CHI PHÍ TĐ${kTd}`}</td>
    <td class="num strong">${mtr(totAll(kTd))}</td>${ss2(totAll(kTd), kTd > 1 ? totAll(kTd - 1) : 0, 'strong')}${tienCl(clAll, 'strong')}</tr>`;
  // Hộp chi tiết dùng lại các hàm dựng dòng đầy đủ
  const bList = [...new Set([...groups.map((g) => g.k), ...dtrAll.filter((r) => r.loai === 'ky').map(cdtOf), 0])];
  TPV = { kTd, loaiCodes, loaiData, loaiBlock, so3, tt2, nhTen, edit, bsCua: (code) => bList.filter((b) => loaiCodes(b).includes(code)) }; // V07.26.11.26: mở HĐ đầu vào từ bảng DT-CP
  if ($('#tpn-dlg')?.open) renderTpNhom();
  const btn = $('#tp-toggle-all');
  btn.hidden = autoOpen || bks.length < 2;
  btn.textContent = bks.some((b) => tpOpen.has(`cdt:${b}:dong`)) ? 'Mở tất cả' : 'Thu gọn tất cả';
  // Ô chọn HĐ CĐT ở form tạo HĐTP
  const sel = cForm?.elements.hd_cdt;
  if (sel) { const keep = Number(sel.value) || null; sel.innerHTML = hdCdtOptions(keep); }
}

$('#tp-toggle-all').addEventListener('click', () => { // mở / thu gọn tất cả HĐ CĐT (bảng chính chỉ có nhóm chính)
  const ks = [...new Set([...(costData.thau_phu || []).map((c) => c.hd_cdt_id || 0), ...(costData.du_tru || []).map((r) => r.hd_cdt_id || 0)])].map((b) => `cdt:${b}:dong`);
  const mo = ks.some((k) => tpOpen.has(k));
  ks.forEach((k) => (mo ? tpOpen.delete(k) : tpOpen.add(k)));
  renderTpCard();
});
$('#tp-tbody').addEventListener('click', (e) => {
  if (matchMedia('(hover: none)').matches && !e.target.closest('button, select, input, .tp-open')) {
    const nh = e.target.closest('tr[data-tpn]'); if (nh) return openTpNhom(nh.dataset.tpn, nh.dataset.tpncode || '');
  }
  onTpTableClick(e);
});
function onTpTableClick(e) {
  const so = e.target.closest('#tpn-dlg .tp-open'); if (so) return openTp(Number(so.dataset.tp)); // trong hộp chi tiết: bấm số HĐ -> bảng nhập
  const tpo = e.target.closest('#tpn-dlg [data-tpopen]'); if (tpo) return openTp(Number(tpo.dataset.tpopen));
  if (e.target.dataset.tpgr) { const k = (e.target.closest('#tpn-dlg') ? 'grc:' : 'gr:') + e.target.dataset.tpgr; tpOpen.has(k) ? tpOpen.delete(k) : tpOpen.add(k); return renderTpCard(); }
  if (e.target.dataset.tpgoi) { const k = `goi:${e.target.dataset.tpgoi}:dong`; tpOpen.has(k) ? tpOpen.delete(k) : tpOpen.add(k); return renderTpCard(); }
  const gn = e.target.dataset.goinhom;
  if (gn) return openDtr(gn, tdDangChon() > 1 && can('hd') && !costAll); // TĐ2 / TĐ3: mở sẵn dòng đợt điều chỉnh / quyết toán · hộp gói / dự trù của nhóm: sửa gói (TĐ1), điều chỉnh nhóm (TĐ2), quyết toán nhóm (TĐ3)
  const gh = e.target.dataset.goihd;
  if (gh) return taoHdChoGoi(Number(gh));
  if (e.target.dataset.pvhd) return taoHdChoGoi(Number(e.target.dataset.goi), Number(e.target.dataset.pvhd));
  const gdc = e.target.dataset.goidc;
  if (gdc) { // V20.27.11.26: ± Gói – gõ số dự trù TĐ2 mới của riêng gói; phần chênh ghi thành đợt điều chỉnh của gói
    const r = (costData.du_tru || []).find((x) => x.id === Number(gdc)); if (!r) return;
    const cur = (Number(r.so_tien) || 0) + (costData.du_tru || []).filter((x) => x.loai === 'dc' && x.goi_ref === r.id).reduce((a, x) => a + (Number(x.so_tien) || 0), 0);
    const daKy = dtrHd(r, 2, 'gt') + leGoi(r.id, 'gia_tri');
    const raw = prompt(`Số dự trù TĐ2 của gói "${r.noi_dung || ''}" (trước VAT)\nĐang: ${money(cur)} đ · HĐ đã ký + mua lẻ: ${money(daKy)} đ\nGõ số mới (VD 160tr, 1,2 tỷ):`, money(cur));
    if (raw === null || !raw.trim()) return;
    const q = magicSo(raw.trim()); if (q.loi || q.pt !== undefined) return alert('Số chưa đúng – VD 160tr, 1,2 tỷ, 160.000.000');
    const so = Math.round(q.tien), lech = so - cur; if (!lech) return;
    if (so < daKy && !confirm(`Số mới ${money(so)} đ thấp hơn HĐ đã ký + mua lẻ ${money(daKy)} đ – TĐ2 của gói vẫn tính theo HĐ đã ký. Vẫn lưu?`)) return;
    api(`/api/du-an/${revProjectId}/du-tru`, { method: 'POST', body: JSON.stringify({ nhom: r.nhom, nhom_con: r.nhom_con || '', loai: 'dc', goi_ref: r.id, so_tien: lech, vat: Number(r.vat) || 0, noi_dung: `± Gói TĐ2: ${r.noi_dung || ''}`, ngay: new Date().toISOString().slice(0, 10) }) })
      .then(() => { showMsg($('#c-msg'), `Đã điều chỉnh gói: ${money(cur)} → ${money(so)} đ`); return loadCost(); }).catch((err) => alert(err.message));
    return;
  }
  const gd = e.target.dataset.goidong;
  if (gd) { // Đóng / mở lại gói (TĐ2)
    e.target.disabled = true;
    api(`/api/du-tru/${gd}`, { method: 'PUT', body: JSON.stringify({ tinh_trang: e.target.dataset.tt }) })
      .then(() => { showMsg($('#c-msg'), e.target.dataset.tt ? 'Đã đóng gói (TĐ2 = HĐ đã ký + mua lẻ, TĐ1 giữ nguyên)' : 'Đã mở lại gói'); return loadCost(); })
      .catch((err) => { e.target.disabled = false; alert(err.message); });
    return;
  }
  const le = e.target.closest('[data-leopen]')?.dataset.leopen;
  if (le) { // mở nhóm chi phí tương ứng ở cây chi phí và cuộn tới
    moKhoiCua(le); costOpen.add(le); NHOM().find((n) => n.code === le)?.sub.forEach((sc) => costOpen.add(`${le}:${sc.code}`));
    renderCost();
    return $(`[data-cgrp="${le}"]`)?.closest('tr')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  const sub = e.target.dataset.tpsub;
  if (sub) { tpOpen.has(sub) ? tpOpen.delete(sub) : tpOpen.add(sub); return renderTpCard(); }
  if (e.target.dataset.tploai) { const kk = e.target.dataset.tploai + ':dong'; tpOpen.has(kk) ? tpOpen.delete(kk) : tpOpen.add(kk); return renderTpCard(); }
  if (e.target.dataset.tpknhom) { const kk = `knhom:${e.target.dataset.tpknhom}:mo`; tpOpen.has(kk) ? tpOpen.delete(kk) : tpOpen.add(kk); return renderTpCard(); }
  if (e.target.dataset.tpkhoan) { const kk = `khoan:${e.target.dataset.tpkhoan}`; tpOpen.has(kk) ? tpOpen.delete(kk) : tpOpen.add(kk); return renderTpCard(); }
  if (e.target.dataset.tpkhoi) { const kk = `khoi:${e.target.dataset.tpkhoi}:mo`; tpOpen.has(kk) ? tpOpen.delete(kk) : tpOpen.add(kk); return renderTpCard(); }
  if (e.target.dataset.tpcdt !== undefined) { const kk = `cdt:${e.target.dataset.tpcdt}:dong`; tpOpen.has(kk) ? tpOpen.delete(kk) : tpOpen.add(kk); return renderTpCard(); }
  const k = e.target.dataset.tpgrp;
  if (k === undefined) return;
  const n = k === 'le' ? 'le' : Number(k); // 'le' = nhóm Mua lẻ (không HĐ)
  tpOpen.has(n) ? tpOpen.delete(n) : tpOpen.add(n);
  renderTpCard();
}
$('#tp-q').addEventListener('input', (e) => { tpFilter.q = e.target.value; if (costData) renderTpCard(); });
cForm?.elements.cach?.addEventListener('change', () => { setCostMode(); setCostMode(); }); // lần 2: Hình thức (vật tư / nhân công / MMTB) theo Cách nhập vừa chọn
// Đổi loại HĐ ngay trên bảng
$('#tp-tbody').addEventListener('change', async (e) => {
  const gc = e.target.closest('[data-goicdt]');
  if (gc) { // chuyển gói sang HĐ CĐT khác
    try { await api(`/api/du-tru/${gc.dataset.goicdt}`, { method: 'PUT', body: JSON.stringify({ hd_cdt_id: gc.value }) }); } catch (err) { alert(err.message); }
    return loadCost();
  }
  const sel = e.target.closest('[data-tpkind]');
  if (!sel) return;
  const c = costData.thau_phu.find((x) => x.id === Number(sel.dataset.tpkind));
  if (!c) return;
  const cu = c.nhom || 'thau_phu';
  sel.disabled = true;
  try {
    await api(`/api/thau-phu/${c.id}`, { method: 'PUT', body: JSON.stringify({ nhom: sel.value, so_ma: c.so_ma, doi_tac: c.doi_tac, hang_muc: c.hang_muc || '', ghi_chu: c.ghi_chu, hd_cdt_id: c.hd_cdt_id ?? '' }) });
    showMsg($('#c-msg'), `Đã chuyển HĐ ${c.so_ma} từ ${TPN()[cu]} sang ${TPN()[sel.value]}.`);
    costOpen.add(sel.value); moKhoiCua(sel.value);
    await loadCost();
  } catch (err) { sel.value = cu; sel.disabled = false; alert(err.message); }
});
// Bấm nhãn "Đang xem ..." trên thẻ tổng: bỏ lọc, trở về số chi phí
document.addEventListener('click', (e) => {
  if (!e.target.closest('.kpi-tp-tag')) return;
  tpFilter.nhom = ''; tpFilter.loc = '';
  if (costData) renderTpCard();
});
$('#tp-nhom').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  tpFilter.nhom = b.dataset.v;
  if (costData) renderTpCard();
});
$('#tp-loc').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  tpFilter.loc = b.dataset.v;
  if (costData) renderTpCard();
});

async function deleteTp(id) {
  const c = costData.thau_phu.find((x) => x.id === id);
  if (!c) return;
  const pc = await askPasscode(`Xóa hợp đồng ${tpTen(c)} "${c.so_ma}"?`,
    `Sẽ xóa tất cả dữ liệu sau:\n• ${c.lines.length} dòng HĐ/PL – giá trị HĐ ${money(c.hd_sau_vat)} đ, HT/QT ${money(c.qt_sau_vat)} đ\n• ${c.pays.length} dòng thanh toán – ${money(c.da_tt)} đ\nThao tác này không hoàn tác được.`);
  if (pc === null) return;
  try {
    await api(`/api/thau-phu/${id}`, { method: 'DELETE', body: JSON.stringify({ passcode: pc }) });
    if (tpDlgId === id) closeTp();
    await loadCost();
  } catch (err) { alert(err.message); }
}

// ---------- Bảng nhập chi tiết 1 HĐ thầu phụ (hộp thoại) ----------
let tpDlgId = null;
let tpDrafts = { lines: [], pays: [], cps: [] };
let tpSeq = 0;
const TT_LABEL = { tam_ung: 'Tạm ứng', dot: 'TT Đợt', quyet_toan: 'QT Đợt' };
const tpMoKhoa = new Set(); // HĐ đầu vào đang mở khóa tạm (đã nhập Passcode) – khóa lại khi đóng bảng chi tiết

let tpTab = 'gt';
const THE_HOP = {}; // V17.01.12.26: thẻ đang chọn theo từng hộp (id hộp -> 'gt' | 'tt')
document.addEventListener('click', (e) => {
  const t = e.target.closest('dialog [data-tptab]'); if (!t) return;
  const dlg = t.closest('dialog'), v = t.dataset.tptab; THE_HOP[dlg.id] = v; if (dlg.id === 'tp-dlg') tpTab = v;
  $$('.tp-tabs [data-tptab]', dlg).forEach((b) => b.classList.toggle('on', b.dataset.tptab === v));
  $$('.tp-pane', dlg).forEach((x) => { x.hidden = x.dataset.pane !== v; });
}); // V13.01.12.26: hộp HĐ đầu vào tách 2 thẻ – ① Giá trị HĐ / PL · ② Thanh toán
function openTp(id) {
  tpTab = 'gt';
  if (!costData.thau_phu.some((c) => c.id === id)) return;
  tpDlgId = id;
  tpDrafts = { lines: [], pays: [], cps: [] };
  if ($('#tp-dlg')) $('#tp-dlg').dataset.tp = ''; // mở mới: không giữ số nhập dở của lần trước
  let dlg = $('#tp-dlg');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'tp-dlg';
    dlg.className = 'tp-dlg';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', onTpDlgClick);
    dlg.addEventListener('input', onTpDlgInput);
    dlg.addEventListener('keydown', (e) => {
      const tr = e.target.closest('tr[data-k]');
      if (e.key === 'Enter' && tr) { e.preventDefault(); $('[data-save]', tr)?.click(); }
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeTp(); });
  }
  renderTpDlg();
  if (!dlg.open) dlg.showModal();
}
function closeTp() {
  if (tpDlgId && tpMoKhoa.has(tpDlgId)) { // khóa lại: nếu Còn lại vẫn = 0 thì HĐ tự khóa như cũ
    const id = tpDlgId; tpMoKhoa.delete(id);
    api(`/api/thau-phu/${id}/khoa`, { method: 'POST' }).then(() => loadCost()).catch(() => {});
  }
  tpDlgId = null;
  const dlg = $('#tp-dlg');
  if (dlg?.open) dlg.close();
}

// Tính sau VAT ngay trên trình duyệt (cùng công thức máy chủ)
const tpCalc = (gt, vat) => { const g = Number(parseMoney(gt)) || 0; const v = Number(vat) || 0; return g + calcVat(g, v); };

function renderTpDlg() {
  const dvm = dDong, tdDelta = (a, b) => tdDeltaG(a, b, dDong); // số theo đồng (khớp ô nhập)
  const c = costData.thau_phu.find((x) => x.id === tpDlgId);
  const dlg = $('#tp-dlg');
  if (!c) return closeTp();
  // Giữ số đang nhập dở: dòng đã gõ mà chưa Lưu (kể cả dòng mới) -> ghi nhớ trước khi vẽ lại, điền lại sau khi vẽ
  const keep = new Map();
  if (dlg.dataset.tp === String(c.id)) $$('[data-k][data-dirty]', dlg).forEach((tr) => keep.set(tr.dataset.k, $$('[data-f]', tr).map((x) => [x.dataset.f, x.value])));
  dlg.dataset.tp = String(c.id);
  const canInfo = can('hd') && !costAll, canPay = can('tien') && !costAll; // xem tổng hợp tất cả dự án: chỉ xem
  const moKhoa = c.khoa_so && tpMoKhoa.has(c.id); // đã thanh toán đủ nhưng đang mở khóa tạm để sửa
  const locked = c.khoa_so && !moKhoa;
  const editL = canInfo && !locked, editP = canPay && !locked; // Còn lại = 0 -> khóa số; HĐ/PL: QS · thanh toán: Kế toán
  const edit = editL || editP;
  const inp = (name, val, attrs = '', ok = edit) => `<input data-f="${name}" value="${esc(val ?? '')}" ${attrs} ${ok ? '' : 'disabled'}>`;
  const nextPl = 'PL' + String(Math.max(0, ...c.lines.map((l) => (l.ma_loai === 'HĐ' ? 0 : Number(l.ma_loai.slice(2)))), ...tpDrafts.lines.map((d) => Number(d.ma_loai.slice(2)))) + 1).padStart(2, '0');

  // Tổng TĐ1 / TĐ2 / TĐ3 (trước VAT): TĐ1 ký · TĐ2 = TĐ1 + đợt điều chỉnh · TĐ3 = HT/QT (trống = TĐ2) – cùng cách tính với Báo cáo
  const tpTdTong = (lines) => lines.reduce((a, l) => { const v = tpLV(c, l); return [a[0] + v[0], a[1] + v[1], a[2] + v[2]]; }, [0, 0, 0]);
  const tdKy = c.goi_id || c.phat_sinh ? 2 : 1; // HĐ gắn gói / phát sinh ngoài TĐ1 được ký ở TĐ2
  const lineRow = (l, draft) => {
    const qtStr = l.gia_tri_qt === null || l.gia_tri_qt === undefined ? '' : money(l.gia_tri_qt);
    const gtStr = draft ? '' : money(l.gia_tri_ky ?? l.gia_tri); // giá trị KÝ (TĐ1)
    const hdSau = draft ? 0 : l.sau_vat;
    const qtSau = draft ? 0 : l.qt_sau_vat;
    const ky = Number(l.gia_tri_ky ?? l.gia_tri) || 0, ps = Number(l.td_ps) || 1;
    const [t1, t2] = draft ? [ky, ky] : tpLV(c, l);
    const md = tdDangChon(), lk = !draft && nnV(l.gia_tri_qt) !== null; // có số quyết toán = khoá dòng
    const tdL = Math.max(tdKy, ps); // TĐ nhập giá trị của dòng: HĐ gắn gói / phát sinh = TĐ2; mục phát sinh TĐ2 / TĐ3 = TĐ đó
    const ok1 = editL && md === tdL && !lk, ok3 = editL && md === 3 && !lk;
    const q3 = draft ? null : nnV(l.gia_tri_qt);
    return `<tr data-k="${draft ? 'dl' + l.key : 'l' + l.id}" data-dc="${draft || md === 1 ? 0 : (Number(l.gia_tri) || 0) - ky}" class=""${draft ? 'tv-draft' : l.ma_loai === 'HĐ' ? 'tp-hd-row' : 'tp-pl-row'}">
      <td>${l.ma_loai === 'HĐ' ? '' : '<span class="tree">└</span>'}<span class="kind-tag ${l.ma_loai === 'HĐ' ? 'kind-hd' : ''}">${l.ma_loai}</span> <b>${esc(c.so_ma)}</b>${l.la_cp ? ' <span class="tp-cpk-tag" title="Chi phí khác – ghi như phụ lục phát sinh">Chi phí khác</span>' : ''}${ps > 1 ? ` <span class="tp-ps" title="Phát sinh tại TĐ${ps}: không tính vào ${ps === 2 ? 'TĐ1' : 'TĐ1, TĐ2'}">Phát sinh TĐ${ps}</span>` : ''}${draft ? ' <span class="st st-tam-tinh">Chưa lưu</span>' : ''}</td>
      <td>${inp('ngay', draft ? '' : isoToDmy(l.ngay), 'class="date-dmy"', ok1 || draft)}</td>
      <td class="c1v">${ps === 3 ? '' : inp('gia_tri', gtStr, 'class="money num" placeholder="0 · giảm: số âm"', ok1 || draft) + (ps === 2 ? '<div class="muted small" title="Mục phát sinh TĐ2: giá trị này là giá trị ban đầu ở TĐ2, không cộng vào TĐ1">không tính vào TĐ1</div>' : '')}</td>
      <td class="num c2v">${draft ? '<span class="muted small">lưu dòng trước</span>' : `${editL && md === 2 && !lk ? `<button type="button" class="link-btn" data-tpdot="${l.id}" title="Xem / thêm điều chỉnh">${dvm(t2)}</button>` : dvm(t2)}${md === 2 ? tdDelta(t2, t1) : ''}${editL && md === 2 && !lk ? `<div><button type="button" class="sm" data-tpdot="${l.id}">± Điều chỉnh</button></div>` : ''}`}</td>
      <td>${inp('vat', draft ? '' : l.vat || '', 'type="number" min="0" max="100" step="1" class="vat-in" placeholder="0"', ok1 || draft)}</td>
      <td class="num strong c2s" data-calc="hd">${dvm(md === 1 && !draft ? tpCalc(String(t1), l.vat) : hdSau)}</td>
      <td class="c3v">${lk ? `<span class="num-lk" title="Đã có số quyết toán – dòng đang khoá">🔒 ${dvm(l.gia_tri_qt)}</span>`
        : ps === 3 ? inp('gia_tri', gtStr, 'class="money num" placeholder="Giá trị phát sinh TĐ3"', ok1 || draft) // mục phát sinh TĐ3: nhập giá trị ngay ở cột TĐ3
          : inp('gia_tri_qt', qtStr, 'class="money num" placeholder="= TĐ2"', ok3)}</td>
      <td class="num strong c3s" data-calc="qt">${dvm(qtSau) + (q3 !== null ? tdDelta(q3, t2) : '') + (!draft && !l.da_qt ? '<div class="muted small">chưa QT</div>' : '')}</td>
      <td>${inp('ghi_chu', draft ? '' : l.ghi_chu, `maxlength="500"${l.la_cp ? ' placeholder="Nội dung chi phí khác"' : ''}`, ok1 || draft)}</td>
      <td class="row-actions">${!editL ? '' : lk ? (md === 3 ? '<button class="sm" data-tpmoqt>🔓 Mở khoá</button>' : '<span class="muted small">🔒 Khoá</span>') + (l.ma_loai === 'HĐ' ? '' : '<button class="danger sm" data-del title="Xoá dòng đang khoá: nhập Passcode 1 lần – tự bỏ số quyết toán rồi xoá">Xóa</button>')
        : draft || md === tdL ? `<button class="primary sm" data-save ${draft ? '' : 'hidden'}>Lưu</button>${l.ma_loai === 'HĐ' ? '' : `<button class="danger sm" data-del>${draft ? 'Bỏ' : 'Xóa'}</button>`}`
          : md === 3 ? '<button class="primary sm" data-save hidden>Lưu QT</button>' : ''}</td>
    </tr>`;
  };
  const payLabel = (p, draft) => (p.loai === 'dot' || p.loai === 'quyet_toan'
    ? `${TT_LABEL[p.loai]} ${editP ? `<input data-f="dot" type="number" min="1" max="999" class="tv-dot" value="${esc(p.dot ?? '')}">` : esc(p.dot ?? '')}`
    : TT_LABEL[p.loai]) + (draft ? ' <span class="st st-tam-tinh">Chưa lưu</span>' : '');
  const payRow = (p, draft) => `<tr data-k="${draft ? 'dp' + p.key : 'p' + p.id}" class="${draft ? 'tv-draft' : ''} ${p.loai === 'quyet_toan' ? 'tp-qt-row' : ''}">
      <td><b>${payLabel(p, draft)}</b></td>
      <td>${inp('ngay', draft ? '' : isoToDmy(p.ngay), 'class="date-dmy"', editP)}</td>
      <td>${inp('so_tien', draft ? '' : money(p.so_tien), 'class="money num" placeholder="Nhập giá trị"', editP)}</td>
      <td>${inp('ghi_chu', draft ? '' : p.ghi_chu, 'maxlength="500"', editP)}</td>
      <td class="row-actions">${editP ? `<button class="primary sm" data-save ${draft ? '' : 'hidden'}>Lưu</button><button class="danger sm" data-del>${draft ? 'Bỏ' : 'Xóa'}</button>`
        : ''}</td>
    </tr>`;
  const payCls = (p) => (p.loai === 'quyet_toan' ? 'tp-qt-row' : '');

  dlg.innerHTML = `
    <div class="tp-dlg-head">
      <div>
        <div class="muted small">Hợp đồng ${tpTen(c)} · ${esc(c.ma_du_an || costData.du_an.ma_du_an)} · ${NOTE_DONG}</div>
        <h3>${esc(c.so_ma)} ${locked ? '<span class="st st-lock">🔒 Đã QT · thanh toán đủ · Khóa số</span>' : moKhoa ? '<span class="st st-tam-tinh">🔓 Đang mở khóa</span>' : c.da_qt ? '<span class="st st-hoan-thanh">Đã QT</span>' : '<span class="st">Chưa QT</span>'}</h3>
      </div>
      <button class="ghost-dark" data-close title="Đóng (Esc)">✕</button>
    </div>
    ${locked ? `<div class="lock-bar">🔒 Hợp đồng đã <b>quyết toán</b> và thanh toán đủ – <b>Giá trị còn lại = 0</b>, đã <b>khóa chỉnh sửa</b>. Muốn điều chỉnh, bấm <b>Mở khóa</b> (cần Passcode); số liệu giữ nguyên.${canInfo || canPay ? ' <button type="button" class="sm" data-tpmokhoa>🔓 Mở khóa</button>' : ''}</div>` : ''}${moKhoa ? '<div class="lock-bar unlock-bar">🔓 Đang mở khóa để điều chỉnh. Đóng bảng chi tiết sẽ tự khóa lại nếu Giá trị còn lại vẫn = 0.</div>' : ''}
    ${canInfo ? `<div class="grid-form tp-info" data-k="info">
      <label>Loại hợp đồng<select data-f="nhom">${HDV.map((k) => `<option value="${k}" ${k === (c.nhom || 'thau_phu') ? 'selected' : ''}>${esc(TPN()[k])}</option>`).join('')}</select></label>
      <label>Số HĐ *<input data-f="so_ma" value="${esc(c.so_ma)}" maxlength="120"></label>
      <label>${TP_DT[c.nhom || 'thau_phu']}<input data-f="doi_tac" value="${esc(c.doi_tac)}" maxlength="200"></label>
      <label class="span-2">Hạng mục thi công<input data-f="hang_muc" value="${esc(c.hang_muc || '')}" maxlength="300" placeholder="VD: Móng, kết cấu BTCT"></label>
      <label>Thuộc HĐ chủ đầu tư<select data-f="hd_cdt_id">${hdCdtOptions(c.hd_cdt_id)}</select></label>
      <label class="span-2">Ghi chú<input data-f="ghi_chu" value="${esc(c.ghi_chu)}" maxlength="500"></label>
      <div class="actions"><button class="primary sm" data-save hidden>Lưu thông tin</button></div>
    </div>` : `<p class="muted">${esc(TPN()[c.nhom || 'thau_phu'])} · ${TP_DT[c.nhom || 'thau_phu']}: <b>${esc(c.doi_tac || '—')}</b> · Thuộc HĐ CĐT: <b>${esc(hdCdtName(c.hd_cdt_id) || 'chưa gắn')}</b>${c.ghi_chu ? ' · ' + esc(c.ghi_chu) : ''}</p>`}
    <div class="kpis tp-kpis">
      <div class="kpi tp-kpi-go" data-tptab="gt" title="Xem giá trị HĐ / PL"><div class="label">Tổng giá trị HĐ</div><div class="value">${dvm(c.hd_sau_vat)}</div><div class="sub">HĐ + ${c.so_pl} PL, sau VAT</div></div>
      <div class="kpi tp-kpi-go" data-tptab="gt" title="Xem giá trị HĐ / PL, quyết toán"><div class="label">Tổng giá trị HT/QT</div><div class="value">${dvm(c.qt_sau_vat)}</div><div class="sub">${c.da_qt ? 'Theo giá trị HT/QT đã nhập' : 'Chưa QT = theo giá trị HĐ/PL'}</div></div>
      <div class="kpi tp-kpi-go" data-tptab="tt" title="Xem / nhập thanh toán"><div class="label">Giá trị thanh toán</div><div class="value">${dvm(c.da_tt)}</div><div class="sub">${c.pays.length} lần</div></div>
      <div class="kpi tp-kpi-go" data-tptab="tt" title="Xem / nhập thanh toán"><div class="label">Giá trị còn lại</div><div class="value ${c.con_lai < 0 ? 'neg' : ''}">${dvm(c.con_lai)}</div><div class="sub">= HT/QT − Thanh toán</div></div>
    </div>
    <div class="tp-tabs" role="tablist"><button type="button" role="tab" data-tptab="gt" class="${tpTab === 'gt' ? 'on' : ''}">Giá trị HĐ / PL</button><button type="button" role="tab" data-tptab="tt" class="${tpTab === 'tt' ? 'on' : ''}">Thanh toán</button></div>
    <div class="tp-pane" data-pane="gt" ${tpTab === 'gt' ? '' : 'hidden'}>
    <h4>Giá trị HĐ / PL</h4>
    <div data-td-mode class="td-mode"></div>
    <div class="table-wrap"><table class="tp-dtl tp-hdpl td-m${tdDangChon()}">
      <thead><tr><th>Số HĐ/PL</th><th>Ngày ký</th><th class="num c1v" title="${tdKy === 2 ? 'HĐ gắn gói / phát sinh: ký ở TĐ2 – TĐ1 của phần việc này là giá trị gói' : 'Ký – giá trị lúc ký'}">${tdKy === 2 ? 'Giá trị ký' : 'TĐ1'}<br><span class="muted small">trước VAT</span></th><th class="num c2v" title="Điều chỉnh – TĐ1 + các đợt tăng / giảm">TĐ2<br><span class="muted small">trước VAT</span></th><th>VAT %</th><th class="num c2s">${tdDangChon() === 1 ? 'TĐ1' : 'TĐ2'}<br><span class="muted small">sau VAT</span></th>
        <th class="num c3v" title="Quyết toán – giá trị HT/QT. Trống = TĐ2">TĐ3<br><span class="muted small">trước VAT</span></th><th class="num c3s">HT/QT<br><span class="muted small">sau VAT</span></th><th>Ghi chú</th><th></th></tr></thead>
      <tbody>${c.lines.filter((l) => (Number(l.td_ps) || 1) <= tdDangChon()).map((l) => lineRow(l, false)).join('')}${tpDrafts.lines.map((d) => lineRow(d, true)).join('')}</tbody>
      <tfoot><tr><td colspan="2">TỔNG</td>${(() => { const [a, b] = tpTdTong(c.lines); return `<td class="num tp-sum-mo c1v" title="Tổng TĐ1 – giá trị ký, trước VAT">${dvm(a)}</td><td class="num tp-sum-mo c2v" title="Tổng TĐ2 – sau điều chỉnh, trước VAT">${dvm(b)}${tdDangChon() === 2 ? tdDelta(b, a) : ''}</td>`; })()}<td></td>
        <td class="num c2s">${dvm(c.lines.reduce((a, l) => a + tpCalc(String(tpLV(c, l)[tdDangChon() === 1 ? 0 : 1]), l.vat), 0))}</td><td class="num tp-sum-mo c3v" title="Tổng giá trị HT/QT trước VAT">${dvm(c.qt_gia_tri)}</td>
        <td class="num c3s">${dvm(c.qt_sau_vat)}${tdDelta(c.qt_gia_tri, tpTdTong(c.lines)[1])}</td><td colspan="2"></td></tr></tfoot>
    </table></div>
    ${(() => { // V03.18: 2 nút riêng – phụ lục của HĐ / chi phí khác không gắn HĐ (cùng quy tắc phát sinh theo TĐ)
      const md = tdDangChon(), coPl = editL && md >= tdKy && !(c.lines.length && c.lines.every((l) => nnV(l.gia_tri_qt) !== null)), coCp = false; // V10.26.11.26: CP khác chuyển ra hộp chi tiết nhóm (không thuộc HĐ thầu phụ)
      if (!coPl && !coCp) return '';
      const ps = md > 1 ? ` (phát sinh TĐ${md})` : '';
      return `<div class="tv-tools">${coPl ? `<button class="sm" data-addpl="${nextPl}" title="Phụ lục của hợp đồng: cộng vào giá trị HĐ, thanh toán theo HĐ">+ Thêm ${nextPl}${ps}</button>` : ''}${coCp ? `<button class="sm" data-addcpk="${nextPl}" title="Chi phí khác ghi như một phụ lục phát sinh của HĐ (giá trị dự kiến, không phải dòng chi thực)">+ Chi phí khác${ps}</button>` : ''}
      <span class="muted small to-hint">${{ 1: 'Thêm ở TĐ1: tính từ TĐ1 · TĐ2 = TĐ1 (điều chỉnh ở TĐ2) · TĐ3 = TĐ2 (quyết toán ở TĐ3)',
        2: 'Thêm ở TĐ2: không tính TĐ1 · tăng / giảm thêm ở TĐ2 · TĐ3 = TĐ2 (quyết toán ở TĐ3)',
        3: 'Thêm ở TĐ3: không tính TĐ1, TĐ2 – chỉ tính ở TĐ3' }[md]}</span></div>`; })()}



    ${tdDangChon() > 1 ? (() => { // Danh sách các đợt điều chỉnh TĐ2 (theo dõi) – từ TĐ2 trở đi
      const ds = c.lines.filter((l) => (l.dot || []).length);
      const tong = ds.reduce((a, l) => a + l.dot.reduce((b, d) => b + (Number(d.so_tien) || 0), 0), 0);
      const okDc = (l) => editL && tdDangChon() === 2 && nnV(l.gia_tri_qt) === null;
      const rows = ds.map((l) => { let lk = Number(l.gia_tri_ky ?? l.gia_tri) || 0; return l.dot.map((d, k) => { const v = Number(d.so_tien) || 0; lk += v;
        return `<tr><td>${k ? '' : `<span class="kind-tag ${l.ma_loai === 'HĐ' ? 'kind-hd' : ''}">${l.ma_loai}</span>`}</td><td><b>Đợt ${k + 1}</b></td><td>${esc(isoToDmy(d.ngay) || '')}</td><td>${esc(d.noi_dung || '')}</td>
          <td class="num ${v < 0 ? 'neg' : 'pos'}">${v > 0 ? '▲ +' : '▼ −'}${dvm(Math.abs(v))}</td><td class="num">${d.vat ?? l.vat ?? 0}%</td><td class="num strong">${dvm(lk)}</td>
          <td class="row-actions">${k === l.dot.length - 1 && okDc(l) ? `<button type="button" class="sm" data-tpdot="${l.id}">Sửa / thêm</button>` : ''}</td></tr>`; }).join(''); }).join('');
      return `<h4 class="tp-sep">Các đợt điều chỉnh TĐ2 <span class="muted small">(${ds.reduce((a, l) => a + l.dot.length, 0)} đợt)</span></h4>
    <div class="table-wrap"><table class="tp-dtl tp-dot-ds">
      <thead><tr><th>HĐ/PL</th><th>Đợt</th><th>Ngày</th><th>Nội dung</th><th class="num">Tăng (+) / giảm (−)<br><span class="muted small">trước VAT</span></th><th class="num">VAT</th><th class="num">TĐ2 lũy kế<br><span class="muted small">trước VAT</span></th><th></th></tr></thead>
      <tbody>${rows || '<tr><td colspan="8" class="empty">Chưa có đợt điều chỉnh – TĐ2 = TĐ1</td></tr>'}</tbody>
      ${ds.length ? `<tfoot><tr><td colspan="4">TỔNG ĐIỀU CHỈNH</td><td class="num ${tong < 0 ? 'neg' : ''}">${tong > 0 ? '+' : ''}${dvm(tong)}</td><td></td><td class="num">${dvm(tpTdTong(c.lines)[1])}</td><td></td></tr></tfoot>` : ''}
    </table></div>`; })() : ''}
    </div>
    <div class="tp-pane" data-pane="tt" ${tpTab === 'tt' ? '' : 'hidden'}>
    <h4>Giá trị thanh toán</h4>
    <div class="table-wrap"><table class="tp-dtl">
      <thead><tr><th>Nội dung</th><th>Ngày</th><th class="num">Số tiền</th><th>Ghi chú</th><th></th></tr></thead>
      <tbody>${c.pays.map((p) => payRow(p, false)).join('')}${tpDrafts.pays.map((p) => payRow(p, true)).join('')}
        ${!c.pays.length && !tpDrafts.pays.length ? '<tr><td colspan="5" class="empty">Chưa có thanh toán</td></tr>' : ''}</tbody>
      <tfoot><tr><td colspan="2">TỔNG THANH TOÁN</td><td class="num">${dvm(c.da_tt)}</td><td colspan="2"></td></tr></tfoot>
    </table></div>
    ${edit ? `<div class="tv-tools">
      ${editP ? `<button class="sm" data-addpay="tam_ung">+ Tạm ứng</button>
      <button class="sm" data-addpay="dot">+ Đợt thanh toán</button>
      <button class="sm" data-addpay="quyet_toan">+ Quyết toán</button>` : ''}
    </div>` : locked && (canInfo || canPay) ? `<div class="tv-tools">${canPay ? '<span class="muted small">🔒 Đã quyết toán và thanh toán đủ (Còn lại = 0) nên không thêm đợt thanh toán được. Cần thêm: bấm <button type="button" class="sm" data-tpmokhoa>🔓 Mở khóa</button></span>' : ''}<span class="spacer"></span>${canInfo ? '<button class="danger sm" data-deltp>Xóa hợp đồng</button>' : ''}</div>` : ''}
    </div>
    ${edit && editL ? '<div class="tv-tools tp-del"><span class="spacer"></span><button class="danger sm" data-deltp>Xóa hợp đồng</button></div>' : ''}
    <div class="msg" id="tp-msg" role="alert"></div>`;
  if (edit) {
    $$('input.money', dlg).forEach(attachMoneyInput);
    $$('input.date-dmy', dlg).forEach(attachDateInput);
  }
  renderTdMode();
  // Ô nhà thầu / hạng mục trong bảng chi tiết: danh sách gợi ý từ bộ nhớ
  const fDt = $('[data-k="info"] [data-f="doi_tac"]', dlg), fHm = $('[data-k="info"] [data-f="hang_muc"]', dlg);
  if (fDt && fHm) {
    tpGoiYLoad();
    attachCombo(fDt, () => (tpGoiY || []).map((x) => ({ v: x.doi_tac, sub: `${x.so_hd} HĐ` })));
    attachCombo(fHm, () => tpHmItems(fDt.value), () => fHm.dispatchEvent(new Event('input', { bubbles: true })));
  }
  // Điền lại số đang nhập dở, hiện nút Lưu, tính lại sau VAT
  keep.forEach((vals, k) => {
    const tr = dlg.querySelector(`[data-k="${CSS.escape(k)}"]`); if (!tr) return;
    let el = null;
    vals.forEach(([f, val]) => { const x = $(`[data-f="${f}"]`, tr); if (x && !x.disabled) { x.value = val; el = x; } });
    if (el) el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function onTpDlgInput(e) {
  const tr = e.target.closest('[data-k]');
  if (!tr) return;
  tr.dataset.dirty = '1'; // đang nhập dở – giữ lại khi bảng vẽ lại (thêm dòng, lưu dòng khác)
  const btn = $('[data-save]', tr);
  if (btn) btn.hidden = false;
  if (tr.dataset.k.startsWith('k') || tr.dataset.k.startsWith('dk')) {
    const v = (f) => $(`[data-f="${f}"]`, tr)?.value ?? '';
    const cell = $('[data-calc="cpk"]', tr); if (cell) cell.innerHTML = dDong(tpCalc(v('gia_tri'), v('vat')));
  }
  if (tr.dataset.k.startsWith('l') || tr.dataset.k.startsWith('dl')) {
    // cập nhật sau VAT ngay khi gõ
    const v = (f) => $(`[data-f="${f}"]`, tr)?.value ?? '';
    const dc = Number(tr.dataset.dc) || 0, g2 = String((Number(parseMoney(v('gia_tri'))) || 0) + dc); // TĐ2 = giá trị ký + các đợt
    $('[data-calc="hd"]', tr).innerHTML = dDong(tpCalc(g2, v('vat')));
    $('[data-calc="qt"]', tr).innerHTML = dDong(tpCalc(v('gia_tri_qt') || g2, v('vat')));
  }
}

async function onTpDlgClick(e) {
  const t = e.target;
  const c = costData.thau_phu.find((x) => x.id === tpDlgId);
  if (!c) return;
  const msg = () => $('#tp-msg');
  if (t.dataset.close !== undefined) return closeTp();
  if (t.dataset.deltp !== undefined) return deleteTp(c.id);
  if (t.dataset.tpmokhoa !== undefined) {
    const pc = await askPasscode(`Mở khóa hợp đồng ${c.so_ma}?`, 'Hợp đồng đã quyết toán và thanh toán đủ (còn lại = 0) nên đang khóa số. Mở khóa để điều chỉnh – số liệu giữ nguyên; đóng bảng chi tiết sẽ tự khóa lại nếu còn lại vẫn = 0.');
    if (pc === null) return;
    try { await api(`/api/thau-phu/${c.id}/mo-khoa`, { method: 'POST', body: JSON.stringify({ passcode: pc }) }); }
    catch (err) { return showMsg(msg(), err.message, 'err'); }
    tpMoKhoa.add(c.id); renderTpDlg(); return showMsg(msg(), 'Đã mở khóa – có thể điều chỉnh. Đóng bảng chi tiết sẽ khóa lại.');
  }
  if (t.dataset.tpdot) return openDc('tp', Number(t.dataset.tpdot));
  if (t.dataset.tpmoqt !== undefined) {
    const l = c.lines.find((x) => 'l' + x.id === t.closest('[data-k]')?.dataset.k); if (!l) return;
    const pc = await askPasscode(`Mở khoá quyết toán ${l.ma_loai} ${c.so_ma}?`, 'Bỏ số quyết toán của dòng này để sửa lại (có ghi nhật ký).', '🔓 Mở khoá');
    if (pc === null) return;
    try { await api(`/api/tp-hd-pl/${l.id}/qt`, { method: 'DELETE', body: JSON.stringify({ passcode: pc }) }); await loadCost(); showMsg($('#tp-msg'), `Đã mở khoá ${l.ma_loai}`); }
    catch (err) { showMsg($('#tp-msg'), err.message, 'err'); }
    return;
  }
  if (t.dataset.addcpk) { tpDrafts.lines.push({ key: ++tpSeq, ma_loai: t.dataset.addcpk, la_cp: true, td_ps: tdDangChon() > 1 ? tdDangChon() : null }); return renderTpDlg(); }
  if (t.dataset.addpl) { tpDrafts.lines.push({ key: ++tpSeq, ma_loai: t.dataset.addpl, td_ps: tdDangChon() > 1 ? tdDangChon() : null }); return renderTpDlg(); }
  if (t.dataset.addpay) {
    const loai = t.dataset.addpay;
    const d = { key: ++tpSeq, loai };
    if (loai === 'dot' || loai === 'quyet_toan') d.dot = Math.max(0, ...c.pays.filter((p) => p.loai === loai).map((p) => p.dot || 0), ...tpDrafts.pays.filter((p) => p.loai === loai).map((p) => p.dot || 0)) + 1;
    tpDrafts.pays.push(d);
    return renderTpDlg();
  }
  const tr = t.closest('[data-k]');
  if (!tr) return;
  const k = tr.dataset.k;
  const v = (f) => $(`[data-f="${f}"]`, tr)?.value ?? '';
  const call = async (url, method, body) => {
    try {
      await api(url, { method, body: body ? JSON.stringify(body) : undefined });
      return true;
    } catch (err) { showMsg(msg(), err.message, 'err'); return false; }
  };
  const after = async (text) => { await loadCost(); showMsg(msg(), text); };

  if (t.dataset.save !== undefined) {
    delete tr.dataset.dirty; // dòng đang lưu: vẽ lại theo số trên máy chủ
    if (k === 'info') {
      if (await call(`/api/thau-phu/${c.id}`, 'PUT', { nhom: v('nhom'), so_ma: v('so_ma'), doi_tac: v('doi_tac'), hang_muc: v('hang_muc'), ghi_chu: v('ghi_chu'), hd_cdt_id: v('hd_cdt_id') })) {
        tpGoiYAt = 0;
        tpOpen.add(Number(v('hd_cdt_id')) || 0);
        await after('Đã lưu thông tin hợp đồng');
      }
      return;
    }
    const ngay = dmyToIso(v('ngay'));
    if (ngay === null) return showMsg(msg(), 'Ngày không hợp lệ, nhập dd/mm/yyyy', 'err');
    if (k.startsWith('k') || k.startsWith('dk')) { // chi phí khác (không gắn HĐ) -> dòng chi phí của nhóm
      const draft = k.startsWith('dk'), cur = draft ? tpDrafts.cps.find((d) => 'dk' + d.key === k) : (costData.items || []).find((r) => 'k' + r.id === k);
      const body = { nhom: c.nhom || 'thau_phu', nhom_con: v('nhom_con') || null, noi_dung: v('noi_dung'), doi_tac: c.doi_tac || '', so_ct: '', ngay,
        gia_tri: parseMoney(v('gia_tri')), vat: v('vat') || 0, ghi_chu: `Chi phí khác – liên quan HĐ ${c.so_ma}`, ...(draft ? { tp_ref: c.id, ...(cur.td_ps ? { td_ps: cur.td_ps } : {}) } : {}) };
      if (await call(draft ? `/api/du-an/${revProjectId}/chi-phi` : `/api/chi-phi/${cur.id}`, draft ? 'POST' : 'PUT', body)) {
        if (draft) tpDrafts.cps = tpDrafts.cps.filter((d) => d !== cur);
        await after('Đã lưu chi phí khác');
      }
      return;
    }
    if (k.startsWith('l') || k.startsWith('dl')) {
      const draft = k.startsWith('dl');
      const cur = draft ? tpDrafts.lines.find((d) => 'dl' + d.key === k) : c.lines.find((l) => 'l' + l.id === k);
      if (!draft && tdDangChon() === 3) { // TĐ3: lưu số quyết toán -> khoá dòng (mục phát sinh TĐ3: ô giá trị ở cột TĐ3)
        const q = parseMoney($('[data-f="gia_tri_qt"]', tr) ? v('gia_tri_qt') : v('gia_tri'));
        if (q === '' || q === '-' || Number(q) < 0) return showMsg(msg(), 'Nhập số quyết toán', 'err');
        if (!confirm(`Lưu số quyết toán ${money(q)} đ cho ${cur.ma_loai} ${c.so_ma}? Dòng sẽ bị KHOÁ (muốn sửa phải mở khoá bằng Passcode).`)) return;
        if (await call(`/api/tp-hd-pl/${cur.id}/qt`, 'PUT', { gt_qt: q })) await after(`Đã lưu số quyết toán ${cur.ma_loai} – dòng đã khoá`);
        return;
      }
      const body = { ma_loai: cur.ma_loai, ngay, gia_tri: parseMoney(v('gia_tri')), vat: v('vat'), gia_tri_qt: parseMoney(v('gia_tri_qt')), ghi_chu: v('ghi_chu'), giu_qt: true, ...(draft && cur.td_ps ? { td_ps: cur.td_ps } : {}), ...(draft && cur.la_cp ? { la_cp: true } : {}) };
      if (draft && Number(cur.td_ps) === 3) body.gia_tri_qt = body.gia_tri; // phát sinh TĐ3: giá trị nhập = số quyết toán -> khoá như quy tắc TĐ3
      if (await call(draft ? `/api/thau-phu/${c.id}/hd-pl` : `/api/tp-hd-pl/${cur.id}`, draft ? 'POST' : 'PUT', body)) {
        if (draft) tpDrafts.lines = tpDrafts.lines.filter((d) => d !== cur);
        await after(`Đã lưu ${cur.ma_loai}`);
      }
    } else {
      const draft = k.startsWith('dp');
      const cur = draft ? tpDrafts.pays.find((d) => 'dp' + d.key === k) : c.pays.find((p) => 'p' + p.id === k);
      const body = { loai: cur.loai, dot: cur.loai === 'dot' || cur.loai === 'quyet_toan' ? v('dot') : null, ngay, so_tien: parseMoney(v('so_tien')), ghi_chu: v('ghi_chu') };
      if (await call(draft ? `/api/thau-phu/${c.id}/thanh-toan` : `/api/tp-thanh-toan/${cur.id}`, draft ? 'POST' : 'PUT', body)) {
        if (draft) tpDrafts.pays = tpDrafts.pays.filter((d) => d !== cur);
        await after(`Đã lưu ${TT_LABEL[cur.loai]}${body.dot ? ' ' + body.dot : ''}`);
      }
    }
    return;
  }
  if (t.dataset.del !== undefined) {
    if (k.startsWith('dl')) { tpDrafts.lines = tpDrafts.lines.filter((d) => 'dl' + d.key !== k); return renderTpDlg(); }
    if (k.startsWith('dk')) { tpDrafts.cps = tpDrafts.cps.filter((d) => 'dk' + d.key !== k); return renderTpDlg(); }
    if (k.startsWith('k')) {
      const r = (costData.items || []).find((x) => 'k' + x.id === k);
      if (!r || !confirm(`Xóa chi phí khác "${r.noi_dung}" (${money(r.sau_vat)} đ)?`)) return;
      if (await call(`/api/chi-phi/${r.id}`, 'DELETE')) await after('Đã xóa chi phí khác');
      return;
    }
    if (k.startsWith('dp')) { tpDrafts.pays = tpDrafts.pays.filter((d) => 'dp' + d.key !== k); return renderTpDlg(); }
    if (k.startsWith('l')) {
      const l = c.lines.find((x) => 'l' + x.id === k);
      const coQt = nnV(l.gia_tri_qt) !== null; // V11.26.11.26: dòng đang khoá (có số quyết toán) -> bỏ số quyết toán rồi xoá, 1 lần Passcode
      const pc = await askPasscode(`Xóa "${l.so_hieu}"?`, `Giá trị sau VAT: ${money(l.sau_vat)} đ.${coQt ? ' Dòng đang khoá (có số quyết toán) – sẽ bỏ số quyết toán rồi xoá.' : ''} Thao tác này không hoàn tác được.`);
      if (pc === null) return;
      if (coQt && !(await call(`/api/tp-hd-pl/${l.id}/qt`, 'DELETE', { passcode: pc }))) return;
      if (await call(`/api/tp-hd-pl/${l.id}`, 'DELETE', { passcode: pc })) await after(`Đã xóa ${l.ma_loai}`);
    } else {
      const p = c.pays.find((x) => 'p' + x.id === k);
      if (!confirm(`Xóa dòng ${TT_LABEL[p.loai]}${p.dot ? ' ' + p.dot : ''} (${money(p.so_tien)} đ)?`)) return;
      if (await call(`/api/tp-thanh-toan/${p.id}`, 'DELETE')) await after('Đã xóa dòng thanh toán');
    }
  }
}

// =====================================================================
// TÀI KHOẢN (Quản trị)
// =====================================================================
const uForm = $('#u-form');
attachPwChecklist(uForm?.elements.password);

// ---------- Nhật ký hoạt động (quản trị) ----------
// Chuyển trang theo số (1, 2, 3...); total = tổng số dòng (chỉ biết khi không lọc), max_page = giới hạn độ sâu của máy chủ
const NK = { items: [], more: false, hd: [], page: 1, total: null, maxPage: 1 };
const NK_CLS = { 'Đăng nhập': 'in', 'Đăng xuất': 'out', 'Hết phiên': 'out', 'Đăng nhập sai': 'bad', 'Thêm': 'add', 'Sửa': 'edit', 'Cập nhật': 'edit', 'Xóa': 'del', 'Xuất báo cáo': 'exp' };
function nkParams(extra = {}) {
  const f = $('#nk-filter');
  const p = new URLSearchParams();
  for (const k of ['user_id', 'hanh_dong', 'tu', 'den', 'q', 'limit']) { const v = f.elements[k].value.trim(); if (v) p.set(k, v); }
  for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
  return p;
}
function nkFillSelects() {
  const f = $('#nk-filter');
  const su = f.elements.user_id, sh = f.elements.hanh_dong;
  const keepU = su.value, keepH = sh.value;
  su.innerHTML = '<option value="">Tất cả</option>' + (users.length ? users : NK.tk || []).map((u) => `<option value="${u.id}">${esc(u.username)} – ${esc(u.full_name)}</option>`).join('');
  sh.innerHTML = '<option value="">Tất cả</option>' + NK.hd.map((h) => `<option>${esc(h)}</option>`).join('');
  su.value = keepU; sh.value = keepH;
}
// page: trang cần xem (đổi lọc / tự làm mới -> trang 1)
async function loadLogs(auto = false, page = 1) {
  if (!$('#nk-card')) return;
  if (auto && NK.page > 1) return; // đang xem các trang sau -> không tự làm mới để khỏi mất chỗ đang đọc
  const r = await api('/api/nhat-ky?' + nkParams({ page: page > 1 ? page : 0 }), auto ? AUTO : {});
  if (r.tai_khoan) NK.tk = r.tai_khoan;
  if (!NK.hd.length || !auto) { NK.hd = r.hanh_dong; nkFillSelects(); }
  NK.items = r.items;
  NK.more = r.more;
  NK.page = r.page;
  NK.maxPage = r.max_page;
  if (r.thong_ke) {
    // Tổng số dòng chỉ biết chắc khi không lọc (đếm khi lọc phải giải nén toàn bộ lưu trữ)
    const noFilter = [...nkParams().keys()].every((k) => k === 'limit');
    NK.total = noFilter ? r.thong_ke.hot.n + r.thong_ke.arch.n : null;
  }
  $('#nk-tbody').innerHTML = NK.items.length ? NK.items.map((l) => {
    const [main, change] = String(l.noi_dung).split(' | ');
    return `<tr>
      <td class="nk-time">${dt(l.at)}${l.luu_tru ? '<div class="nk-arch" title="Dòng này lấy từ kho lưu trữ nén">lưu trữ nén</div>' : ''}</td>
      <td><b>${esc(l.username || '—')}</b>${l.ho_ten ? `<div class="muted small">${esc(l.ho_ten)}</div>` : ''}</td>
      <td><span class="nk-act nk-${NK_CLS[l.hanh_dong] || 'edit'}">${esc(l.hanh_dong)}</span></td>
      <td>${esc(l.doi_tuong)}</td>
      <td>${l.du_an ? `<b class="p-ma">${esc(l.du_an)}</b>` : '<span class="muted">—</span>'}</td>
      <td class="nk-nd">${esc(main)}${change ? `<div class="nk-diff">${esc(String(l.noi_dung).split(' | ').slice(1).join(' · '))}</div>` : ''}</td>
      <td class="muted small">${esc(l.ip)}</td></tr>`;
  }).join('') : '<tr><td colspan="7" class="empty">Chưa có hoạt động phù hợp</td></tr>';
  const lim = Number($('#nk-filter').elements.limit.value), p = NK.page, from = (p - 1) * lim + 1;
  // Trang cuối: biết tổng -> chính xác; đang lọc -> chỉ biết còn trang sau hay không
  const last = Math.min(NK.maxPage, NK.total ? Math.max(1, Math.ceil(NK.total / lim)) : NK.more ? p + 1 : p);
  const nums = [...new Set([1, p - 2, p - 1, p, p + 1, p + 2, last])].filter((n) => n >= 1 && n <= last).sort((a, b) => a - b);
  const btn = (n, label, on = true) => `<button type="button" class="sm${n === p && label === n ? ' primary' : ''}" data-nkpage="${n}" ${on ? '' : 'disabled'}${n === p && label === n ? ' aria-current="page"' : ''}>${label}</button>`;
  $('#nk-pager').innerHTML = btn(p - 1, '‹', p > 1)
    + nums.map((n, i) => (i && n - nums[i - 1] > 1 ? '<span class="nk-gap">…</span>' : '') + btn(n, n)).join('')
    + (!NK.total && NK.more ? '<span class="nk-gap">…</span>' : '')
    + btn(p + 1, '›', p < last);
  $('#nk-pager').hidden = last <= 1;
  $('#nk-count').textContent = NK.items.length
    ? `Trang ${fmt.format(p)}${NK.total ? ' / ' + fmt.format(last) : ''} · dòng ${fmt.format(from)}–${fmt.format(from + NK.items.length - 1)}`
      + (NK.total ? ` trong ${fmt.format(NK.total)} dòng` : NK.more ? '' : ' (hết)')
      + (NK.more && p >= NK.maxPage ? ` · xem sâu hơn: lọc theo ngày hoặc Xuất CSV` : '')
    : '';
  if (r.thong_ke) {
    const s = r.thong_ke, kb = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
    const giam = s.arch.goc ? Math.round((1 - s.arch.nen / s.arch.goc) * 100) : 0;
    $('#nk-stat').innerHTML = `Gần đây (${s.hot_days} ngày): <b>${fmt.format(s.hot.n)}</b> dòng · ${kb(s.hot.bytes)}`
      + (s.arch.n ? ` &nbsp;|&nbsp; Lưu trữ nén: <b>${fmt.format(s.arch.ngay)}</b> ngày, <b>${fmt.format(s.arch.n)}</b> dòng · <b>${kb(s.arch.nen)}</b> (gốc ${kb(s.arch.goc)}, giảm <b>${giam}%</b>)` : ' &nbsp;|&nbsp; Chưa có nhật ký cũ cần nén');
  }
}
let nkTimer;
$('#nk-filter')?.addEventListener('input', () => { clearTimeout(nkTimer); nkTimer = setTimeout(() => loadLogs().catch((e) => alert(e.message)), 300); });
$('#nk-filter')?.addEventListener('submit', (e) => e.preventDefault());
$('#nk-reset')?.addEventListener('click', () => {
  const f = $('#nk-filter'), lim = f.elements.limit.value; // xóa lọc nhưng giữ số dòng hiển thị đã chọn
  f.reset(); f.elements.limit.value = lim;
  loadLogs().catch((e) => alert(e.message));
});
$('#nk-pager')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-nkpage]');
  if (!b || b.disabled) return;
  loadLogs(false, Number(b.dataset.nkpage))
    .then(() => $('#nk-card').scrollIntoView({ block: 'start', behavior: 'smooth' }))
    .catch((err) => alert(err.message));
});
$('#nk-csv')?.addEventListener('click', async (e) => {
  const btn = e.target; btn.disabled = true; btn.textContent = 'Đang xuất...';
  try {
    let all = [], before = 0, more = true;
    while (more && all.length < 20000) {
      const r = await api('/api/nhat-ky?' + nkParams({ limit: 500, before }));
      all = all.concat(r.items); more = r.more; before = all.at(-1)?.id;
    }
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['Thời gian', 'Tên đăng nhập', 'Họ tên', 'Hành động', 'Đối tượng', 'Dự án', 'Nội dung', 'IP'];
    const csv = [head.map(q).join(','), ...all.map((l) => [dt(l.at), l.username, l.ho_ten, l.hanh_dong, l.doi_tuong, l.du_an, l.noi_dung, l.ip].map(q).join(','))].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `nhat-ky_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    logEvent('xuat_csv', `Nhật ký hoạt động (${all.length} dòng)`);
  } catch (err) { alert(err.message); } finally { btn.disabled = false; btn.textContent = 'Xuất CSV'; }
});

// Truy cập gần nhất: trạng thái trực tuyến do máy chủ tính (còn phiên đăng nhập và trang đang mở); kèm thời gian tương đối
function seenTxt(t, online) {
  const on = '<span class="st st-hoan-thanh">● Đang trực tuyến</span>';
  if (!t) return online ? on : '<span class="muted">—</span>';
  const m = Math.max(0, Math.floor((Date.now() - new Date(t)) / 60000));
  const rel = online ? on : m < 1 ? '<span class="muted small">Ngoại tuyến · vừa xong</span>'
    : `<span class="muted small">Ngoại tuyến · ${m < 60 ? `${m} phút trước` : m < 1440 ? `${Math.floor(m / 60)} giờ trước` : `${Math.floor(m / 1440)} ngày trước`}</span>`;
  return `<span class="muted">${dt(t)}</span><br>${rel}`;
}

// Phiên đăng nhập của 1 tài khoản (quản trị): thiết bị · IP · thời gian · trạng thái; buộc đăng xuất 1 phiên hoặc tất cả
async function sessionDialog(u) {
  if (!u) return;
  const dlg = document.createElement('dialog');
  dlg.className = 'pass-dlg sess-dlg';
  document.body.appendChild(dlg);
  const close = () => { dlg.close(); dlg.remove(); loadUsers(true).catch(() => {}); };
  const st = (r) => (r.online ? '<span class="st st-hoan-thanh">Trực tuyến</span>' : '<span class="st st-tam-dung">Đang đăng nhập (tab ẩn / im lặng)</span>');
  const render = async (msg = '') => {
    let rows = [];
    try { rows = await api(`/api/users/${u.id}/sessions`); } catch (err) { msg = err.message; }
    const others = rows.filter((r) => !r.hien_tai).length;
    dlg.innerHTML = `<div class="stack">
      <h3>Phiên đăng nhập · ${esc(u.username)} <span class="muted small">(${esc(u.full_name)})</span></h3>
      <p class="muted small">Các phiên còn hiệu lực (chưa đăng xuất, chưa quá ${Number(META?.idle_phut) || 60} phút không thao tác). Buộc đăng xuất: máy đó phải đăng nhập lại; thao tác được ghi nhật ký.</p>
      <div class="table-wrap"><table class="no-mcard sess-tbl"><thead><tr><th>Thiết bị</th><th>IP</th><th>Đăng nhập lúc</th><th>Thao tác cuối</th><th>Trạng thái</th><th></th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td>${esc(r.thiet_bi)}${r.hien_tai ? ' <span class="badge light">Phiên của bạn</span>' : ''}</td><td>${esc(r.ip || '—')}</td>
          <td class="muted">${dt(r.created_at)}</td><td class="muted">${dt(r.last_active_at)}</td><td>${st(r)}</td>
          <td>${r.hien_tai ? '' : `<button class="danger sm" data-sid="${esc(r.id)}">Đăng xuất</button>`}</td></tr>`).join('')
          || '<tr><td colspan="6" class="muted">Không có phiên nào đang đăng nhập</td></tr>'}</tbody></table></div>
      <div class="msg" role="alert"></div>
      <div class="actions">${others ? `<button class="danger" data-sall>Đăng xuất tất cả (${others} phiên)</button>` : ''}<button data-x>Đóng</button></div>
    </div>`;
    if (msg) showMsg($('.msg', dlg), msg, msg.startsWith('Đã') ? 'ok' : 'err');
  };
  dlg.addEventListener('click', async (e) => {
    if (e.target.closest('[data-x]')) return close();
    const b = e.target.closest('[data-sid], [data-sall]');
    if (!b) return;
    const all = b.hasAttribute('data-sall');
    if (!confirm(all ? `Đăng xuất tất cả phiên của ${u.username}?` : `Đăng xuất phiên này của ${u.username}?`)) return;
    try {
      const r = await api(`/api/users/${u.id}/sessions${all ? '' : '/' + encodeURIComponent(b.dataset.sid)}`, { method: 'DELETE' });
      await render(`Đã đăng xuất ${r.so_phien} phiên`);
    } catch (err) { await render(err.message); }
  });
  await render();
  dlg.showModal();
}

// Bảng giải thích vai trò (nút i cạnh ô Vai trò): được làm / không được làm – khớp bảng QUYEN ở máy chủ
const ROLE_GUIDE = {
  admin: ['Toàn quyền: mọi dữ liệu, tài khoản, cài đặt, passcode xóa, phiên đăng nhập, nhật ký', '—'],
  it: ['Tạo / khóa tài khoản, đặt lại mật khẩu, xem & buộc đăng xuất phiên, xem nhật ký, sửa thông tin liên hệ', 'Không xem số liệu dự án, báo cáo tài chính; không tạo / sửa / cấp quyền Quản trị; không xóa tài khoản'],
  lanh_dao: ['Xem toàn bộ báo cáo và Dữ liệu (dự án, doanh thu, chi phí); chốt TĐ1–TĐ3; nhập DT-CP dự kiến; xuất file', 'Không nhập, sửa chứng từ, hợp đồng, tiền về, chi phí'],
  bks: ['Xem toàn bộ báo cáo và Dữ liệu; xem nhật ký hoạt động (ai sửa gì, trước → sau); xuất file', 'Không sửa bất kỳ số liệu nào (kiểm soát độc lập)'],
  qs: ['Nhập dự án, HĐ / phụ lục, nghiệm thu – quyết toán với CĐT, HĐ đầu vào (thầu phụ, vật tư, MMTB, nhân công) và phụ lục, ngày, ảnh công trình', 'Không nhập tiền về, thanh toán thầu phụ, chi phí; không xóa dự án'],
  ke_toan: ['Nhập tiền về, thanh toán HĐ đầu vào (thầu phụ, vật tư…), chi phí, vay – trả nợ, BH/Khác', 'Không sửa HĐ, phụ lục, nghiệm thu, HĐ đầu vào; không xóa dự án'],
  editor: ['Nhập toàn bộ (giá trị + tiền), chốt TĐ, DT-CP dự kiến, xóa dự án (cần Passcode) – vai trò cũ, nên chuyển dần sang QS / Kế toán', 'Không quản lý tài khoản, cài đặt, nhật ký'],
  viewer: ['Chỉ xem báo cáo; đổi đơn vị tiền hiển thị; tự đổi mật khẩu', 'Không xuất (In / PDF, Excel, PowerPoint), không thêm / sửa / xóa số liệu; không vào trang Dữ liệu, nhật ký'],
};
function renderRoleGuide() {
  const box = $('#role-guide');
  if (!box) return;
  box.innerHTML = `<div class="rg-head"><b>Quyền của từng vai trò</b><button type="button" class="ghost-x" data-rg-close aria-label="Đóng">✕</button></div>
    <div class="table-wrap"><table class="rg-table no-mcard"><thead><tr><th>Vai trò</th><th>Được làm</th><th>Không được làm</th></tr></thead>
    <tbody>${Object.entries(META.roles).filter(([k]) => ME.role === 'admin' || k !== 'admin').map(([k, v]) => `<tr><td><span class="st role-${k}">${esc(v)}</span></td>
      <td>${esc(ROLE_GUIDE[k]?.[0] || '')}</td><td class="muted">${esc(ROLE_GUIDE[k]?.[1] || '')}</td></tr>`).join('')}</tbody></table></div>
    <p class="muted small">Mọi vai trò đều xem được báo cáo (trừ IT). Quyền được kiểm tra ở máy chủ, ẩn nút chỉ để giao diện gọn.</p>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('#role-help, [data-rg-close]');
  if (!b) return;
  const box = $('#role-guide'), help = $('#role-help');
  const open = b.id === 'role-help' ? box.hidden : false;
  if (open) renderRoleGuide();
  box.hidden = !open; help.setAttribute('aria-expanded', String(open));
  if (open) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

async function loadUsers(auto = false) {
  users = await api('/api/users', auto === true ? AUTO : {});
  $('#u-tbody').innerHTML = users.map((u) => `
    <tr>
      <td>${esc(u.username)}${u.id === ME.id ? ' <span class="badge light">Bạn</span>' : ''}</td>
      <td>${esc(u.full_name)}</td>
      <td><span class="st role-${u.role}">${esc(META.roles[u.role] || u.role)}</span></td>
      <td>${u.active ? '<span class="st st-hoan-thanh">Hoạt động</span>' : '<span class="st st-tam-dung">Đã khóa</span>'}${u.khach ? ` <span class="st st-chuan-bi" title="Tài khoản khách dùng 1 lần">${khachTxt(u)}</span>` : ''}</td>
      <td class="muted">${dt(u.last_login_at)}</td>
      <td>${seenTxt(u.last_seen_at, u.online)}</td>
      <td class="row-actions">
        ${ME.role === 'it' && u.role === 'admin' ? '<span class="muted small">Chỉ Quản trị</span>' : `<button data-usess="${u.id}" title="Xem các phiên đang đăng nhập, buộc đăng xuất">Phiên${u.so_phien ? ` (${u.so_phien})` : ''}</button>
        ${u.khach ? '' : `<button data-uedit="${u.id}">Sửa</button>`}`}
        ${u.id === ME.id || ME.role !== 'admin' ? '' : `<button class="danger" data-udel="${u.id}">Xóa</button>`}
      </td>
    </tr>`).join('');
}

function resetUserForm() {
  uForm.reset();
  uForm.elements.id.value = '';
  uForm.elements.username.disabled = false;
  uForm.elements.password.required = true;
  uForm.elements.password.dispatchEvent(new Event('input'));
  $('#u-pass-label').textContent = 'Mật khẩu *';
  $('#u-form-title').textContent = 'Thêm tài khoản';
}

uForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = uForm.elements.id.value;
  const body = {
    username: uForm.elements.username.value,
    full_name: uForm.elements.full_name.value,
    role: uForm.elements.role.value,
    active: uForm.elements.active.checked,
  };
  if (uForm.elements.password.value) body.password = uForm.elements.password.value;
  try {
    await api(id ? `/api/users/${id}` : '/api/users', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) });
    showMsg($('#u-msg'), id ? 'Đã cập nhật tài khoản' : 'Đã tạo tài khoản');
    resetUserForm();
    await loadUsers();
  } catch (err) {
    showMsg($('#u-msg'), err.message, 'err');
  }
});
$('#u-cancel')?.addEventListener('click', () => { resetUserForm(); showMsg($('#u-msg'), ''); });

$('#u-tbody')?.addEventListener('click', async (e) => {
  const { uedit, udel, usess } = e.target.dataset;
  if (usess) return sessionDialog(users.find((x) => x.id === Number(usess)));
  if (uedit) {
    const u = users.find((x) => x.id === Number(uedit));
    if (!u) return;
    uForm.elements.id.value = u.id;
    uForm.elements.username.value = u.username;
    uForm.elements.username.disabled = true;
    uForm.elements.full_name.value = u.full_name;
    uForm.elements.role.value = u.role;
    uForm.elements.active.checked = u.active;
    uForm.elements.password.value = '';
    uForm.elements.password.required = false;
    uForm.elements.password.dispatchEvent(new Event('input'));
    $('#u-pass-label').textContent = 'Mật khẩu mới (để trống nếu không đổi)';
    $('#u-form-title').textContent = 'Sửa tài khoản ' + u.username;
    uForm.scrollIntoView({ behavior: 'smooth' });
  }
  if (udel) {
    const u = users.find((x) => x.id === Number(udel));
    if (!u || !confirm(`Xóa tài khoản "${u.username}"?`)) return;
    try {
      await api(`/api/users/${udel}`, { method: 'DELETE' });
      await loadUsers();
    } catch (err) {
      alert(err.message);
    }
  }
});

// =====================================================================
// CÀI ĐẶT (Quản trị)
// =====================================================================
const sForm = $('#s-form');

// =====================================================================
// LIÊN HỆ – Thông tin hệ thống & hỗ trợ (mọi tài khoản xem; Quản trị sửa)
// Phiên bản tự động theo version.json; Quản trị ghi đè được đến lần phát hành kế tiếp
// =====================================================================
let LH = null;
async function loadContact() {
  LH = await api('/api/lien-he');
  renderContact();
}
function renderContact() {
  const row = (k, v) => `<dt>${k}</dt><dd>${v || '<span class="muted">—</span>'}</dd>`;
  const pb = LH.phien_ban;
  const pbNote = pb.ghi_de
    ? `Quản trị đặt thủ công (số tự động: ${esc(pb.tu_dong)})`
    : pb.lan ? `Cập nhật lần ${pb.lan} trong ngày ${esc(pb.ngay)}` : '';
  $('#sys-info').innerHTML =
    row('Tên hệ thống/Website', esc(LH.ten)) +
    row('Đơn vị sở hữu', esc(LH.so_huu)) +
    row('Đơn vị phát triển', esc(LH.phat_trien)) +
    row('Phiên bản hiện tại', `${esc(pb.ma)}${pbNote ? `<div class="muted small">${pbNote}</div>` : ''}`);
  $('#sys-contact').innerHTML =
    row('SĐT', LH.sdt ? `<a href="tel:${esc(LH.sdt.replace(/[^0-9+]/g, ''))}">${esc(LH.sdt)}</a>` : '') +
    row('Mail', LH.mail ? `<a href="mailto:${esc(LH.mail)}">${esc(LH.mail)}</a>` : '');
  $('#lh-view').hidden = false;
  const f = $('#lh-form');
  if (f) f.hidden = true;
}
const lhForm = $('#lh-form');
$('#lh-edit')?.addEventListener('click', () => {
  for (const k of ['ten', 'so_huu', 'phat_trien', 'sdt', 'mail']) lhForm.elements[k].value = LH[k] || '';
  const pb = LH.phien_ban;
  lhForm.elements.phien_ban.value = pb.ghi_de ? pb.ma : '';
  lhForm.elements.phien_ban.placeholder = `Để trống = tự động (${pb.ghi_de ? pb.tu_dong : pb.ma})`;
  $('#lh-pb-note').textContent = 'Phiên bản dạng V[lần cập nhật trong ngày].[dd].[mm].[yy], vd V02.16.10.26. Hệ thống tự tăng mỗi lần phát hành; số nhập tay chỉ áp dụng đến lần phát hành kế tiếp.';
  showMsg($('#lh-msg'), '');
  $('#lh-view').hidden = true;
  lhForm.hidden = false;
});
$('#lh-cancel')?.addEventListener('click', renderContact);
lhForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    LH = await api('/api/lien-he', { method: 'PUT', body: JSON.stringify(formData(lhForm)) });
    renderContact();
  } catch (err) {
    showMsg($('#lh-msg'), err.message, 'err');
  }
});

async function loadDemoStatus() {
  const { count } = await api('/api/demo');
  $('#demo-status').textContent = count ? `Đang có ${count} dự án mẫu (DEMO-...).` : 'Chưa có dữ liệu mẫu.';
  $('#demo-seed').disabled = count > 0;
  $('#demo-del').disabled = count === 0;
}
$('#demo-seed')?.addEventListener('click', async (e) => {
  if (!confirm('Tạo 12 dự án mẫu DEMO-01…12 để chạy thử?')) return;
  e.target.disabled = true;
  showMsg($('#demo-msg'), 'Đang tạo dữ liệu mẫu, vui lòng chờ...');
  try {
    const r = await api('/api/demo', { method: 'POST', body: '{}' });
    const c = r.count;
    showMsg($('#demo-msg'), `Đã tạo ${c.du_an} dự án · ${c.hd} HĐ CĐT · ${c.pl} PL · ${c.ht_qt} dòng HT/QT · ${c.tien_ve} dòng tiền về · ${c.thau_phu} HĐ thầu phụ · ${c.tp_thanh_toan} lần thanh toán TP · ${c.chi_phi} dòng chi phí · ${c.thoi_diem || 0} thời điểm TĐ (${(r.ms / 1000).toFixed(1)} giây). Xem ở tab Dự án.`);
  } catch (err) {
    showMsg($('#demo-msg'), err.message, 'err');
  }
  loadDemoStatus().catch(() => {});
});
$('#demo-del')?.addEventListener('click', async () => {
  const passcode = await askPasscode('Xóa toàn bộ dữ liệu mẫu', 'Xóa các dự án DEMO-... cùng toàn bộ doanh thu, chi phí, thầu phụ của chúng. Dữ liệu thật không bị ảnh hưởng.');
  if (!passcode) return;
  try {
    const r = await api('/api/demo', { method: 'DELETE', body: JSON.stringify({ passcode }) });
    showMsg($('#demo-msg'), `Đã xóa ${r.deleted} dự án mẫu.`);
  } catch (err) {
    showMsg($('#demo-msg'), err.message, 'err');
  }
  loadDemoStatus().catch(() => {});
});

async function loadSettings() {
  loadDemoStatus().catch(() => {});
  const s = await api('/api/settings');
  sForm.elements.ten_cong_ty.value = s.ten_cong_ty || '';
  sForm.elements.ten_he_thong.value = s.ten_he_thong || '';
  $('#pc-status').innerHTML = s.passcode_set
    ? '<span class="st st-hoan-thanh">Đã đặt</span> Nhân viên Nhập liệu / Quản trị phải nhập passcode khi xóa Số HĐ/PL.'
    : '<span class="st st-tam-dung">Chưa đặt</span> Hiện chưa ai xóa được Số HĐ/PL cho đến khi đặt passcode.';
  $('#pc-submit').textContent = s.passcode_set ? 'Đổi passcode' : 'Đặt passcode';
  $('#sys-tech').innerHTML = `Cơ sở dữ liệu: <b>${META.db === 'postgres' ? 'PostgreSQL' : 'Bộ nhớ tạm (chưa kết nối CSDL)'}</b><br>
    Mã khởi tạo (SETUP_TOKEN): ${META.setup_token_required ? 'đã đặt' : 'không đặt'}`;
}

sForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const s = await api('/api/settings', { method: 'PUT', body: JSON.stringify(formData(sForm)) });
    applyBranding(s);
    showMsg($('#s-msg'), 'Đã lưu cài đặt');
  } catch (err) {
    showMsg($('#s-msg'), err.message, 'err');
  }
});

$('#pc-form')?.querySelectorAll('input[inputmode=numeric]').forEach((i) =>
  i.addEventListener('input', () => { i.value = i.value.replace(/\D/g, '').slice(0, 8); }));
$('#pc-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = formData(e.target);
  if (!/^\d{8}$/.test(d.passcode)) return showMsg($('#pc-msg'), 'Passcode phải gồm đúng 8 chữ số', 'err');
  if (d.passcode !== d.passcode2) return showMsg($('#pc-msg'), 'Passcode nhập lại không khớp', 'err');
  try {
    await api('/api/settings/passcode', { method: 'PUT', body: JSON.stringify(d) });
    e.target.reset();
    showMsg($('#pc-msg'), 'Đã lưu Passcode xóa HĐ/PL');
    await loadSettings();
  } catch (err) {
    showMsg($('#pc-msg'), err.message, 'err');
  }
});

// =====================================================================
// CÁ NHÂN – đổi mật khẩu
// =====================================================================
attachPwChecklist($('#pw-form [name=new_password]'));

$('#pw-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = formData(e.target);
  if (d.new_password !== d.new_password2) return showMsg($('#pw-msg'), 'Mật khẩu nhập lại không khớp', 'err');
  try {
    await api('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password: d.current_password, new_password: d.new_password }),
    });
    e.target.reset();
    showMsg($('#pw-msg'), 'Đã đổi mật khẩu');
  } catch (err) {
    showMsg($('#pw-msg'), err.message, 'err');
  }
});

// ---------- Tài khoản khách (Chỉ xem, dùng 30 phút từ lần đăng nhập đầu – máy chủ tự xóa khi hết hạn) ----------
function khachTxt(u) {
  if (!u.het_han) return 'Khách · chưa đăng nhập';
  const m = Math.ceil((new Date(u.het_han) - Date.now()) / 60e3);
  return m > 0 ? `Khách · còn ${m} phút` : 'Khách · hết hạn';
}
$('#kh-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, out = $('#kh-out'), btn = $('button[type=submit]', f);
  btn.disabled = true;
  try {
    const r = await api('/api/users/khach', { method: 'POST', body: JSON.stringify({ ghi_chu: f.elements.ghi_chu.value }) });
    const txt = `Địa chỉ: ${location.origin}/login\nTên đăng nhập: ${r.username}\nMật khẩu: ${r.password}\nDùng ${r.phut} phút tính từ lần đăng nhập đầu, chỉ trên 1 thiết bị (thiết bị đăng nhập đầu tiên).`;
    out.hidden = false;
    out.innerHTML = `<div class="kh-cred"><div><span>Tên đăng nhập</span><b>${esc(r.username)}</b></div><div><span>Mật khẩu</span><b>${esc(r.password)}</b></div></div>
      <p class="small"><b>Mật khẩu chỉ hiện 1 lần</b> – hãy sao chép gửi khách ngay. Dùng ${r.phut} phút từ lần đăng nhập đầu, chỉ trên 1 thiết bị; quá ${r.chua_dung_gio} giờ chưa đăng nhập thì tự xóa.</p>
      <button type="button" class="sm" id="kh-copy">Sao chép thông tin gửi khách</button>`;
    $('#kh-copy').onclick = async () => { try { await navigator.clipboard.writeText(txt); $('#kh-copy').textContent = 'Đã sao chép ✓'; } catch { prompt('Sao chép thông tin dưới đây:', txt.replace(/\n/g, ' · ')); } };
    f.reset();
    await loadUsers();
  } catch (err) { alert(err.message); } finally { btn.disabled = false; }
});
// Khách đang đăng nhập: thanh đếm ngược, hết giờ tự về trang đăng nhập
function khachInit() {
  $('.topbar [data-tab="profile"]')?.remove();
  const bar = document.createElement('div');
  bar.className = 'warn-bar kh-bar';
  document.body.prepend(bar);
  const het = ME.het_han ? new Date(ME.het_han).getTime() : Date.now() + 30 * 60e3;
  const tick = () => {
    const s = Math.max(0, Math.round((het - Date.now()) / 1000));
    bar.textContent = `Tài khoản khách – chỉ xem báo cáo · còn ${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')} · hết giờ tự đăng xuất và xóa tài khoản`;
    if (s <= 0) { clearInterval(t); location.href = '/login'; }
  };
  const t = setInterval(tick, 1000); tick();
}

// =====================================================================
// PHÊ DUYỆT – Quản trị / Lãnh đạo duyệt mọi lần thêm / sửa / xóa số liệu; người nhập xem hồ sơ của mình
// Số trên tab + chuông: người duyệt = số chờ duyệt; người nhập = số bị từ chối (7 ngày). Kiểm tra mỗi 30 giây.
// =====================================================================
const DY = { tt: 'cho', q: '', trang: 0, mine: false, rows: [], la: false, dem: null, nhan: new Map() };
const DY_TT = { cho: ['Chờ duyệt', 'st-chuan-bi'], duyet: ['Đã duyệt', 'st-hoan-thanh'], tu_choi: ['Bị từ chối', 'st-tam-dung'], huy: ['Đã hủy', 'st-tam-tinh'] };
function duyetInit() {
  DY.la = can('duyet');
  $('#dy-tab-txt').textContent = DY.la ? 'Duyệt' : 'Hồ sơ của tôi';
  if (!DY.la) {
    $('#dy-title').textContent = 'Hồ sơ số liệu của tôi';
    $('#dy-sub').textContent = 'Các lần thêm / sửa / xóa số liệu bạn đã gửi và kết quả duyệt. Số chờ duyệt CHƯA tính vào tổng. Nhập sai khi chưa duyệt: bấm Hủy (không cần duyệt, có ghi nhật ký). Bị từ chối: nhập lại.';
    $('#dy-act').hidden = true; $('#dy-mine-wrap').hidden = true; $('#dy-all').hidden = true;
  }
  dyPoll(); setInterval(dyPoll, 15000); // dự phòng khi kênh tức thì bị chặn
  dyKenhMo();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { DY.nhanLuc = 0; dyPoll(); dyPanel(); } });
  new MutationObserver(() => { clearTimeout(DY.t); DY.t = setTimeout(dyGanNhan, 120); }).observe($('main'), { childList: true, subtree: true });
}
async function dyPoll() {
  try {
    const d = await api('/api/duyet/dem', AUTO);
    const so = DY.la ? d.cho : d.cua_toi_tu_choi, cu = DY.dem;
    const b = $('#dy-dem');
    b.hidden = !so; b.textContent = so > 99 ? '99+' : so;
    b.title = DY.la ? `${so} hồ sơ chờ duyệt` : `${so} hồ sơ của bạn bị từ chối (7 ngày)`;
    if ($('#dy-n-cho')) $('#dy-n-cho').textContent = DY.la ? (d.cho ? `(${d.cho})` : '') : (d.cua_toi_cho ? `(${d.cua_toi_cho})` : '');
    document.title = document.title.replace(/^\(\d+\+?\) /, '') ;
    if (so) document.title = `(${so}) ` + document.title;
    const note = $('#dy-bc-note');
    if (note) { const n = DY.la ? d.cho : d.cua_toi_cho; note.hidden = !n;
      note.innerHTML = n ? `⏳ Có <b>${n}</b> thay đổi số liệu ${DY.la ? '' : 'của bạn '}đang chờ duyệt – CHƯA tính vào báo cáo. <button type="button" class="sm" data-tab-go="duyet">Mở tab ${DY.la ? 'Duyệt' : 'Hồ sơ của tôi'}</button>` : ''; }
    if (cu !== null && so > cu) dyToast(DY.la ? `🔔 Có ${so - cu} hồ sơ mới chờ duyệt (tổng ${so})` : `⚠ Có ${so - cu} hồ sơ của bạn bị từ chối – mở "Hồ sơ của tôi" xem lý do`);
    if (cu !== so) { DY.nhanLuc = 0; if (!$('#tab-duyet').hidden) loadDuyet(true); dyPanel(); }
    DY.dem = so;
    if (Date.now() - (DY.nhanLuc || 0) > 25000) { DY.nhanLuc = Date.now(); DY.nhan = new Map((await api('/api/duyet/nhan', AUTO)).map((x) => [x.loai + ':' + x.ban_ghi_id, x])); dyGanNhan(true); }
  } catch {}
}
// Nhận thông báo tức thì từ máy chủ: có hồ sơ mới / được duyệt / từ chối / hủy -> cập nhật số, mục Chờ duyệt, số liệu trang đang mở
function dyKenhMo() {
  if (!window.EventSource) return;
  let t = 0;
  const es = new EventSource('/api/duyet/su-kien');
  es.addEventListener('duyet', (e) => {
    let d = {}; try { d = JSON.parse(e.data); } catch { /* bỏ qua */ }
    clearTimeout(t);
    t = setTimeout(() => { // gộp nhiều thông báo liền nhau
      DY.nhanLuc = 0; dyPoll(); dyPanel();
      if (!$('#tab-duyet').hidden) loadDuyet(true);
      if (d.ghi || d.loai === 'ghi') { // số liệu vừa thay đổi (máy này hoặc máy khác, kể cả cùng tài khoản) -> tải lại trang đang mở
        const tab = ['revenue', 'cost'].find((x) => !$('#tab-' + x).hidden && !document.querySelector('#tab-' + x + ' [data-dirty]'));
        if (tab) taiLaiGiuViTri(tab);
        if (!$('#tab-report').hidden && !document.querySelector('dialog[open]')) { // Báo cáo đang mở: tải lại số, giữ vị trí cuộn
          const y = scrollY; Promise.resolve(loadReport()).then(() => scrollTo(0, y)).catch(() => {});
        }
      }
    }, 250);
  });
}
function dyToast(msg) {
  document.querySelectorAll('.dy-toast').forEach((x) => x.remove()); // chỉ giữ thông báo mới nhất, không chồng nhau
  const t = document.createElement('div');
  t.className = 'dy-toast'; t.innerHTML = `${esc(msg)} <button type="button" class="sm" data-tab-go="duyet">Xem</button>`;
  document.body.appendChild(t); setTimeout(() => t.classList.add('on'), 20); setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 400); }, 9000);
}
document.addEventListener('click', (e) => { const g = e.target.closest('[data-tab-go]'); if (g) { e.preventDefault(); g.closest('.dy-toast')?.remove(); showTab(g.dataset.tabGo); } });
// Nhãn "Chờ duyệt" / "Bị từ chối" trên dòng doanh thu, chi phí, HĐ thầu phụ ở trang nhập liệu
const DY_SEL = [['tr[data-rid]', 'doanh_thu', 'rid'], ['tr[data-cid]', 'chi_phi', 'cid'], ['tr[data-tpid]', 'thau_phu', 'tpid']];
function dyGanNhan(lai = false) {
  if (!DY.nhan) return;
  for (const [sel, loai, k] of DY_SEL) {
    document.querySelectorAll(`main ${sel}`).forEach((tr) => {
      const x0 = DY.nhan.get(loai + ':' + tr.dataset[k]), x = x0 && x0.trang_thai === 'cho' ? x0 : null; // chỉ gắn nhãn khi đang chờ
      const old = tr.querySelector('.dy-nhan');
      if (old && (lai || !x || old.dataset.tt !== x.trang_thai)) old.remove();
      if (!x || tr.querySelector('.dy-nhan')) return;
      const td = tr.cells[1] || tr.cells[0]; if (!td) return;
      const sp = document.createElement('span');
      sp.className = `dy-nhan ${x.trang_thai}`; sp.dataset.tt = x.trang_thai;
      sp.textContent = x.hanh_dong === 'Xóa' ? 'Chờ duyệt xóa' : x.hanh_dong === 'Thêm' ? 'Chờ duyệt' : 'Chờ duyệt sửa';
      sp.title = x.hanh_dong === 'Thêm' ? '' : 'Bản sửa / xóa đang chờ duyệt – số hiện tại (đã duyệt) vẫn được tính';

      td.appendChild(sp);
    });
  }
}
// ===== V04.26 TĐ1 · V06.26.11.26 TĐ2, TĐ3: thời điểm chờ duyệt ở trang Duyệt (Lãnh đạo không vào trang Nhập liệu) =====
async function veTd1Duyet() {
  const tab = $('#tab-duyet'); if (!tab) return;
  let box = $('#dy-td1');
  if (!can('duyet')) { if (box) box.remove(); return; }
  if (!box) { box = document.createElement('div'); box.id = 'dy-td1'; box.className = 'card dy-td1'; tab.prepend(box); }
  const ds = (await api('/api/du-an').catch(() => [])) || [];
  const hang = (tt) => [1, 2, 3].flatMap((k) => ds.filter((d) => d[`td${k}_tt`] === tt).map((d) => ({ d, k })));
  const cho = hang('trinh'), da = hang('duyet');
  const so = (d, k) => { try { return JSON.parse(d[`td${k}_so`] || 'null'); } catch { return null; } };
  const pc = (x, y) => (y ? `${((x / y) * 100).toFixed(1).replace('.', ',')}%` : '—');
  const TEN = { 1: 'TĐ1 · Ký HĐ', 2: 'TĐ2 · Điều chỉnh', 3: 'TĐ3 · Quyết toán' };
  const dong = ({ d, k }, cho1) => { const s = so(d, k) || {}; const tuMinh = d[`td${k}_trinh_by`] === ME.id && ME.role !== 'admin', sau = k < 3 && ['trinh', 'duyet'].includes(d[`td${k + 1}_tt`]);
    return `<tr><td><b>${esc(d.ma_du_an)}</b> <span class="muted">${esc(d.ten_du_an || '')}</span></td><td><span class="td1-chip">${TEN[k]}</span></td>
      <td class="muted small">${cho1 ? `${esc(d[`td${k}_trinh_ten`] || '')} trình ${esc(d[`td${k}_trinh_at`] || '')}` : `${esc(d[`td${k}_duyet_ten`] || '')} duyệt ${esc(d[`td${k}_duyet_at`] || '')}`}</td>
      <td class="num">${dvT(s.dt || 0)}</td><td class="num">${dvT(s.cp || 0)}</td><td class="num"><b>${dvT(s.ln || 0)}</b> <small class="muted">${pc(s.ln || 0, s.dt || 0)}</small></td>
      <td class="row-actions">${cho1 ? (tuMinh ? '<span class="muted small">Bạn là người trình</span>' : `<button type="button" class="primary sm" data-td1dy="${d.id}|duyet|${k}">✓ Duyệt & khoá</button><button type="button" class="sm" data-td1dy="${d.id}|tra|${k}">↩ Trả lại</button>`) : sau ? `<span class="muted small">TĐ${k + 1} đã trình</span>` : `<button type="button" class="sm" data-td1dy="${d.id}|mo|${k}">Mở khoá</button>`}</td></tr>`; };
  const bang = (rows, cho1) => `<div class="table-wrap"><table class="dy-td1-t"><thead><tr><th>Dự án</th><th>Thời điểm</th><th>${cho1 ? 'Người trình' : 'Người duyệt'}</th><th class="num">Doanh thu</th><th class="num">Chi phí</th><th class="num">Lợi nhuận</th><th></th></tr></thead><tbody>${rows.map((x) => dong(x, cho1)).join('')}</tbody></table></div>`;
  box.innerHTML = `<div class="dy-head"><h2>Thời điểm (TĐ1 · TĐ2 · TĐ3) chờ duyệt <b class="dy-td1-n">${cho.length}</b></h2><span class="muted small to-hint">QS lập bảng DT-CP ở Nhập liệu › Chi phí (tab TĐ tương ứng) rồi trình. Duyệt = khoá số của thời điểm đó; TĐ sau chỉ trình khi TĐ trước đã duyệt. Số trước VAT.</span></div>
    ${cho.length ? bang(cho, true) : '<p class="muted">Không có thời điểm nào chờ duyệt.</p>'}
    ${da.length ? `<details class="dy-td1-da"><summary>Đã duyệt (${da.length})</summary>${bang(da, false)}</details>` : ''}`;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-td1dy]'); if (!b) return;
  const [id, viec, kk] = b.dataset.td1dy.split('|'), k = Number(kk) || 1, T = 'TĐ' + k, body = { viec };
  if (viec === 'duyet' && !confirm(`Duyệt và KHOÁ ${T} của dự án này?`)) return;
  if (viec === 'tra') { const ly = prompt(`Lý do trả lại ${T}:`); if (!ly) return; body.ly_do = ly; }
  if (viec === 'mo') { const pc = await askPasscode(`Mở khoá ${T} đã duyệt?`, `${T} về trạng thái đang lập (có ghi nhật ký).`, '🔓 Mở khoá'); if (pc === null) return; body.passcode = pc; }
  try { await api(k === 1 ? `/api/du-an/${id}/td1` : `/api/du-an/${id}/td/${k}`, { method: 'POST', body: JSON.stringify(body) }); await veTd1Duyet(); } catch (err) { alert(err.message); }
});
async function loadDuyet(giu = false) {
  veTd1Duyet().catch(() => {}); // V04.26
  if (!giu) DY.trang = DY.trang || 0;
  const qs = new URLSearchParams({ tt: DY.tt, q: DY.q, trang: DY.trang, ...(DY.mine ? { cua_toi: '1' } : {}) });
  const r = await api('/api/duyet?' + qs, giu ? AUTO : {});
  DY.rows = r.rows; DY.tong = r.tong;
  const chon = DY.la && r.rows.some((x) => x.trang_thai === 'cho');
  $('#dy-all').checked = false; $('#dy-all').disabled = !chon;
  const tg = (d) => (d ? new Date(d).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
  $('#dy-tbody').innerHTML = r.rows.length ? r.rows.map((x) => {
    const [ten, cls] = DY_TT[x.trang_thai] || [x.trang_thai, ''];
    const nd = String(x.noi_dung || '').split(' | ');
    return `<tr data-dy="${x.id}" class="dy-${x.trang_thai}">
      <td class="dy-ck">${DY.la && x.trang_thai === 'cho' ? `<input type="checkbox" data-dyck="${x.id}" aria-label="Chọn hồ sơ">` : ''}</td>
      <td class="muted small dy-tg">${tg(x.at)}</td>
      <td><b>${esc(x.ho_ten_nhap || x.nguoi_nhap)}</b><div class="muted small">${esc(x.nguoi_nhap)}</div></td>
      <td><span class="dy-hd dy-hd-${x.hanh_dong === 'Xóa' ? 'xoa' : x.hanh_dong === 'Thêm' ? 'them' : 'sua'}">${esc(x.hanh_dong)}</span></td>
      <td>${esc(x.doi_tuong)}${x.du_an ? `<div><b>${esc(x.du_an)}</b></div>` : ''}</td>
      <td class="dy-nd"><div>${esc(nd[0])}</div>${nd.slice(1).map((d) => `<div class="dy-diff">${esc(d)}</div>`).join('')}${x.loi && x.trang_thai === 'cho' ? `<div class="small dy-loi">⚠ Lần duyệt trước không ghi được: ${esc(x.loi)}</div>` : ''}</td>
      <td><span class="st ${cls}">${ten}</span>${x.trang_thai !== 'cho' ? `<div class="muted small">${esc(x.nguoi_duyet)}${x.duyet_luc ? ' · ' + tg(x.duyet_luc) : ''}</div>` : ''}${x.ly_do ? `<div class="small dy-lydo">${esc(x.ly_do)}</div>` : ''}</td>
      <td class="dy-btns">${dyNut(x)}</td>
    </tr>`; }).join('') : `<tr><td colspan="8" class="empty">${DY.tt === 'cho' ? (DY.la ? 'Không có hồ sơ chờ duyệt 🎉' : 'Bạn không có hồ sơ đang chờ duyệt') : 'Không có hồ sơ'}</td></tr>`;
  const so = Math.max(1, Math.ceil(r.tong / r.moi_trang));
  $('#dy-page').textContent = `${r.tong} hồ sơ · trang ${DY.trang + 1}/${so}`;
  $('#dy-prev').disabled = DY.trang <= 0; $('#dy-next').disabled = DY.trang + 1 >= so;
  dyChon();
}
function dyChon() {
  const n = $$('#dy-tbody [data-dyck]:checked').length;
  $('#dy-ok').disabled = !n; $('#dy-no').disabled = !n;
  $('#dy-ok').textContent = n ? `✓ Duyệt ${n} mục đã chọn` : '✓ Duyệt mục đã chọn';
  $('#dy-no').textContent = n ? `✕ Từ chối ${n} mục đã chọn` : '✕ Từ chối mục đã chọn';
}
async function dyXuLy(ids, hd) {
  let ly_do = '';
  if (hd === 'tu_choi') {
    ly_do = prompt(`Lý do từ chối ${ids.length} hồ sơ (người nhập sẽ thấy lý do này):`, '');
    if (ly_do === null) return;
    if (!ly_do.trim()) return alert('Từ chối cần ghi lý do');
  }
  try {
    const r = await api('/api/duyet/xu-ly', { method: 'POST', body: JSON.stringify({ ids, hanh_dong: hd, ly_do }) });
    dyToast(`${hd === 'duyet' ? '✓ Đã duyệt' : '✕ Đã từ chối'} ${r.so} hồ sơ`);
    if (r.loi?.length) alert(`Không ghi được ${r.loi.length} hồ sơ (vẫn ở Chờ duyệt):\n- ${r.loi.join('\n- ')}`);
    await dyLamMoi();
  } catch (err) { alert(err.message); }
}
// Nút trên 1 hồ sơ: người duyệt Duyệt / Từ chối; người nhập (hoặc người duyệt) Hủy khi còn chờ
function dyNut(x) {
  if (x.trang_thai !== 'cho') return '';
  return (DY.la ? `<button type="button" class="sm primary" data-dyok="${x.id}">Duyệt</button><button type="button" class="sm danger" data-dyno="${x.id}">Từ chối</button>` : '')
    + (DY.la || x.nguoi_nhap_id === ME?.id ? `<button type="button" class="sm" data-dyhuy="${x.id}" title="Hủy nội dung chưa duyệt (nhập sai) – không ghi vào số liệu, có ghi nhật ký">Hủy</button>` : '');
}
async function dyHuy(ids) {
  if (!confirm(`Hủy ${ids.length} nội dung chưa duyệt? Số liệu này chưa được ghi nên hủy không ảnh hưởng tổng; việc hủy được ghi nhật ký.`)) return;
  try { const r = await api('/api/duyet/huy', { method: 'POST', body: JSON.stringify({ ids }) }); dyToast(`Đã hủy ${r.so} nội dung chưa duyệt`); await dyLamMoi(); }
  catch (err) { alert(err.message); }
}
// Sau duyệt / từ chối / hủy: vẽ lại danh sách, mục Chờ duyệt, nhãn, số trên tab và số liệu trang đang mở
async function dyLamMoi() {
  DY.nhanLuc = 0;
  if (!$('#tab-duyet').hidden) await loadDuyet();
  dyPoll(); dyPanel();
  const tab = ['revenue', 'cost'].find((t) => !$('#tab-' + t).hidden);
  if (tab) taiLaiGiuViTri(tab);
}
// Số liệu vừa đổi (lưu / duyệt / máy khác): chỉ tải lại SỐ LIỆU của trang Doanh thu / Chi phí đang mở – không dựng lại cả trang,
//  giữ nguyên chỗ đang xem (trước đây dựng lại cả trang -> trang ngắn lại trong chốc lát -> nhảy lên đầu)
function taiLaiGiuViTri(tab) {
  const y = scrollY;
  const tai = tab === 'revenue' ? (revData ? loadRevenue : loadRevenueTab) : (costData ? loadCost : loadCostTab);
  return Promise.resolve(tai()).then(() => { if (Math.abs(scrollY - y) > 1) scrollTo(0, y); }).catch(() => {});
}
// Mục "Chờ duyệt" trong Nhập liệu (Doanh thu / Chi phí): nội dung chờ của dự án đang chọn – CHƯA tính vào tổng
const DY_NHOM = { revenue: ['doanh_thu', 'tien_ve', 'td', 'bh'], cost: ['chi_phi', 'thau_phu', 'tp_hd_pl', 'tp_thanh_toan'] };
async function dyPanel() {
  if (!can('nop')) return;
  for (const el of $$('.dy-panel[data-dy-nhom]')) {
    const tab = el.closest('.tab-panel');
    if (!tab || tab.hidden || !revProjectId) { el.hidden = true; continue; }
    let r;
    try { r = await api(`/api/duyet?tt=cho&du_an=${revProjectId}`, AUTO); } catch { continue; }
    const rows = r.rows.filter((x) => DY_NHOM[el.dataset.dyNhom].includes(x.loai));
    el.hidden = !rows.length;
    if (!rows.length) { el.innerHTML = ''; continue; }
    const tong = rows.reduce((a, x) => a + (x.hanh_dong === 'Xóa' ? 0 : Number(x.so_tien) || 0), 0);
    const tg = (d) => new Date(d).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
    const mo = el.querySelector('details')?.open ?? true;
    el.innerHTML = `<details ${mo ? 'open' : ''}><summary><span class="dy-p-ic">⏳</span> <b>${rows.length}</b> nội dung chờ duyệt${tong ? ` · ${dvT(tong)}${dvKey('dong') === 'dong' ? ' đ' : ''}` : ''}
        <span class="dy-p-note">CHƯA tính vào tổng – chỉ ghi vào số liệu khi Quản trị / Lãnh đạo duyệt</span></summary>
      <div class="table-wrap"><table class="dy-p-table"><thead><tr><th>Thời gian</th><th>Người nhập</th><th>Thao tác</th><th>Nội dung</th><th class="num">Số tiền</th><th></th></tr></thead>
      <tbody>${rows.map((x) => `<tr><td class="muted small">${tg(x.at)}</td><td>${esc(x.ho_ten_nhap || x.nguoi_nhap)}</td>
        <td><span class="dy-hd dy-hd-${x.hanh_dong === 'Xóa' ? 'xoa' : x.hanh_dong === 'Thêm' ? 'them' : 'sua'}">${esc(x.hanh_dong)}</span></td>
        <td class="dy-nd">${String(x.noi_dung || '').split(' | ').map((d, i) => `<div class="${i ? 'dy-diff' : ''}">${esc(d)}</div>`).join('')}${x.loi ? `<div class="small dy-loi">⚠ ${esc(x.loi)}</div>` : ''}</td>
        <td class="num">${x.so_tien == null ? '' : dvm(x.so_tien)}</td><td class="dy-btns">${dyNut(x)}</td></tr>`).join('')}</tbody></table></div></details>`;
  }
}
window.addEventListener('bks-cho-duyet', (e) => { dyToast('⏳ ' + (e.detail?.thong_bao || 'Đã gửi duyệt')); DY.nhanLuc = 0; setTimeout(() => { dyPanel(); dyPoll(); }, 300); });
document.addEventListener('click', (e) => {
  const h = e.target.closest('[data-dyhuy]'); if (h) { e.preventDefault(); return dyHuy([Number(h.dataset.dyhuy)]); }
  if (e.target.closest('#tab-duyet')) return;
  const ok = e.target.closest('.dy-panel [data-dyok]'); if (ok) return dyXuLy([Number(ok.dataset.dyok)], 'duyet');
  const no = e.target.closest('.dy-panel [data-dyno]'); if (no) return dyXuLy([Number(no.dataset.dyno)], 'tu_choi');
});
$('#tab-duyet')?.addEventListener('click', (e) => {
  const t = e.target.closest('#dy-tt button[data-tt]');
  if (t) { DY.tt = t.dataset.tt; DY.trang = 0; $$('#dy-tt button').forEach((b) => b.classList.toggle('on', b === t)); return loadDuyet(); }
  if (e.target.id === 'dy-prev') { DY.trang = Math.max(0, DY.trang - 1); return loadDuyet(); }
  if (e.target.id === 'dy-next') { DY.trang++; return loadDuyet(); }
  const ok = e.target.closest('[data-dyok]'); if (ok) return dyXuLy([Number(ok.dataset.dyok)], 'duyet');
  const no = e.target.closest('[data-dyno]'); if (no) return dyXuLy([Number(no.dataset.dyno)], 'tu_choi');
  if (e.target.id === 'dy-ok' || e.target.id === 'dy-no') {
    const ids = $$('#dy-tbody [data-dyck]:checked').map((x) => Number(x.dataset.dyck));
    if (ids.length) dyXuLy(ids, e.target.id === 'dy-ok' ? 'duyet' : 'tu_choi');
  }
});
$('#tab-duyet')?.addEventListener('change', (e) => {
  if (e.target.id === 'dy-all') { $$('#dy-tbody [data-dyck]').forEach((x) => { x.checked = e.target.checked; }); return dyChon(); }
  if (e.target.id === 'dy-mine') { DY.mine = e.target.checked; DY.trang = 0; return loadDuyet(); }
  if (e.target.matches('[data-dyck]')) dyChon();
});
$('#dy-q')?.addEventListener('input', (e) => { clearTimeout(DY.tq); DY.tq = setTimeout(() => { DY.q = e.target.value.trim(); DY.trang = 0; loadDuyet(); }, 300); });
// Mục "Chờ duyệt" cập nhật mỗi khi tải lại số liệu Doanh thu / Chi phí (đổi dự án, lưu, xóa…)
{ const lr = loadRevenue, lc = loadCost;
  loadRevenue = async function (...a) { const r = await lr.apply(this, a); dyPanel(); return r; };
  loadCost = async function (...a) { const r = await lc.apply(this, a); dyPanel(); renderTdPick(); if (cForm?.elements.td && !cForm.elements.id.value) cForm.elements.td.value = String(tdDangChon()); return r; }; }

// ---------- Đợt A: đợt điều chỉnh TĐ2 (nhiều đợt tăng / giảm cho 1 văn bản HĐ / PL) ----------
let dcCur = null; // { loai: 'dt' | 'tp', id }
function dcVanBan() {
  if (!dcCur) return null;
  if (dcCur.loai === 'dt') {
    const r = revData.items.find((x) => x.id === dcCur.id);
    return r && { vat: Number(r.vat) || 0, coVat: true, ten: `${r.ma_loai} ${r.so_ma || r.so_hieu}`, sub: 'Doanh thu · HĐ chủ đầu tư' + (hdKhoa(r) ? ' · 🔒 đã chốt quyết toán' : ''), t1: Number(r.gia_tri_ky ?? r.gia_tri) || 0, t2: Number(r.gia_tri) || 0, dot: r.dot || [], ok: canRv('hd') && !hdKhoa(r) && !vbTd(r).coQt };
  }
  for (const c of costData.thau_phu || []) {
    const l = c.lines.find((x) => x.id === dcCur.id);
    if (l) return { ten: `${l.ma_loai} ${c.so_ma}`, sub: `HĐ đầu vào · ${tpTen(c)}`, t1: Number(l.gia_tri_ky ?? l.gia_tri) || 0, t2: Number(l.gia_tri) || 0, dot: l.dot || [], ok: can('hd') && !(c.khoa_so && !tpMoKhoa.has(c.id)) && nnV(l.gia_tri_qt) === null };
  }
  return null;
}
// V03.28.11.26: hộp hỏi nhiều lựa chọn rõ nghĩa (thay OK / Huỷ dễ nhầm) – trả về giá trị nút bấm, Esc / đóng = null
function hoiChon(tieuDe, noiDung, nuts) {
  return new Promise((ok) => { const d = document.createElement('dialog'); d.className = 'pass-dlg hoi-chon';
    d.innerHTML = `<div class="stack"><h3>${esc(tieuDe)}</h3>${noiDung ? `<p class="muted small">${esc(noiDung)}</p>` : ''}<div class="actions">${nuts.map((n, i) => `<button type="button" class="${n.cls || ''}" data-i="${i}">${esc(n.nhan)}</button>`).join('')}</div></div>`;
    document.body.appendChild(d); let xong = false; const ket = (v) => { if (xong) return; xong = true; d.close(); d.remove(); ok(v); };
    d.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) ket(nuts[Number(b.dataset.i)].v ?? null); });
    d.addEventListener('close', () => ket(null)); d.showModal(); });
}
// hỏi xoá khoản có lần chi: 'xoa' (xoá luôn lần chi) · 'giu' (giữ lần chi thành chi chưa gắn khoản) · null (không xoá)
const hoiXoaKhoan = (ten, n) => (n ? hoiChon(`Xoá khoản "${ten}"?`, `Khoản có ${n} lần chi đã ghi.`, [{ v: 'xoa', nhan: `Xoá khoản + ${n} lần chi`, cls: 'danger-solid' }, { v: 'giu', nhan: 'Xoá khoản, giữ lần chi' }, { v: null, nhan: 'Không xoá' }])
  : Promise.resolve(confirm(`Xoá khoản "${ten}"?`) ? 'giu' : null));
const xoaChiCua = async (goiId) => { for (const c of (costData.items || []).filter((y) => y.goi_id === goiId)) await api(`/api/chi-phi/${c.id}`, { method: 'DELETE' }); };
// (5) sửa 1 lần chi ngay trong hộp: dòng nhập chèn dưới dòng chi
function suaChiMo(btn) { const tr = btn.closest('tr'), c = (costData.items || []).find((y) => y.id === Number(btn.dataset.chisua)); if (!tr || !c) return;
  tr.parentElement.querySelectorAll('tr.chi-sua').forEach((x) => x.remove()); const hom = new Date().toISOString().slice(0, 10);
  tr.insertAdjacentHTML('afterend', `<tr class="chi-sua" data-k="sua"><td colspan="${[...tr.cells].reduce((a, x) => a + (x.colSpan || 1), 0)}"><div class="chi-sua-f"><input data-f="nd" maxlength="300" value="${esc(c.noi_dung || '')}" aria-label="Nội dung"><input data-f="ngay" type="date" value="${esc(String(c.ngay || '').slice(0, 10))}" max="${hom}" aria-label="Ngày"><input data-f="so" class="money num" value="${money(Number(c.gia_tri) || 0)}" aria-label="Số tiền"><button type="button" class="sm primary" data-save data-chisualuu="${c.id}">Lưu</button><button type="button" class="sm" data-chisuahuy>Huỷ</button></div></td></tr>`);
  const nr = tr.nextElementSibling; nr.querySelectorAll('input.money').forEach(attachMoneyInput); nr.querySelector('[data-f="so"]').focus(); }
async function suaChiXuLy(t, lai) { // true = đã xử lý
  if (t.dataset.chisua) { suaChiMo(t); return true; }
  if (t.dataset.chisuahuy !== undefined) { t.closest('tr').remove(); return true; }
  if (t.dataset.chisualuu) { const tr = t.closest('tr'), c = (costData.items || []).find((y) => y.id === Number(t.dataset.chisualuu)); if (!c || tr.dataset.dangLuu) return true;
    const nd = tr.querySelector('[data-f="nd"]').value.trim(), so = parseMoney(tr.querySelector('[data-f="so"]').value), ngay = tr.querySelector('[data-f="ngay"]').value;
    if (!nd || !(so > 0)) { alert('Nhập nội dung và số tiền'); return true; }
    tr.dataset.dangLuu = '1';
    try { await api(`/api/chi-phi/${c.id}`, { method: 'PUT', body: JSON.stringify({ nhom: c.nhom, nhom_con: c.nhom_con || '', noi_dung: nd, doi_tac: c.doi_tac || '', so_ct: c.so_ct || '', ngay, gia_tri: so, vat: c.vat ?? 0, ghi_chu: c.ghi_chu || '', goi_id: c.goi_id || null, td_ps: c.td_ps || null }) }); await lai(); }
    catch (err) { delete tr.dataset.dangLuu; alert(err.message); }
    return true; }
  return false; }
// V05.28.11.26: hướng dẫn không hiện sẵn – nút ⓘ cạnh tiêu đề: rê chuột xem, bấm (điện thoại) hiện khung nhỏ
const hintI = (txt) => (txt ? `<span class="hint-i" tabindex="0" role="button" title="${esc(String(txt).replace(/<[^>]+>/g, ''))}" aria-label="Hướng dẫn">ⓘ</span>` : '');
document.addEventListener('click', (e) => { document.querySelectorAll('.hint-pop').forEach((x) => x.remove()); const h = e.target.closest('.hint-i'); if (!h) return; e.preventDefault(); e.stopPropagation();
  const d = document.createElement('div'); d.className = 'hint-pop'; d.textContent = h.getAttribute('title') || ''; (h.closest('dialog') || document.body).appendChild(d);
  const r = h.getBoundingClientRect(), w = Math.min(340, innerWidth - 24); d.style.width = w + 'px'; d.style.left = Math.max(12, Math.min(r.left, innerWidth - w - 12)) + 'px'; d.style.top = (r.bottom + 6) + 'px'; }, true);
// V05.28.11.26: ghi chú hướng dẫn có class "to-hint" -> tự ẩn, nội dung vào nút ⓘ cạnh tiêu đề gần nhất (rê chuột / bấm để xem)
function hintHoa() {
  for (const el of document.querySelectorAll('.to-hint:not([data-hh])')) {
    if (el.offsetParent === null) continue; // đang ẩn (tab / hộp chưa mở) -> xử lý khi hiện ra
    el.setAttribute('data-hh', '1'); const txt = el.innerText.trim().replace(/\s+/g, ' '); if (!txt) continue;
    let h = null, box = el; // tìm tiêu đề đứng TRƯỚC ghi chú, lần ra các lớp bao ngoài (form / thẻ / hộp)
    while (!h && (box = box.parentElement?.closest('dialog, .card, section, form, .tab-panel'))) {
      const hs = [...box.querySelectorAll('h2, h3')].filter((x) => !x.closest('.to-hint') && x.offsetParent !== null);
      h = hs.filter((x) => x.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).pop() || (box.matches('dialog') ? hs[0] : null) || null; // hộp: ghi chú đứng trước tiêu đề -> tiêu đề đầu
      if (box.matches('dialog, .tab-panel')) break; }
    const i = document.createElement('span'); i.className = 'hint-i'; i.tabIndex = 0; i.setAttribute('role', 'button'); i.setAttribute('aria-label', 'Hướng dẫn'); i.title = txt; i.textContent = 'ⓘ';
    if (h) { const cu = h.querySelector(':scope > .hint-i[data-tu]'); if (cu) cu.title += '\n' + txt; else { i.dataset.tu = '1'; h.appendChild(i); } el.style.display = 'none'; }
    else { el.replaceWith(i); } } }
{ let hen = 0; new MutationObserver(() => { if (!hen) hen = requestAnimationFrame(() => { hen = 0; hintHoa(); }); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open'] }); setTimeout(hintHoa, 0); }
function dlgShell(id, onClick) {
  let dlg = $('#' + id);
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.id = id; dlg.className = 'tp-dlg dc-dlg';
    document.body.appendChild(dlg);
    // V01.26.11.26: luôn chạy xử lý của LẦN MỞ HIỆN TẠI (trước đây giữ xử lý lần mở đầu -> bấm Xoá ở khoản thứ 2 lại xoá theo khoản đầu)
    dlg.addEventListener('click', (e) => dlg._onClick?.(e));
    dlg.addEventListener('input', (e) => { const tr = e.target.closest('tr[data-k]'); if (tr) { const b = $('[data-save]', tr); if (b) { b.hidden = false; b.classList.add('primary'); } } });
    dlg.addEventListener('change', (e) => { if (e.target.dataset.f === 'kieu') { const i = $('[data-f="so_tien"]', e.target.closest('tr')); if (i) i.placeholder = e.target.value === 'chot' ? 'Giá trị mới (VD 1.050tr)' : '+ tăng · − giảm (số âm)'; } });
    dlg.addEventListener('keydown', (e) => { const tr = e.target.closest('tr[data-k]'); if (e.key === 'Enter' && tr) { e.preventDefault(); $('[data-save]', tr)?.click(); } });
  }
  dlg._onClick = onClick;
  return dlg;
}
function openDc(loai, id) {
  dcCur = { loai, id };
  const dlg = dlgShell('dc-dlg', onDcClick);
  renderDc();
  if (!dlg.open) dlg.showModal();
  setTimeout(() => $('tr[data-k="new"] [data-f="so_tien"]', dlg)?.focus(), 50);
}
function renderDc() {
  const dvm = dDong, tdDelta = (a, b) => tdDeltaG(a, b, dDong); // số theo đồng (khớp ô nhập)
  const dlg = $('#dc-dlg'); const v = dcVanBan();
  if (!dlg || !v) return;
  const ok = v.ok;
  const inp = (f, val, attrs = '') => `<input data-f="${f}" value="${esc(val ?? '')}" ${attrs} ${ok ? '' : 'disabled'}>`;
  const row = (d, k) => `<tr data-k="${d ? d.id : 'new'}" class="${d ? '' : 'tv-draft'}">
      <td><b>${d ? 'Đợt ' + (k + 1) : 'Đợt ' + (v.dot.length + 1)}</b>${d ? '' : ` <span class="st st-tam-tinh">Mới</span><select data-f="kieu" class="dc-kieu" title="Tăng / giảm: gõ phần chênh (+/−) · Chốt: gõ giá trị mới, hệ thống tự tính phần chênh so với TĐ2 hiện tại"><option value="dc">Tăng / giảm (±)</option><option value="chot">Chốt giá trị mới</option></select>`}</td>
      <td>${inp('ngay', d ? isoToDmy(d.ngay) : '', 'class="date-dmy"')}</td>
      <td>${inp('noi_dung', d ? d.noi_dung : '', 'maxlength="500" placeholder="VD: Phát sinh tăng khối lượng móng"')}</td>
      <td>${inp('so_tien', d ? money(d.so_tien) : '', 'class="money num" placeholder="+ tăng · − giảm (số âm)"')}</td>
      ${v.coVat ? `<td>${inp('vat', d ? (d.vat ?? v.vat) : v.vat, 'type="number" min="0" max="100" step="1" class="vat-in"')}</td>` : ''}
      <td class="row-actions">${ok ? `<button class="${d ? '' : 'primary '}sm" data-save title="${d ? 'Sửa ngày / nội dung / số tiền rồi bấm Lưu' : ''}">${d ? 'Lưu' : 'Thêm đợt'}</button>${d ? '<button class="danger sm" data-del>Xóa</button>' : ''}` : ''}</td>
    </tr>`;
  let lk = v.t1;
  dlg.innerHTML = `
    <div class="tp-dlg-head">
      <div><div class="muted small">${esc(v.sub)} · Đợt điều chỉnh (TĐ2) · ${NOTE_DONG}</div><h3>${esc(v.ten)}</h3></div>
      <button class="ghost-dark" data-close title="Đóng (Esc)">✕</button>
    </div>
    <div class="kpis tp-kpis">
      <div class="kpi"><div class="label">TĐ1 · Giá trị ký</div><div class="value">${dvm(v.t1)}</div><div class="sub">trước VAT</div></div>
      <div class="kpi"><div class="label">Tổng điều chỉnh</div><div class="value ${v.t2 - v.t1 < 0 ? 'neg' : ''}">${v.t2 - v.t1 > 0 ? '+' : ''}${dvm(v.t2 - v.t1)}</div><div class="sub">${v.dot.length} đợt</div></div>
      <div class="kpi"><div class="label">TĐ2 · Sau điều chỉnh</div><div class="value">${dvm(v.t2)}</div><div class="sub">= TĐ1 + các đợt</div></div>
    </div>
    <div class="table-wrap"><table class="tp-dtl">
      <thead><tr><th>Đợt</th><th>Ngày</th><th>Nội dung</th><th class="num">Số tiền tăng (+) / giảm (−) <br><span class="muted small">trước VAT</span></th>${v.coVat ? '<th>VAT %</th>' : ''}<th></th></tr></thead>
      <tbody>${v.dot.map((d, k) => row(d, k)).join('')}${ok ? row(null) : ''}${!v.dot.length && !ok ? `<tr><td colspan="${v.coVat ? 6 : 5}" class="empty">Chưa có đợt điều chỉnh</td></tr>` : ''}</tbody>
      <tfoot><tr><td colspan="3">TĐ2 lũy kế: ${[`TĐ1 ${dvm(v.t1)}`, ...v.dot.map((d, k) => { lk += Number(d.so_tien) || 0; return `Đợt ${k + 1} → ${dvm(lk)}`; })].join(' · ')}</td><td class="num">${dvm(v.t2)}</td>${v.coVat ? '<td></td>' : ''}<td></td></tr></tfoot>
    </table></div>
    ${ok && v.dot.length ? '<p class="dc-hint">Sửa đợt đã nhập: sửa trực tiếp ngày, nội dung, số tiền rồi bấm <b>Lưu</b> · bấm <b>Xóa</b> để bỏ đợt</p>' : ''}
    <div class="msg" id="dc-msg" role="alert"></div>`;
  if (ok) { $$('input.money', dlg).forEach(attachMoneyInput); $$('input.date-dmy', dlg).forEach(attachDateInput); }
}
async function dcReload() {
  if (dcCur.loai === 'dt') await loadRevenue();
  else { await loadCost(); if ($('#tp-dlg')?.open) renderTpDlg(); }
  renderDc();
}
async function onDcClick(e) {
  const t = e.target, dlg = $('#dc-dlg');
  if (t.dataset.close !== undefined) return dlg.close();
  const tr = t.closest('tr[data-k]'); if (!tr) return;
  const msg = () => $('#dc-msg');
  const v = (f) => $(`[data-f="${f}"]`, tr)?.value ?? '';
  const k = tr.dataset.k;
  try {
    if (t.dataset.save !== undefined) {
      const ngay = dmyToIso(v('ngay'));
      if (ngay === null) return showMsg(msg(), 'Ngày không hợp lệ, nhập dd/mm/yyyy', 'err');
      let so_tien = parseMoney(v('so_tien')), noi_dung = v('noi_dung');
      if (k === 'new' && v('kieu') === 'chot') { // chốt giá trị mới -> phần chênh so với TĐ2 hiện tại
        if (so_tien === '' || so_tien === '-') return showMsg(msg(), 'Nhập giá trị chốt mới', 'err');
        const vb = dcVanBan(), moi = Number(so_tien);
        so_tien = String(moi - vb.t2);
        if (!noi_dung) noi_dung = `Chốt giá trị mới ${money(moi)}`;
        if (!Number(so_tien)) return showMsg(msg(), 'Giá trị chốt bằng TĐ2 hiện tại – không có thay đổi', 'err');
      }
      if (!Number(so_tien)) return showMsg(msg(), 'Nhập số tiền tăng (+) hoặc giảm (số âm)', 'err');
      const vb0 = dcVanBan(), vt = String(v('vat') ?? '').trim();
      const body = { loai: dcCur.loai, vb_id: dcCur.id, ngay, noi_dung, so_tien, ...(vb0?.coVat ? { vat: vt === '' || Number(vt) === vb0.vat ? null : vt } : {}) };
      await api(k === 'new' ? '/api/dieu-chinh' : `/api/dieu-chinh/${k}`, { method: k === 'new' ? 'POST' : 'PUT', body: JSON.stringify(body) });
      await dcReload(); showMsg(msg(), k === 'new' ? 'Đã thêm đợt điều chỉnh' : 'Đã lưu đợt điều chỉnh');
    }
    if (t.dataset.del !== undefined) {
      if (!confirm('Xóa đợt điều chỉnh này? TĐ2 sẽ tính lại.')) return;
      await api(`/api/dieu-chinh/${k}`, { method: 'DELETE' });
      await dcReload(); showMsg(msg(), 'Đã xóa đợt điều chỉnh');
    }
  } catch (err) { showMsg(msg(), err.message, 'err'); }
}

// ---------- Đợt A: quyết toán HĐ doanh thu (TĐ3) – nhập số QT từng văn bản, đóng quyết toán cả HĐ ----------
let qtDtHead = null;
function openQtDt(id) {
  qtDtHead = id;
  const dlg = dlgShell('qtdt-dlg', onQtDtClick);
  renderQtDt();
  if (!dlg.open) dlg.showModal();
}
function renderQtDt() {
  const dvm = dDong, tdDelta = (a, b) => tdDeltaG(a, b, dDong); // số theo đồng (khớp ô nhập)
  const dlg = $('#qtdt-dlg'), h = revData.items.find((x) => x.id === qtDtHead);
  if (!dlg || !h) return;
  const ms = [h, ...revData.items.filter((x) => x.loai === 'hd' && x.id !== h.id && hdKey(x) === hdKey(h))];
  const khoa = Boolean(h.qt_dong), ok = canRv('hd') && !khoa;
  dlg.innerHTML = `
    <div class="tp-dlg-head">
      <div><div class="muted small">Doanh thu · Quyết toán (TĐ3) · ${NOTE_DONG}</div><h3>HĐ ${esc(h.so_ma || h.so_hieu)} ${khoa ? '<span class="st st-hoan-thanh">🔒 Đã chốt quyết toán</span>' : '<span class="st">Chưa QT</span>'}</h3></div>
      <button class="ghost-dark" data-close title="Đóng (Esc)">✕</button>
    </div>
    <div class="grid-form qt-head">
      <label>Ngày quyết toán<input data-f="ngay_qt" class="date-dmy" value="${esc(isoToDmy(h.ngay_qt))}" ${ok ? '' : 'disabled'}></label>
      <label class="chk span-2"><input type="checkbox" data-f="dong" ${khoa ? 'checked' : ''} ${ok ? '' : 'disabled'}> Chốt quyết toán & khoá toàn bộ HĐ (HĐ + ${ms.length - 1} PL) – cần đủ số quyết toán cho HĐ và tất cả phụ lục</label>
    </div>
    ${khoa ? `<div class="lock-bar">🔒 Đã chốt quyết toán${h.ngay_qt ? ' ngày ' + dmy(h.ngay_qt) : ''} – <b>khoá toàn bộ HĐ</b> (sửa / xóa HĐ, PL, đợt điều chỉnh, thêm PL mới).${canRv('hd') ? ' <button type="button" class="sm" data-qtmokhoa>🔓 Mở khoá</button>' : ''}</div>` : ''}
    <div class="table-wrap"><table class="tp-dtl">
      <thead><tr><th>Văn bản</th><th class="num" title="Ký">TĐ1</th><th class="num" title="Điều chỉnh">TĐ2</th><th class="num" title="Quyết toán – trước VAT, trống = TĐ2">TĐ3<br><span class="muted small">nhập số quyết toán</span></th></tr></thead>
      <tbody>${ms.map((r) => { const x = vbTd(r); return `<tr data-id="${r.id}">
        <td><span class="kind-tag ${r.ma_loai === 'HĐ' ? 'kind-hd' : ''}">${esc(r.ma_loai)}</span> <b>${esc(r.so_ma || r.so_hieu)}</b></td>
        <td class="num">${dvm(x.t1)}</td><td class="num">${dvm(x.t2)}${tdDelta(x.t2, x.t1)}</td>
        <td><input data-f="gt_qt" class="money num" value="${x.coQt ? money(r.gt_qt) : ''}" placeholder="${money(x.t2)}" ${ok ? '' : 'disabled'}></td></tr>`; }).join('')}</tbody>
    </table></div>
    ${ok ? '<div class="tv-tools"><span class="muted small">Chưa chốt: lưu số quyết toán từng phần (văn bản trống tạm lấy TĐ2). Chốt: cần đủ số cho HĐ + mọi PL. Hồ sơ HT/QT ở mục 2 vẫn giữ để theo dõi thanh toán.</span><span class="spacer"></span><button class="primary sm" data-save>Lưu quyết toán</button></div>' : ''}
    <div class="msg" id="qtdt-msg" role="alert"></div>`;
  if (ok) { $$('input.money', dlg).forEach(attachMoneyInput); $$('input.date-dmy', dlg).forEach(attachDateInput); }
}
async function onQtDtClick(e) {
  const t = e.target, dlg = $('#qtdt-dlg'), msg = () => $('#qtdt-msg');
  if (t.dataset.close !== undefined) return dlg.close();
  const itemsOf = () => $$('tbody tr[data-id]', dlg).map((tr) => ({ id: Number(tr.dataset.id), gt_qt: parseMoney($('[data-f="gt_qt"]', tr).value) }));
  if (t.dataset.qtmokhoa !== undefined) { // mở khoá quyết toán: cần Passcode
    const h = revData.items.find((x) => x.id === qtDtHead);
    const pc = await askPasscode(`Mở khoá quyết toán HĐ ${h?.so_ma || ''}?`, 'Bỏ chốt quyết toán để sửa HĐ / PL / đợt điều chỉnh. Số quyết toán đã nhập vẫn giữ.');
    if (pc === null) return;
    try {
      await api(`/api/doanh-thu/${qtDtHead}/quyet-toan`, { method: 'PUT', body: JSON.stringify({ ngay_qt: h?.ngay_qt || null, dong: false, items: itemsOf(), passcode: pc }) });
      await loadRevenue(); renderQtDt(); showMsg(msg(), 'Đã mở khoá quyết toán');
    } catch (err) { showMsg(msg(), err.message, 'err'); }
    return;
  }
  if (t.dataset.save === undefined) return;
  const ngay_qt = dmyToIso($('[data-f="ngay_qt"]', dlg).value);
  if (ngay_qt === null) return showMsg(msg(), 'Ngày không hợp lệ, nhập dd/mm/yyyy', 'err');
  const dong = $('[data-f="dong"]', dlg).checked;
  if (dong && !ngay_qt) return showMsg(msg(), 'Chốt quyết toán: nhập Ngày quyết toán', 'err');
  const items = itemsOf();
  if (dong) { // chốt: HĐ + mọi PL phải có số quyết toán
    const thieu = $$('tbody tr[data-id]', dlg).filter((tr) => !String($('[data-f="gt_qt"]', tr).value).trim()).map((tr) => tr.querySelector('.kind-tag')?.textContent || '');
    $$('tbody tr[data-id]', dlg).forEach((tr) => $('[data-f="gt_qt"]', tr).classList.toggle('invalid', !String($('[data-f="gt_qt"]', tr).value).trim()));
    if (thieu.length) return showMsg(msg(), `Chưa chốt quyết toán: ${thieu.join(', ')} chưa có số quyết toán. Nhập đủ cho HĐ và tất cả phụ lục rồi chốt lại.`, 'err');
  }
  try {
    await api(`/api/doanh-thu/${qtDtHead}/quyet-toan`, { method: 'PUT', body: JSON.stringify({ ngay_qt, dong, items }) });
    await loadRevenue(); renderQtDt(); showMsg(msg(), dong ? 'Đã chốt quyết toán – khoá toàn bộ HĐ' : 'Đã lưu quyết toán');
  } catch (err) { showMsg(msg(), err.message, 'err'); }
}

// ---------- Đợt B: dự trù chi phí theo nhóm ----------
// V04.17: gói / khoản gián tiếp, tài chính không hiện ở bảng HĐ đầu vào (có bảng khoản riêng, tính ở khối II / III)
const dtrB1 = (r) => (NHOM().find((n) => n.code === r.nhom)?.khoi || 'B1') === 'B1';
const DTR_LOAI = { ky: 'TĐ1 · Dự trù', dc: 'TĐ2 · Đợt điều chỉnh', qt: 'TĐ3 · Quyết toán' };
// Dự trù 1 nhóm tại TĐ1 / TĐ2 / TĐ3 (trước VAT) – cùng cách tính với Báo cáo
//  Gói chi phí: dòng TĐ1 đã gắn HĐ đầu vào (HĐ thay giá trị gói) hoặc đã đóng -> chỉ tính ở TĐ1
function dtrTd(rows) {
  const gan = new Set((costData?.thau_phu || []).map((c) => c.goi_id).filter(Boolean));
  const conTinh = (r) => !gan.has(r.id) && r.tinh_trang !== 'dong';
  const S = (k, loc = () => true) => rows.filter((r) => r.loai === k && loc(r)).reduce((a, r) => a + (Number(r.so_tien) || 0), 0);
  const coQt = rows.some((r) => r.loai === 'qt'), kyR = rows.filter((r) => r.loai === 'ky'), kyId = new Set(kyR.map((r) => r.id)); void conTinh;
  // V07.27.11.26: dùng chung cách tính với bảng / máy chủ (dtrRem: gói mở = MAX(gói ± đ/c, HĐ + mua lẻ), dự trù chung trừ khoản chi tiết, phát sinh theo TĐ)
  const lv = (r, k = 3) => leGoi(r.id, 'gia_tri', k), ps = (r, k) => Number(r.td_ps) > k;
  const t1 = kyR.reduce((a, r) => a + (ps(r, 1) ? 0 : dtrRem(r, 1, 'gt') + lv(r, 1)), 0);
  const tk = (k) => kyR.reduce((a, r) => a + (ps(r, k) ? 0 : lv(r, k) + dtrHd(r, k, 'gt') + dtrRem(r, k, 'gt')), 0) + S('dc', (r) => !kyId.has(r.goi_ref));
  const t2 = tk(2);
  const t3 = coQt ? S('qt') : tk(3); // V10.27.11.26: gián tiếp / tài chính TĐ3 = TĐ2 trừ khi đã chốt (dtrRem)
  return { t1, t2, t3, coQt, ngoai: t1 === 0 && t2 !== 0 };
}
// Chi tiết đã có của nhóm (trước VAT): HĐ đầu vào theo TĐ2 + chi phí đã ghi (không gồm vay / trả gốc)
function dtrChiTiet(code) {
  const n = NHOM().find((x) => x.code === code);
  const tpC = (costData.thau_phu || []).filter((c) => (c.nhom || 'thau_phu') === code && !c.goi_id && !c.phat_sinh); // HĐ gắn gói / phát sinh: không trùng với gói
  const tpV = tpC.reduce((a, c) => a + c.lines.reduce((b, l) => b + (Number(l.gia_tri) || 0), 0), 0);
  const le = (costData.items || []).filter((r) => r.nhom === code && !n?.sub.find((x) => x.code === r.nhom_con)?.khong_tinh_cp);
  const leV = le.reduce((a, r) => a + (Number(r.gia_tri) || 0), 0);
  return { v: tpV + leV, nguon: [tpC.length && 'HĐ đầu vào', leV && 'mua lẻ'].filter(Boolean) };
}
function renderDuTru() {
  const card = $('#dtr-card');
  if (!card) return;
  card.hidden = true; return; // ĐÃ GỘP vào khối G – Gói chi phí của bảng "1. Hợp đồng đầu vào" (giữ mã cũ bên dưới để tham khảo)
  const rows = costData.du_tru;
  card.hidden = costAll || !Array.isArray(rows);
  if (card.hidden) return;
  const ok = can('hd');
  const kd = tdDangChon(), vk = (x) => [x.t1, x.t2, x.t3][kd - 1], vt = (x) => [x.t1, x.t2, x.t3][kd - 2];
  $('.dtr-table thead tr').innerHTML = `<th>Nhóm chi phí</th>${tdThHtml()}<th class="num" title="HĐ đầu vào (TĐ2) + chi phí đã ghi của nhóm, trước VAT">Chi tiết đã có</th><th>Lưu ý</th><th></th>`;
  const codes = [...new Set(rows.map((r) => r.nhom))].sort((a, b) => NHOM().findIndex((x) => x.code === a) - NHOM().findIndex((x) => x.code === b));
  const tot = [0, 0, 0];
  $('#dtr-tbody').innerHTML = codes.length ? codes.map((code) => {
    const n = NHOM().find((x) => x.code === code), x = dtrTd(rows.filter((r) => r.nhom === code)), ct = dtrChiTiet(code);
    tot[0] += x.t1; tot[1] += x.t2; tot[2] += x.t3;
    const note = [x.ngoai ? '<span class="st st-tam-tinh" title="Chưa có dự trù TĐ1 – phát sinh ở TĐ2">Ngoài dự trù</span>' : '',
      ''].filter(Boolean).join(' ');
    return `<tr data-dtr="${esc(code)}">
      <td><b>${esc(n?.ten || code)}</b></td>
      <td class="num td-col-on ${kd === 3 && !x.coQt ? 'muted' : ''}">${kd === 3 && x.coQt ? '🔒 ' : ''}${dvm(vk(x))}</td>${kd > 1 ? tdSoSanh(vk(x), vt(x)) : ''}
      <td class="num">${ct.v ? dvm(ct.v) : '<span class="muted">–</span>'}</td>
      <td>${note}</td>
      <td class="row-actions"><button type="button" class="sm" data-dtropen="${esc(code)}">${ok ? 'Nhập / sửa' : 'Xem'}</button></td>
    </tr>`;
  }).join('') : `<tr><td colspan="${4 + tdSoCot()}" class="empty">Chưa có dự trù. ${ok ? 'Chọn nhóm bên dưới rồi bấm <b>+ Dự trù</b>.' : ''}</td></tr>`;
  $('#dtr-tfoot').innerHTML = codes.length ? `<tr><td>TỔNG DỰ TRÙ</td><td class="num td-col-on">${dvm(tot[kd - 1])}</td>${kd > 1 ? tdSoSanh(tot[kd - 1], tot[kd - 2]) : ''}<td colspan="3"></td></tr>` : '';
  $('#dtr-total').innerHTML = dvm(tot[1]);
  const tools = $('#dtr-tools');
  tools.innerHTML = ok ? `<label class="tv-hd-pick">Nhóm <select id="dtr-pick">${NHOM().map((n) => `<option value="${n.code}">${esc(n.ten)}</option>`).join('')}</select></label>
    <button type="button" class="sm" data-dtrnew>+ Dự trù</button>` : '';
  if (!card.dataset.bound) {
    card.dataset.bound = '1';
    card.addEventListener('click', (e) => {
      const t = e.target;
      if (t.dataset.dtropen) return openDtr(t.dataset.dtropen);
      if (t.dataset.dtrnew !== undefined) return openDtr($('#dtr-pick').value, true);
    });
  }
}
let dtrNhom = null, dtrDraft = null;
function openDtr(code, moi = false) {
  dtrNhom = code;
  const rows = (costData.du_tru || []).filter((r) => r.nhom === code);
  const md = tdDangChon(), khoaN = rows.some((r) => r.loai === 'qt');
  dtrDraft = (moi || !rows.length) && !khoaN ? ({ 1: 'ky', 2: 'dc', 3: 'qt' })[md] : null; // mở sẵn dòng mới theo TĐ đang chọn
  const dlg = dlgShell('dtr-dlg', onDtrClick);
  if (!dlg.dataset.cdt) { // đổi HĐ CĐT của gói đã có: lưu ngay
    dlg.dataset.cdt = '1';
    dlg.addEventListener('change', async (e) => {
      const s = e.target.closest('[data-dtrcdt]'); if (!s) return;
      try { await api(`/api/du-tru/${s.dataset.dtrcdt}`, { method: 'PUT', body: JSON.stringify({ hd_cdt_id: s.value }) }); await loadCost(); renderDtr(); showMsg($('#dtr-msg'), `Đã chuyển gói sang ${s.value ? hdCdtName(Number(s.value)) : '"Chưa gắn HĐ CĐT"'}`); }
      catch (err) { showMsg($('#dtr-msg'), err.message, 'err'); }
    });
  }
  renderDtr();
  if (!dlg.open) dlg.showModal();
  if (dtrDraft) setTimeout(() => $('#dtr-dlg tr[data-k="new"] [data-f="so_tien"]')?.focus(), 50);
}
function renderDtr() {
  const dvm = dDong, tdDelta = (a, b) => tdDeltaG(a, b, dDong); // số theo đồng (khớp ô nhập)
  const dlg = $('#dtr-dlg'); if (!dlg) return;
  const n = NHOM().find((x) => x.code === dtrNhom), ok = can('hd');
  const rows = (costData.du_tru || []).filter((r) => r.nhom === dtrNhom);
  const x = dtrTd(rows), ct = dtrChiTiet(dtrNhom);
  const vat0 = n?.khong_vat ? 0 : (rows.find((r) => r.loai === 'ky')?.vat ?? 10);
  const inp = (f, val, attrs = '') => `<input data-f="${f}" value="${esc(val ?? '')}" ${attrs} ${ok ? '' : 'disabled'}>`;
  let dot = 0;
  const md = tdDangChon(), khoaN = rows.some((y) => y.loai === 'qt'); // nhóm đã có quyết toán = khoá
  const row = (r) => {
    const loai = r ? r.loai : dtrDraft, ten = loai === 'dc' ? `TĐ2 · Đợt ${r ? ++dot : rows.filter((y) => y.loai === 'dc').length + 1}` : DTR_LOAI[loai];
    const vat = r ? r.vat : vat0, gt = r ? Number(r.so_tien) || 0 : 0;
    return `<tr data-k="${r ? r.id : 'new'}" class="${r ? '' : 'tv-draft'} dtr-${loai}">
      <td><b>${ten}</b>${r ? '' : ' <span class="st st-tam-tinh">Mới</span>'}${r && loai === 'ky' ? goiChip(r) : ''}${loai === 'ky' && (n?.khoi || 'B1') === 'B1' ? `<div class="dtr-cdt-w"><select class="dtr-cdt" data-f="hd_cdt_id" ${r ? `data-dtrcdt="${r.id}"` : ''} title="Gói thuộc HĐ chủ đầu tư nào" ${ok && !khoaN ? '' : 'disabled'}>${hdCdtOptions(r ? r.hd_cdt_id : (rows.find((y) => y.loai === 'ky' && y.hd_cdt_id)?.hd_cdt_id ?? null))}</select></div>` : ''}</td>
      <td>${inp('ngay', r ? isoToDmy(r.ngay) : '', 'class="date-dmy"')}</td>
      <td>${inp('noi_dung', r ? r.noi_dung : '', `maxlength="300" placeholder="${loai === 'ky' ? 'VD: Dự trù thép, bê tông' : loai === 'dc' ? 'VD: Phát sinh tăng khối lượng' : 'VD: Quyết toán nhóm'}"`)}</td>
      <td>${inp('so_tien', r ? money(r.so_tien) : '', `class="money num" placeholder="${loai === 'dc' ? '+ tăng · − giảm (số âm)' : '0'}"`)}</td>
      <td>${inp('vat', vat, `type="number" min="0" max="100" step="1" class="vat-in" ${n?.khong_vat ? 'disabled' : ''}`)}</td>
      <td class="num">${r ? dvm(gt + Math.round((gt * (Number(vat) || 0)) / 100)) : ''}</td>
      <td class="row-actions">${!ok ? '' : r && khoaN ? (r.loai === 'qt' && md === 3 ? '<button class="sm" data-del title="Xóa số quyết toán để mở khoá nhóm (cần Passcode)">🔓 Mở khoá</button>' : '<span class="muted small">🔒 Khoá</span>')
        : r && r.loai === 'ky' && md === 2 ? `<button class="sm" data-dong="${r.tinh_trang === 'dong' ? '' : 'dong'}" title="${r.tinh_trang === 'dong' ? 'Mở lại gói: tính lại vào TĐ2' : 'Đóng gói: không dùng nữa, TĐ2 = 0 (TĐ1 giữ nguyên)'}">${r.tinh_trang === 'dong' ? 'Mở lại gói' : 'Đóng gói'}</button>`
        : r && { ky: 1, dc: 2, qt: 3 }[r.loai] !== md ? '<span class="muted small" title="Sửa ở tab TĐ tương ứng">–</span>'
          : `<button class="${r ? '' : 'primary '}sm" data-save title="${r ? 'Sửa ngày / nội dung / số tiền rồi bấm Lưu' : ''}">${r ? 'Lưu' : 'Thêm'}</button>${r ? '<button class="danger sm" data-del>Xóa</button>' : '<button class="sm" data-bo>Bỏ</button>'}`}</td>
    </tr>`;
  };
  const ord = { ky: 0, dc: 1, qt: 2 };
  const sorted = [...rows].sort((a, b) => ord[a.loai] - ord[b.loai] || String(a.ngay || '').localeCompare(String(b.ngay || '')) || a.id - b.id);
  dlg.innerHTML = `
    <div class="tp-dlg-head">
      <div><div class="muted small">Chi phí · Gói / dự trù theo nhóm · ${esc(costData.du_an?.ma_du_an || '')} · ${NOTE_DONG}</div><h3>${esc(n?.ten || dtrNhom)} ${x.ngoai ? '<span class="st st-tam-tinh">Ngoài dự trù</span>' : ''}</h3></div>
      <button class="ghost-dark" data-close title="Đóng (Esc)">✕</button>
    </div>
    <div class="kpis tp-kpis">
      <div class="kpi"><div class="label">TĐ1 · Dự trù</div><div class="value">${dvm(x.t1)}</div><div class="sub">trước VAT</div></div>
      <div class="kpi"><div class="label">TĐ2 · Điều chỉnh</div><div class="value">${dvm(x.t2)}</div><div class="sub">${x.t2 - x.t1 ? `${x.t2 > x.t1 ? '+' : ''}${dvm(x.t2 - x.t1)} so với TĐ1` : '= TĐ1 + các đợt'}</div></div>
      <div class="kpi"><div class="label">TĐ3 · Quyết toán</div><div class="value">${dvm(x.t3)}</div><div class="sub">${x.coQt ? 'theo số quyết toán' : 'chưa có = TĐ2'}</div></div>
      <div class="kpi"><div class="label">Chi tiết đã có</div><div class="value">${dvm(ct.v)}</div><div class="sub">${ct.nguon.length ? ct.nguon.join(' + ') : 'chưa có HĐ / chứng từ'}</div></div>
    </div>
    <div class="table-wrap"><table class="tp-dtl">
      <thead><tr><th>Thời điểm</th><th>Ngày</th><th>Nội dung</th><th class="num">Số tiền <br><span class="muted small">trước VAT</span></th><th>VAT %</th><th class="num">Sau VAT</th><th></th></tr></thead>
      <tbody>${sorted.map(row).join('')}${ok && dtrDraft ? row(null) : ''}${!rows.length && !dtrDraft ? '<tr><td colspan="7" class="empty">Chưa có dự trù</td></tr>' : ''}</tbody>
    </table></div>
    <div data-td-mode class="td-mode"></div>
    ${ok && !khoaN ? `<div class="tv-tools">${md === 1 ? '<button class="sm" data-dtradd="ky">+ Dự trù (TĐ1)</button>' : md === 2 ? '<button class="sm" data-dtradd="dc">+ Điều chỉnh (TĐ2)</button>' : '<button class="sm" data-dtradd="qt">+ Quyết toán (TĐ3) – nhập xong sẽ khoá nhóm</button>'}
      <span class="muted small">${md === 1 ? 'Mỗi dòng TĐ1 là 1 <b>gói</b> (VD: Thầu phụ 1 – Kết cấu, tạm tính). Sang TĐ2: tạo HĐ đầu vào ở form trên và chọn gói -> HĐ thay giá trị tạm tính.'
        : md === 2 ? 'Gói đã gắn HĐ: TĐ2 lấy theo HĐ. Gói không dùng: bấm Đóng gói. Chưa có dự trù TĐ1 mà điều chỉnh ở TĐ2 = chi phí ngoài dự trù' : ''}</span></div>` : ''}
    <div class="msg" id="dtr-msg" role="alert"></div>`;
  if (ok) { $$('input.money', dlg).forEach(attachMoneyInput); $$('input.date-dmy', dlg).forEach(attachDateInput); }
  renderTdMode();
}
async function onDtrClick(e) {
  const t = e.target, dlg = $('#dtr-dlg'), msg = () => $('#dtr-msg');
  if (t.dataset.close !== undefined) return dlg.close();
  if (t.dataset.dtradd) { dtrDraft = t.dataset.dtradd; renderDtr(); return setTimeout(() => $('#dtr-dlg tr[data-k="new"] [data-f="so_tien"]')?.focus(), 30); }
  const tr = t.closest('tr[data-k]'); if (!tr) return;
  if (t.dataset.bo !== undefined) { dtrDraft = null; return renderDtr(); }
  if (t.dataset.dong !== undefined) { // Đóng / mở lại gói (TĐ2)
    try { await api(`/api/du-tru/${tr.dataset.k}`, { method: 'PUT', body: JSON.stringify({ tinh_trang: t.dataset.dong }) }); await loadCost(); renderDtr(); showMsg(msg(), t.dataset.dong ? 'Đã đóng gói (TĐ2 = 0)' : 'Đã mở lại gói'); }
    catch (err) { showMsg(msg(), err.message, 'err'); }
    return;
  }
  const v = (f) => $(`[data-f="${f}"]`, tr)?.value ?? '';
  const k = tr.dataset.k;
  try {
    if (t.dataset.save !== undefined) {
      const ngay = dmyToIso(v('ngay'));
      if (ngay === null) return showMsg(msg(), 'Ngày không hợp lệ, nhập dd/mm/yyyy', 'err');
      if (k === 'new' && dtrDraft === 'qt' && !confirm('Lưu số quyết toán? Nhóm sẽ bị KHOÁ (muốn sửa phải mở khoá bằng Passcode).')) return;
      const body = { nhom: dtrNhom, loai: k === 'new' ? dtrDraft : undefined, ngay, noi_dung: v('noi_dung'), so_tien: parseMoney(v('so_tien')), vat: v('vat') || 0, ...(k === 'new' && dtrDraft === 'ky' ? { hd_cdt_id: v('hd_cdt_id') } : {}) };
      await api(k === 'new' ? `/api/du-an/${revProjectId}/du-tru` : `/api/du-tru/${k}`, { method: k === 'new' ? 'POST' : 'PUT', body: JSON.stringify(body) });
      if (k === 'new') dtrDraft = null;
      await loadCost(); renderDtr(); showMsg(msg(), k === 'new' ? 'Đã thêm dự trù' : 'Đã lưu dự trù');
    }
    if (t.dataset.del !== undefined) {
      const r0 = (costData.du_tru || []).find((x) => x.id === Number(k));
      let pc = null;
      if (r0?.loai === 'qt') { pc = await askPasscode('Mở khoá nhóm dự trù?', 'Xóa số quyết toán của nhóm để sửa lại (có ghi nhật ký).', '🔓 Mở khoá'); if (pc === null) return; }
      else if (!confirm('Xóa dòng dự trù này?')) return;
      await api(`/api/du-tru/${k}`, { method: 'DELETE', body: pc ? JSON.stringify({ passcode: pc }) : undefined });
      await loadCost(); renderDtr(); showMsg(msg(), 'Đã xóa dự trù');
    }
  } catch (err) { showMsg(msg(), err.message, 'err'); }
}

// ---------- Form nhập điều chỉnh TĐ2 (đặt trên bảng mục 1, chỉ hiện ở tab TĐ2) ----------
function renderDcForm(rows) {
  const df = $('#dc-form'); if (!df) return;
  df.hidden = !(canRv('hd') && tdDangChon() === 2);
  if (df.hidden) return;
  const keep = df.elements.vb_id.value;
  const ds = hdGroups(rows).flatMap((g) => [g.head, ...g.pls].filter(Boolean)).filter((r) => !vbTd(r).coQt && !hdKhoa(r));
  df.elements.vb_id.innerHTML = ds.length ? ds.map((r) => `<option value="${r.id}">${esc(r.ma_loai === 'HĐ' ? 'HĐ' : '\u00a0\u00a0\u00a0└ ' + r.ma_loai)} ${esc(r.so_ma || r.so_hieu)} — TĐ2 hiện tại ${money(r.gia_tri)} đ</option>`).join('')
    : '<option value="">(không có văn bản nào nhập được – đã khoá hết)</option>';
  if (ds.some((r) => String(r.id) === keep)) df.elements.vb_id.value = keep;
  dcFormVat();
  dcFormPreview();
}
// VAT mặc định = VAT của văn bản đang chọn (đổi văn bản -> điền lại)
function dcFormVat() {
  const df = $('#dc-form'); if (!df) return;
  const r = revData.items.find((x) => x.id === Number(df.elements.vb_id.value));
  if (r && df.dataset.vatVb !== String(r.id)) { df.elements.vat.value = r.vat ?? ''; df.dataset.vatVb = String(r.id); }
}
function dcFormPreview() {
  const df = $('#dc-form'); if (!df) return;
  dcFormVat();
  const r = revData.items.find((x) => x.id === Number(df.elements.vb_id.value));
  { // phần điều chỉnh sau VAT (theo VAT nhập ở form)
    const v0 = parseMoney(df.elements.so_tien.value), chot0 = df.elements.kieu.value === 'chot';
    const dd = r && v0 !== '' && v0 !== '-' ? (chot0 ? Number(v0) - r.gia_tri : Number(v0)) : 0, vt = Number(df.elements.vat.value) || 0;
    df.elements.sau_vat.value = (dd > 0 ? '+' : '') + money(dd + calcVat(dd, vt));
    $('.dc-vat-note', df).textContent = !r ? '' : vt ? `VAT ${vt}%${Number(r.vat) === vt ? ' (theo ' + r.ma_loai + ')' : ' – khác VAT của ' + r.ma_loai + ' (' + (r.vat || 0) + '%)'}` : 'Chưa có VAT';
  }
  const chot = df.elements.kieu.value === 'chot';
  $('.dc-so-lab', df).textContent = chot ? 'Giá trị chốt mới (TĐ2) *' : 'Số tiền tăng (+) / giảm (−) *';
  df.elements.so_tien.placeholder = chot ? 'VD: 1.050tr' : 'VD: +50tr hoặc -30.000.000';
  const v = parseMoney(df.elements.so_tien.value), el = $('.dc-preview', df);
  if (!r || v === '' || v === '-') { el.textContent = r ? `TĐ2 hiện tại: ${money(r.gia_tri)} đ` : ''; return; }
  const moi = chot ? Number(v) : r.gia_tri + Number(v), d = moi - r.gia_tri;
  el.innerHTML = `TĐ2 mới = <b>${money(moi)}</b> đ · ${d > 0 ? '<span class="td-up">▲ +' : d < 0 ? '<span class="td-down">▼ ' : '<span>'}${money(d)}</span> so với hiện tại`;
}
async function saveDcForm() {
  const df = $('#dc-form'), msg = (t, ty) => showMsg($('#td-hd-msg'), t, ty);
  const r = revData.items.find((x) => x.id === Number(df.elements.vb_id.value));
  if (!r) return msg('Chọn văn bản HĐ / PL', 'err');
  df.elements.so_tien.dispatchEvent(new Event('blur'));
  const ngay = dmyToIso(df.elements.ngay.value);
  if (ngay === null) return msg('Ngày không hợp lệ, nhập theo dạng dd/mm/yyyy', 'err');
  const v = parseMoney(df.elements.so_tien.value);
  if (v === '' || v === '-') return msg(df.elements.kieu.value === 'chot' ? 'Nhập giá trị chốt mới' : 'Nhập số tiền tăng (+) hoặc giảm (−)', 'err');
  const chot = df.elements.kieu.value === 'chot', d = chot ? Number(v) - r.gia_tri : Number(v);
  if (!d) return msg(chot ? 'Giá trị chốt bằng TĐ2 hiện tại – không có thay đổi' : 'Số tiền phải khác 0', 'err');
  const noi_dung = df.elements.noi_dung.value.trim() || (chot ? `Chốt giá trị mới ${money(v)}` : 'Điều chỉnh');
  try {
    const vt = df.elements.vat.value.trim(), vat = vt === '' || Number(vt) === Number(r.vat || 0) ? null : vt; // bằng VAT văn bản -> để trống
    await api('/api/dieu-chinh', { method: 'POST', body: JSON.stringify({ loai: 'dt', vb_id: r.id, ngay, noi_dung, so_tien: String(d), vat }) });
    df.elements.so_tien.value = ''; df.elements.noi_dung.value = ''; delete df.dataset.vatVb;
    await loadRevenue();
    msg(`Đã ghi điều chỉnh ${d > 0 ? '+' : ''}${money(d)} đ cho ${r.so_hieu} (TĐ2)`);
  } catch (err) { msg(err.message, 'err'); }
}

// ---------- Trang Hướng dẫn: mục lục cuộn tới mục (trừ thanh đầu trang) ----------
document.addEventListener('click', (e) => {
  const a = e.target.closest('#tab-guide [data-gd]'); if (!a) return;
  e.preventDefault();
  const el = document.getElementById(a.dataset.gd); if (!el) return;
  const top = el.getBoundingClientRect().top + scrollY - (document.querySelector('.topbar')?.offsetHeight || 0) - 12;
  scrollTo({ top, behavior: 'smooth' });
});

// ---------- Bảng HT/QT: nhập nhanh 1 đợt ngay trong bảng ----------
function qtMoNhap(hd, ten) {
  if (!hd) return;
  qtOpen.add(hd); qtDraft = { hd, so_hieu: ten };
  renderRevenue();
  const tr = document.querySelector(`tr.qt-draft[data-qtdraft="${hd}"]`);
  if (tr) { const r = tr.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight) tr.scrollIntoView({ block: 'nearest' }); tr.querySelector('[data-f="gia_tri"]')?.focus({ preventScroll: true }); }
}
async function qtLuuNhap(btn) {
  const tr = btn.closest('tr.qt-draft'), f = $('.rev-form[data-loai="qt"]'), msg = f ? $('.msg', f) : null;
  const v = (k) => tr.querySelector(`[data-f="${k}"]`)?.value ?? '';
  const say = (t, ty) => { const m = $('#qt-nhap-msg') || msg; if (m) showMsg(m, t, ty); else if (ty === 'err') alert(t); };
  tr.querySelector('[data-f="gia_tri"]').dispatchEvent(new Event('blur'));
  const ngay = dmyToIso(v('ngay')), gia_tri = parseMoney(v('gia_tri'));
  if (!v('so_hieu').trim()) return say('Nhập tên đợt / hồ sơ', 'err');
  if (ngay === null) return say('Ngày không hợp lệ, nhập dd/mm/yyyy', 'err');
  if (gia_tri === '' || gia_tri === '-') return say('Nhập giá trị trước VAT của đợt', 'err');
  btn.disabled = true;
  try {
    await api(`/api/du-an/${revProjectId}/doanh-thu`, { method: 'POST', body: JSON.stringify({ loai: 'qt', hd_id: qtDraft.hd, so_hieu: v('so_hieu').trim(), ngay, gia_tri, vat: v('vat') || 0, ghi_chu: v('ghi_chu') }) });
    const ten = v('so_hieu').trim(); qtDraft = null;
    await tvReload(); // tải lại số liệu, vẽ lại tại chỗ (không cuộn trang)
    say(`Đã thêm "${ten}"`);
  } catch (err) { btn.disabled = false; say(err.message, 'err'); }
}
// Gõ trong dòng nhập nhanh: tính tiền VAT / sau VAT ngay; Enter = Lưu, Esc = Bỏ
document.addEventListener('input', (e) => {
  const tr = e.target.closest?.('tr.qt-draft'); if (!tr) return;
  const g = Number(parseMoney(tr.querySelector('[data-f="gia_tri"]').value)) || 0, vat = Number(tr.querySelector('[data-f="vat"]').value) || 0, tv = calcVat(g, vat);
  tr.querySelector('[data-qtd="tien_vat"]').textContent = g ? money(tv) : ''; tr.querySelector('[data-qtd="sau_vat"]').textContent = g ? money(g + tv) : '';
});
document.addEventListener('keydown', (e) => {
  const tr = e.target.closest?.('tr.qt-draft'); if (!tr) return;
  if (e.key === 'Enter') { e.preventDefault(); tr.querySelector('[data-qtdsave]')?.click(); }
  if (e.key === 'Escape') { e.preventDefault(); qtDraft = null; renderRevenue(); }
});

// Gói chi phí (TĐ2): nút "+ HĐ" -> đóng hộp chi tiết, điền sẵn form Thêm chi phí: nhóm của gói, Hình thức = Hợp đồng, Gói = gói này, HĐ CĐT của gói
function taoHdChoGoi(goiId, pvId = 0) {
  const g = (costData?.du_tru || []).find((r) => r.id === goiId); if (!g || !cForm) return;
  $('#tpn-dlg')?.open && $('#tpn-dlg').close();
  // V08.26.11.26: form thêm HĐ nằm ở ① Chi thật – đang ở ② Bảng DT-CP thì chuyển sang ① để form hiện ra (trước đây form bị ẩn -> như bị đá ra)
  moFormChi('Thêm HĐ cho gói');
  const e = cForm.elements;
  if (e.id) e.id.value = '';
  e.nhom.value = g.nhom; e.nhom.dispatchEvent(new Event('change', { bubbles: true })); setCostMode(); setCostMode();
  if (e.hinh_thuc) { e.hinh_thuc.value = 'hd'; e.hinh_thuc.dispatchEvent(new Event('change', { bubbles: true })); setCostMode(); setCostMode(); }
  if (e.goi && [...e.goi.options].some((o) => o.value === String(goiId))) { e.goi.value = String(goiId); e.goi.dispatchEvent(new Event('change', { bubbles: true })); }
  if (e.hd_cdt && g.hd_cdt_id) e.hd_cdt.value = String(g.hd_cdt_id);
  if (pvId && e.pv && [...e.pv.options].some((o) => o.value === String(pvId))) { e.pv.value = String(pvId); e.pv.dispatchEvent(new Event('change', { bubbles: true })); }
  showMsg($('#c-msg'), `Tạo HĐ cho gói "${g.noi_dung || ''}": ${e.pv && !$('#c-pv-wrap').hidden ? 'chọn Phần việc (tự điền đối tác, giá trị), ' : ''}nhập Số HĐ, nhà cung cấp, giá trị ký rồi bấm Thêm`);
  setTimeout(() => e.so_tp?.focus({ preventScroll: true }), 150);
}
