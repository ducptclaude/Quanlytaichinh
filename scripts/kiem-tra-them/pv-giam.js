// V08.01.12.26 – Gói tự GIẢM theo phần việc (chỉ bớt phần đã TỰ TĂNG; không thấp hơn số gói gốc; ± Gói / sửa tay giữ nguyên)
// Chạy: BKS_PASS=<mk> node scripts/kiem-tra-them/pv-giam.js [url]
const B = process.argv[2] || (process.env.BKS_URL || 'http://127.0.0.1:3002');
const mk = () => { let ck = ''; const H = () => ({ 'Content-Type': 'application/json', 'X-Requested-With': 'fetch', Origin: B, Cookie: ck });
  const J = async (u, m = 'GET', b) => { const r = await fetch(B + u, { method: m, headers: H(), body: b && JSON.stringify(b) }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j }; };
  const login = async (u, p) => { const r = await fetch(B + '/api/auth/login', { method: 'POST', headers: H(), body: JSON.stringify({ username: u, password: p }) }); ck = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '); return r.status; };
  return { J, login }; };
let ok = 0, loi = 0; const chk = (t, c, x = '') => { if (c) ok++; else { loi++; console.log('  LỖI:', t, JSON.stringify(x).slice(0, 400)); } };
(async () => {
  const A = mk(); chk('đăng nhập', (await A.login('admin', process.env.BKS_PASS)) === 200);
  const hau = Date.now().toString().slice(-5);
  const pid = (await A.J('/api/du-an', 'POST', { ma_du_an: 'GG-' + hau, ten_du_an: 'Thử gói tự giảm', trang_thai: 'Đang thi công' })).j.id;
  await A.J(`/api/du-an/${pid}/doanh-thu`, 'POST', { loai: 'hd', vat: 0, ma_loai: 'HĐ', so_ma: 'HD-GG', ngay: '2026-01-01', gia_tri: '1000000000' });
  const mkGoi = async (ten, tien) => (await A.J(`/api/du-an/${pid}/du-tru`, 'POST', { nhom: 'thau_phu', loai: 'ky', noi_dung: ten, so_tien: String(tien), vat: 0 })).j.id;
  const g = await mkGoi('Kết cấu', 100000000), g2 = await mkGoi('Nhôm kính', 100000000);
  const ds = async () => (await A.J(`/api/du-an/${pid}/chi-phi`)).j.du_tru;
  const so = async (id) => Number((await ds()).find((r) => r.id === id).so_tien);
  const dcTu = async (id) => (await ds()).filter((r) => r.loai === 'dc' && r.goi_ref === id && /^Tự tăng gói/.test(r.noi_dung)).reduce((a, r) => a + Number(r.so_tien), 0);
  const dcAll = async (id) => (await ds()).filter((r) => r.loai === 'dc' && r.goi_ref === id).reduce((a, r) => a + Number(r.so_tien), 0);
  const them = async (goi, ten, gt) => (await A.J('/api/phan-viec', 'POST', { du_an_id: pid, goi_id: goi, ten, trang_thai: 'du_kien', doi_tac: 'X', gia_tri: String(gt) })).j;
  const sua = async (id, ten, gt) => (await A.J(`/api/phan-viec/${id}`, 'PUT', { ten, trang_thai: 'du_kien', doi_tac: 'X', gia_tri: String(gt) })).j;

  // 1. TĐ1 đang lập
  const a = await them(g, 'A', 60000000); const b = await them(g, 'B', 50000000);
  chk('TĐ1: 60 + 50 > 100 -> gói tự tăng 110', (await so(g)) === 110000000 && b.vuot?.ket === 'da_tang', b);
  let r = await sua(b.id, 'B', 30000000);
  chk('TĐ1: B giảm còn 30 (tổng 90) -> gói về 100 (không thấp hơn gốc)', (await so(g)) === 100000000 && r.vuot?.giam === 10000000, r);
  await sua(b.id, 'B', 50000000); r = await sua(b.id, 'B', 45000000);
  chk('TĐ1: tăng lại 110 rồi giảm 105 -> gói 105', (await so(g)) === 105000000 && r.vuot?.giam === 5000000, [await so(g), r]);
  r = (await A.J(`/api/phan-viec/${a.id}`, 'DELETE')).j;
  chk('TĐ1: xoá A (tổng 45) -> gói về 100', (await so(g)) === 100000000 && r.vuot?.giam === 5000000, [await so(g), r]);
  // sửa tay sau tự tăng -> không tự giảm
  const c = await them(g2, 'C', 120000000);
  chk('TĐ1: Nhôm kính tự tăng 120', (await so(g2)) === 120000000, c);
  await A.J(`/api/du-tru/${g2}`, 'PUT', { so_tien: '150000000', noi_dung: 'Nhôm kính', vat: 0 });
  await sua(c.id, 'C', 90000000);
  chk('TĐ1: gói đã sửa tay 150 -> phần việc giảm không đổi gói', (await so(g2)) === 150000000, await so(g2));

  // 2. TĐ1 đã duyệt -> đợt điều chỉnh TĐ2
  await A.J(`/api/du-an/${pid}/td1`, 'POST', { viec: 'trinh' }); await A.J(`/api/du-an/${pid}/td1`, 'POST', { viec: 'duyet' });
  const d = await them(g, 'D', 70000000); // tổng 45 + 70 = 115 > 100
  chk('TĐ1 duyệt: vượt +15 -> đợt điều chỉnh TĐ2 tự tăng +15', (await dcTu(g)) === 15000000 && d.vuot?.ket === 'da_tang', [await dcTu(g), d]);
  await A.J(`/api/du-an/${pid}/du-tru`, 'POST', { loai: 'dc', nhom: 'thau_phu', goi_ref: g, so_tien: '10000000', vat: 0, noi_dung: '± Gói tay' }); // ± Gói nhập tay +10 -> gói 125
  r = await sua(d.id, 'D', 40000000); // tổng 85 < 125
  chk('TĐ1 duyệt: tổng 85 -> bỏ hết phần tự tăng, giữ ± Gói tay +10', (await dcTu(g)) === 0 && (await dcAll(g)) === 10000000 && r.vuot?.giam === 15000000, [await dcTu(g), await dcAll(g), r]);
  await sua(d.id, 'D', 75000000); // tổng 120 < 110? 45+75 = 120 > 110 -> tự tăng +10
  r = await sua(d.id, 'D', 70000000); // tổng 115 -> tự tăng còn +5
  chk('TĐ1 duyệt: tự tăng +10 rồi giảm 5 -> đợt tự tăng còn +5', (await dcTu(g)) === 5000000 && r.vuot?.giam === 5000000, [await dcTu(g), r]);
  const ls = (await A.J(`/api/phan-viec/lich-su?goi=${g}`)).j;
  chk('lịch sử gói có "Giảm gói"', ls.some((x) => x.hanh_dong === 'Giảm gói'), ls.map((x) => x.hanh_dong));
  // V10.01.12.26: ký HĐ từ phần việc – lịch sử ghi đổi đối tác / giá trị (TĐ1 dự kiến IPC, TĐ2 ký với TEST)
  const e = await them(g2, 'Bê tông', 30000000); await sua(e.id, 'Bê tông', 30000000);
  await A.J(`/api/phan-viec/${e.id}`, 'PUT', { ten: 'Bê tông', trang_thai: 'du_kien', doi_tac: 'IPC', gia_tri: '30000000' });
  const tp = await A.J(`/api/du-an/${pid}/thau-phu`, 'POST', { nhom: 'thau_phu', so_ma: 'HĐTP-3', doi_tac: 'TEST', goi_id: g2, pv_id: e.id, hd: { gia_tri: '20000000', vat: 0, ngay: '2026-03-01', td: 1 } });
  const lsE = (await A.J(`/api/phan-viec/lich-su?pv=${e.id}`)).j.find((x) => x.hanh_dong === 'Chốt / ký HĐ');
  chk('ký HĐ: lịch sử ghi "Dự kiến → Đã ký HĐ · IPC → TEST · 30.000.000 → 20.000.000 · HĐ HĐTP-3"', tp.s === 201 && lsE && /Dự kiến → Đã ký HĐ/.test(lsE.noi_dung) && /IPC → TEST/.test(lsE.noi_dung) && /30\.000\.000 → 20\.000\.000/.test(lsE.noi_dung) && /HĐTP-3/.test(lsE.noi_dung), [tp, lsE]);
  console.log(`KẾT QUẢ: ${ok} ĐẠT, ${loi} LỖI`);
})();
