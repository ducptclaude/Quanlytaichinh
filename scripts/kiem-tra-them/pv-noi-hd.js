// V06.01.12.26 – Liên kết 2 chiều khu Gói & Thầu phụ (phần việc) ↔ Chi phí › HĐ đầu vào
//  A. Bảng HĐ đầu vào (TĐ2) hiện phần việc chưa ký HĐ dưới gói + còn lại chưa giao
//  B. + HĐ ở dòng phần việc: tự điền đối tác, giá trị; lưu xong phần việc -> Đã ký HĐ, nối HĐ
//  C. Phần việc đã ký HĐ: giá trị theo HĐ (HĐ + PL), sửa tay không đổi được
// Chạy: BKS_PASS=... node scripts/kiem-tra-them/pv-noi-hd.js [url] [thư mục ảnh]
const { chromium, devices } = require('playwright');
const B = process.argv[2] || (process.env.BKS_URL || 'http://127.0.0.1:3002'), SP = process.argv[3];
let ok = 0, loi = 0; const chk = (t, c, x = '') => { if (c) ok++; else { loi++; console.log('  LỖI:', t, JSON.stringify(x).slice(0, 300)); } };
(async () => {
  const br = await chromium.launch(); const p = await (await br.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(B + '/login'); await p.fill('[name=username]', 'admin'); await p.fill('[name=password]', process.env.BKS_PASS);
  await Promise.all([p.waitForURL(B + '/'), p.click('form button[type=submit]')]); await p.waitForTimeout(1500);
  const X = (u, m = 'GET', b) => p.evaluate(async ([u, m, b]) => { try { return { s: 200, j: await api(u, m === 'GET' ? {} : { method: m, body: JSON.stringify(b) }) }; } catch (e) { return { s: 400, j: e.message }; } }, [u, m, b]);
  const id = (await X('/api/du-an', 'POST', { ma_du_an: 'DA-PV' + Date.now().toString().slice(-4), ten_du_an: 'Thử nối phần việc', trang_thai: 'Đang thi công' })).j.id;
  await X(`/api/du-an/${id}/doanh-thu`, 'POST', { loai: 'hd', vat: 0, ma_loai: 'HĐ', so_ma: 'C1', ngay: '2026-01-01', gia_tri: '550000000' });
  const g = (await X(`/api/du-an/${id}/du-tru`, 'POST', { nhom: 'thau_phu', loai: 'ky', so_tien: 100000000, vat: 0, noi_dung: 'Kết cấu' })).j.id;
  const g2 = (await X(`/api/du-an/${id}/du-tru`, 'POST', { nhom: 'thau_phu', loai: 'ky', so_tien: 40000000, vat: 0, noi_dung: 'Hoàn thiện' })).j.id;
  await X('/api/phan-viec/bat', 'PUT', { du_an_id: id, bat: true });
  const ct = (await X('/api/phan-viec', 'POST', { du_an_id: id, goi_id: g, ten: 'Cốt thép', trang_thai: 'du_kien', doi_tac: 'ABC', gia_tri: '50000000' })).j.id;
  const vk = (await X('/api/phan-viec', 'POST', { du_an_id: id, goi_id: g, ten: 'Ván khuôn', trang_thai: 'du_kien', doi_tac: 'XYZ', gia_tri: '30000000' })).j.id;
  chk('tạo dự án, gói, 2 phần việc', id && g && g2 && ct && vk);

  // A. bảng HĐ đầu vào TĐ2
  await p.evaluate((i) => { revProjectId = i; revAll = false; costAll = false; showTab('cost'); }, id); await p.waitForTimeout(2500);
  await p.click('#tab-cost [data-tdpick="2"]'); await p.waitForTimeout(800);
  const bam = (sel) => p.evaluate((x) => document.querySelector(x).click(), sel);
  const mo = async () => { await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await p.click('.dtcp-table [data-dtcphd="thau_phu"]'); await p.waitForTimeout(700); if (await p.$('#dtcp-hd-dlg[open]')) { await p.click('#dtcp-hd-dlg [data-hdb]'); await p.waitForTimeout(700); } };
  await mo();
  let t = await p.evaluate(() => [...document.querySelectorAll('#tpn-dlg tr.tp-r-pv')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()));
  chk('A: dòng phần việc Cốt thép · ABC · Dự kiến · 50.000.000', t.some((x) => /Cốt thép/.test(x) && /ABC/.test(x) && /Dự kiến/.test(x) && /\b50(\.000\.000)?\b/.test(x)), t);
  chk('A: dòng Ván khuôn 30.000.000 + Còn lại chưa giao 20.000.000', t.some((x) => /Ván khuôn/.test(x) && /\b30(\.000\.000)?\b/.test(x)) && t.some((x) => /Còn lại chưa giao/.test(x) && /\b20(\.000\.000)?\b/.test(x)), t);
  chk('A: gói Hoàn thiện (không có phần việc) không có dòng phần việc', t.length === 3, t);
  if (SP) await (await p.$('#tpn-dlg')).screenshot({ path: `${SP}/pv-a.png` });

  // B. + HĐ ở dòng Cốt thép – V23.01.12.26: các nút của dòng gộp trong "Thao tác ▾"
  const hang = (await p.$(`#tpn-dlg [data-pvhd="${ct}"]`)).evaluateHandle((b) => b.closest('td').querySelector('.act-toggle'));
  chk('dòng phần việc: các nút gộp vào 1 nút "Thao tác ▾" (danh sách ẩn)', await p.evaluate(() => { const td = document.querySelector('#tpn-dlg tr.tp-r-pv td.tp-act'); return td.querySelectorAll(':scope > button').length === 0 && Boolean(td.querySelector('.act-toggle')) && td.querySelector('.act-list').hidden; }));
  await (await hang).click(); await p.waitForTimeout(200);
  chk('bấm "Thao tác ▾" -> hiện danh sách + Hợp đồng / Sửa / Lịch sử / Xoá', await p.evaluate((i) => { const l = document.querySelector(`#tpn-dlg [data-pvhd="${i}"]`).closest('.act-list'); return !l.hidden && /\+ Hợp đồng[\s\S]*Sửa[\s\S]*Lịch sử[\s\S]*Xoá/.test(l.innerText); }, ct));
  if (SP) await (await p.$('#tpn-dlg')).screenshot({ path: `${SP}/act-menu.png` });
  await p.click(`#tpn-dlg [data-pvhd="${ct}"]`); await p.waitForTimeout(900);
  const f = await p.evaluate(() => { const e = $('#c-form').elements; return { pvAn: $('#c-pv-wrap').hidden, pv: e.pv.value, dt: e.doi_tac.value, gt: e.gia_tri.value, goi: e.goi.value, so: [...e.pv.options].length }; });
  chk('B: form HĐ chọn sẵn phần việc, tự điền ABC + 50.000.000, gói Kết cấu', !f.pvAn && f.pv === String(ct) && f.dt === 'ABC' && /50\.000\.000/.test(f.gt) && f.goi === String(g) && f.so === 3, f);
  if (SP) await (await p.$('#c-form')).screenshot({ path: `${SP}/pv-b.png` });
  // đổi gói -> ô phần việc ẩn (gói Hoàn thiện không có phần việc)
  await p.selectOption('#c-form [name=goi]', String(g2)); await p.waitForTimeout(200);
  chk('B: gói không có phần việc -> ẩn ô Phần việc', await p.evaluate(() => $('#c-pv-wrap').hidden));
  await p.selectOption('#c-form [name=goi]', String(g)); await p.waitForTimeout(200);
  // V18.01.12.26: đổi phần việc -> đối tác / giá trị / hạng mục đổi theo, giá trị sau VAT tính lại
  await p.selectOption('#c-form [name=pv]', String(vk)); await p.waitForTimeout(200);
  let ff = await p.evaluate(() => { const e = $('#c-form').elements; return { dt: e.doi_tac.value, gt: e.gia_tri.value, hm: e.hang_muc.value, sv: e.sau_vat.value }; });
  chk('đổi sang Ván khuôn: XYZ · 30.000.000 · hạng mục Ván khuôn · sau VAT 30.000.000', ff.dt === 'XYZ' && /30\.000\.000/.test(ff.gt) && ff.hm === 'Ván khuôn' && /30\.000\.000/.test(ff.sv), ff);
  await p.fill('#c-form [name=hang_muc]', 'Tự gõ'); await p.selectOption('#c-form [name=pv]', String(ct)); await p.waitForTimeout(200);
  ff = await p.evaluate(() => { const e = $('#c-form').elements; return { dt: e.doi_tac.value, gt: e.gia_tri.value, hm: e.hang_muc.value, sv: e.sau_vat.value }; });
  chk('đổi lại Cốt thép: ABC · 50.000.000 · sau VAT 50.000.000; hạng mục tự gõ giữ nguyên', ff.dt === 'ABC' && /50\.000\.000/.test(ff.gt) && ff.hm === 'Tự gõ' && /50\.000\.000/.test(ff.sv), ff);
  await p.fill('#c-form [name=hang_muc]', 'Cốt thép');
  await p.selectOption('#c-form [name=pv]', String(ct)); await p.waitForTimeout(200);
  await p.fill('#c-form [name=so_tp]', 'HĐ-CT01'); await p.fill('#c-form [name=ngay]', '01/03/2026');
  await p.evaluate(() => $('#c-form').requestSubmit()); await p.waitForTimeout(2500);
  let d = (await X(`/api/phan-viec?du_an=${id}`)).j;
  let x = d.pv.find((y) => y.id === ct), hd = d.hd.find((h) => h.so_ma === 'HĐ-CT01');
  chk('B: tạo HĐ HĐ-CT01 gắn gói Kết cấu', hd && hd.goi_id === g && hd.doi_tac === 'ABC' && hd.gia_tri === 50000000, hd);
  chk('B: phần việc Cốt thép -> Đã ký HĐ, nối HĐ-CT01', x.trang_thai === 'da_ky' && hd && x.hd_id === hd.id && x.theo_hd === true, x);
  const ls = (await X(`/api/phan-viec/lich-su?pv=${ct}`)).j;
  chk('B: lịch sử phần việc ghi "Chốt / ký HĐ"', ls.some((r) => r.hanh_dong === 'Chốt / ký HĐ' && /HĐ-CT01/.test(r.noi_dung)), ls);

  // C. giá trị theo HĐ
  const pl = await X(`/api/thau-phu/${hd.id}/hd-pl`, 'POST', { ma_loai: 'PL01', ngay: '2026-04-01', gia_tri: '5000000', vat: 0, td: 2 });
  chk('C: thêm phụ lục 5 tr cho HĐ-CT01', pl.s === 200, pl);
  x = (await X(`/api/phan-viec?du_an=${id}`)).j.pv.find((y) => y.id === ct);
  chk('C: HĐ thêm PL 5 tr -> phần việc = 55.000.000', x.gia_tri === 55000000, x);
  await X(`/api/phan-viec/${ct}`, 'PUT', { ten: 'Cốt thép', trang_thai: 'da_ky', doi_tac: 'ABC', gia_tri: '1000', hd_id: hd.id, ghi_chu: '' });
  x = (await X(`/api/phan-viec?du_an=${id}`)).j.pv.find((y) => y.id === ct);
  chk('C: sửa tay giá trị khi đã nối HĐ -> vẫn theo HĐ', x.gia_tri === 55000000, x);
  // lỗi: phần việc đã nối HĐ / không thuộc gói
  const e1 = await X(`/api/du-an/${id}/thau-phu`, 'POST', { nhom: 'thau_phu', so_ma: 'HĐ-L1', doi_tac: 'Q', goi_id: g, pv_id: ct, hd: { gia_tri: 1000, vat: 0, ngay: '2026-03-01', td: 1 } });
  const e2 = await X(`/api/du-an/${id}/thau-phu`, 'POST', { nhom: 'thau_phu', so_ma: 'HĐ-L2', doi_tac: 'Q', goi_id: g2, pv_id: vk, hd: { gia_tri: 1000, vat: 0, ngay: '2026-03-01', td: 1 } });
  chk('chặn: phần việc đã nối HĐ khác / không thuộc gói', e1.s === 400 && /đã nối/.test(e1.j) && e2.s === 400 && /không thuộc gói/.test(e2.j), [e1, e2]);

  // A lại: Cốt thép không còn dòng phần việc, HĐ-CT01 có nhãn phần việc
  await p.evaluate(() => loadCost()); await p.waitForTimeout(1200); await mo();
  t = await p.evaluate(() => ({ pv: [...document.querySelectorAll('#tpn-dlg tr.tp-r-pv')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()), tag: [...document.querySelectorAll('#tpn-dlg .tp-pv-tag')].map((s) => s.innerText) }));
  chk('A: sau ký – còn Ván khuôn + còn lại, HĐ-CT01 mang nhãn Cốt thép', t.pv.length === 2 && !t.pv.some((r) => /Cốt thép/.test(r)) && t.tag.includes('Cốt thép'), t);
  if (SP) await (await p.$('#tpn-dlg')).screenshot({ path: `${SP}/pv-a2.png` });
  // V22.01.12.26: hộp Sửa phần việc – chọn "Đã ký HĐ" có nút "+ Tạo HĐ mới" mở form HĐ đầy đủ (phần việc chọn sẵn, số đang gõ mang theo)
  await bam(`#tpn-dlg [data-pvsua="${vk}"]`); await p.waitForTimeout(600);
  await p.selectOption('#pv-f [name=trang_thai]', 'da_ky'); await p.fill('#pv-f [name=doi_tac]', 'VK1'); await p.waitForTimeout(200);
  chk('Sửa phần việc → Đã ký HĐ: hiện nút "+ Tạo HĐ mới"', await p.evaluate(() => Boolean(document.querySelector('#pv-dlg [data-pvtaohd]')?.offsetParent)));
  await p.click('#pv-dlg [data-pvtaohd]'); await p.waitForTimeout(900);
  const fh = await p.evaluate(() => { const e = $('#c-form').elements; return { mo: !document.querySelector('#pv-dlg[open]'), pv: e.pv.value, dt: e.doi_tac.value, gt: e.gia_tri.value, sv: e.sau_vat.value, so: Boolean(e.so_tp.offsetParent) }; });
  chk('mở form HĐ đầy đủ: phần việc Ván khuôn chọn sẵn, đối tác VK1, giá trị 30.000.000, có ô Số HĐ', fh.mo && fh.pv === String(vk) && fh.dt === 'VK1' && /30\.000\.000/.test(fh.gt) && /30\.000\.000/.test(fh.sv) && fh.so, fh);
  await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await mo();
  // V07.01.12.26: khu Gói & Thầu phụ gộp vào hộp HĐ › – thêm / sửa phần việc ngay trong hộp, không còn mục menu riêng
  chk('menu không còn mục Gói & Thầu phụ', !(await p.$('[data-tab="goitp"]')));
  await bam(`#tpn-dlg [data-pvthem="${g2}"]`); await p.waitForTimeout(600);
  await p.fill('#pv-f [name=ten]', 'Sơn bả'); await p.selectOption('#pv-f [name=trang_thai]', 'du_kien'); await p.fill('#pv-f [name=doi_tac]', 'DEF'); await p.fill('#pv-f [name=gia_tri]', '10tr');
  await p.click('#pv-f button[type=submit]'); await p.waitForTimeout(2000);
  t = await p.evaluate(() => ({ mo: Boolean(document.querySelector('#tpn-dlg[open]')), pv: [...document.querySelectorAll('#tpn-dlg tr.tp-r-pv')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()) }));
  chk('+ Phần việc trong hộp HĐ ›: thêm Sơn bả · DEF, hộp vẽ lại tại chỗ', t.mo && t.pv.some((r) => /Sơn bả/.test(r) && /DEF/.test(r)) && t.pv.some((r) => /Còn lại chưa giao/.test(r) && /\b30(\.000\.000)?\b/.test(r)), t);
  const sb = (await X(`/api/phan-viec?du_an=${id}`)).j.pv.find((y) => y.ten === 'Sơn bả');
  await bam(`#tpn-dlg [data-pvsua="${sb.id}"]`); await p.waitForTimeout(600);
  await p.fill('#pv-f [name=gia_tri]', '12tr'); await p.click('#pv-f button[type=submit]'); await p.waitForTimeout(2000);
  chk('Sửa phần việc trong hộp HĐ ›', (await X(`/api/phan-viec?du_an=${id}`)).j.pv.find((y) => y.id === sb.id).gia_tri === 12000000);
  await bam(`#tpn-dlg [data-pvls="${sb.id}"]`); await p.waitForTimeout(800);
  chk('Lịch sử phần việc mở được', /Thêm/.test(await p.evaluate(() => document.querySelector('#pv-dlg[open]')?.innerText || '')));
  await p.evaluate(() => document.querySelector('#pv-dlg')?.close());
  if (SP) await (await p.$('#tpn-dlg')).screenshot({ path: `${SP}/pv-gop.png` });
  // V11.01.12.26: gói đã đóng -> phần việc chưa ký mờ, không tính; không báo vượt
  await X(`/api/du-tru/${g}`, 'PUT', { tinh_trang: 'dong' });
  const vd = (await X(`/api/phan-viec/${vk}`, 'PUT', { ten: 'Ván khuôn', trang_thai: 'du_kien', doi_tac: 'XYZ', gia_tri: '90000000' })).j;
  await p.evaluate(() => loadCost()); await p.waitForTimeout(1500);
  t = await p.evaluate(() => ({ dong: [...document.querySelectorAll('#tpn-dlg tr.tp-r-pv-dong')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()), all: document.querySelector('#tpn-dlg tbody')?.innerText || '' }));
  chk('gói đóng: Ván khuôn hiện "Không ký (gói đóng)", dòng "Gói đã đóng…", không báo vượt', t.dong.length === 1 && /Ván khuôn/.test(t.dong[0]) && /Không ký/.test(t.dong[0]) && /Gói đã đóng/.test(t.all) && !/vượt gói/.test(t.all) && !vd.vuot, [t.dong, vd]);
  if (SP) await (await p.$('#tpn-dlg')).screenshot({ path: `${SP}/pv-dong.png` });
  await X(`/api/phan-viec/${vk}`, 'PUT', { ten: 'Ván khuôn', trang_thai: 'du_kien', doi_tac: 'XYZ', gia_tri: '30000000' });
  await X(`/api/du-tru/${g}`, 'PUT', { tinh_trang: '' }); await p.evaluate(() => loadCost()); await p.waitForTimeout(1200);
  chk('mở lại gói: phần việc hiện lại bình thường', await p.evaluate(() => !document.querySelector('#tpn-dlg tr.tp-r-pv-dong') && /Còn lại chưa giao/.test(document.querySelector('#tpn-dlg tbody')?.innerText || '')));
  // V19.01.12.26: TĐ1 – phần việc đã ký HĐ vẫn hiện (nền xanh, "Đã ký HĐ" + số HĐ) để cộng khớp "còn lại chưa giao"
  await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await p.click('#tab-cost [data-tdpick="1"]'); await p.waitForTimeout(800); await mo();
  t = await p.evaluate(() => ({ ky: [...document.querySelectorAll('#tpn-dlg tr.tp-r-pv-ky')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()), pv: [...document.querySelectorAll('#tpn-dlg tr.tp-r-pv')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()) }));
  chk('TĐ1: Cốt thép đã ký hiện "Đã ký HĐ · HĐ-CT01 · 55", còn lại chưa giao 15', t.ky.length === 1 && /Cốt thép/.test(t.ky[0]) && /Đã ký HĐ/.test(t.ky[0]) && /HĐ-CT01/.test(t.ky[0]) && /\b55(\.000\.000)?\b/.test(t.ky[0]) && t.pv.some((r) => /Còn lại chưa giao/.test(r) && /\b15(\.000\.000)?\b/.test(r)), t);
  if (SP) await (await p.$('#tpn-dlg')).screenshot({ path: `${SP}/pv-td1.png` });
  chk('tràn ngang máy tính', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  // điện thoại
  const m = await (await br.newContext(devices['iPhone 13'])).newPage(); m.on('pageerror', (e) => errs.push(e.message));
  await m.goto(B + '/login'); await m.fill('[name=username]', 'admin'); await m.fill('[name=password]', process.env.BKS_PASS);
  await Promise.all([m.waitForURL(B + '/'), m.click('form button[type=submit]')]); await m.waitForTimeout(1500);
  await m.evaluate((i) => { revProjectId = i; revAll = false; costAll = false; showTab('cost'); }, id); await m.waitForTimeout(2500);
  await m.click('#tab-cost [data-tdpick="2"]'); await m.waitForTimeout(800);
  await m.click('.dtcp-table [data-dtcphd="thau_phu"]'); await m.waitForTimeout(800); if (await m.$('#dtcp-hd-dlg[open]')) { await m.click('#dtcp-hd-dlg [data-hdb]'); await m.waitForTimeout(700); }
  if (SP) await m.screenshot({ path: `${SP}/pv-ip.png` });
  chk('tràn ngang điện thoại', !(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  chk('không lỗi trang', !errs.length, errs[0]);
  console.log(`KẾT QUẢ: ${ok} ĐẠT, ${loi} LỖI`);
  await br.close();
})();
