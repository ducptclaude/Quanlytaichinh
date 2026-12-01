// V13.01.12.26 – Hộp HĐ đầu vào tách 2 thẻ: ① Giá trị HĐ / PL · ② Thanh toán (chuyển thẻ giữ số đang nhập dở)
// Chạy: BKS_PASS=... node scripts/kiem-tra-them/hd-2the.js [url] [thư mục ảnh]
const { chromium, devices } = require('playwright');
const B = process.argv[2] || (process.env.BKS_URL || 'http://127.0.0.1:3002'), SP = process.argv[3];
let ok = 0, loi = 0; const chk = (t, c, x = '') => { if (c) ok++; else { loi++; console.log('  LỖI:', t, JSON.stringify(x).slice(0, 300)); } };
(async () => {
  const br = await chromium.launch(); const errs = [];
  for (const [ten, o] of [['pc', { viewport: { width: 1366, height: 900 } }], ['ip', devices['iPhone 13']]]) {
    const p = await (await br.newContext(o)).newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(B + '/login'); await p.fill('[name=username]', 'admin'); await p.fill('[name=password]', process.env.BKS_PASS);
    await Promise.all([p.waitForURL(B + '/'), p.click('form button[type=submit]')]); await p.waitForTimeout(1500);
    await p.evaluate(async () => { const d = (await api('/api/du-an')).find((x) => x.ma_du_an === 'DEMO-02'); revProjectId = d.id; revAll = false; costAll = false; showTab('cost'); }); await p.waitForTimeout(2500);
    await p.evaluate(() => openTp(costData.thau_phu[0].id)); await p.waitForTimeout(800);
    const vis = () => p.evaluate(() => { const v = (s) => { const e = document.querySelector('#tp-dlg ' + s); return Boolean(e && e.offsetParent); };
      return { gt: v('.tp-hdpl'), tt: v('[data-addpay="dot"]'), xoa: v('[data-deltp]'), on: document.querySelector('#tp-dlg .tp-tabs .on')?.dataset.tptab }; });
    let v = await vis();
    chk(`${ten}: mở hộp -> thẻ ① Giá trị HĐ, ẩn thanh toán, nút Xoá HĐ vẫn thấy`, v.on === 'gt' && v.gt && !v.tt && v.xoa, v);
    if (SP && ten === 'pc') await (await p.$('#tp-dlg')).screenshot({ path: `${SP}/hd-the1.png` });
    await p.click('#tp-dlg .tp-tabs [data-tptab="tt"]'); await p.waitForTimeout(300); v = await vis();
    chk(`${ten}: bấm ② Thanh toán -> hiện thanh toán, ẩn bảng HĐ / PL`, v.on === 'tt' && !v.gt && v.tt, v);
    await p.click('#tp-dlg [data-addpay="dot"]'); await p.waitForTimeout(500);
    await p.click('#tp-dlg .tp-tabs [data-tptab="gt"]'); await p.click('#tp-dlg .tp-tabs [data-tptab="tt"]'); await p.waitForTimeout(300);
    chk(`${ten}: thêm đợt thanh toán dở -> chuyển thẻ qua lại vẫn giữ dòng nhập dở`, await p.evaluate(() => document.querySelectorAll('#tp-dlg [data-pane="tt"] tbody tr').length >= 1 && !/Chưa có thanh toán/.test(document.querySelector('#tp-dlg [data-pane="tt"] tbody').innerText) || document.querySelectorAll('#tp-dlg [data-pane="tt"] tbody input').length > 0));
    if (SP) await (await p.$('#tp-dlg')).screenshot({ path: `${SP}/hd-the2-${ten}.png` });
    await p.click('#tp-dlg .tp-kpi-go[data-tptab="gt"]'); await p.waitForTimeout(300); v = await vis();
    chk(`${ten}: bấm ô "Tổng giá trị HĐ" -> về thẻ ①`, v.on === 'gt' && v.gt, v);
    await p.evaluate(() => closeTp()); await p.evaluate(() => openTp(costData.thau_phu[1].id)); await p.waitForTimeout(600);
    chk(`${ten}: mở HĐ khác -> mặc định thẻ ①`, (await vis()).on === 'gt');
    chk(`${ten}: không tràn ngang`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  }
  chk('không lỗi trang', !errs.length, errs[0]);
  console.log(`KẾT QUẢ: ${ok} ĐẠT, ${loi} LỖI`);
  await br.close();
})();
