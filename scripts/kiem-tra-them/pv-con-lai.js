// V20.01.12.26 – "Còn lại chưa giao" của gói (hộp HĐ ›) khi HĐ có điều chỉnh TĐ2, VAT HĐ khác VAT gói, có mua lẻ gắn gói
//  Phần việc đã ký HĐ = giá trị HĐ sau VAT tại TĐ đang xem (VAT theo HĐ) · trừ thêm mua lẻ đã chi (dòng "Mua lẻ đã chi")
// Chạy: BKS_PASS=... node scripts/kiem-tra-them/pv-con-lai.js [url] [thư mục ảnh]
const { chromium } = require('playwright');
const B = process.argv[2] || (process.env.BKS_URL || 'http://127.0.0.1:3002'), SP = process.argv[3];
let ok = 0, loi = 0; const chk = (t, c, x = '') => { if (c) ok++; else { loi++; console.log('  LỖI:', t, JSON.stringify(x).slice(0, 400)); } };
(async () => {
  const br = await chromium.launch(); const p = await (await br.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(B + '/login'); await p.fill('[name=username]', 'admin'); await p.fill('[name=password]', process.env.BKS_PASS);
  await Promise.all([p.waitForURL(B + '/'), p.click('form button[type=submit]')]); await p.waitForTimeout(1500);
  const X = (u, m = 'GET', b) => p.evaluate(async ([u, m, b]) => { try { return { s: 200, j: await api(u, m === 'GET' ? {} : { method: m, body: JSON.stringify(b) }) }; } catch (e) { return { s: 400, j: e.message }; } }, [u, m, b]);
  const id = (await X('/api/du-an', 'POST', { ma_du_an: 'DA-CL' + Date.now().toString().slice(-4), ten_du_an: 'Thử còn lại chưa giao', trang_thai: 'Đang thi công' })).j.id;
  await X(`/api/du-an/${id}/doanh-thu`, 'POST', { loai: 'hd', vat: 0, ma_loai: 'HĐ', so_ma: 'C1', ngay: '2026-01-01', gia_tri: '900000000' });
  const g = (await X(`/api/du-an/${id}/du-tru`, 'POST', { nhom: 'vat_tu', nhom_con: 'chinh', loai: 'ky', so_tien: 200000000, vat: 10, noi_dung: 'Thép' })).j.id;
  const a = (await X('/api/phan-viec', 'POST', { du_an_id: id, goi_id: g, ten: 'Thép hình', trang_thai: 'du_kien', doi_tac: 'NCC A', gia_tri: '50000000' })).j.id;
  const b = (await X('/api/phan-viec', 'POST', { du_an_id: id, goi_id: g, ten: 'Thép tấm', trang_thai: 'du_kien', doi_tac: 'NCC B', gia_tri: '100000000' })).j.id;
  const tp = await X(`/api/du-an/${id}/thau-phu`, 'POST', { nhom: 'vat_tu', so_ma: 'HĐVT-1', doi_tac: 'NCC B', goi_id: g, pv_id: b, hd: { gia_tri: '100000000', vat: 8, ngay: '2026-02-01', td: 1 } });
  const cp = (await X(`/api/du-an/${id}/chi-phi`)).j, line = cp.thau_phu.find((c) => c.so_ma === 'HĐVT-1')?.lines?.[0];
  const dc = await X('/api/dieu-chinh', 'POST', { loai: 'tp', vb_id: line?.id, so_tien: '10000000', ngay: '2026-03-01', noi_dung: 'Tăng khối lượng' });
  const le = await X(`/api/du-an/${id}/chi-phi`, 'POST', { nhom: 'vat_tu', nhom_con: 'chinh', noi_dung: 'Mua lẻ thép', doi_tac: 'Cửa hàng', gia_tri: '20000000', vat: 10, ngay: '2026-03-05', goi_id: g });
  chk('dựng dữ liệu: gói 200 (VAT 10%), HĐ 100 VAT 8% + điều chỉnh +10, mua lẻ 20 (VAT 10%)', id && g && a && b && tp.s === 200 && dc.s === 200 && le.s === 200, [tp, dc, le]);
  const pv = (await X(`/api/phan-viec?du_an=${id}`)).j.pv.find((x) => x.id === b);
  chk('máy chủ: Thép tấm đã ký, nối HĐVT-1', pv.trang_thai === 'da_ky' && pv.theo_hd, pv);

  await p.evaluate((i) => { revProjectId = i; revAll = false; costAll = false; showTab('cost'); }, id); await p.waitForTimeout(2500);
  const mo = async (k) => { await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await p.click(`#tab-cost [data-tdpick="${k}"]`); await p.waitForTimeout(800);
    await p.click('.dtcp-table [data-dtcphd="vat_tu"][data-con="chinh"]'); await p.waitForTimeout(800); if (await p.$('#dtcp-hd-dlg[open]')) { await p.click('#dtcp-hd-dlg [data-hdb]'); await p.waitForTimeout(700); }
    await p.evaluate(() => { dvSet && dvSet('dong'); }).catch(() => {}); };
  const dong = () => p.evaluate(() => [...document.querySelectorAll('#tpn-dlg tr.tp-r-pv')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()));
  // TĐ2: G = MAX(gói 220, HĐ 118,8 + lẻ 22) = 220 · Thép tấm = 110 × 1,08 = 118,8 · Thép hình = 50 × 1,1 = 55 · mua lẻ 22 · còn lại = 220 − 118,8 − 55 − 22 = 24,2
  await mo(2); let t = await dong();
  const so = (r, v) => new RegExp('\\b' + v.replace('.', '[,.]') + '(\\b|\\.000)').test(r);
  const hdR = await p.evaluate(() => [...document.querySelectorAll('#tpn-dlg tr.tp-r-in')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()));
  chk('TĐ2: HĐVT-1 mang nhãn Thép tấm, giá trị 118,8 (sau điều chỉnh, VAT 8% của HĐ) – không lặp dòng phần việc', hdR.some((r) => /HĐVT-1/.test(r) && /Thép tấm/.test(r) && so(r, '118.8')) && !t.some((r) => /Thép tấm/.test(r)), [hdR, t]);
  chk('TĐ2: dòng "Mua lẻ đã chi" 22', t.some((r) => /Mua lẻ đã chi/.test(r) && /\b22\b/.test(r)), t);
  chk('TĐ2: Còn lại chưa giao = 24,2', t.some((r) => /Còn lại chưa giao/.test(r) && so(r, '24.2')), t);
  if (SP) await (await p.$('#tpn-dlg')).screenshot({ path: `${SP}/pv-conlai-td2.png` });
  // TĐ1: Thép tấm = giá trị ký 100 × 1,08 = 108
  await mo(1); t = await dong();
  chk('TĐ1: Thép tấm = giá trị ký 108 (VAT 8%)', t.some((r) => /Thép tấm/.test(r) && /\b108\b/.test(r)), t);
  chk('không lỗi trang', !errs.length, errs[0]);
  console.log(`KẾT QUẢ: ${ok} ĐẠT, ${loi} LỖI`);
  await br.close();
})();
