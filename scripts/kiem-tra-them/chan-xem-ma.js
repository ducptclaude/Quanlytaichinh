// V01.30.11.26 – Chặn xem mã / công cụ lập trình / sao chép: mọi vai TRỪ Quản trị; ô nhập vẫn sao chép được; nhân viên vẫn in được (Ctrl+P)
// Chạy: BKS_PASS=... node scripts/kiem-tra-them/chan-xem-ma.js [url]
const { chromium } = require('playwright');
const B = process.argv[2] || (process.env.BKS_URL || 'http://127.0.0.1:3002');
let ok = 0, loi = 0; const chk = (t, c, x = '') => { if (c) ok++; else { loi++; console.log('  LỖI:', t, x); } };
const vao = async (br, u, pw) => { const p = await (await br.newContext({ viewport: { width: 1366, height: 900 } })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(B + '/login'); await p.fill('[name=username]', u); await p.fill('[name=password]', pw);
  await Promise.all([p.waitForURL((x) => !/login/.test(String(x)), { timeout: 15000 }), p.click('form button[type=submit]')]); await p.waitForTimeout(2500); return { p, errs }; };
const thu = (p) => p.evaluate(() => { const ev = (t, el) => { const e = new Event(t, { bubbles: true, cancelable: true }); el.dispatchEvent(e); return e.defaultPrevented; };
  const kd = (o) => { const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...o }); document.body.dispatchEvent(e); return e.defaultPrevented; };
  const inp = document.querySelector('input:not([type=hidden])');
  return { khoa: document.documentElement.classList.contains('bv-khoa'), chuotPhai: ev('contextmenu', document.querySelector('main')), copy: ev('copy', document.querySelector('main')), copyO: inp ? ev('copy', inp) : false,
    f12: kd({ key: 'F12' }), ctrlU: kd({ key: 'u', ctrlKey: true }), ctrlP: kd({ key: 'p', ctrlKey: true }) }; });
(async () => {
  const br = await chromium.launch();
  const a = await vao(br, 'admin', process.env.BKS_PASS); const ra = await thu(a.p);
  chk('Quản trị: không chặn gì', !ra.khoa && !ra.chuotPhai && !ra.copy && !ra.f12 && !ra.ctrlU, JSON.stringify(ra));
  const ten = 'qs' + Date.now().toString().slice(-5), mk = 'Qs@2026demo!';
  const tao = await a.p.evaluate(async ([u, m]) => { try { await api('/api/users', { method: 'POST', body: JSON.stringify({ username: u, full_name: 'QS thử', role: 'qs', password: m, active: true }) }); return 'ok'; } catch (e) { return e.message; } }, [ten, mk]);
  chk('tạo tài khoản QS thử', tao === 'ok', tao);
  const q = await vao(br, ten, mk); const rq = await thu(q.p);
  chk('QS: chặn chuột phải, sao chép, F12, Ctrl+U', rq.khoa && rq.chuotPhai && rq.copy && rq.f12 && rq.ctrlU, JSON.stringify(rq));
  chk('QS: ô nhập vẫn sao chép được, vẫn in được', !rq.copyO && !rq.ctrlP, JSON.stringify(rq));
  chk('không lỗi trang', !a.errs.length && !q.errs.length, a.errs[0] || q.errs[0]);
  console.log(`KẾT QUẢ: ${ok} ĐẠT, ${loi} LỖI`);
  await br.close();
})();
