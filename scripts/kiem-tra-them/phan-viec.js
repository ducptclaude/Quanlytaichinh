// V01.01.12.26 – Kiểm tra khu Gói & Thầu phụ (phần việc) + Thông báo
//  Chạy: BKS_PASS=<mk> [BKS_USER=admin] node scripts/kiem-tra-them/phan-viec.js [url]
//  Phần việc không đổi tổng chi phí; vượt gói -> tự tăng (QS: chờ duyệt, thay hồ sơ cũ; Quản trị: ghi ngay); TĐ1 đã duyệt -> đợt điều chỉnh TĐ2;
//  thông báo cho Quản trị / Lãnh đạo / BKS (QS không xem); quyền; lịch sử; xoá = ẩn.
const B = process.argv[2] || (process.env.BKS_URL || 'http://127.0.0.1:3002');
const mk = () => { let ck = ''; const H = () => ({ 'Content-Type': 'application/json', 'X-Requested-With': 'fetch', Origin: B, Cookie: ck });
  const J = async (u, m = 'GET', b) => { const r = await fetch(B + u, { method: m, headers: H(), body: b && JSON.stringify(b) }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j }; };
  const login = async (u, p) => { const r = await fetch(B + '/api/auth/login', { method: 'POST', headers: H(), body: JSON.stringify({ username: u, password: p }) }); ck = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '); return r.status; };
  return { J, login }; };
let ok = 0, fail = 0; const chk = (ten, dk, x = '') => { if (dk) ok++; else fail++; console.log((dk ? '  ĐẠT ' : '  LỖI ') + ten + (dk ? '' : ' → ' + JSON.stringify(x).slice(0, 400))); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const A = mk(), Q = mk(), L = mk(), K = mk(), T = mk(), MK = 'Pv@' + Date.now().toString().slice(-6) + 'x';
  chk('đăng nhập Quản trị', (await A.login(process.env.BKS_USER || 'admin', process.env.BKS_PASS)) === 200);
  const hau = Date.now().toString().slice(-5);
  for (const [u, role] of [['pvqs', 'qs'], ['pvld', 'lanh_dao'], ['pvbk', 'bks'], ['pvkt', 'ke_toan']]) await A.J('/api/users', 'POST', { username: u + hau, password: MK, password2: MK, full_name: u.toUpperCase(), role, active: true });
  chk('đăng nhập QS / Lãnh đạo / BKS / Kế toán', (await Q.login('pvqs' + hau, MK)) === 200 && (await L.login('pvld' + hau, MK)) === 200 && (await K.login('pvbk' + hau, MK)) === 200 && (await T.login('pvkt' + hau, MK)) === 200);
  const pid = (await A.J('/api/du-an', 'POST', { ma_du_an: 'PV-' + hau, ten_du_an: 'Thử phần việc', trang_thai: 'Đang thi công' })).j.id;
  const pid2 = (await A.J('/api/du-an', 'POST', { ma_du_an: 'PX-' + hau, ten_du_an: 'Dự án khác', trang_thai: 'Đang thi công' })).j.id;
  const g = (await A.J(`/api/du-an/${pid}/du-tru`, 'POST', { nhom: 'thau_phu', loai: 'ky', noi_dung: 'Nhôm kính', so_tien: '100000000', vat: 10 })).j.id;
  await A.J(`/api/du-an/${pid}/doanh-thu`, 'POST', { loai: 'hd', vat: 10, ma_loai: 'HĐ', so_ma: 'HD-PV', ngay: '2026-01-01', gia_tri: '1000000000' }); // để trình được TĐ1
  const gX = (await A.J(`/api/du-an/${pid2}/du-tru`, 'POST', { nhom: 'thau_phu', loai: 'ky', noi_dung: 'Gói dự án khác', so_tien: '10000000', vat: 10 })).j.id;
  chk('tạo gói Nhôm kính 100 tr', Boolean(g && gX));
  const goi = async () => (await A.J(`/api/du-an/${pid}/chi-phi`)).j.du_tru?.find?.((r) => r.id === g) || (await A.J(`/api/phan-viec?du_an=${pid}`)).j.goi.find((x) => x.id === g);
  const moc = async () => JSON.stringify((await A.J('/api/bao-cao')).j.du_an.find((x) => x.id === pid)?.moc?.cp);
  const pv = (b) => ({ du_an_id: pid, goi_id: g, ...b });

  // 1. Công tắc
  chk('V07.01.12.26: không cần bật – thiếu tên vẫn báo lỗi (400)', (await Q.J('/api/phan-viec', 'POST', pv({ ten: '', trang_thai: 'chua' }))).s === 400);
  chk('Kế toán không bật được (403)', (await T.J('/api/phan-viec/bat', 'PUT', { du_an_id: pid, bat: true })).s === 403);
  chk('QS bật khu cho dự án', (await Q.J('/api/phan-viec/bat', 'PUT', { du_an_id: pid, bat: true })).j.bat === true);
  const m0 = await moc();
  // 2. Thêm phần việc (TĐ1, chưa vượt)
  const a1 = await Q.J('/api/phan-viec', 'POST', pv({ ten: 'Mặt dựng kính', trang_thai: 'du_kien', doi_tac: 'AAW', gia_tri: '50.000.000' }));
  const a2 = await Q.J('/api/phan-viec', 'POST', pv({ ten: 'Cửa đi, cửa sổ', trang_thai: 'du_kien', doi_tac: 'ABC', gia_tri: '25000000' }));
  const a3 = await Q.J('/api/phan-viec', 'POST', pv({ ten: 'Phụ kiện', trang_thai: 'du_kien', doi_tac: 'Minh Long', gia_tri: '' }));
  chk('thêm 3 phần việc (dự kiến; 1 dòng chưa có giá), chưa vượt', a1.s === 201 && a2.s === 201 && a3.s === 201 && !a1.j.vuot && !a2.j.vuot, [a1, a2, a3]);
  chk('phần việc KHÔNG đổi tổng chi phí của dự án', (await moc()) === m0);
  // 3. Kiểm tra dữ liệu + quyền
  chk('Dự kiến thiếu tên thầu phụ -> 400', (await Q.J('/api/phan-viec', 'POST', pv({ ten: 'Y', trang_thai: 'du_kien', doi_tac: '' }))).s === 400);
  chk('giá trị sai -> 400', (await Q.J('/api/phan-viec', 'POST', pv({ ten: 'Y', trang_thai: 'chua', gia_tri: 'abc' }))).s === 400);
  chk('gói của dự án khác -> 400', (await Q.J('/api/phan-viec', 'POST', { du_an_id: pid, goi_id: gX, ten: 'Y', trang_thai: 'chua' })).s === 400);
  chk('Kế toán không thêm được (403)', (await T.J('/api/phan-viec', 'POST', pv({ ten: 'Y', trang_thai: 'chua' }))).s === 403);
  chk('BKS xem được, không thêm được', (await K.J(`/api/phan-viec?du_an=${pid}`)).s === 200 && (await K.J('/api/phan-viec', 'POST', pv({ ten: 'Y', trang_thai: 'chua' }))).s === 403);
  const d0 = (await K.J(`/api/phan-viec?du_an=${pid}`)).j;
  chk('dữ liệu trang: bật, 1 gói, 3 phần việc', d0.bat && d0.goi.filter((x) => x.nhom === 'thau_phu').length === 1 && d0.pv.length === 3, d0);
  // 4. Vượt gói – QS -> chờ duyệt + thông báo
  const v1 = await Q.J('/api/phan-viec', 'POST', pv({ ten: 'Khung nhôm', trang_thai: 'chua', gia_tri: '30tr' }));
  chk('"30tr" đọc được? (không -> dùng số)', v1.s === 201 || v1.s === 400);
  const v1b = v1.s === 201 ? v1 : await Q.J('/api/phan-viec', 'POST', pv({ ten: 'Khung nhôm', trang_thai: 'chua', gia_tri: '30000000' }));
  chk('QS: tổng 105 tr > gói 100 tr -> tự tăng chờ duyệt +5 tr', v1b.j.vuot?.ket === 'cho_duyet' && v1b.j.vuot.vuot === 5000000 && v1b.j.vuot.td === 'TĐ1', v1b.j);
  chk('chưa duyệt -> gói vẫn 100 tr, tổng chi phí chưa đổi', (await goi()).so_tien === 100000000 && (await moc()) === m0, await goi());
  const cho1 = (await A.J(`/api/duyet?tt=cho&du_an=${pid}`)).j.rows.filter((x) => /^\[Tự tăng gói/.test(x.noi_dung));
  chk('có 1 hồ sơ chờ duyệt "Tự tăng gói" (số mới 105 tr)', cho1.length === 1 && cho1[0].so_tien === 105000000, cho1);
  const tbK = (await K.J('/api/thong-bao')).j;
  chk('BKS thấy cảnh báo vượt gói + khoản chờ duyệt', tbK.canh_bao.some((x) => /vượt dự trù \+5\.000\.000/.test(x.tieu_de) && !x.da_doc) && tbK.cho_duyet.some((x) => x.id === cho1[0].id) && tbK.la_duyet === false, tbK);
  chk('Lãnh đạo: số thông báo ≥ 2', (await L.J('/api/thong-bao/dem')).j.n >= 2);
  chk('QS không xem Thông báo (403)', (await Q.J('/api/thong-bao')).s === 403 && (await T.J('/api/thong-bao/dem')).s === 403);
  // 5. QS sửa tiếp -> hồ sơ cũ huỷ, còn 1 hồ sơ với số mới
  const id4 = v1b.j.id;
  const s1 = await Q.J(`/api/phan-viec/${id4}`, 'PUT', { ten: 'Khung nhôm', trang_thai: 'chua', gia_tri: '35000000' });
  const cho2 = (await A.J(`/api/duyet?tt=cho&du_an=${pid}`)).j.rows.filter((x) => /^\[Tự tăng gói/.test(x.noi_dung));
  chk('sửa 30 → 35 tr: còn đúng 1 hồ sơ chờ, số 110 tr; hồ sơ cũ đã huỷ', s1.j.vuot?.vuot === 10000000 && cho2.length === 1 && cho2[0].so_tien === 110000000 && cho2[0].id !== cho1[0].id, { s1: s1.j, cho2 });
  // 6. Lãnh đạo duyệt -> gói 110 tr, tổng chi phí TĐ1 +10 tr
  const dy = await L.J('/api/duyet/xu-ly', 'POST', { ids: [cho2[0].id], hanh_dong: 'duyet' });
  chk('Lãnh đạo duyệt -> gói TĐ1 = 110 tr', dy.j.so === 1 && (await goi()).so_tien === 110000000, { dy: dy.j, g: await goi() });
  chk('tổng chi phí đã đổi sau khi duyệt', (await moc()) !== m0);
  // 7. Quản trị thêm phần việc vượt -> tăng ngay
  const v2 = await A.J('/api/phan-viec', 'POST', pv({ ten: 'Lam chắn nắng', trang_thai: 'du_kien', doi_tac: 'XYZ', gia_tri: '10000000' }));
  chk('Quản trị: vượt +10 tr -> tăng ngay, gói 120 tr', v2.j.vuot?.ket === 'da_tang' && (await goi()).so_tien === 120000000, { v: v2.j, g: await goi() });
  // 8. TĐ1 trình + duyệt -> vượt tiếp = đợt điều chỉnh TĐ2
  const tr = await Q.J(`/api/du-an/${pid}/td1`, 'POST', { viec: 'trinh' }); const du = await L.J(`/api/du-an/${pid}/td1`, 'POST', { viec: 'duyet' });
  chk('TĐ1 trình + duyệt', tr.s === 200 && du.s === 200, { tr, du });
  const v3 = await Q.J('/api/phan-viec', 'POST', pv({ ten: 'Silicon', trang_thai: 'du_kien', doi_tac: 'Minh Long', gia_tri: '5000000' }));
  chk('TĐ1 đã khoá: vượt +5 tr -> yêu cầu đợt điều chỉnh TĐ2 (chờ duyệt)', v3.s === 201 && v3.j.vuot?.ket === 'cho_duyet' && v3.j.vuot.td === 'TĐ2' && v3.j.vuot.vuot === 5000000, v3.j);
  const cho3 = (await A.J(`/api/duyet?tt=cho&du_an=${pid}`)).j.rows.filter((x) => /^\[Tự tăng gói/.test(x.noi_dung));
  await L.J('/api/duyet/xu-ly', 'POST', { ids: cho3.map((x) => x.id), hanh_dong: 'duyet' });
  const dcs = (await A.J(`/api/du-an/${pid}/chi-phi`)).j.du_tru.filter((r) => r.loai === 'dc' && r.goi_ref === g);
  chk('duyệt -> có đợt điều chỉnh TĐ2 +5 tr gắn gói; gói TĐ1 giữ 120 tr', dcs.length === 1 && dcs[0].so_tien === 5000000 && (await goi()).so_tien === 120000000, dcs);
  const d1 = (await Q.J(`/api/phan-viec?du_an=${pid}`)).j.goi.find((x) => x.id === g);
  chk('trang: gói hiện hành = 125 tr (TĐ1 120 + đ/c 5)', d1.hien_tai === 125000000 && d1.dc === 5000000, d1);
  // 9. Ký HĐ: HĐ khác nhóm bị chặn
  const hdVt = (await A.J(`/api/du-an/${pid}/thau-phu`, 'POST', { so_ma: 'VT-' + hau, doi_tac: 'NCC thép', nhom: 'vat_tu', hd: { gia_tri: '20000000', ngay: '2026-11-01' } })).j?.id;
  if (hdVt) chk('nối HĐ đầu vào khác nhóm -> 400', (await Q.J(`/api/phan-viec/${a1.j.id}`, 'PUT', { ten: 'Mặt dựng kính', trang_thai: 'da_ky', doi_tac: 'AAW', gia_tri: '50000000', hd_id: hdVt })).s === 400);
  const ky = await Q.J(`/api/phan-viec/${a1.j.id}`, 'PUT', { ten: 'Mặt dựng kính', trang_thai: 'da_ky', doi_tac: 'AAW', gia_tri: '50000000' });
  chk('chốt AAW -> Đã ký HĐ (không vượt)', ky.s === 200 && !ky.j.vuot, ky.j);
  // 10. Lịch sử + xoá
  const ls = (await K.J(`/api/phan-viec/lich-su?pv=${a1.j.id}`)).j;
  chk('lịch sử phần việc: Thêm → Chốt / ký HĐ', ls.length === 2 && ls[0].hanh_dong === 'Thêm' && ls[1].hanh_dong === 'Chốt / ký HĐ', ls);
  chk('lịch sử gói có dòng "Vượt gói"', (await K.J(`/api/phan-viec/lich-su?goi=${g}`)).j.some((x) => x.hanh_dong === 'Vượt gói'));
  chk('xoá phần việc', (await Q.J(`/api/phan-viec/${a3.j.id}`, 'DELETE')).s === 200);
  chk('đã xoá: không còn trong danh sách, lịch sử còn', !(await Q.J(`/api/phan-viec?du_an=${pid}`)).j.pv.some((x) => x.id === a3.j.id) && (await K.J(`/api/phan-viec/lich-su?pv=${a3.j.id}`)).j.some((x) => x.hanh_dong === 'Xoá'));
  // 11. Đã đọc theo từng người
  await K.J('/api/thong-bao/doc', 'POST', { tat_ca: true });
  chk('BKS đọc hết -> BKS 0 chưa đọc; Lãnh đạo vẫn còn', (await K.J('/api/thong-bao/dem')).j.chua_doc === 0 && (await L.J('/api/thong-bao/dem')).j.chua_doc > 0);
  // 12. Tắt khu: phần việc giữ nguyên
  await Q.J('/api/phan-viec/bat', 'PUT', { du_an_id: pid, bat: false });
  const tat = (await Q.J(`/api/phan-viec?du_an=${pid}`)).j;
  chk('tắt khu: bat=false, phần việc vẫn giữ', tat.bat === false && tat.pv.length === 5, tat.pv.length);
  await sleep(10);
  console.log(`\nKẾT QUẢ: ${ok} ĐẠT, ${fail} LỖI`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('Lỗi:', e.message); process.exit(1); });
