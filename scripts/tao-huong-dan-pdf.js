// Tạo tài liệu "Hướng dẫn nhập liệu Doanh thu – Chi phí" (PDF, ảnh chụp có đánh số chú thích)
// Cần máy chủ thử đã có dữ liệu mẫu (scripts/kiem-tra-them/seed.js). Chạy:
//   BKS_PASS=<mk> node scripts/tao-huong-dan-pdf.js [url] [tệp PDF ra] [thư mục ảnh]
// Mặc định: http://127.0.0.1:3002 · public/tai-lieu/HUONG-DAN-NHAP-LIEU.pdf (tải ở trang Hướng dẫn) · thư mục tạm của hệ điều hành
const fs = require('fs'), path = require('path'), os = require('os');
const { chromium } = require('playwright');
const B = process.argv[2] || process.env.BKS_URL || 'http://127.0.0.1:3002';
const OUT = process.argv[3] || path.join(__dirname, '..', 'public', 'tai-lieu', 'HUONG-DAN-NHAP-LIEU.pdf');
const IMG = process.argv[4] || fs.mkdtempSync(path.join(os.tmpdir(), 'hdnl-'));
const PB = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'version.json'), 'utf8'));
const V = `V${String(PB.lan).padStart(2, '0')}.${PB.ngay.slice(8, 10)}.${PB.ngay.slice(5, 7)}.${PB.ngay.slice(2, 4)}`;

// Đánh số chú thích lên màn hình: khung đỏ quanh ô / nút + số tròn ở góc
const GHI = `window.__ghi = (items) => {
  document.querySelectorAll('.__gh').forEach((e) => e.remove()); const thieu = [];
  for (const it of items) {
    let els = [...document.querySelectorAll(it.s)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
    if (it.t) els = els.filter((e) => (e.innerText || e.value || '').includes(it.t));
    const el = els[it.i || 0]; if (!el) { thieu.push(it.n + ':' + it.s); continue; }
    const r = el.getBoundingClientRect(), host = el.closest('dialog[open]') || document.body;
    const box = document.createElement('div'); box.className = '__gh';
    Object.assign(box.style, { position: 'fixed', left: r.left - 3 + 'px', top: r.top - 3 + 'px', width: r.width + 6 + 'px', height: r.height + 6 + 'px', border: '2.5px solid #e11d48', borderRadius: '7px', zIndex: 2147483646, pointerEvents: 'none', boxSizing: 'border-box' });
    const b = document.createElement('div'); b.className = '__gh'; b.textContent = it.n;
    const L = it.p === 'r' ? r.right - 10 : r.left - 13, T = r.top - 13;
    Object.assign(b.style, { position: 'fixed', left: Math.max(2, L) + 'px', top: Math.max(2, T) + 'px', width: '24px', height: '24px', borderRadius: '50%', background: '#e11d48', color: '#fff', font: '800 13px Inter, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2147483647, boxShadow: '0 2px 6px rgba(0,0,0,.35)', pointerEvents: 'none' });
    host.appendChild(box); host.appendChild(b);
  }
  return thieu;
};`;

(async () => {
  const br = await chromium.launch(); const p = await (await br.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 2 })).newPage();
  const loi = []; p.on('pageerror', (e) => loi.push(e.message));
  await p.goto(B + '/login'); await p.fill('[name=username]', process.env.BKS_USER || 'admin'); await p.fill('[name=password]', process.env.BKS_PASS);
  await Promise.all([p.waitForURL((u) => !/login/.test(String(u))), p.click('form button[type=submit]')]); await p.waitForTimeout(1500);
  await p.evaluate(GHI); // CSP chặn script chèn vào trang -> chạy qua evaluate
  await p.evaluate(() => { const st = document.createElement('style'); st.textContent = '.warn-bar, #as-fab { display: none !important; }'; document.head.appendChild(st); }); // ảnh gọn: ẩn thanh cảnh báo máy thử + nút Trợ lý
  const X = (u, m = 'GET', b) => p.evaluate(async ([u, m, b]) => api(u, m === 'GET' ? {} : { method: m, body: JSON.stringify(b) }), [u, m, b]);
  const cho = (ms = 900) => p.waitForTimeout(ms);
  const dong = () => p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.querySelectorAll('.__gh').forEach((e) => e.remove()); });
  const SHOTS = [];
  // chụp: ghi chú thích, cắt theo hộp đang mở (nếu có) hoặc cả màn hình
  const chup = async (ten, items, opt = {}) => {
    const thieu = await p.evaluate((it) => window.__ghi(it), items.map(({ n, s, t, i, p: q }) => ({ n, s, t, i, p: q })));
    if (thieu.length) console.log('  thiếu chú thích', ten, thieu.join(' | '));
    await cho(250);
    const clip = await p.evaluate((sel) => { const d = sel ? document.querySelector(sel) : document.querySelector('dialog[open]'); if (!d) return null; const r = d.getBoundingClientRect();
      return { x: Math.max(0, r.left - 8), y: Math.max(0, r.top - 8), width: Math.min(innerWidth, r.width + 16), height: Math.min(innerHeight - Math.max(0, r.top - 8), r.height + 16) }; }, opt.clip || null);
    const f = path.join(IMG, ten + '.jpg'); await p.screenshot({ path: f, type: 'jpeg', quality: 82, ...(clip && !opt.full ? { clip } : {}) });
    SHOTS.push({ ten, f, ...opt, items });
  };
  const len = (sel) => p.evaluate((s) => { const e = document.querySelector(s); if (e) { e.scrollIntoView({ block: 'start' }); scrollBy(0, -90); } }, sel);
  const td = async (tab, k) => { await p.click(`#tab-${tab} [data-tdpick="${k}"]`); await cho(); };

  // ---------- dữ liệu minh hoạ: dự án mẫu DEMO-02 (doanh thu, chi phí đầy đủ) + 1 dự án nhỏ để minh hoạ phần việc ----------
  const ds = await X('/api/du-an'); const d2 = ds.find((x) => x.ma_du_an === 'DEMO-02') || ds[0];
  let pv = ds.find((x) => x.ma_du_an === 'HD-MINHHOA');
  if (!pv) {
    pv = await X('/api/du-an', 'POST', { ma_du_an: 'HD-MINHHOA', ten_du_an: 'Nhà xưởng minh hoạ', trang_thai: 'Đang thi công', chu_dau_tu: 'Công ty ABC' });
    await X(`/api/du-an/${pv.id}/doanh-thu`, 'POST', { loai: 'hd', vat: 10, ma_loai: 'HĐ', so_ma: 'HĐ01/2026', ngay: '2026-01-05', gia_tri: '1000000000' });
    const g = (await X(`/api/du-an/${pv.id}/du-tru`, 'POST', { nhom: 'thau_phu', loai: 'ky', so_tien: 300000000, vat: 10, noi_dung: 'Kết cấu' })).id;
    await X(`/api/du-an/${pv.id}/du-tru`, 'POST', { nhom: 'thau_phu', loai: 'ky', so_tien: 120000000, vat: 10, noi_dung: 'Hoàn thiện' });
    await X(`/api/du-an/${pv.id}/du-tru`, 'POST', { nhom: 'thau_phu', loai: 'ky', la_cp: true, so_tien: 15000000, vat: 0, noi_dung: 'CP khác · Vệ sinh công nghiệp' });
    const a = (await X('/api/phan-viec', 'POST', { du_an_id: pv.id, goi_id: g, ten: 'Cốt thép', trang_thai: 'du_kien', doi_tac: 'Thép Hoà Phát', gia_tri: '120000000' })).id;
    await X('/api/phan-viec', 'POST', { du_an_id: pv.id, goi_id: g, ten: 'Ván khuôn', trang_thai: 'du_kien', doi_tac: 'Cty Ván Việt', gia_tri: '80000000' });
    await X('/api/phan-viec', 'POST', { du_an_id: pv.id, goi_id: g, ten: 'Giàn giáo', trang_thai: 'chua', gia_tri: '40000000' });
    const l1 = (await X(`/api/du-an/${pv.id}/du-tru`, 'POST', { nhom: 'gt_luong', nhom_con: 'luong', loai: 'ky', so_tien: 50000000, vat: 0, noi_dung: 'Lương BCH tháng 10' })).id;
    await X(`/api/du-an/${pv.id}/du-tru`, 'POST', { nhom: 'gt_luong', nhom_con: 'luong', loai: 'ky', so_tien: 45000000, vat: 0, noi_dung: 'Lương BCH tháng 11', td_ps: 2 });
    await X(`/api/du-an/${pv.id}/chi-phi`, 'POST', { nhom: 'gt_luong', nhom_con: 'luong', noi_dung: 'Trả lương BCH tháng 10', gia_tri: 50000000, vat: 0, ngay: '2026-10-31', goi_id: l1 });
    await X(`/api/du-an/${pv.id}/thau-phu`, 'POST', { nhom: 'thau_phu', so_ma: 'HĐTP-01', doi_tac: 'Thép Hoà Phát', goi_id: g, pv_id: a, hd: { gia_tri: '115000000', vat: 10, ngay: '2026-02-10', td: 1 } });
  }

  // ================= DOANH THU =================
  await p.evaluate((i) => { revProjectId = i; revAll = false; costAll = false; showTab('revenue'); }, d2.id); await cho(2500);
  await td('revenue', 1); await p.evaluate(() => scrollTo(0, 0));
  await chup('dt1', [
    { n: 1, s: '#r-project', d: 'Chọn dự án cần nhập.' },
    { n: 2, s: '#tab-revenue [data-td-pick]', d: 'Chọn thời điểm: TĐ1 Ký HĐ · TĐ2 Điều chỉnh · TĐ3 Quyết toán (màu navy / cà phê / teal). Mọi ô nhập bên dưới đổi theo TĐ đang chọn.' },
    { n: 3, s: '#r-k-hd', d: 'Ô tổng: giá trị HĐ + PL, HT/QT, tiền về của dự án (tự tính).' },
  ], { title: 'Trang Doanh thu – chọn dự án và thời điểm', full: true });
  await len('#r-sections form');
  await chup('dt2', [
    { n: 1, s: '#r-sections form select', d: 'Loại văn bản: HĐ (hợp đồng gốc) hoặc PL01, PL02… (phụ lục).' },
    { n: 2, s: '#r-sections form input', i: 0, d: 'Số HĐ, ngày ký, giá trị TRƯỚC VAT, VAT % (gõ nhanh: 180tr, 1,5 tỷ). Hệ thống tự tính VAT và sau VAT.' },
    { n: 3, s: '#r-sections form button', t: 'Thêm dòng', d: 'Bấm "Thêm dòng" để lưu. Thêm phụ lục nhanh: nhấp đúp số HĐ trong bảng – form điền sẵn PL kế tiếp.' },
    { n: 4, s: '[data-redit]', d: 'Sửa / Xoá một dòng HĐ / PL (xoá HĐ cần Passcode).' },
  ], { title: 'TĐ1 – Bảng 1: nhập Hợp đồng / Phụ lục với chủ đầu tư', full: true });
  await td('revenue', 2); await len('#dc-form');
  await chup('dt3', [
    { n: 1, s: '#dc-form select', d: 'Chọn văn bản cần điều chỉnh (HĐ hoặc PL). Nhấp đúp số HĐ trong bảng để chọn nhanh.' },
    { n: 2, s: '#dc-form', d: 'Chọn Tăng / giảm (±) rồi gõ phần chênh, hoặc Chốt giá trị mới rồi gõ tổng mới. Mỗi lần ghi = 1 đợt điều chỉnh.' },
    { n: 3, s: '#dc-form button', t: 'Ghi điều chỉnh', d: 'Bấm "Ghi điều chỉnh". Nút "Các đợt" để xem / sửa / xoá các đợt đã ghi.' },
    { n: 4, s: '[data-rdot]', d: 'Cột TĐ2: bấm vào số để xem các đợt của văn bản đó; cột ± so TĐ1 cho thấy tăng / giảm.' },
  ], { title: 'TĐ2 – Điều chỉnh giá trị HĐ / PL (nhiều đợt)', full: true });
  await td('revenue', 3); await len('[data-rqtsave]');
  await chup('dt4', [
    { n: 1, s: '[data-rqtsave]', d: 'Ở cột TĐ3 từng HĐ / PL: gõ số quyết toán (trước VAT) rồi bấm "Lưu QT" – văn bản khoá 🔒. Chưa nhập = lấy số TĐ2.' },
  ], { title: 'TĐ3 – Quyết toán từng HĐ / PL', full: true });
  await len('[data-qtadd]');
  await chup('dt5', [
    { n: 1, s: '[data-qtadd]', d: '"+ Đợt" ở dòng HĐ: mở dòng nhập ngay dưới HĐ (tên đợt điền sẵn) – gõ giá trị hoàn thành, ngày → Lưu.' },
    { n: 2, s: '[data-qtq]', t: 'Quyết toán', d: '"+ Quyết toán": hồ sơ quyết toán của HĐ (mỗi HĐ 1 lần).' },
    { n: 3, s: '#qt-toggle-all', d: 'Mở / thu gọn tất cả các đợt.' },
  ], { title: 'Bảng 2 – Giá trị Hoàn thành / Quyết toán (HT/QT)', full: true });
  await len('[data-tvadd][data-hd]');
  await chup('dt6', [
    { n: 1, s: '[data-tvadd][data-hd]', t: 'TƯ', d: '"+ TƯ": tiền tạm ứng chủ đầu tư trả.' },
    { n: 2, s: '[data-tvadd][data-hd]', t: 'Đợt', d: '"+ Đợt": tiền về theo đợt thanh toán.' },
    { n: 3, s: '[data-tvadd][data-hd]', t: 'QT', d: '"+ QT": tiền về khi quyết toán (mỗi HĐ 1 lần). Gõ số tiền, ngày → Lưu. Tiền về là cơ sở tính Thực thu.' },
  ], { title: 'Bảng 3 – Giá trị tiền về', full: true });

  // ================= CHI PHÍ =================
  await p.evaluate((i) => { revProjectId = i; costAll = false; showTab('cost'); }, d2.id); await cho(2500);
  await td('cost', 1); await p.evaluate(() => scrollTo(0, 0));
  await chup('cp1', [
    { n: 1, s: '#tab-cost [data-td-pick]', d: 'Chọn TĐ đang nhập. Màu: TĐ1 navy · TĐ2 cà phê · TĐ3 teal.' },
    { n: 2, s: '#c-k-B1', d: 'Ô tổng chi phí trực tiếp / gián tiếp / tài chính / tổng (sau VAT) của TĐ đang xem.' },
    { n: 3, s: '.cf-seg .cf-tab', d: 'Bảng DT-CP của TĐ đang chọn – màn hình chính của Chi phí.' },
    { n: 4, s: '[data-cfopen]', d: '"＋ Thêm chi phí": gói dự trù (TĐ1), HĐ đầu vào, mua lẻ / khoản đã chi.' },
  ], { title: 'Trang Chi phí – thời điểm, ô tổng, Bảng DT-CP', full: true });
  await len('.dtcp-table');
  await chup('cp2', [
    { n: 1, s: '.dtcp-table input', d: 'TĐ1: gõ dự trù từng nhóm ngay trong bảng (150tr · 1,2 tỷ · 6% doanh thu · 40tr+5tr) → Lưu bảng.' },
    { n: 2, s: '[data-dtcphd]', d: '"HĐ ›" ở nhóm Thầu phụ / Vật tư / Nhân công / Máy móc: mở hộp gói – phần việc – hợp đồng của nhóm.' },
    { n: 3, s: '[data-dtcpkh]', d: '"Chi tiết ›" ở Lương / Gián tiếp / Tài chính: mở danh sách khoản, ghi chi từng tháng.' },
  ], { title: 'Bảng DT-CP – nhập dự trù và mở chi tiết từng nhóm', full: true });
  await p.evaluate(() => scrollTo(0, 0)); await p.click('[data-cfopen]'); await cho();
  await chup('cp3', [
    { n: 1, s: 'dialog[open] [name=nhom]', d: 'Nhóm chi phí (Thầu phụ, Vật tư, Lương…).' },
    { n: 2, s: 'dialog[open] [name=hd_cdt]', d: 'Thuộc HĐ chủ đầu tư nào (nếu dự án có nhiều HĐ CĐT).' },
    { n: 3, s: 'dialog[open] [name=cach]', d: 'TĐ1 – Cách nhập: Gói (chưa rõ nhà thầu, tạm tính) · Hợp đồng · Mua lẻ.' },
    { n: 4, s: 'dialog[open] [name=gia_tri]', d: 'Giá trị TRƯỚC VAT + VAT % → ô Sau VAT tự tính.' },
    { n: 5, s: 'dialog[open] button[type=submit]', d: 'Lưu. Mua lẻ thuộc 1 gói: chọn ô "Thuộc gói / khoản" để trừ vào dự trù gói (không cộng thêm).' },
  ], { title: 'Hộp "Thêm chi phí"' });
  await dong();

  // Hộp HĐ › có gói + phần việc (dự án minh hoạ, TĐ2)
  await p.evaluate((i) => { revProjectId = i; costAll = false; loadCost(); }, pv.id); await cho(2000);
  await td('cost', 2);
  const moHd = async () => { await dong(); await p.click('.dtcp-table [data-dtcphd="thau_phu"]'); await cho(800); if (await p.$('#dtcp-hd-dlg[open]')) { await p.click('#dtcp-hd-dlg [data-hdb]'); await cho(700); } };
  await moHd();
  await chup('cp4', [
    { n: 1, s: '#tpn-dlg tr.tp-r-goi', d: 'Dòng GÓI (dự trù TĐ1, nhãn Tạm tính / chưa ký HĐ X). TĐ2 = MAX(gói ± điều chỉnh, HĐ + mua lẻ).' },
    { n: 2, s: '#tpn-dlg tr.tp-r-goi .act-toggle', p: 'r', d: '"Thao tác ▾": + Phần việc · + Hợp đồng · ± Gói (gõ số dự trù mới) · Đóng gói (không ký thêm → chỉ tính HĐ đã ký + mua lẻ).' },
    { n: 3, s: '#tpn-dlg .tp-pv-tag', d: 'HĐ đã ký cho 1 phần việc mang nhãn tên phần việc (bấm để xem / sửa phần việc).' },
    { n: 4, s: '#tpn-dlg tr.tp-r-pv:not(.tp-r-pvcon)', d: 'Dòng PHẦN VIỆC: Chưa có / Dự kiến / ✓ Đã ký HĐ, đối tác, giá trị, % gói. "Thao tác ▾" của dòng: + Hợp đồng · Sửa · Lịch sử · Xoá.' },
    { n: 5, s: '#tpn-dlg tr.tp-r-pvcon', d: 'Còn lại chưa giao = gói − phần việc − mua lẻ đã chi. Vượt gói → gói tự tăng (báo 🔔); phần việc giảm → phần tự tăng tự giảm.' },
    { n: 6, s: '#tpn-dlg [data-nhhd]', d: '"+ HĐ" (HĐ mới / phát sinh) và "+ CP khác" (chi phí của nhóm không thuộc HĐ thầu phụ).' },
  ], { title: 'Hộp HĐ › – gói, phần việc, hợp đồng (TĐ2)' });
  // Sửa phần việc -> Đã ký HĐ -> + Tạo HĐ mới
  await p.evaluate(() => document.querySelectorAll('.act-list').forEach((l) => { l.hidden = true; }));
  await p.evaluate(() => { const b = [...document.querySelectorAll('#tpn-dlg tr.tp-r-pv [data-pvsua]')][0]; b && b.click(); }); await cho(800);
  await p.selectOption('#pv-f [name=trang_thai]', 'da_ky').catch(() => {}); await cho(300);
  await chup('cp5', [
    { n: 1, s: '#pv-f [name=ten]', d: 'Tên phần việc (dòng cố định từ TĐ1 → TĐ3).' },
    { n: 2, s: '#pv-f [name=trang_thai]', d: 'Trạng thái: Chưa có thầu phụ · Dự kiến (biết tên, chưa chốt) · Đã ký HĐ.' },
    { n: 3, s: '#pv-f [name=gia_tri]', d: 'Giá trị TRƯỚC VAT. Đã nối HĐ thì khoá – lấy theo HĐ + PL.' },
    { n: 4, s: '#pv-f [name=hd_id]', d: 'Đã ký HĐ: chọn HĐ đầu vào đã có…' },
    { n: 5, s: '#pv-dlg [data-pvtaohd]', d: '…hoặc "+ Tạo HĐ mới" (TĐ2): mở form HĐ đầy đủ, điền sẵn đối tác / giá trị; lưu xong phần việc tự nối HĐ.' },
    { n: 6, s: '#pv-xem', d: 'Xem trước: gói · các phần việc khác · phần việc này → tổng, còn lại chưa giao / cảnh báo vượt gói.' },
  ], { title: 'Hộp "Sửa phần việc"' });
  await dong();
  // Chi tiết HĐ đầu vào – 2 thẻ
  await p.evaluate(() => openTp(costData.thau_phu[0].id)); await cho(900);
  await chup('cp6', [
    { n: 1, s: '#tp-dlg .tp-kpis', d: '4 ô tổng: Giá trị HĐ (HĐ + PL) · HT/QT · Đã thanh toán · Còn lại = HT/QT − thanh toán. Bấm ô để chuyển thẻ.' },
    { n: 2, s: '#tp-dlg .tp-tabs [data-tptab="gt"]', d: 'Thẻ GIÁ TRỊ HĐ / PL: bảng HĐ, phụ lục theo TĐ.' },
    { n: 3, s: '#tp-dlg .tp-hdpl', d: 'TĐ1 sửa giá trị ký · TĐ2 bấm "± Điều chỉnh" (nhiều đợt) · TĐ3 nhập giá trị HT/QT từng văn bản.' },
    { n: 4, s: '#tp-dlg [data-addpl]', d: '"+ Thêm PL": phụ lục cộng vào giá trị HĐ.' },
    { n: 5, s: '#tp-dlg .tp-tabs [data-tptab="tt"]', d: 'Thẻ THANH TOÁN (xem ảnh kế tiếp).' },
  ], { title: 'Chi tiết HĐ đầu vào – thẻ GIÁ TRỊ HĐ / PL', clip: '#tp-dlg' });
  await p.click('#tp-dlg .tp-tabs [data-tptab="tt"]'); await cho(400);
  await chup('cp7', [
    { n: 1, s: '#tp-dlg .tp-tabs [data-tptab="tt"]', d: 'Thẻ THANH TOÁN.' },
    { n: 2, s: '#tp-dlg [data-pane="tt"] table', d: 'Các lần đã trả: nội dung, ngày, số tiền (sửa trực tiếp, Xoá).' },
    { n: 3, s: '#tp-dlg [data-addpay="tam_ung"]', d: '"+ Tạm ứng" · "+ Đợt thanh toán" · "+ Quyết toán" → dòng mới, gõ số tiền, ngày → Lưu.' },
    { n: 4, s: '#tp-dlg [data-deltp]', d: '"Xóa hợp đồng" để riêng cuối hộp (cần Passcode).' },
  ], { title: 'Chi tiết HĐ đầu vào – thẻ THANH TOÁN', clip: '#tp-dlg' });
  await dong();
  // CP khác
  await p.evaluate(() => { const r = (costData.du_tru || []).find((x) => x.la_cp); r && openCpk(r.id); }); await cho(800);
  await chup('cp8', [
    { n: 1, s: '#cpk-dlg .cpk-kpis', d: 'Giá trị CP khác ở TĐ1 / TĐ2 / TĐ3 và đã chi.' },
    { n: 2, s: '#cpk-dlg .tp-tabs [data-tptab="gt"]', d: 'Thẻ GIÁ TRỊ: giá trị phát sinh, điều chỉnh TĐ2 (+ tăng / − giảm), chốt TĐ3 (trống = TĐ2).' },
    { n: 3, s: '#cpk-dlg .tp-tabs [data-tptab="tt"]', d: 'Thẻ THANH TOÁN: ghi các lần trả (+ Thanh toán, Sửa, Xoá).' },
    { n: 4, s: '#cpk-dlg [data-cpkxoa]', d: 'Xoá khoản CP khác (hỏi có xoá các lần đã chi không).' },
  ], { title: 'Hộp CP khác (bấm tên CP khác trong hộp HĐ ›)' });
  await dong();
  // Khoản lương / gián tiếp
  await td('cost', 2); await len('[data-dtcpkh^="gt_luong"]');
  await p.click('[data-dtcpkh^="gt_luong"]'); await cho(900);
  await chup('cp9', [
    { n: 1, s: 'dialog[open] h3', d: 'Hạng mục đang xem (VD Lương BCH) theo TĐ đang chọn.' },
    { n: 2, s: 'dialog[open] button', t: 'Khoản mới', d: '"＋ Khoản mới": thêm khoản (VD Lương tháng 11). Khoản chia từ dự trù chung, không cộng thêm.' },
    { n: 3, s: 'dialog[open] button', t: 'Chi', d: '"+ Chi" ở dòng khoản: gõ số tiền → Enter (nội dung, ngày điền sẵn). Các lần chi hiện ngay dưới khoản (Sửa / Xoá).' },
    { n: 4, s: 'dialog[open] tbody tr', i: 0, d: 'Mỗi khoản: TĐ1 dự trù · TĐ2 số dự kiến (đã chi nhiều hơn thì lấy đã chi) · TĐ3 số chốt → chưa chốt = thực chi → chưa chi = TĐ2.' },
  ], { title: 'Lương / Gián tiếp / Tài chính – "Chi tiết ›": khoản và các lần chi' });
  await dong();

  // ---------- ghép tài liệu ----------
  const anh = (f) => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64');
  const the = (s) => `<section class="shot"><h3>${s.title}</h3><img src="${anh(s.f)}"><table class="leg">${s.items.map((x) => `<tr><td class="n"><span>${x.n}</span></td><td>${x.d}</td></tr>`).join('')}</table></section>`;
  const S = (k) => SHOTS.filter((s) => s.ten.startsWith(k)).map(the).join('');
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Hướng dẫn nhập liệu Doanh thu – Chi phí</title><style>
  @page { size: A4; margin: 14mm 12mm 16mm; }
  * { box-sizing: border-box; } body { font-family: Inter, 'DejaVu Sans', sans-serif; color: #1e293b; font-size: 10.5pt; line-height: 1.5; margin: 0; }
  h1 { font-size: 22pt; color: #1f3a6e; margin: 0 0 4px; } h2 { font-size: 15pt; color: #fff; background: linear-gradient(135deg,#1f3a6e,#2f6bd8); padding: 8px 14px; border-radius: 10px; margin: 18px 0 10px; break-after: avoid; }
  h2.cp { background: linear-gradient(135deg,#8a5a2b,#b07338); } h3 { font-size: 12pt; color: #1f3a6e; margin: 0 0 6px; }
  .bia { height: 250mm; display: flex; flex-direction: column; justify-content: center; } .bia .sub { font-size: 12pt; color: #475569; } .bia .meta { margin-top: 30px; color: #64748b; font-size: 10pt; }
  .td3 { display: flex; gap: 8px; margin: 10px 0; } .td3 div { flex: 1; border-radius: 10px; padding: 8px 10px; color: #fff; font-size: 9.5pt; } .td3 b { display: block; font-size: 11pt; }
  .shot { break-inside: avoid; margin: 0 0 14px; padding: 10px; border: 1px solid #e2e8f0; border-radius: 12px; } .shot img { width: 100%; border: 1px solid #cbd5e1; border-radius: 8px; display: block; margin-bottom: 8px; }
  .leg { width: 100%; border-collapse: collapse; font-size: 9.5pt; } .leg td { padding: 3px 6px; vertical-align: top; border-top: 1px dashed #e2e8f0; } .leg td.n { width: 30px; }
  .leg td.n span { display: inline-flex; width: 20px; height: 20px; border-radius: 50%; background: #e11d48; color: #fff; font-weight: 800; font-size: 9pt; align-items: center; justify-content: center; }
  .box { border-left: 4px solid #2a9d8f; background: #f0fdfa; padding: 8px 12px; border-radius: 8px; margin: 8px 0; break-inside: avoid; } .box.w { border-color: #d97706; background: #fffbeb; }
  table.q { width: 100%; border-collapse: collapse; font-size: 9.5pt; margin: 6px 0 10px; break-inside: avoid; } table.q th, table.q td { border: 1px solid #e2e8f0; padding: 5px 8px; text-align: left; vertical-align: top; } table.q th { background: #f1f5f9; }
  .pb { break-before: page; }
  </style></head><body>
  <div class="bia"><h1>HƯỚNG DẪN NHẬP LIỆU<br>DOANH THU – CHI PHÍ</h1><div class="sub">Hệ thống Quản trị tài chính dự án (BKS) · ảnh chụp màn hình có đánh số chú thích</div>
   <div class="td3"><div style="background:#1f3a6e"><b>TĐ1 · Ký HĐ</b>Dự trù ban đầu khi ký HĐ chủ đầu tư</div><div style="background:#8a5a2b"><b>TĐ2 · Điều chỉnh</b>Ký HĐ thật, phụ lục, điều chỉnh, chi dần</div><div style="background:#1d7a6f"><b>TĐ3 · Quyết toán</b>Số quyết toán / chốt / thực chi</div></div>
   <div class="meta">Phiên bản phần mềm: ${V} · Ngày lập: ${new Date().toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}<br>Ảnh minh hoạ dùng dữ liệu mẫu (DEMO-02, HD-MINHHOA) – không phải số liệu thật.</div></div>

  <h2 class="pb">0. Quy tắc chung</h2>
  <table class="q"><tr><th style="width:28%">Quy tắc</th><th>Nội dung</th></tr>
   <tr><td>Nhập bằng đồng, TRƯỚC VAT</td><td>Hệ thống tự tính tiền VAT và giá trị sau VAT. Báo cáo, ô tổng hiển thị sau VAT.</td></tr>
   <tr><td>Gõ nhanh số tiền</td><td><b>180tr</b> · <b>1,5 tỷ</b> · <b>500k</b> · <b>40tr+5tr</b> · <b>6%</b> (% doanh thu, chỉ ở bảng DT-CP TĐ1).</td></tr>
   <tr><td>Ngày</td><td>dd/mm/yyyy, VD 15/11/2026.</td></tr>
   <tr><td>Chọn đúng TĐ trước khi nhập</td><td>Mỗi việc nhập 1 chỗ, đúng TĐ: mục thêm ở TĐ2 thì TĐ1 = 0; mục thêm ở TĐ3 chỉ tính TĐ3.</td></tr>
   <tr><td>Trình duyệt &amp; khoá</td><td>Xong mỗi TĐ bấm <b>Trình duyệt</b> → người duyệt <b>Duyệt</b> (khoá) hoặc Trả lại. Gặp khoá khi sửa: nhập <b>Passcode</b> 1 lần là mở rồi làm tiếp.</td></tr>
   <tr><td>Người nhập (QS, Kế toán)</td><td>Thêm / sửa / xoá vào hàng chờ duyệt (tab Duyệt). Quản trị / Lãnh đạo ghi ngay.</td></tr>
   <tr><td>🔔 Thông báo</td><td>Nút chuông góc phải trên (Quản trị, Lãnh đạo, BKS): cảnh báo gói vượt dự trù, chi phí đang chờ duyệt.</td></tr></table>
  <div class="box"><b>Đọc ảnh:</b> số tròn đỏ <span style="display:inline-flex;width:18px;height:18px;border-radius:50%;background:#e11d48;color:#fff;font-weight:800;font-size:8.5pt;align-items:center;justify-content:center">1</span> trên ảnh ứng với dòng chú thích cùng số ngay dưới ảnh; khung đỏ là ô / nút được nói tới.</div>

  <h2 class="pb">1. DOANH THU (hợp đồng với chủ đầu tư)</h2>
  <table class="q"><tr><th style="width:14%">TĐ</th><th>Việc cần làm</th></tr>
   <tr><td><b>TĐ1</b></td><td>Bảng 1: nhập HĐ gốc và các PL với giá trị lúc ký.</td></tr>
   <tr><td><b>TĐ2</b></td><td>Ghi các đợt điều chỉnh (± hoặc chốt giá trị mới) cho từng HĐ / PL.</td></tr>
   <tr><td><b>TĐ3</b></td><td>Nhập số quyết toán từng HĐ / PL → Lưu QT (khoá). Chưa nhập = lấy TĐ2.</td></tr>
   <tr><td><b>Mọi TĐ</b></td><td>Bảng 2 – giá trị hoàn thành / quyết toán theo đợt · Bảng 3 – tiền về (tạm ứng, đợt, quyết toán).</td></tr></table>
  ${S('dt')}
  <div class="box"><b>Ví dụ:</b> HĐ 1.000tr (TĐ1) → TĐ2 điều chỉnh −100, +35, +100 → TĐ2 = 1.035 (▲ +35 so TĐ1) → TĐ3 quyết toán 1.035 🔒.</div>

  <h2 class="cp pb">2. CHI PHÍ</h2>
  <table class="q"><tr><th style="width:24%">Nhóm</th><th>Mở bằng</th><th>Cách nhập</th></tr>
   <tr><td>Thầu phụ, Vật tư, Nhân công, Máy móc (khối I)</td><td><b>HĐ ›</b></td><td>TĐ1: dự trù trong bảng DT-CP hoặc gói tạm tính, chia phần việc. TĐ2: ký HĐ cho gói / phần việc, phụ lục, điều chỉnh, ± Gói, Đóng gói. TĐ3: quyết toán từng HĐ. Thanh toán ở thẻ THANH TOÁN của HĐ.</td></tr>
   <tr><td>Lương, Gián tiếp, Tài chính (khối II, III)</td><td><b>Chi tiết ›</b></td><td>TĐ1: dự trù chung hoặc ＋ Khoản mới. TĐ2: + Chi từng tháng. TĐ3: chốt số khoản (chưa chốt = thực chi; chưa chi = TĐ2).</td></tr>
   <tr><td>CP khác của nhóm</td><td>HĐ › → <b>+ CP khác</b></td><td>Giá trị, điều chỉnh, chốt ở thẻ GIÁ TRỊ; trả tiền ở thẻ THANH TOÁN.</td></tr>
   <tr><td>Mua lẻ (không HĐ)</td><td><b>＋ Thêm chi phí</b></td><td>Chọn "Thuộc gói / khoản" để trừ vào dự trù gói (không cộng thêm).</td></tr></table>
  ${S('cp')}
  <div class="box w"><b>Công thức cần nhớ:</b><br>
   • Gói mở ở TĐ2 / TĐ3 = MAX(gói ± điều chỉnh, HĐ đã ký + mua lẻ). Gói đóng = HĐ đã ký + mua lẻ (phần việc chưa ký không tính).<br>
   • Phần việc đã ký HĐ = giá trị HĐ sau VAT tại TĐ đang xem (TĐ1 ký · TĐ2 sau điều chỉnh · TĐ3 quyết toán).<br>
   • Còn lại chưa giao = gói − phần việc − mua lẻ đã chi. Tổng phần việc vượt gói → gói tự tăng; giảm lại → phần tự tăng tự giảm (± Gói nhập tay giữ nguyên).<br>
   • Gián tiếp / tài chính TĐ3 = số chốt → chưa chốt mà đã chi = thực chi → chưa chi = TĐ2.<br>
   • Lần chi tính từ TĐ ghi chi (ghi ở TĐ3 chỉ tính TĐ3).</div>
  <div class="box"><b>Ví dụ Lương BCH (triệu, trước VAT):</b> TĐ1 khoản 50 → TĐ2 chi tháng 10: 50, tháng 11: 45 → TĐ2 = 95 → TĐ3 chi tháng 12: 45 (ghi ở tab TĐ3) → TĐ3 = 140.</div>
  </body></html>`;
  const htmlF = path.join(IMG, 'huong-dan.html'); fs.writeFileSync(htmlF, html);
  const pp = await br.newPage(); await pp.goto('file://' + htmlF); await pp.waitForTimeout(800);
  await pp.pdf({ path: OUT, format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: `<div style="font-size:8px;width:100%;text-align:center;color:#94a3b8;font-family:Inter,sans-serif">Hướng dẫn nhập liệu Doanh thu – Chi phí · ${V} · trang <span class="pageNumber"></span>/<span class="totalPages"></span></div>`,
    margin: { top: '14mm', bottom: '16mm', left: '12mm', right: '12mm' } });
  console.log('PDF:', OUT, '· ảnh:', IMG, '· lỗi trang:', loi.length, loi[0] || '');
  await br.close();
})();
