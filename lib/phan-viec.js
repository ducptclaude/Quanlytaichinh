// =====================================================================
// V01.01.12.26 – Khu "Gói & Thầu phụ" (mô-đun riêng, không đụng công thức cũ)
//  • Phần việc trong gói: dòng cố định TĐ1 → TĐ3; thầu phụ / nhà cung cấp có thể Chưa có · Dự kiến · Đã ký HĐ
//  • Lịch sử mọi thay đổi của phần việc (để đối chiếu về sau)
//  • Tổng phần việc vượt gói -> TỰ TĂNG GÓI theo đúng đường ghi số liệu sẵn có:
//      TĐ1 còn mở  : sửa số gói TĐ1 = tổng phần việc
//      TĐ1 đã khoá : thêm đợt điều chỉnh TĐ2 gắn gói = phần vượt
//    Người nhập không có quyền duyệt -> tạo hồ sơ CHỜ DUYỆT (như mọi thay đổi dự trù) ; Quản trị / Lãnh đạo -> ghi ngay.
//    Mọi lần vượt -> thông báo cho Quản trị, Lãnh đạo, Ban Kiểm soát (tab Thông báo, kèm chi phí đang chờ duyệt)
//  • Công tắc bật / tắt theo từng dự án (bảng pv_bat). Bảng riêng: phan_viec, phan_viec_ls, pv_bat, thong_bao, thong_bao_doc
// =====================================================================
const NHOM_PV = { thau_phu: 'Thầu phụ', vat_tu: 'Vật tư', may_moc: 'Máy móc thiết bị', nhan_cong: 'Nhân công' };
const DOI_TAC = { thau_phu: 'Thầu phụ', vat_tu: 'Nhà cung cấp', may_moc: 'Đơn vị cho thuê', nhan_cong: 'Tổ đội' };
const TT_PV = { chua: 'Chưa có', du_kien: 'Dự kiến', da_ky: 'Đã ký HĐ' };
const NHAN_TB = ['admin', 'lanh_dao', 'bks']; // người nhận thông báo
const LOAI_CHI_PHI = new Set(['chi_phi', 'du_tru', 'thau_phu', 'tp_hd_pl', 'tp_thanh_toan', 'dieu_chinh', 'ty_le', 'qt_tp']); // hồ sơ chờ duyệt thuộc chi phí
const MAX_TIEN = 1e15;

const str = (v, n) => String(v ?? '').replace(/[<>]/g, '').trim().slice(0, n);
const soNguyen = (v) => { if (v === null || v === undefined || String(v).trim() === '') return null; const n = Number(String(v).replace(/[.\s]/g, '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n) : NaN; };
const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

// ---------- Kho dữ liệu: PostgreSQL (ngăn bks) hoặc bộ nhớ tạm ----------
function taoKho(store) {
  if (store.kind === 'postgres') {
    const q = (t, p) => store.sql(t, p);
    const PV = `id, du_an_id, goi_id, nhom, ten, doi_tac, trang_thai, gia_tri::float8 AS gia_tri, hd_id, ghi_chu, thu_tu, an, created_at, updated_at`;
    return {
      async init() {
        await q(`
          CREATE TABLE IF NOT EXISTS phan_viec (
            id SERIAL PRIMARY KEY, du_an_id INTEGER NOT NULL REFERENCES du_an(id) ON DELETE CASCADE, goi_id INTEGER NOT NULL, nhom TEXT NOT NULL,
            ten TEXT NOT NULL DEFAULT '', doi_tac TEXT NOT NULL DEFAULT '', trang_thai TEXT NOT NULL DEFAULT 'chua', gia_tri NUMERIC, hd_id INTEGER,
            ghi_chu TEXT NOT NULL DEFAULT '', thu_tu INTEGER NOT NULL DEFAULT 0, an BOOLEAN NOT NULL DEFAULT false,
            created_by INTEGER, updated_by INTEGER, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
          CREATE INDEX IF NOT EXISTS phan_viec_da ON phan_viec(du_an_id);
          CREATE TABLE IF NOT EXISTS phan_viec_ls (
            id SERIAL PRIMARY KEY, pv_id INTEGER, du_an_id INTEGER NOT NULL, goi_id INTEGER, hanh_dong TEXT NOT NULL, noi_dung TEXT NOT NULL DEFAULT '',
            truoc JSONB, sau JSONB, nguoi_id INTEGER, nguoi TEXT NOT NULL DEFAULT '', luc TIMESTAMPTZ NOT NULL DEFAULT now());
          CREATE INDEX IF NOT EXISTS phan_viec_ls_pv ON phan_viec_ls(pv_id);
          CREATE TABLE IF NOT EXISTS pv_tu_tang (goi_id INTEGER PRIMARY KEY, goc NUMERIC NOT NULL, gan NUMERIC NOT NULL); -- V08.01.12.26: TĐ1 đang lập – số gói trước khi tự tăng (goc) và số hệ thống đã đặt (gan)
          CREATE TABLE IF NOT EXISTS pv_bat (du_an_id INTEGER PRIMARY KEY REFERENCES du_an(id) ON DELETE CASCADE, bat BOOLEAN NOT NULL DEFAULT false, nguoi TEXT NOT NULL DEFAULT '', luc TIMESTAMPTZ NOT NULL DEFAULT now());
          CREATE TABLE IF NOT EXISTS thong_bao (
            id SERIAL PRIMARY KEY, du_an_id INTEGER, du_an TEXT NOT NULL DEFAULT '', loai TEXT NOT NULL DEFAULT '', tieu_de TEXT NOT NULL, noi_dung TEXT NOT NULL DEFAULT '',
            khoa TEXT, duyet_id INTEGER, nguoi TEXT NOT NULL DEFAULT '', luc TIMESTAMPTZ NOT NULL DEFAULT now());
          CREATE INDEX IF NOT EXISTS thong_bao_khoa ON thong_bao(khoa);
          CREATE TABLE IF NOT EXISTS thong_bao_doc (tb_id INTEGER NOT NULL, user_id INTEGER NOT NULL, luc TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (tb_id, user_id));`);
      },
      async listPv(daId) { return q(`SELECT ${PV} FROM phan_viec WHERE du_an_id=$1 AND NOT an ORDER BY goi_id, thu_tu, id`, [daId]); },
      async getPv(id) { return (await q(`SELECT ${PV} FROM phan_viec WHERE id=$1`, [id]))[0] || null; },
      async addPv(d, uid) {
        return (await q(`INSERT INTO phan_viec(du_an_id, goi_id, nhom, ten, doi_tac, trang_thai, gia_tri, hd_id, ghi_chu, thu_tu, created_by, updated_by)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,(SELECT COALESCE(MAX(thu_tu),0)+1 FROM phan_viec WHERE goi_id=$2),$10,$10) RETURNING id`,
        [d.du_an_id, d.goi_id, d.nhom, d.ten, d.doi_tac, d.trang_thai, d.gia_tri, d.hd_id, d.ghi_chu, uid]))[0];
      },
      async updPv(id, d, uid) {
        await q(`UPDATE phan_viec SET ten=$1, doi_tac=$2, trang_thai=$3, gia_tri=$4, hd_id=$5, ghi_chu=$6, updated_by=$7, updated_at=now() WHERE id=$8`,
          [d.ten, d.doi_tac, d.trang_thai, d.gia_tri, d.hd_id, d.ghi_chu, uid, id]);
      },
      async anPv(id, uid) { await q('UPDATE phan_viec SET an=true, updated_by=$1, updated_at=now() WHERE id=$2', [uid, id]); },
      async addLs(e) {
        await q('INSERT INTO phan_viec_ls(pv_id, du_an_id, goi_id, hanh_dong, noi_dung, truoc, sau, nguoi_id, nguoi) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',
          [e.pv_id || null, e.du_an_id, e.goi_id || null, e.hanh_dong, e.noi_dung || '', e.truoc ? JSON.stringify(e.truoc) : null, e.sau ? JSON.stringify(e.sau) : null, e.nguoi_id || null, e.nguoi || '']);
      },
      async listLs(f) {
        return q(`SELECT id, pv_id, goi_id, hanh_dong, noi_dung, truoc, sau, nguoi, luc FROM phan_viec_ls WHERE ${f.pv_id ? 'pv_id=$1' : 'goi_id=$1'} ORDER BY luc, id LIMIT 500`, [f.pv_id || f.goi_id]);
      },
      async getTt(goiId) { const r = (await q('SELECT goc::float8 AS goc, gan::float8 AS gan FROM pv_tu_tang WHERE goi_id=$1', [goiId]))[0]; return r || null; },
      async setTt(goiId, goc, gan) { await q('INSERT INTO pv_tu_tang(goi_id, goc, gan) VALUES($1,$2,$3) ON CONFLICT (goi_id) DO UPDATE SET goc=$2, gan=$3', [goiId, goc, gan]); },
      async xoaTt(goiId) { await q('DELETE FROM pv_tu_tang WHERE goi_id=$1', [goiId]); },
      async getBat(daId) { return Boolean((await q('SELECT bat FROM pv_bat WHERE du_an_id=$1', [daId]))[0]?.bat); },
      async listBat() { return (await q('SELECT du_an_id FROM pv_bat WHERE bat')).map((r) => r.du_an_id); },
      async setBat(daId, bat, nguoi) {
        await q('INSERT INTO pv_bat(du_an_id, bat, nguoi, luc) VALUES($1,$2,$3,now()) ON CONFLICT (du_an_id) DO UPDATE SET bat=$2, nguoi=$3, luc=now()', [daId, bat, nguoi]);
      },
      async addTb(e) {
        return (await q('INSERT INTO thong_bao(du_an_id, du_an, loai, tieu_de, noi_dung, khoa, duyet_id, nguoi) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
          [e.du_an_id || null, e.du_an || '', e.loai || '', e.tieu_de, e.noi_dung || '', e.khoa || null, e.duyet_id || null, e.nguoi || '']))[0];
      },
      async coTb(khoa) { return (await q('SELECT 1 FROM thong_bao WHERE khoa=$1 LIMIT 1', [khoa])).length > 0; },
      async listTb(uid, lim = 100) {
        return q(`SELECT t.id, t.du_an_id, t.du_an, t.loai, t.tieu_de, t.noi_dung, t.duyet_id, t.nguoi, t.luc, (d.user_id IS NOT NULL) AS da_doc
          FROM thong_bao t LEFT JOIN thong_bao_doc d ON d.tb_id=t.id AND d.user_id=$1 ORDER BY t.id DESC LIMIT $2`, [uid, lim]);
      },
      async demTb(uid) { return (await q('SELECT count(*)::int AS n FROM thong_bao t WHERE NOT EXISTS (SELECT 1 FROM thong_bao_doc d WHERE d.tb_id=t.id AND d.user_id=$1)', [uid]))[0].n; },
      async docTb(uid, ids) {
        if (ids === 'all') await q('INSERT INTO thong_bao_doc(tb_id, user_id) SELECT id, $1 FROM thong_bao ON CONFLICT DO NOTHING', [uid]);
        else for (const id of ids) await q('INSERT INTO thong_bao_doc(tb_id, user_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [id, uid]);
      },
    };
  }
  // Bộ nhớ tạm (chạy thử, không có DATABASE_URL)
  const M = { pv: [], ls: [], bat: new Map(), tb: [], doc: new Set(), s: 0, sl: 0, st: 0, tt: new Map() };
  const now = () => new Date().toISOString();
  return {
    async init() {},
    async getTt(goiId) { return M.tt.get(goiId) || null; },
    async setTt(goiId, goc, gan) { M.tt.set(goiId, { goc, gan }); },
    async xoaTt(goiId) { M.tt.delete(goiId); },
    async listPv(daId) { return M.pv.filter((x) => x.du_an_id === daId && !x.an).sort((a, b) => a.goi_id - b.goi_id || a.thu_tu - b.thu_tu || a.id - b.id).map((x) => ({ ...x })); },
    async getPv(id) { const x = M.pv.find((y) => y.id === id); return x ? { ...x } : null; },
    async addPv(d, uid) { const x = { ...d, id: ++M.s, thu_tu: M.pv.filter((y) => y.goi_id === d.goi_id).length + 1, an: false, created_by: uid, updated_by: uid, created_at: now(), updated_at: now() }; M.pv.push(x); return { id: x.id }; },
    async updPv(id, d, uid) { const x = M.pv.find((y) => y.id === id); if (x) Object.assign(x, { ten: d.ten, doi_tac: d.doi_tac, trang_thai: d.trang_thai, gia_tri: d.gia_tri, hd_id: d.hd_id, ghi_chu: d.ghi_chu, updated_by: uid, updated_at: now() }); },
    async anPv(id, uid) { const x = M.pv.find((y) => y.id === id); if (x) Object.assign(x, { an: true, updated_by: uid, updated_at: now() }); },
    async addLs(e) { M.ls.push({ id: ++M.sl, ...e, luc: now() }); },
    async listLs(f) { return M.ls.filter((x) => (f.pv_id ? x.pv_id === f.pv_id : x.goi_id === f.goi_id)).map((x) => ({ ...x })); },
    async getBat(daId) { return Boolean(M.bat.get(daId)); },
    async listBat() { return [...M.bat].filter(([, v]) => v).map(([k]) => k); },
    async setBat(daId, bat) { M.bat.set(daId, Boolean(bat)); },
    async addTb(e) { const x = { id: ++M.st, ...e, luc: now() }; M.tb.push(x); return { id: x.id }; },
    async coTb(khoa) { return M.tb.some((x) => x.khoa === khoa); },
    async listTb(uid, lim = 100) { return M.tb.slice().reverse().slice(0, lim).map(({ khoa, ...x }) => ({ ...x, da_doc: M.doc.has(x.id + ':' + uid) })); },
    async demTb(uid) { return M.tb.filter((x) => !M.doc.has(x.id + ':' + uid)).length; },
    async docTb(uid, ids) { for (const id of ids === 'all' ? M.tb.map((x) => x.id) : ids) M.doc.add(id + ':' + uid); },
  };
}

module.exports = function mount(api, c) {
  const { store, auth, QUYEN, wrap, bad, parseId, audit, laDuyet, goiNoiBo, dyBao, daKhoaSo } = c;
  const kho = taoKho(store);
  const tien = (n) => new Intl.NumberFormat('vi-VN').format(Math.round(Number(n) || 0));
  const XEM = [...new Set([...QUYEN.hd, ...QUYEN.duyet, 'bks'])];
  const canXem = auth.requireRole(...XEM), canSua = auth.requireRole(...QUYEN.hd), canTb = auth.requireRole(...NHAN_TB);
  const ten = (req) => req.user.full_name || req.user.username;

  // Gói của 4 nhóm (dòng dự trù TĐ1, không phải dòng bảng DT-CP / CP khác) + giá trị hiện hành
  async function goiCua(daId) {
    const ds = await store.listDuTru(daId);
    return ds.filter((r) => r.loai === 'ky' && NHOM_PV[r.nhom] && !r.dtcp && !r.la_cp).map((g) => {
      const dc = ds.filter((r) => r.loai === 'dc' && r.goi_ref === g.id).reduce((a, r) => a + (Number(r.so_tien) || 0), 0);
      return { id: g.id, nhom: g.nhom, ten: g.noi_dung || '(gói chưa đặt tên)', td1: Number(g.so_tien) || 0, dc, hien_tai: (Number(g.so_tien) || 0) + dc, vat: Number(g.vat) || 0, tinh_trang: g.tinh_trang || '', td_ps: g.td_ps || null, ngay: g.ngay, noi_dung: g.noi_dung };
    });
  }
  async function hdCua(daId) {
    const t = await store.listTp(daId);
    return t.contracts.filter((x) => NHOM_PV[x.nhom || 'thau_phu']).map((x) => ({ id: x.id, nhom: x.nhom || 'thau_phu', so_ma: x.so_ma, doi_tac: x.doi_tac, goi_id: x.goi_id || null,
      // V20.01.12.26: gia_tri = giá trị ký (dòng phát sinh trước TĐ3) · gia_tri2 = TĐ2 sau điều chỉnh (dòng phát sinh đến TĐ2), trước VAT
      gia_tri: t.lines.filter((l) => l.tp_id === x.id && (Number(l.td_ps) || 1) < 3).reduce((a, l) => a + (Number(l.gia_tri_ky ?? l.gia_tri) || 0), 0),
      gia_tri2: t.lines.filter((l) => l.tp_id === x.id && (Number(l.td_ps) || 1) <= 2).reduce((a, l) => a + (Number(l.gia_tri) || 0), 0) }));
  }
  // V06.01.12.26: phần việc "Đã ký HĐ" có nối HĐ -> giá trị lấy theo HĐ (HĐ + PL), không nhập lại
  //  td2 = true (TĐ1 đã trình / duyệt -> so với gói hiện hành TĐ2): lấy giá trị HĐ TĐ2 (sau điều chỉnh)
  const theoHd = (pv, hds, td2 = false) => pv.map((x) => { const h = x.trang_thai === 'da_ky' && x.hd_id ? hds.find((y) => y.id === x.hd_id) : null; return h ? { ...x, gia_tri: td2 ? h.gia_tri2 : h.gia_tri, theo_hd: true } : x; });
  async function pvCua(daId, td2 = false) { const [pv, hd] = await Promise.all([kho.listPv(daId), hdCua(daId)]); return theoHd(pv, hd, td2); }
  // Kiểm tra dữ liệu 1 phần việc
  async function kiemPv(b, daId, cu) {
    const errors = [];
    const goiId = cu ? cu.goi_id : parseId(b.goi_id);
    const g = goiId && (await store.getDuTru(goiId));
    if (!g || g.du_an_id !== daId || g.loai !== 'ky' || !NHOM_PV[g.nhom] || g.dtcp) errors.push('Chưa chọn gói (gói thuộc Thầu phụ / Vật tư / Máy móc / Nhân công của dự án)');
    const d = { du_an_id: daId, goi_id: goiId, nhom: g?.nhom || '', ten: str(b.ten, 200), doi_tac: str(b.doi_tac, 200), trang_thai: TT_PV[b.trang_thai] ? b.trang_thai : 'chua',
      gia_tri: soNguyen(b.gia_tri), hd_id: b.hd_id ? parseId(b.hd_id) : null, ghi_chu: str(b.ghi_chu, 500) };
    if (!d.ten) errors.push('Nhập tên phần việc');
    if (Number.isNaN(d.gia_tri) || (d.gia_tri !== null && (d.gia_tri < 0 || d.gia_tri > MAX_TIEN))) errors.push('Giá trị không hợp lệ (số ≥ 0, đồng, trước VAT)');
    if (d.trang_thai === 'chua') { d.doi_tac = ''; d.hd_id = null; }
    else if (!d.doi_tac) errors.push(`Nhập tên ${(DOI_TAC[d.nhom] || 'thầu phụ').toLowerCase()} (trạng thái ${TT_PV[d.trang_thai]})`);
    if (d.trang_thai !== 'da_ky') d.hd_id = null;
    if (d.hd_id) { const h = (await hdCua(daId)).find((x) => x.id === d.hd_id); if (!h) errors.push('HĐ đầu vào không thuộc dự án'); else if (h.nhom !== d.nhom) errors.push('HĐ đầu vào khác nhóm với gói'); else d.gia_tri = h.gia_tri; }
    return { d, errors, g };
  }
  const moTa = (x) => `${x.ten} · ${TT_PV[x.trang_thai]}${x.doi_tac ? ' · ' + x.doi_tac : ''} · ${x.gia_tri === null || x.gia_tri === undefined ? 'chưa có giá' : tien(x.gia_tri)}`;

  // Tổng phần việc vượt gói -> tự tăng gói (đúng đường ghi + duyệt sẵn có) + thông báo
  async function kiemVuot(req, goiId) {
    const g = await store.getDuTru(goiId); if (!g) return null;
    if (g.tinh_trang === 'dong') return null; // V11.01.12.26: gói đã đóng – chỉ tính HĐ đã ký + mua lẻ, không cảnh báo vượt / không tự tăng giảm
    const p = await store.getProject(g.du_an_id); if (!p) return null;
    const td1Khoa = ['trinh', 'duyet'].includes(p.td1_tt);
    const tong = (await pvCua(g.du_an_id, td1Khoa)).filter((x) => x.goi_id === goiId && x.gia_tri !== null && x.gia_tri !== undefined).reduce((a, x) => a + Number(x.gia_tri), 0);
    const dc = (await store.listDuTru(g.du_an_id)).filter((r) => r.loai === 'dc' && r.goi_ref === goiId).reduce((a, r) => a + (Number(r.so_tien) || 0), 0);
    const G = (Number(g.so_tien) || 0) + (td1Khoa ? dc : 0);
    if (tong <= G) return kiemGiam(req, g, p, tong, td1Khoa, G);
    const vuot = tong - G, tenGoi = g.noi_dung || `gói #${g.id}`, TD = td1Khoa ? 'TĐ2' : 'TĐ1';
    let ket = '', thong_diep = '', duyet_id = null;
    const chan = g.tinh_trang === 'dong' ? 'gói đã đóng' : td1Khoa && ['trinh', 'duyet'].includes(p.td2_tt) ? `TĐ2 ${p.td2_tt === 'duyet' ? 'đã duyệt' : 'đang chờ duyệt'} – đang khoá`
      : (await daKhoaSo(p.id)) ? 'dự án đang khoá số' : '';
    const y = !td1Khoa ? { method: 'PUT', path: `/du-tru/${g.id}`, body: { so_tien: tong, ngay: g.ngay, noi_dung: g.noi_dung, vat: g.vat } }
      : { method: 'POST', path: `/du-an/${p.id}/du-tru`, body: { loai: 'dc', nhom: g.nhom, goi_ref: g.id, so_tien: vuot, vat: g.vat, ngay: homNay(), noi_dung: `Tự tăng gói "${tenGoi}": phần việc vượt gói` } };
    const nd = `[Tự tăng gói #${g.id}] Gói "${tenGoi}" (${NHOM_PV[g.nhom]}): tổng phần việc ${tien(tong)} > gói ${TD} ${tien(G)} → tăng +${tien(vuot)}${td1Khoa ? ' (đợt điều chỉnh TĐ2)' : ' (số gói TĐ1)'}`;
    if (chan) { ket = 'khong_tang'; thong_diep = `Chưa tự tăng được: ${chan}. Cần mở khoá / điều chỉnh gói.`; }
    else if (laDuyet(req)) {
      const r = await goiNoiBo(y, req.user.id).catch((e) => ({ ok: false, loi: e.message }));
      if (r.ok) { ket = 'da_tang'; thong_diep = `Đã tự tăng gói +${tien(vuot)} (${TD}).`;
        if (!td1Khoa) { const cur = Number(g.so_tien) || 0, rec = await kho.getTt(g.id); await kho.setTt(g.id, rec && Number(rec.gan) === cur ? Number(rec.goc) : cur, tong); } } // nhớ số gói gốc để tự giảm về sau (chỉ khi đã ghi) else { ket = 'loi'; thong_diep = `Chưa tự tăng được: ${r.loi}`; }
    } else {
      // hồ sơ tự tăng cũ của cùng gói còn chờ -> thay bằng hồ sơ mới (số mới nhất)
      const cho = (await store.listDuyet({ tt: 'cho', du_an_id: p.id, limit: 500, offset: 0 })).rows.filter((x) => String(x.noi_dung || '').startsWith(`[Tự tăng gói #${g.id}]`));
      for (const x of cho) await store.capNhatDuyet(x.id, { trang_thai: 'huy', nguoi_duyet_id: req.user.id, nguoi_duyet: ten(req), ly_do: 'Thay bằng yêu cầu tự tăng mới (phần việc đổi)' });
      const hs = await store.addDuyet({ hanh_dong: td1Khoa ? 'Thêm' : 'Sửa', doi_tuong: 'Dự trù chi phí', loai: 'du_tru', ban_ghi_id: td1Khoa ? null : g.id, du_an: p.ma_du_an, du_an_id: p.id,
        noi_dung: nd.slice(0, 1000), so_tien: td1Khoa ? vuot : tong, nguoi_nhap_id: req.user.id, nguoi_nhap: req.user.username, ho_ten_nhap: req.user.full_name || '', yeu_cau: y });
      duyet_id = hs.id; dyBao({ loai: 'gui', uid: req.user.id, du_an_id: p.id });
      if (!td1Khoa) { const cur = Number(g.so_tien) || 0, rec = await kho.getTt(g.id); await kho.setTt(g.id, rec && Number(rec.gan) === cur ? Number(rec.goc) : cur, tong); } // chờ duyệt: nhớ trước, duyệt xong mới khớp
      ket = 'cho_duyet'; thong_diep = `Đã tạo yêu cầu tăng gói +${tien(vuot)} (${TD}) – chờ Quản trị / Lãnh đạo duyệt.`;
    }
    const khoa = `vuot:${g.id}:${tong}:${G}:${ket}`;
    if (!(await kho.coTb(khoa))) {
      await kho.addTb({ du_an_id: p.id, du_an: p.ma_du_an, loai: 'vuot_goi', khoa, duyet_id, nguoi: ten(req),
        tieu_de: `${p.ma_du_an} · Gói "${tenGoi}" vượt dự trù +${tien(vuot)}`,
        noi_dung: `${NHOM_PV[g.nhom]} · Tổng phần việc ${tien(tong)} > gói ${TD} ${tien(G)}. ${thong_diep}` });
    }
    await kho.addLs({ pv_id: null, du_an_id: p.id, goi_id: g.id, hanh_dong: 'Vượt gói', noi_dung: `Tổng phần việc ${tien(tong)} > gói ${TD} ${tien(G)} (+${tien(vuot)}). ${thong_diep}`, nguoi_id: req.user.id, nguoi: ten(req) });
    audit.log(req, 'Cảnh báo', 'Gói & Thầu phụ', `${nd} | ${thong_diep}`.slice(0, 1000), { du_an: p.ma_du_an });
    return { vuot, tong, goi: G, td: TD, ket, thong_diep };
  }

  // V08.01.12.26: tổng phần việc giảm -> phần gói đã TỰ TĂNG giảm theo (không thấp hơn số gói gốc / phần nhập tay; ± Gói nhập tay giữ nguyên)
  //  TĐ1 đang lập: gói TĐ1 về MAX(số gốc trước khi tự tăng, tổng phần việc) – chỉ khi số gói chưa bị sửa tay sau lần tự tăng
  //  TĐ1 đã trình / duyệt: bớt / xoá các đợt điều chỉnh TĐ2 "Tự tăng gói" (mới nhất trước)
  async function kiemGiam(req, g, p, tong, td1Khoa, G) {
    const tenGoi = g.noi_dung || `gói #${g.id}`, TD = td1Khoa ? 'TĐ2' : 'TĐ1';
    // hồ sơ tự tăng còn chờ của gói: phần việc đã giảm, không cần tăng nữa
    const cho = (await store.listDuyet({ tt: 'cho', du_an_id: p.id, limit: 500, offset: 0 })).rows.filter((x) => String(x.noi_dung || '').startsWith(`[Tự tăng gói #${g.id}]`));
    for (const x of cho) await store.capNhatDuyet(x.id, { trang_thai: 'huy', nguoi_duyet_id: req.user.id, nguoi_duyet: ten(req), ly_do: 'Phần việc đã giảm – không cần tự tăng' });
    // V09.01.12.26: không giảm được thì trả lý do – CHỈ khi gói có phần đã tự tăng (gói bình thường: im lặng)
    const giu = (ly_do) => ({ giam: 0, giu: true, tong, goi: G, td: TD, thong_diep: `Gói ${TD} giữ ${tien(G)} (phần việc ${tien(tong)}): ${ly_do}` });
    const ys = []; let giam = 0, tu = [], rec = null;
    if (!td1Khoa) { rec = await kho.getTt(g.id); if (!rec) return null; }
    else { tu = (await store.listDuTru(g.du_an_id)).filter((r) => r.loai === 'dc' && r.goi_ref === g.id && String(r.noi_dung || '').startsWith('Tự tăng gói "')).sort((a, b) => b.id - a.id); if (!tu.reduce((a, r) => a + (Number(r.so_tien) || 0), 0)) return null; }
    if (g.tinh_trang === 'dong') return giu('gói đã đóng.');
    if (td1Khoa && ['trinh', 'duyet'].includes(p.td2_tt)) return giu(`TĐ2 ${p.td2_tt === 'duyet' ? 'đã duyệt' : 'đang chờ duyệt'} – đang khoá.`);
    if (await daKhoaSo(p.id)) return giu('dự án đang khoá số (bấm 🔓 Mở khoá dự án rồi lưu lại phần việc).');
    if (!td1Khoa) {
      const cur = Number(g.so_tien) || 0;
      if (Number(rec.gan) !== cur) {
        if (Number(rec.goc) === cur) { await kho.xoaTt(g.id); return null; } // yêu cầu tự tăng chưa được duyệt / đã huỷ -> gói vẫn số gốc, không có gì để giảm
        return giu('số gói đã được sửa tay sau lần tự tăng – giữ số nhập tay.');
      }
      const dich = Math.max(Number(rec.goc), tong); if (dich >= cur) return null;
      giam = cur - dich;
      ys.push({ y: { method: 'PUT', path: `/du-tru/${g.id}`, body: { so_tien: dich, ngay: g.ngay, noi_dung: g.noi_dung, vat: g.vat } }, hanh: 'Sửa', id: g.id, so: dich });
      if (dich === Number(rec.goc)) await kho.xoaTt(g.id); else await kho.setTt(g.id, Number(rec.goc), dich);
    } else {
      const A = tu.reduce((a, r) => a + (Number(r.so_tien) || 0), 0);
      const dich = Math.max(0, tong - (G - A)); if (dich >= A) return null;
      giam = A - dich; let bot = giam;
      for (const r of tu) {
        if (bot <= 0) break; const v = Number(r.so_tien) || 0;
        if (v <= bot) { ys.push({ y: { method: 'DELETE', path: `/du-tru/${r.id}` }, hanh: 'Xóa', id: r.id, so: v }); bot -= v; }
        else { ys.push({ y: { method: 'PUT', path: `/du-tru/${r.id}`, body: { so_tien: v - bot, ngay: r.ngay, noi_dung: r.noi_dung, vat: r.vat } }, hanh: 'Sửa', id: r.id, so: v - bot }); bot = 0; }
      }
    }
    const nd = `[Tự giảm gói #${g.id}] Gói "${tenGoi}" (${NHOM_PV[g.nhom]}): tổng phần việc ${tien(tong)} < gói ${TD} ${tien(G)} → bớt phần đã tự tăng −${tien(giam)}`;
    let thong_diep = '';
    if (laDuyet(req)) {
      let loi = '';
      for (const x of ys) { const r = await goiNoiBo(x.y, req.user.id).catch((e) => ({ ok: false, loi: e.message })); if (!r.ok) { loi = r.loi; break; } }
      thong_diep = loi ? `Chưa tự giảm được: ${loi}` : `Đã tự giảm gói −${tien(giam)} (${TD}).`;
    } else {
      for (const x of ys) await store.addDuyet({ hanh_dong: x.hanh, doi_tuong: 'Dự trù chi phí', loai: 'du_tru', ban_ghi_id: x.id, du_an: p.ma_du_an, du_an_id: p.id,
        noi_dung: nd.slice(0, 1000), so_tien: x.so, nguoi_nhap_id: req.user.id, nguoi_nhap: req.user.username, ho_ten_nhap: req.user.full_name || '', yeu_cau: x.y });
      dyBao({ loai: 'gui', uid: req.user.id, du_an_id: p.id });
      thong_diep = `Đã tạo yêu cầu giảm gói −${tien(giam)} (${TD}) – chờ Quản trị / Lãnh đạo duyệt.`;
    }
    await kho.addLs({ pv_id: null, du_an_id: p.id, goi_id: g.id, hanh_dong: 'Giảm gói', noi_dung: `Tổng phần việc ${tien(tong)} < gói ${TD} ${tien(G)} – bớt phần đã tự tăng −${tien(giam)}. ${thong_diep}`, nguoi_id: req.user.id, nguoi: ten(req) });
    audit.log(req, 'Sửa', 'Gói & Thầu phụ', `${nd} | ${thong_diep}`.slice(0, 1000), { du_an: p.ma_du_an });
    return { giam, tong, goi: G, td: TD, thong_diep };
  }

  // ---------------- API ----------------
  // Dữ liệu trang: công tắc, gói, phần việc, HĐ đầu vào của dự án
  api.get('/phan-viec', canXem, wrap(async (req, res) => {
    const daId = parseId(req.query.du_an);
    const p = daId && (await store.getProject(daId)); if (!p) return bad(res, 'Không tìm thấy dự án', 404);
    const [bat, goi, pv0, hd] = await Promise.all([kho.getBat(daId), goiCua(daId), kho.listPv(daId), hdCua(daId)]), pv = theoHd(pv0, hd, ['trinh', 'duyet'].includes(p.td1_tt));
    res.json({ bat, goi, pv, hd, td1_tt: p.td1_tt || '', td2_tt: p.td2_tt || '', nhom: NHOM_PV, doi_tac: DOI_TAC, trang_thai: TT_PV, sua: QUYEN.hd.includes(req.user.role) });
  }));
  api.get('/phan-viec/bat', canXem, wrap(async (_req, res) => res.json(await kho.listBat())));
  // Bật / tắt khu Gói & Thầu phụ cho 1 dự án
  api.put('/phan-viec/bat', canSua, wrap(async (req, res) => {
    const daId = parseId(req.body?.du_an_id); const p = daId && (await store.getProject(daId)); if (!p) return bad(res, 'Không tìm thấy dự án', 404);
    const bat = req.body?.bat === true;
    await kho.setBat(daId, bat, ten(req));
    audit.log(req, bat ? 'Bật' : 'Tắt', 'Gói & Thầu phụ', `${bat ? 'Bật' : 'Tắt'} khu Gói & Thầu phụ cho dự án`, { du_an: p.ma_du_an });
    res.json({ ok: true, bat });
  }));
  api.post('/phan-viec', canSua, wrap(async (req, res) => {
    const daId = parseId(req.body?.du_an_id); const p = daId && (await store.getProject(daId)); if (!p) return bad(res, 'Không tìm thấy dự án', 404);
    // V07.01.12.26: khu Gói & Thầu phụ gộp vào Chi phí – không còn công tắc bật / tắt theo dự án
    const { d, errors } = await kiemPv(req.body || {}, daId, null); if (errors.length) return bad(res, errors);
    const r = await kho.addPv(d, req.user.id);
    await kho.addLs({ pv_id: r.id, du_an_id: daId, goi_id: d.goi_id, hanh_dong: 'Thêm', noi_dung: moTa(d), sau: d, nguoi_id: req.user.id, nguoi: ten(req) });
    audit.log(req, 'Thêm', 'Gói & Thầu phụ', `Phần việc: ${moTa(d)}`, { du_an: p.ma_du_an });
    res.status(201).json({ id: r.id, vuot: await kiemVuot(req, d.goi_id) });
  }));
  api.put('/phan-viec/:id', canSua, wrap(async (req, res) => {
    const cu = await kho.getPv(parseId(req.params.id)); if (!cu || cu.an) return bad(res, 'Không tìm thấy phần việc', 404);
    const p = await store.getProject(cu.du_an_id);
    const { d, errors } = await kiemPv(req.body || {}, cu.du_an_id, cu); if (errors.length) return bad(res, errors);
    await kho.updPv(cu.id, d, req.user.id);
    const doi = [];
    if (cu.ten !== d.ten) doi.push(`tên: ${cu.ten} → ${d.ten}`);
    if (cu.trang_thai !== d.trang_thai) doi.push(`trạng thái: ${TT_PV[cu.trang_thai]} → ${TT_PV[d.trang_thai]}`);
    if ((cu.doi_tac || '') !== d.doi_tac) doi.push(`${DOI_TAC[cu.nhom].toLowerCase()}: ${cu.doi_tac || '—'} → ${d.doi_tac || '—'}`);
    if ((cu.gia_tri ?? null) !== d.gia_tri) doi.push(`giá trị: ${cu.gia_tri === null ? 'chưa có' : tien(cu.gia_tri)} → ${d.gia_tri === null ? 'chưa có' : tien(d.gia_tri)}`);
    if ((cu.hd_id || null) !== d.hd_id) doi.push('HĐ đầu vào nối: ' + (d.hd_id ? 'đổi' : 'bỏ'));
    if ((cu.ghi_chu || '') !== d.ghi_chu) doi.push('ghi chú');
    const hanh = cu.trang_thai !== 'da_ky' && d.trang_thai === 'da_ky' ? 'Chốt / ký HĐ' : 'Sửa';
    await kho.addLs({ pv_id: cu.id, du_an_id: cu.du_an_id, goi_id: cu.goi_id, hanh_dong: hanh, noi_dung: doi.join(' · ') || 'không đổi', truoc: cu, sau: d, nguoi_id: req.user.id, nguoi: ten(req) });
    audit.log(req, 'Sửa', 'Gói & Thầu phụ', `Phần việc ${cu.ten}: ${doi.join(' · ') || 'không đổi'}`.slice(0, 1000), { du_an: p?.ma_du_an || '' });
    res.json({ ok: true, vuot: await kiemVuot(req, cu.goi_id) });
  }));
  // Xoá = ẩn (giữ lịch sử)
  api.delete('/phan-viec/:id', canSua, wrap(async (req, res) => {
    const cu = await kho.getPv(parseId(req.params.id)); if (!cu || cu.an) return bad(res, 'Không tìm thấy phần việc', 404);
    const p = await store.getProject(cu.du_an_id);
    await kho.anPv(cu.id, req.user.id);
    await kho.addLs({ pv_id: cu.id, du_an_id: cu.du_an_id, goi_id: cu.goi_id, hanh_dong: 'Xoá', noi_dung: moTa(cu), truoc: cu, nguoi_id: req.user.id, nguoi: ten(req) });
    audit.log(req, 'Xóa', 'Gói & Thầu phụ', `Phần việc: ${moTa(cu)}`, { du_an: p?.ma_du_an || '' });
    res.json({ ok: true, vuot: await kiemVuot(req, cu.goi_id) });
  }));
  // Lịch sử 1 phần việc (?pv=) hoặc cả gói (?goi=)
  api.get('/phan-viec/lich-su', canXem, wrap(async (req, res) => {
    const pv = parseId(req.query.pv), goi = parseId(req.query.goi);
    if (!pv && !goi) return bad(res, 'Thiếu phần việc / gói');
    const daId = pv ? (await kho.getPv(pv))?.du_an_id : (await store.getDuTru(goi))?.du_an_id;
    if (!daId) return bad(res, 'Không tìm thấy', 404);
    res.json(await kho.listLs(pv ? { pv_id: pv } : { goi_id: goi }));
  }));

  // ---------------- THÔNG BÁO (Quản trị, Lãnh đạo, Ban Kiểm soát) ----------------
  async function choDuyetChiPhi() {
    const r = await store.listDuyet({ tt: 'cho', limit: 1000, offset: 0 });
    return r.rows.filter((x) => LOAI_CHI_PHI.has(x.loai) && (x.loai !== 'dieu_chinh' || /HĐ đầu vào/.test(x.noi_dung || '')))
      .map(({ yeu_cau, ...x }) => x);
  }
  api.get('/thong-bao/dem', canTb, wrap(async (req, res) => {
    const [n, cho] = await Promise.all([kho.demTb(req.user.id), choDuyetChiPhi()]);
    res.json({ chua_doc: n, cho_duyet: cho.length, n: n + cho.length });
  }));
  api.get('/thong-bao', canTb, wrap(async (req, res) => {
    const [tb, cho] = await Promise.all([kho.listTb(req.user.id, 200), choDuyetChiPhi()]);
    res.json({ canh_bao: tb, cho_duyet: cho.slice(0, 200), tong_cho: cho.length, la_duyet: laDuyet(req) });
  }));
  api.post('/thong-bao/doc', canTb, wrap(async (req, res) => {
    const ids = req.body?.tat_ca === true ? 'all' : [...new Set((Array.isArray(req.body?.ids) ? req.body.ids : []).map(Number).filter((x) => Number.isInteger(x) && x > 0))].slice(0, 500);
    await kho.docTb(req.user.id, ids);
    res.json({ ok: true });
  }));

  // V06.01.12.26: kiểm phần việc trước khi tạo HĐ cho gói (gọi từ POST /du-an/:id/thau-phu)
  async function kiemNoiHd(pvId, daId, goiId) {
    const x = await kho.getPv(pvId);
    if (!x || x.an || x.du_an_id !== daId) return 'Không tìm thấy phần việc của dự án';
    if (!goiId || x.goi_id !== goiId) return 'Phần việc không thuộc gói đã chọn';
    if (x.trang_thai === 'da_ky' && x.hd_id) return `Phần việc "${x.ten}" đã nối HĐ đầu vào khác`;
    return null;
  }
  // Sau khi tạo HĐ: phần việc -> Đã ký HĐ, đối tác + giá trị theo HĐ, ghi lịch sử
  async function noiHd(req, pvId, hdId) {
    const cu = await kho.getPv(pvId); if (!cu || cu.an) return;
    const h = (await hdCua(cu.du_an_id)).find((y) => y.id === hdId); if (!h) return;
    const d = { ten: cu.ten, doi_tac: h.doi_tac || cu.doi_tac || '', trang_thai: 'da_ky', gia_tri: h.gia_tri, hd_id: h.id, ghi_chu: cu.ghi_chu || '' };
    await kho.updPv(cu.id, d, req.user.id);
    // V10.01.12.26: lịch sử ghi rõ trước → sau (VD TĐ1 dự kiến IPC, TĐ2 ký HĐ với TEST)
    const doi = [`trạng thái: ${TT_PV[cu.trang_thai]} → ${TT_PV.da_ky}`];
    if ((cu.doi_tac || '') !== d.doi_tac) doi.push(`${(DOI_TAC[cu.nhom] || 'thầu phụ').toLowerCase()}: ${cu.doi_tac || '—'} → ${d.doi_tac || '—'}`);
    if ((cu.gia_tri ?? null) !== d.gia_tri) doi.push(`giá trị: ${cu.gia_tri === null || cu.gia_tri === undefined ? 'chưa có' : tien(cu.gia_tri)} → ${tien(d.gia_tri)}`);
    const nd = `${doi.join(' · ')} · HĐ ${h.so_ma} (tạo ở Chi phí › HĐ đầu vào)`;
    await kho.addLs({ pv_id: cu.id, du_an_id: cu.du_an_id, goi_id: cu.goi_id, hanh_dong: 'Chốt / ký HĐ', noi_dung: nd, truoc: cu, sau: { ...cu, ...d }, nguoi_id: req.user.id, nguoi: ten(req) });
    const p = await store.getProject(cu.du_an_id);
    audit.log(req, 'Sửa', 'Gói & Thầu phụ', `Phần việc ${cu.ten}: ${nd}`.slice(0, 1000), { du_an: p?.ma_du_an || '' });
    await kiemVuot(req, cu.goi_id);
  }
  return { init: () => kho.init(), kiemVuot, kiemNoiHd, noiHd };
};
module.exports.NHOM_PV = NHOM_PV;
