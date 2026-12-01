const express = require('express');
const path = require('path');
const crypto = require('crypto');
const store = require('./lib/db');
const auth = require('./lib/auth');
const security = require('./lib/security');
const audit = require('./lib/audit');
const { validateDieuChinh, validateQuyetToan, validateDuTru } = require('./lib/validate');
const { TP_NHOM, TRANG_THAI, ROLES, QUYEN, validateProject, validateUser, validateSettings, validateContact, validateTarget, validateRevenue, validateTienVe, validateCost, validateTp, validateTpLine, validateTpPay, passwordErrors, passcodeErrors } = require('./lib/validate');
const { buildContracts, summarizeContracts } = require('./lib/subcontract');
const { KHOI_CHI_PHI, NHOM_CHI_PHI, summarizeCost, sortCost, costLine } = require('./lib/cost');
const { summarizeProject } = require('./lib/dashboard');
const { projectReport } = require('./lib/report');
const { layTyGia } = require('./lib/tygia');
const { DEMO_PREFIX, seedDemo } = require('./lib/demo');
const { buildDtcp, costLinesFor, congTy } = require('./lib/export-dtcp');
const totp = require('./lib/totp');
const zlib = require('zlib');
const PHIEN_BAN = require('./lib/version').readVersion(); // đọc 1 lần khi khởi động
// Tài khoản khách (Chỉ xem, dùng 1 lần): dùng 30 phút tính từ lần đăng nhập đầu, hết hạn thì tự xóa; tạo mà quá 24 giờ chưa đăng nhập cũng tự xóa
const KHACH_PHUT = Math.max(1, Math.round(Number(process.env.KHACH_PHUT) || 30)), KHACH_CHUA_DUNG_GIO = 24; // KHACH_PHUT: biến môi trường để chạy thử nhanh (mặc định 30)
const khachHetHan = (u) => Boolean(u?.khach && u.het_han && new Date(u.het_han).getTime() <= Date.now());
const gioVN = (t) => new Date(t).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
let donKhachChay = false;
async function donKhach() { // xóa tài khoản khách hết hạn + ghi nhật ký (chạy mỗi phút và khi phát hiện khách hết hạn)
  if (donKhachChay || !dbState.ready) return;
  donKhachChay = true;
  try {
    for (const u of await store.listExpiredGuests(KHACH_CHUA_DUNG_GIO)) {
      if (!(await store.deleteUser(u.id))) continue;
      const ly_do = u.het_han ? `hết ${KHACH_PHUT} phút sử dụng (hạn ${gioVN(u.het_han)})` : `tạo quá ${KHACH_CHUA_DUNG_GIO} giờ chưa đăng nhập`;
      await store.addLog({ username: 'he-thong', ho_ten: 'Hệ thống', hanh_dong: 'Xóa', doi_tuong: 'Tài khoản khách', noi_dung: `Tự xóa ${u.username} (${u.full_name}) – ${ly_do}` });
      console.log(`[KHÁCH] Tự xóa ${u.username} – ${ly_do}`);
    }
  } catch (e) { console.error('Lỗi dọn tài khoản khách:', e.message); } finally { donKhachChay = false; }
}
const { LOAI_DOANH_THU, calcLine, markTamTinh, summarize, sortRevenue, tienVeLabel, sortTienVe, summarizeTienVe } = require('./lib/revenue');

const app = express();
const PORT = process.env.PORT || 3000;
const APP_ENV = (process.env.APP_ENV || 'production').trim().toLowerCase();
const SETUP_TOKEN = (process.env.SETUP_TOKEN || '').trim();

app.set('trust proxy', 1); // Railway đứng sau proxy HTTPS
app.disable('x-powered-by');
app.use(security.headers);   // header bảo mật (CSP, HSTS, chặn iframe...)
// Yêu cầu nội bộ khi DUYỆT: máy chủ tự gửi lại yêu cầu gốc của người nhập tới chính nó (chỉ từ máy này, có mã bí mật sinh lúc khởi động)
const NOI_BO = require('crypto').randomBytes(32).toString('hex');
app.use((req, _res, next) => {
  const k = req.get('X-Noi-Bo');
  const ip = req.socket?.remoteAddress || '';
  if (k && k.length === NOI_BO.length && require('crypto').timingSafeEqual(Buffer.from(k), Buffer.from(NOI_BO)) && /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(ip)) {
    req.noiBo = Number(req.get('X-Noi-Bo-User')) || 0;
  }
  next();
});
app.use((req, res, next) => (req.noiBo !== undefined ? next() : security.rateLimit(req, res, next))); // giới hạn tần suất theo IP, vượt ngưỡng chặn tạm thời
app.use(express.json({ limit: '1mb' }));

// Trạng thái kết nối CSDL (web vẫn chạy khi CSDL lỗi để hiển thị nguyên nhân)
const dbState = { ready: false, error: null, attempts: 0 };

// Health check cho Railway: luôn trả 200 khi web đang chạy, kèm tình trạng CSDL
app.get('/health', async (_req, res) => {
  // Công khai cho Railway kiểm tra sức khỏe: chỉ trả trạng thái, KHÔNG lộ loại / địa chỉ / lỗi CSDL (xem chi tiết ở Deploy Logs)
  let ok = dbState.ready;
  if (ok) { try { await store.ping(); } catch (e) { ok = false; console.error('Kiểm tra CSDL lỗi:', e.message); } }
  res.json({ status: ok ? 'ok' : 'db_error' });
});

// Mã giao diện: chỉ tệp của trang Đăng nhập / Khởi tạo tải được khi chưa đăng nhập (lib/bao-ve-ma.js)
const baoVeMa = require('./lib/bao-ve-ma');
app.use(baoVeMa.congKhai);
app.use('/img', express.static(path.join(__dirname, 'public', 'img'), { index: false }));

// Khi CSDL chưa sẵn sàng: trả trang báo lỗi rõ ràng thay vì 502
app.use((req, res, next) => {
  if (dbState.ready) return next();
  if (req.path.startsWith('/api/')) {
    return res.status(503).json({ errors: ['Chưa kết nối được cơ sở dữ liệu, vui lòng thử lại sau ít phút'] });
  }
  res.status(503).type('html').send(dbErrorPage());
});
app.use(auth.loadUser);
app.use(baoVeMa.canDangNhap); // mã đã rút gọn + làm rối, bắt buộc đăng nhập
app.use(baoVeMa.tepKhac);
app.use(express.static(path.join(__dirname, 'public'), { index: false }));
// Yêu cầu nội bộ khi duyệt: chạy dưới tên người nhập (nhật ký ghi đúng người nhập)
app.use((req, _res, next) => {
  if (req.noiBo === undefined) return next();
  store.getUserById(req.noiBo).then((u) => { if (u) req.user = { ...u, active: true }; next(); }).catch(next);
});

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const view = (name) => path.join(__dirname, 'views', name);
// Trang HTML gửi đi: bỏ chú thích (ghi chú nội bộ của người lập trình) – đọc 1 lần khi khởi động
const VIEW_CACHE = new Map();
const sendView = (res, name) => {
  if (!VIEW_CACHE.has(name)) VIEW_CACHE.set(name, require('fs').readFileSync(view(name), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/\n\s*\n+/g, '\n'));
  res.set('Cache-Control', 'no-store').type('html').send(VIEW_CACHE.get(name));
};
const parseId = (v) => {
  const id = Number(v);
  return Number.isInteger(id) && id > 0 ? id : null;
};
const bad = (res, errors, code = 400) => res.status(code).json({ errors: [].concat(errors) });
const safeEq = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// =====================================================================
// Trang (HTML)
// =====================================================================
app.get('/', wrap(async (req, res) => {
  if ((await store.countUsers()) === 0) return res.redirect('/setup');
  if (!req.user) return res.redirect('/login');
  sendView(res, 'index.html');
}));
app.get('/login', wrap(async (req, res) => {
  if ((await store.countUsers()) === 0) return res.redirect('/setup');
  if (req.user) return res.redirect('/');
  sendView(res, 'login.html');
}));
app.get('/setup', wrap(async (_req, res) => {
  if ((await store.countUsers()) > 0) return res.redirect('/login');
  sendView(res, 'setup.html');
}));

// =====================================================================
// API
// =====================================================================
const api = express.Router();
// Quyền theo nhóm thao tác (lib/validate.js QUYEN)
const quyen = (k) => auth.requireRole(...QUYEN[k]);
const canHd = quyen('hd'), canTien = quyen('tien'), canTd = quyen('td'), canXoaDa = quyen('xoa_da');
const canAny = auth.requireRole(...new Set([...QUYEN.hd, ...QUYEN.tien, ...QUYEN.ns]));
const canMoKhoa = auth.requireRole(...new Set([...QUYEN.hd, ...QUYEN.tien])); // mở khóa HĐ đầu vào: người sửa HĐ/PL hoặc thanh toán
api.use(security.sameOrigin);
api.use(auth.csrfGuard);

// V10.19.11.26: tỷ giá USD / EUR (Vietcombank – giá bán) để hiện / xuất báo cáo theo ngoại tệ
api.get('/ty-gia', wrap(async (_req, res) => res.json((await layTyGia(store)) || { USD: null, EUR: null }))); 
api.get('/meta', wrap(async (req, res) => {
  const s = await store.getSettings();
  res.json({
    // Cấu hình nghiệp vụ (danh mục, phân quyền) chỉ trả cho người đã đăng nhập
    ...(req.user ? {
      trang_thai: TRANG_THAI,
      loai_doanh_thu: LOAI_DOANH_THU,
      nhom_chi_phi: NHOM_CHI_PHI,
      khoi_chi_phi: KHOI_CHI_PHI,
      roles: ROLES, quyen: QUYEN, tp_nhom: TP_NHOM,
      db: store.kind,
    } : {}),
    ten_cong_ty: s.ten_cong_ty,
    ten_he_thong: s.ten_he_thong,
    needs_setup: (await store.countUsers()) === 0,
    setup_token_required: Boolean(SETUP_TOKEN),
    phien_ban: PHIEN_BAN,
    idle_phut: store.IDLE_SEC / 60, // không thao tác quá số phút này -> tự đăng xuất
    moi_truong: APP_ENV, // 'staging' = hệ thống thử nghiệm (đặt biến APP_ENV trên Railway)
  });
}));

// ---------- Setup lần đầu ----------
api.post('/setup', wrap(async (req, res) => {
  const body = req.body || {};
  // Máy chủ thật (Railway) bắt buộc có SETUP_TOKEN: tránh người lạ vào trước, chiếm tài khoản Quản trị đầu tiên
  if (!SETUP_TOKEN && process.env.RAILWAY_ENVIRONMENT) return bad(res, 'Chưa đặt biến SETUP_TOKEN trên Railway – đặt xong mới khởi tạo được', 403);
  if (SETUP_TOKEN && !safeEq(body.setup_token || '', SETUP_TOKEN)) return bad(res, 'Mã khởi tạo (SETUP_TOKEN) không đúng', 403);
  const s = validateSettings(body);
  const u = validateUser({ ...body, role: 'admin' }, true);
  const errors = [...s.errors, ...u.errors];
  if (errors.length) return bad(res, errors);

  const id = await store.createFirstAdmin(
    { username: u.data.username, full_name: u.data.full_name, password_hash: await auth.hashPassword(u.data.password) },
    s.data);
  if (!id) return bad(res, 'Hệ thống đã được khởi tạo trước đó', 409);
  await auth.startSession(req, res, id);
  await store.touchLogin(id);
  res.status(201).json({ ok: true });
}));

// ---------- Đăng nhập / đăng xuất ----------
const OTP_HOI = 'Nhập mã xác thực 2 lớp (6 số trên ứng dụng xác thực)';
// Quản trị bật "bắt buộc 2 lớp" -> Quản trị, Lãnh đạo, Kỹ thuật hệ thống phải bật xác thực 2 lớp mới làm việc được
const VAI_BAT_BUOC_2_LOP = ['admin', 'lanh_dao', 'it'];
const batBuoc2Lop = (s, u) => s?.bat_buoc_2_lop === '1' && u && !u.khach && VAI_BAT_BUOC_2_LOP.includes(u.role);
api.post('/auth/login', wrap(async (req, res) => {
  const ip = req.ip;
  const username = String(req.body?.username || '').trim().toLowerCase();
  const wait = Math.max(auth.loginBlocked(ip), auth.loginBlocked('u:' + username));
  if (wait) return bad(res, `Sai quá nhiều lần. Thử lại sau ${wait} phút`, 429);

  const password = String(req.body?.password || '');
  const user = await store.getUserForLogin(username);
  const ok = await auth.verifyPassword(password, user ? user.password_hash : auth.DUMMY_HASH);
  if (!user || !ok) {
    // khóa theo IP và theo tài khoản (chống dò mật khẩu từ nhiều IP vào 1 tài khoản)
    auth.loginFailed(ip);
    if (user) auth.loginFailed('u:' + username);
    security.loginFailedIp(ip);
    security.log(`Đăng nhập sai: "${username.slice(0, 50)}" từ IP ${ip}`);
    audit.log(req, 'Đăng nhập sai', 'Tài khoản', user ? 'Sai mật khẩu' : 'Tên đăng nhập không tồn tại', { username: username.slice(0, 50), ho_ten: user?.full_name || '', user_id: user?.id || null });
    return bad(res, 'Sai tên đăng nhập hoặc mật khẩu', 401);
  }
  if (!user.active) return bad(res, 'Tài khoản đã bị khóa. Liên hệ quản trị viên', 403);
  // Xác thực 2 lớp: đã bật -> bắt buộc mã 6 số từ ứng dụng xác thực; sai mã tính như đăng nhập sai
  if (user.totp_on) {
    const ma = String(req.body?.ma_otp || '').trim();
    if (!ma) return res.status(401).json({ errors: [OTP_HOI], can_otp: true });
    const t = await store.getTotp(user.id);
    if (!totp.verify(totp.open(t?.totp_secret), ma, user.id)) {
      auth.loginFailed(ip); auth.loginFailed('u:' + username); security.loginFailedIp(ip);
      security.log(`Sai mã 2 lớp: "${username.slice(0, 50)}" từ IP ${ip}`);
      audit.log(req, 'Đăng nhập sai', 'Tài khoản', 'Sai mã xác thực 2 lớp', { username: user.username, ho_ten: user.full_name, user_id: user.id });
      return res.status(401).json({ errors: ['Mã xác thực 2 lớp không đúng hoặc đã hết hạn'], can_otp: true });
    }
  }
  if (khachHetHan(user)) {
    audit.log(req, 'Đăng nhập sai', 'Tài khoản khách', `Đăng nhập khi đã hết ${KHACH_PHUT} phút sử dụng`, { username: user.username, ho_ten: user.full_name, user_id: user.id });
    donKhach();
    return bad(res, `Tài khoản khách đã hết thời gian sử dụng (${KHACH_PHUT} phút)`, 403);
  }
  // Khách chỉ dùng trên 1 thiết bị: thiết bị đăng nhập đầu được gắn, thiết bị khác bị từ chối (cookie thiết bị đặt sau khi tạo phiên)
  let tb = '';
  if (user.khach) {
    tb = auth.readCookie(req, 'tb') || '';
    const dev = crypto.createHash('sha256').update(/^[A-Za-z0-9_-]{20,64}$/.test(tb || '') ? tb : (tb = crypto.randomBytes(24).toString('base64url'))).digest('hex');
    const gan = await store.bindGuestDevice(user.id, dev);
    if (gan !== dev) {
      audit.log(req, 'Đăng nhập sai', 'Tài khoản khách', `Đăng nhập từ thiết bị khác (chỉ dùng trên 1 thiết bị) · ${audit.device(req.get('User-Agent'))}`, { username: user.username, ho_ten: user.full_name, user_id: user.id });
      return bad(res, 'Tài khoản khách chỉ dùng được trên thiết bị đã đăng nhập lần đầu', 403);
    }
  }
  auth.loginOk(ip);
  auth.loginOk('u:' + username);
  console.log(`[ĐĂNG NHẬP] ${new Date().toISOString()} ${user.username} từ IP ${ip}`);
  audit.log(req, 'Đăng nhập', 'Tài khoản', `Đăng nhập thành công · ${audit.device(req.get('User-Agent'))}`,
    { user_id: user.id, username: user.username, ho_ten: user.full_name });
  await auth.startSession(req, res, user.id);
  await store.touchLogin(user.id);
  if (user.khach) {
    auth.setDeviceCookie(req, res, tb);
    const han = await store.startGuestClock(user.id, KHACH_PHUT);
    if (!user.het_han && han) audit.log(req, 'Đăng nhập', 'Tài khoản khách', `Đăng nhập lần đầu – bắt đầu tính ${KHACH_PHUT} phút, hết hạn lúc ${gioVN(han)}`,
      { user_id: user.id, username: user.username, ho_ten: user.full_name });
  }
  res.json({ ok: true });
}));

api.post('/auth/logout', wrap(async (req, res) => {
  if (req.user) {
    const idle = req.body?.ly_do === 'het_phien';
    audit.log(req, idle ? 'Hết phiên' : 'Đăng xuất', 'Tài khoản', idle ? `Tự đăng xuất do không thao tác ${store.IDLE_SEC / 60} phút` : 'Đăng xuất');
  }
  await auth.endSession(req, res);
  res.json({ ok: true });
}));
// Trang đóng / tải lại -> tạm ngoại tuyến (gửi bằng fetch keepalive khi rời trang)
api.post('/auth/away', wrap(async (req, res) => {
  await auth.markAway(req);
  res.json({ ok: true });
}));

// Từ đây trở xuống: bắt buộc đăng nhập
api.use(auth.requireAuth);
// Bắt buộc 2 lớp mà chưa bật: chỉ được vào phần thiết lập 2 lớp / đăng xuất / đổi mật khẩu
api.use(wrap(async (req, res, next) => {
  if (req.noiBo !== undefined || req.user.totp_on || /^\/(meta|auth\/)/.test(req.path)) return next();
  if (batBuoc2Lop(await store.getSettings(), req.user)) return res.status(403).json({ errors: ['Vai trò của bạn bắt buộc bật xác thực 2 lớp. Vào mục Cá nhân để thiết lập.'], can_bat_2_lop: true });
  next();
}));
// Khách hết hạn: đăng xuất ngay, xóa tài khoản
api.use(wrap(async (req, res, next) => {
  if (!khachHetHan(req.user)) return next();
  await auth.endSession(req, res);
  donKhach();
  return bad(res, `Tài khoản khách đã hết thời gian sử dụng (${KHACH_PHUT} phút)`, 401);
}));
// IT (Kỹ thuật hệ thống): chỉ vào phần kỹ thuật – không đọc / ghi số liệu dự án, báo cáo tài chính
const IT_DUOC_VAO = /^\/(meta|auth\/|users(\/|$)|nhat-ky|lien-he$|settings$)/;
api.use((req, res, next) => (req.user?.role === 'it' && !IT_DUOC_VAO.test(req.path) ? bad(res, 'Vai trò Kỹ thuật hệ thống không xem số liệu dự án', 403) : next()));
// Chỉ xem: chặn mọi lệnh ghi (trừ đăng xuất / tạm vắng / tự đổi mật khẩu) – chỉ đọc số liệu; đổi đơn vị tiền hiển thị lưu trên trình duyệt, không qua máy chủ
const CHI_XEM_DUOC_GHI = /^\/auth\/(logout|away|change-password|2fa\/(tao|bat|tat))$/;
api.use((req, res, next) => (req.user?.role === 'viewer' && !['GET', 'HEAD'].includes(req.method) && !CHI_XEM_DUOC_GHI.test(req.path)
  ? bad(res, 'Vai trò Chỉ xem không được thay đổi hoặc xuất dữ liệu', 403) : next()));
// ===================== PHÊ DUYỆT (V02.09.11.26) =====================
// Tiền · giá trị hợp đồng · chốt TĐ · số dư đầu kỳ: người nhập KHÔNG có quyền duyệt -> yêu cầu được GIỮ ở hồ sơ "Chờ duyệt",
// CHƯA ghi vào số liệu (không tính vào tổng). Quản trị / Lãnh đạo duyệt -> máy chủ ghi đúng yêu cầu gốc; từ chối / hủy -> không ghi gì.
// Sửa / xóa nội dung đã duyệt: số cũ vẫn tính cho tới khi bản sửa / xóa được duyệt. Quản trị / Lãnh đạo nhập -> ghi ngay (tự duyệt).
const laDuyet = (req) => QUYEN.duyet.includes(req.user.role);
const Q_ANY = [...new Set([...QUYEN.hd, ...QUYEN.tien, ...QUYEN.ns])];
// [phương thức, đường dẫn, đối tượng, loại bản ghi, cách tìm dự án ('p' = id dự án trong đường dẫn, 'tp' = id HĐ thầu phụ, 'r' = id bản ghi, '' = không), quyền]
const DUYET_TRUOC = [
  ['POST', /^\/du-an\/(\d+)\/doanh-thu$/, 'Doanh thu', 'doanh_thu', 'p', QUYEN.hd],
  ['PUT', /^\/doanh-thu\/(\d+)$/, 'Doanh thu', 'doanh_thu', 'r', QUYEN.hd],
  ['DELETE', /^\/doanh-thu\/(\d+)$/, 'Doanh thu', 'doanh_thu', 'r', QUYEN.hd],
  ['POST', /^\/du-an\/(\d+)\/tien-ve$/, 'Tiền về', 'tien_ve', 'p', QUYEN.tien],
  ['PUT', /^\/tien-ve\/(\d+)$/, 'Tiền về', 'tien_ve', 'r', QUYEN.tien],
  ['DELETE', /^\/tien-ve\/(\d+)$/, 'Tiền về', 'tien_ve', 'r', QUYEN.tien],
  ['POST', /^\/du-an\/(\d+)\/chi-phi$/, 'Chi phí', 'chi_phi', 'p', QUYEN.tien],
  ['PUT', /^\/chi-phi\/(\d+)$/, 'Chi phí', 'chi_phi', 'r', QUYEN.tien],
  ['DELETE', /^\/chi-phi\/(\d+)$/, 'Chi phí', 'chi_phi', 'r', QUYEN.tien],
  ['POST', /^\/du-an\/(\d+)\/thau-phu$/, 'Thầu phụ', 'thau_phu', 'p', QUYEN.hd],
  ['PUT', /^\/thau-phu\/(\d+)$/, 'Thầu phụ', 'thau_phu', 'r', QUYEN.hd],
  ['DELETE', /^\/thau-phu\/(\d+)$/, 'Thầu phụ', 'thau_phu', 'r', QUYEN.hd],
  ['POST', /^\/thau-phu\/(\d+)\/hd-pl$/, 'Thầu phụ – HĐ/PL', 'tp_hd_pl', 'tp', QUYEN.hd],
  ['PUT', /^\/tp-hd-pl\/(\d+)$/, 'Thầu phụ – HĐ/PL', 'tp_hd_pl', 'r', QUYEN.hd],
  ['DELETE', /^\/tp-hd-pl\/(\d+)$/, 'Thầu phụ – HĐ/PL', 'tp_hd_pl', 'r', QUYEN.hd],
  ['POST', /^\/thau-phu\/(\d+)\/thanh-toan$/, 'Thầu phụ – thanh toán', 'tp_thanh_toan', 'tp', QUYEN.tien],
  ['PUT', /^\/tp-thanh-toan\/(\d+)$/, 'Thầu phụ – thanh toán', 'tp_thanh_toan', 'r', QUYEN.tien],
  ['DELETE', /^\/tp-thanh-toan\/(\d+)$/, 'Thầu phụ – thanh toán', 'tp_thanh_toan', 'r', QUYEN.tien],
  ['POST', /^\/du-an\/(\d+)\/du-tru$/, 'Dự trù chi phí', 'du_tru', 'p', QUYEN.hd],
  ['PUT', /^\/du-tru\/(\d+)$/, 'Dự trù chi phí', 'du_tru', 'r', QUYEN.hd],
  ['DELETE', /^\/du-tru\/(\d+)$/, 'Dự trù chi phí', 'du_tru', 'r', QUYEN.hd],
  ['POST', /^\/dieu-chinh$/, 'Đợt điều chỉnh', 'dieu_chinh', 'vb', QUYEN.hd],
  ['PUT', /^\/dieu-chinh\/(\d+)$/, 'Đợt điều chỉnh', 'dieu_chinh', 'r', QUYEN.hd],
  ['DELETE', /^\/dieu-chinh\/(\d+)$/, 'Đợt điều chỉnh', 'dieu_chinh', 'r', QUYEN.hd],
  ['PUT', /^\/doanh-thu\/(\d+)\/quyet-toan$/, 'Quyết toán HĐ', 'qt_dt', 'r', QUYEN.hd],
  ['PUT', /^\/doanh-thu\/(\d+)\/qt$/, 'Quyết toán văn bản (TĐ3)', 'qt_vb', 'r', QUYEN.hd],
  ['DELETE', /^\/doanh-thu\/(\d+)\/qt$/, 'Mở khoá quyết toán (TĐ3)', 'qt_vb', 'r', QUYEN.hd],
  ['PUT', /^\/tp-hd-pl\/(\d+)\/qt$/, 'Quyết toán HĐ đầu vào (TĐ3)', 'qt_tp', 'r', QUYEN.hd],
  ['DELETE', /^\/tp-hd-pl\/(\d+)\/qt$/, 'Mở khoá quyết toán HĐ đầu vào (TĐ3)', 'qt_tp', 'r', QUYEN.hd],
  ['PUT', /^\/du-an\/(\d+)\/thoi-diem\/([123])$/, 'Thời điểm (TĐ)', 'td', 'p', QUYEN.td],
  ['DELETE', /^\/du-an\/(\d+)\/thoi-diem\/([123])$/, 'Thời điểm (TĐ)', 'td', 'p', QUYEN.td],
  ['PUT', /^\/du-an\/(\d+)\/bh$/, 'DT-CP dự kiến · BH/Khác', 'bh', 'p', Q_ANY],
  ['PUT', /^\/du-an\/(\d+)\/ty-le$/, 'Dự trù % gián tiếp / tài chính', 'ty_le', 'p', QUYEN.hd], // V10.16
  ['PUT', /^\/so-du-dau-ky$/, 'Số dư đầu kỳ', 'sddk', '', ['admin', 'ke_toan']],
];
const KIEM = { // kiểm tra dữ liệu ngay lúc gửi (lỗi báo ngay cho người nhập, không phải chờ tới lúc duyệt)
  doanh_thu: (b, m, cu) => validateRevenue(m === 'PUT' ? { ...b, loai: cu?.loai } : b), tien_ve: (b) => validateTienVe(b),
  chi_phi: (b, m) => validateCost(m === 'POST' ? { ...b, _new: true } : b),
  thau_phu: (b, m) => (m === 'POST' ? (() => { const t = validateTp(b), l = validateTpLine({ ...(b.hd || {}), ma_loai: 'HĐ' });
    return { data: { ...t.data, gia_tri: l.data.gia_tri, ngay: l.data.ngay }, errors: [...t.errors, ...l.errors] }; })() : validateTp(b)),
  tp_hd_pl: (b) => validateTpLine(b), tp_thanh_toan: (b) => validateTpPay(b),
  qt_vb: (b) => soQt(b), qt_tp: (b) => soQt(b),
  du_tru: (b, m) => validateDuTru(b, m === 'PUT'), dieu_chinh: (b, m) => validateDieuChinh(b, m === 'PUT'), qt_dt: (b) => validateQuyetToan(b),
};
// ===================== KHOÁ QUYẾT TOÁN HĐ CĐT (V02.11.11.26) =====================
// Chốt quyết toán chỉ khi HĐ và MỌI phụ lục đã có số quyết toán; đã chốt -> khoá toàn bộ HĐ (HĐ, PL, đợt điều chỉnh, thêm PL mới).
// Mở khoá: bỏ chốt ở hộp Quyết toán, cần Passcode. Chạy trước bước duyệt -> người nhập được báo ngay, bản ghi khi duyệt cũng bị chặn như nhau.
const normMa = (x) => String(x ?? '').trim().toLowerCase();
async function nhomHd(duAnId, soMa) { // các văn bản HĐ / PL cùng Số mã + dòng HĐ gốc
  const ds = (await store.listRevenue(duAnId)).filter((r) => r.loai === 'hd' && normMa(r.so_ma) === normMa(soMa));
  return { ds, head: ds.find((r) => r.ma_loai === 'HĐ') || null };
}
// Số quyết toán 1 văn bản: số nguyên ≥ 0 (đồng, trước VAT)
function soQt(b) {
  const raw = String(b?.gt_qt ?? '').replace(/[.,\s]/g, '');
  const v = Number(raw), errors = [];
  if (raw === '' || !Number.isInteger(v) || v < 0) errors.push('Nhập số quyết toán (đồng, trước VAT)');
  else if (v > 1e15) errors.push('Số quyết toán vượt giới hạn cho phép');
  if (b?.ngay_qt && !/^\d{4}-\d{2}-\d{2}$/.test(String(b.ngay_qt))) errors.push('Ngày quyết toán không hợp lệ');
  return { data: { gt_qt: v, ngay_qt: b?.ngay_qt || null }, errors };
}
const VB_KHOA_MSG = (so) => `${so} đã có số quyết toán (TĐ3) – văn bản đang khoá (cả TĐ1, TĐ2). Muốn sửa: bấm 🔓 Mở khoá dự án (Passcode – mở 1 lần cho cả dự án).`;
const KHOA_MSG = (so) => `HĐ ${so} đã chốt quyết toán – đang khoá toàn bộ hợp đồng. Muốn sửa: bấm 🔓 Mở khoá dự án (Passcode – mở 1 lần cho cả dự án).`;
// V16.27.11.26: lỗi khoá số kèm mã dự án -> trang hỏi Passcode MỞ KHOÁ CẢ DỰ ÁN 1 lần rồi làm tiếp (khoá TĐ đã trình / duyệt giữ riêng)
const khoaDa = (res, msg, daId) => res.status(423).json({ errors: [msg], mo_khoa_da: Number(daId) || null });
const NHOM_KHOA_MSG = 'Nhóm này đã có số quyết toán (TĐ3) – đang khoá. Muốn sửa: bấm 🔓 Mở khoá dự án (Passcode – mở 1 lần cho cả dự án).';
api.use(wrap(async (req, res, next) => {
  if (!req.user || !['POST', 'PUT', 'DELETE'].includes(req.method)) return next();
  const p = req.path, b = req.body || {};
  let m;
  const khoaCua = async (r) => { if (!r || r.loai !== 'hd') return null; const g = await nhomHd(r.du_an_id, r.so_ma); return g.head?.qt_dong ? g.head : null; };
  // Văn bản HĐ / PL doanh thu đã có số quyết toán -> khoá văn bản (TĐ1, TĐ2, TĐ3)
  const vbDt = async (id) => { const r = await store.getRevenue(Number(id)); if (!r || r.loai !== 'hd') return null; const g = await nhomHd(r.du_an_id, r.so_ma); return { r: g.ds.find((x) => x.id === r.id) || r, g }; };
  const coQt = (x) => x && x.gt_qt !== null && x.gt_qt !== undefined && x.gt_qt !== '';
  const daL = async (l) => (l ? (await store.getTp(l.tp_id))?.du_an_id || null : null); // dự án của dòng HĐ / PL đầu vào
  // V06.26.11.26: TĐ2 / TĐ3 đã trình / đã duyệt -> khoá số liệu của thời điểm đó (dự trù VÀ HĐ / PL)
  //  TĐ2: đợt điều chỉnh HĐ / PL (doanh thu, HĐ đầu vào), điều chỉnh dự trù (cả bảng DT-CP TĐ2), đóng / mở gói, % gián tiếp / tài chính TĐ2
  //  TĐ3: số quyết toán văn bản, chốt quyết toán HĐ, quyết toán nhóm dự trù, số chốt khoản
  {
    const KHOA = (k, tt) => (tt === 'duyet' ? `TĐ${k} đã duyệt – đang khoá. Muốn sửa: Mở khoá TĐ${k} (Quản trị / Lãnh đạo, cần Passcode).` : `TĐ${k} đang chờ duyệt – không sửa số TĐ${k}. Người duyệt trả lại thì sửa được.`);
    const ttK = async (duAnId, k) => { const d = duAnId && (await store.getProject(Number(duAnId))); const t = d?.[`td${k}_tt`]; return ['trinh', 'duyet'].includes(t) ? t : null; };
    const daRev = async (rid) => (await store.getRevenue(Number(rid)))?.du_an_id || null;
    const daTpLine = async (lid) => { const l = await store.getTpLine(Number(lid)); return l ? (await store.getTp(l.tp_id))?.du_an_id || null : null; };
    let k = 0, da = null;
    // ---- TĐ2 ----
    if (req.method === 'POST' && p === '/dieu-chinh') { k = 2; da = (await vanBanOf(b.loai, Number(b.vb_id)))?.du_an_id || null; }
    if ((req.method === 'PUT' || req.method === 'DELETE') && (m = p.match(/^\/dieu-chinh\/(\d+)$/))) { const x = await store.getDieuChinh(Number(m[1])); if (x) { k = 2; da = (await vanBanOf(x.loai, Number(x.vb_id)))?.du_an_id || null; } }
    if (req.method === 'POST' && (m = p.match(/^\/du-an\/(\d+)\/du-tru$/)) && b.loai === 'dc') { k = 2; da = Number(m[1]); }
    if (req.method === 'POST' && (m = p.match(/^\/du-an\/(\d+)\/du-tru$/)) && b.loai === 'qt') { k = 3; da = Number(m[1]); }
    if (req.method === 'POST' && (m = p.match(/^\/du-an\/(\d+)\/du-tru$/)) && b.loai === 'ky' && [2, 3].includes(Number(b.td_ps))) { k = Number(b.td_ps); da = Number(m[1]); }
    if ((req.method === 'PUT' || req.method === 'DELETE') && (m = p.match(/^\/du-tru\/(\d+)$/))) { const x = await store.getDuTru(Number(m[1]));
      if (x?.loai === 'dc') { k = 2; da = x.du_an_id; }
      else if (x?.loai === 'qt') { k = 3; da = x.du_an_id; }
      else if (x?.loai === 'ky' && Number(x.td_ps) > 1 && (req.method === 'DELETE' || 'so_tien' in b)) { k = Number(x.td_ps); da = x.du_an_id; }
      else if (x?.loai === 'ky' && req.method === 'PUT' && 'tinh_trang' in b && !('so_tien' in b)) { k = 2; da = x.du_an_id; } // đóng / mở gói -> đổi TĐ2
      else if (x?.loai === 'ky' && req.method === 'PUT' && 'gt_chot' in b && !('so_tien' in b)) { k = 3; da = x.du_an_id; } } // số chốt khoản -> TĐ3
    if (req.method === 'PUT' && (m = p.match(/^\/du-an\/(\d+)\/ty-le$/)) && ['pt_gt2', 'pt_tc2', 'tien_gt2', 'tien_tc2', 'ct_gt2', 'ct_tc2'].some((x) => x in b)) { k = 2; da = Number(m[1]); }
    // ---- TĐ3 ----
    if ((m = p.match(/^\/doanh-thu\/(\d+)\/(qt|quyet-toan)$/)) && (req.method === 'PUT' || req.method === 'DELETE')) { k = 3; da = await daRev(m[1]); }
    if ((m = p.match(/^\/tp-hd-pl\/(\d+)\/qt$/)) && (req.method === 'PUT' || req.method === 'DELETE')) { k = 3; da = await daTpLine(m[1]); }
    if (k && da) { const t = await ttK(da, k); if (t) return res.status(423).json({ errors: [KHOA(k, t)], mo_td: t === 'duyet' ? { da: Number(da), k } : null }); } // V17: trang hỏi mở khoá TĐ luôn
    // V03.28.11.26: ghi / sửa / xoá tiền đã chi -> tính vào TĐ của lần chi (không sớm hơn TĐ của khoản) và các TĐ sau: TĐ nào đã trình / duyệt thì khoá
    let kc = 0, dac = null;
    if (req.method === 'POST' && (m = p.match(/^\/du-an\/(\d+)\/chi-phi$/))) { dac = Number(m[1]); kc = Number(b.td_ps) > 1 ? Number(b.td_ps) : 1;
      if (b.goi_id) kc = Math.max(kc, Number((await store.getDuTru(Number(b.goi_id)))?.td_ps) || 1); }
    if ((req.method === 'PUT' || req.method === 'DELETE') && (m = p.match(/^\/chi-phi\/(\d+)$/))) { const c = await store.getCostRef(Number(m[1]));
      if (c) { dac = c.du_an_id; kc = Number(c.td_ps) || 1; if (c.goi_id) kc = Math.max(kc, Number((await store.getDuTru(c.goi_id))?.td_ps) || 1); } }
    if (kc && dac) { const d = await store.getProject(Number(dac));
      // V04.28.11.26 (người dùng chọn "tự chuyển"): THÊM chi mà TĐ đó đã trình / duyệt -> tự ghi vào TĐ kế tiếp còn mở (TĐ sau vẫn kiểm khoá)
      if (req.method === 'POST') { let j = kc; while (j <= 3 && ['trinh', 'duyet'].includes(d?.[`td${j}_tt`])) j++; if (j > kc && j <= 3) { req.body.td_ps = j; kc = j; } }
      for (let j = kc; j <= 3; j++) { const t = d?.[`td${j}_tt`]; if (['trinh', 'duyet'].includes(t)) return res.status(423).json({ errors: [`${KHOA(j, t)} (Tiền chi này tính vào TĐ${j}${j > kc ? '' : ''}.)`], mo_td: t === 'duyet' ? { da: Number(dac), k: j } : null }); } }
  }
  if ((m = p.match(/^\/doanh-thu\/(\d+)\/qt$/))) {
    const v = await vbDt(m[1]); if (!v) return bad(res, 'Không tìm thấy HĐ / PL', 404);
    if (req.method === 'PUT' && coQt(v.r) && !daMo(v.r.du_an_id)) return khoaDa(res, VB_KHOA_MSG(v.r.so_hieu), v.r.du_an_id);
    if (req.method === 'DELETE') { if (!coQt(v.r)) return bad(res, `${v.r.so_hieu} chưa có số quyết toán – không cần mở khoá`); if (!(await requirePasscode(req, res))) return; }
    return next();
  }
  if ((req.method === 'PUT' || req.method === 'DELETE') && (m = p.match(/^\/doanh-thu\/(\d+)$/))) {
    const v = await vbDt(m[1]); if (v && coQt(v.r) && !daMo(v.r.du_an_id)) return khoaDa(res, VB_KHOA_MSG(v.r.so_hieu), v.r.du_an_id);
  }
  if (req.method === 'POST' && p === '/dieu-chinh' && b.loai === 'dt') { const v = await vbDt(b.vb_id); if (v && coQt(v.r) && !daMo(v.r.du_an_id)) return khoaDa(res, VB_KHOA_MSG(v.r.so_hieu), v.r.du_an_id); }
  if ((req.method === 'PUT' || req.method === 'DELETE') && (m = p.match(/^\/dieu-chinh\/(\d+)$/))) {
    const d = await store.getDieuChinh(Number(m[1]));
    if (d?.loai === 'dt') { const v = await vbDt(d.vb_id); if (v && coQt(v.r) && !daMo(v.r.du_an_id)) return khoaDa(res, VB_KHOA_MSG(v.r.so_hieu), v.r.du_an_id); }
    if (d?.loai === 'tp') { const l = await store.getTpLine(d.vb_id); if (l && l.gia_tri_qt !== null && !daMo(await daL(l))) return khoaDa(res, VB_KHOA_MSG(l.ma_loai), await daL(l)); }
  }
  // HĐ đầu vào: dòng HĐ / PL đã có số quyết toán -> khoá dòng; mọi dòng đã có số -> đóng HĐ (không thêm PL)
  if ((m = p.match(/^\/tp-hd-pl\/(\d+)\/qt$/))) {
    const l = await store.getTpLine(Number(m[1])); if (!l) return bad(res, 'Không tìm thấy dòng HĐ/PL', 404);
    if (req.method === 'PUT' && l.gia_tri_qt !== null && !daMo(await daL(l))) return khoaDa(res, VB_KHOA_MSG(l.ma_loai), await daL(l));
    if (req.method === 'DELETE') { if (l.gia_tri_qt === null) return bad(res, `${l.ma_loai} chưa có số quyết toán – không cần mở khoá`); if (!(await requirePasscode(req, res))) return; }
    return next();
  }
  if ((req.method === 'PUT' || req.method === 'DELETE') && (m = p.match(/^\/tp-hd-pl\/(\d+)$/))) {
    const l = await store.getTpLine(Number(m[1])); if (l && l.gia_tri_qt !== null && !daMo(await daL(l))) return khoaDa(res, VB_KHOA_MSG(l.ma_loai), await daL(l));
  }
  if (req.method === 'POST' && p === '/dieu-chinh' && b.loai === 'tp') { const l = await store.getTpLine(Number(b.vb_id)); if (l && l.gia_tri_qt !== null && !daMo(await daL(l))) return khoaDa(res, VB_KHOA_MSG(l.ma_loai), await daL(l)); }
  if (req.method === 'POST' && (m = p.match(/^\/thau-phu\/(\d+)\/hd-pl$/))) {
    const t = await store.getTp(Number(m[1]));
    const ls = t ? (await store.listTp(t.du_an_id)).lines.filter((l) => l.tp_id === t.id) : [];
    if (ls.length && ls.every((l) => l.gia_tri_qt !== null && l.gia_tri_qt !== undefined) && !daMo(t.du_an_id)) return bad(res, `HĐ ${t.so_ma} đã quyết toán hết HĐ và PL – đã đóng, không thêm phụ lục. Muốn thêm: mở khoá 1 văn bản ở tab TĐ3 (cần Passcode).`, 423);
  }
  // V01.26: TĐ1 đã trình / đã duyệt -> khoá dự trù TĐ1 (gói, khoản, bảng DT-CP, dự trù nhanh TĐ1). Khoản phát sinh TĐ2 (TĐ1 = 0), điều chỉnh, đóng, chốt vẫn làm được.
  {
    const KHOA1 = (tt) => (tt === 'duyet' ? 'TĐ1 đã duyệt – đang khoá (giá cơ sở). Muốn sửa: Mở khoá TĐ1 (Quản trị / Lãnh đạo, cần Passcode).' : 'TĐ1 đang chờ duyệt – không sửa dự trù TĐ1. Người duyệt trả lại thì sửa được.');
    let tt = null, da1 = null;
    const ttCua = async (duAnId) => { da1 = Number(duAnId) || null; const d = duAnId && (await store.getProject(Number(duAnId))); return d && ['trinh', 'duyet'].includes(d.td1_tt) ? d.td1_tt : null; };
    if (req.method === 'POST' && (m = p.match(/^\/du-an\/(\d+)\/du-tru$/)) && b.loai === 'ky' && !(Number(b.td_ps) > 1) && Number(String(b.so_tien ?? 0).replace(/[.,\s]/g, '')) !== 0) tt = await ttCua(m[1]);
    if ((req.method === 'PUT' || req.method === 'DELETE') && (m = p.match(/^\/du-tru\/(\d+)$/))) { const x = await store.getDuTru(Number(m[1]));
      if (x && x.loai === 'ky' && !(Number(x.td_ps) > 1) && (req.method === 'DELETE' ? Number(x.so_tien) !== 0 : 'so_tien' in b)) tt = await ttCua(x.du_an_id); }
    if (req.method === 'PUT' && (m = p.match(/^\/du-an\/(\d+)\/ty-le$/)) && ['pt_gt1', 'pt_tc1', 'tien_gt1', 'tien_tc1', 'ct_gt1', 'ct_tc1'].some((k) => k in b)) tt = await ttCua(m[1]);
    if (tt) return res.status(423).json({ errors: [KHOA1(tt)], mo_td: tt === 'duyet' ? { da: da1, k: 1 } : null });
  }
  // Dự trù: nhóm đã có quyết toán (TĐ3) -> khoá nhóm; mở khoá = xóa dòng quyết toán (cần Passcode)
  if ((m = p.match(/^\/du-an\/(\d+)\/du-tru$/)) && req.method === 'POST') {
    const ds = (await store.listDuTru(Number(m[1]))).filter((x) => x.nhom === b.nhom);
    if (ds.some((x) => x.loai === 'qt') && !daMo(Number(m[1]))) return khoaDa(res, NHOM_KHOA_MSG, m[1]);
  }
  if ((req.method === 'PUT' || req.method === 'DELETE') && (m = p.match(/^\/du-tru\/(\d+)$/))) {
    const x = await store.getDuTru(Number(m[1]));
    if (x) {
      const coQtNhom = (await store.listDuTru(x.du_an_id)).some((y) => y.nhom === x.nhom && y.loai === 'qt');
      if (x.loai === 'qt' && req.method === 'DELETE') { if (!(await requirePasscode(req, res))) return; return next(); }
      if (coQtNhom && !daMo(x.du_an_id)) return khoaDa(res, NHOM_KHOA_MSG, x.du_an_id);
    }
  }
  // Chốt / mở chốt quyết toán
  if (req.method === 'PUT' && (m = p.match(/^\/doanh-thu\/(\d+)\/quyet-toan$/))) {
    const head = await store.getRevenue(Number(m[1]));
    if (!head || head.loai !== 'hd' || head.ma_loai !== 'HĐ') return next();
    const g = await nhomHd(head.du_an_id, head.so_ma);
    const dong = b.dong === true || b.dong === 'true', daChot = Boolean(g.head?.qt_dong);
    if (daChot && dong && !daMo(head.du_an_id)) return khoaDa(res, KHOA_MSG(head.so_ma), head.du_an_id);
    if (daChot && !dong) { if (!(await requirePasscode(req, res))) return; return next(); } // mở khoá
    if (dong) {
      const co = new Map((Array.isArray(b.items) ? b.items : []).map((x) => [Number(x?.id), String(x?.gt_qt ?? '').trim()]));
      const thieu = g.ds.filter((r) => !co.get(r.id));
      if (thieu.length) return bad(res, `Chưa chốt quyết toán: ${thieu.map((r) => r.ma_loai === 'HĐ' ? 'HĐ' : r.ma_loai).join(', ')} của HĐ ${head.so_ma} chưa có số quyết toán. Nhập đủ số quyết toán cho HĐ và tất cả phụ lục rồi chốt lại.`);
    }
    return next();
  }
  // Sửa / xóa dòng HĐ / PL của HĐ đã chốt
  if ((req.method === 'PUT' || req.method === 'DELETE') && (m = p.match(/^\/doanh-thu\/(\d+)$/))) {
    const h = await khoaCua(await store.getRevenue(Number(m[1]))); if (h && !daMo(h.du_an_id)) return khoaDa(res, KHOA_MSG(h.so_ma), h.du_an_id);
  }
  // Thêm PL mới cho HĐ đã chốt
  if (req.method === 'POST' && (m = p.match(/^\/du-an\/(\d+)\/doanh-thu$/)) && b.loai === 'hd' && b.so_ma) {
    const g = await nhomHd(Number(m[1]), b.so_ma); if (g.head?.qt_dong && !daMo(Number(m[1]))) return khoaDa(res, KHOA_MSG(g.head.so_ma), m[1]);
  }
  // Đợt điều chỉnh của văn bản thuộc HĐ đã chốt
  if (req.method === 'POST' && p === '/dieu-chinh' && b.loai === 'dt') {
    const h = await khoaCua(await store.getRevenue(Number(b.vb_id))); if (h && !daMo(h.du_an_id)) return khoaDa(res, KHOA_MSG(h.so_ma), h.du_an_id);
  }
  if ((req.method === 'PUT' || req.method === 'DELETE') && (m = p.match(/^\/dieu-chinh\/(\d+)$/))) {
    const d = await store.getDieuChinh(Number(m[1]));
    if (d?.loai === 'dt') { const h = await khoaCua(await store.getRevenue(d.vb_id)); if (h && !daMo(h.du_an_id)) return khoaDa(res, KHOA_MSG(h.so_ma), h.du_an_id); }
  }
  next();
}));
// ===================== KHOÁ SỐ DỰ ÁN KHI CÒN LẠI = 0 (V02.19.11.26) =====================
// Đã có doanh thu, còn phải thu = 0 và còn phải chi = 0 (cùng số Báo cáo mục III) -> khoá nhập số liệu của cả dự án.
// V16.27.11.26: mở khoá bằng Passcode 1 LẦN = mở mọi khoá số của dự án (còn lại = 0, HĐ / PL / nhóm đã quyết toán, HĐ đầu vào trả đủ);
//  giữ mở tới khi bấm Khoá lại – lưu ở cài đặt "mo_khoa_du_an" (không mất khi cập nhật bản mới). Khoá TĐ đã trình / duyệt giữ riêng.
const daMoKhoa = new Set();
async function napMoKhoa() { try { const v = (await store.getSettings()).mo_khoa_du_an; daMoKhoa.clear(); for (const x of JSON.parse(v || '[]')) daMoKhoa.add(Number(x)); } catch { /* giữ trống */ } }
const luuMoKhoa = () => store.saveSettings({ mo_khoa_du_an: JSON.stringify([...daMoKhoa]) });
async function baoCaoDa(p) {
  const [rev, tienVe, cost, tp, duTru] = await Promise.all([store.listRevenue(p.id), store.listTienVe(p.id), store.listCost(p.id), store.listTp(p.id), store.listDuTru(p.id)]);
  return projectReport(p, { rev: sortRevenue(rev).map(calcLine), tienVe: sortTienVe(tienVe), cost: sortCost(cost).map(costLine), tp: buildContracts(tp), duTru });
}
const daMo = (id) => daMoKhoa.has(Number(id));
async function daKhoaSo(duAnId) {
  if (!duAnId || daMo(duAnId)) return false;
  const p = await store.getProject(duAnId); if (!p) return false;
  return Boolean((await baoCaoDa(p)).con_lai?.khoa);
}
const DA_KHOA_MSG = (ma) => `Dự án ${ma} đã thu đủ, chi đủ (còn lại = 0) – đang khoá nhập số liệu. Muốn sửa: bấm 🔓 Mở khoá dự án (Passcode – mở 1 lần cho cả dự án).`;
api.use(wrap(async (req, res, next) => {
  if (req.noiBo !== undefined || !req.user || !['POST', 'PUT', 'DELETE'].includes(req.method)) return next();
  const r = DUYET_TRUOC.find(([m, re]) => m === req.method && re.test(req.path));
  if (!r) return next();
  const tim = r[4], kind = r[3], id = Number(req.path.match(r[1])[1]) || 0, body = req.body || {};
  let du_an_id = null;
  if (tim === 'p') du_an_id = id;
  else if (tim === 'tp') du_an_id = (await store.getTp(id))?.du_an_id || null;
  else if (tim === 'vb') du_an_id = (await vanBanOf(body.loai, Number(body.vb_id)))?.du_an_id || null;
  else if (tim === 'r') { const before = await store.auditInfo(kind, id); du_an_id = before ? (await store.listProjects()).find((x) => x.ma_du_an === before.ma_du_an)?.id || null : null; }
  else if (kind === 'sddk') du_an_id = Number(body.du_an_id) || null;
  if (du_an_id && (await daKhoaSo(du_an_id))) { const p = await store.getProject(du_an_id); return khoaDa(res, DA_KHOA_MSG(p?.ma_du_an || ''), du_an_id); }
  next();
}));
const soTien = (x) => { const n = Number(String(x ?? '').replace(/[.,\s]/g, '')); return Number.isFinite(n) && String(x ?? '').trim() !== '' ? n : null; };
api.use(wrap(async (req, res, next) => {
  if (req.noiBo !== undefined || !req.user || !['POST', 'PUT', 'DELETE'].includes(req.method)) return next();
  const r = DUYET_TRUOC.find(([m, re]) => m === req.method && re.test(req.path));
  if (!r || laDuyet(req)) return next(); // không thuộc diện duyệt / người có quyền duyệt -> ghi ngay
  const [method, re, doi_tuong, kind, tim, roles] = r;
  if (!roles.includes(req.user.role)) return bad(res, 'Bạn không có quyền thực hiện thao tác này', 403);
  const m = req.path.match(re), id = Number(m[1]) || 0, body = { ...(req.body || {}) };
  let du_an_id = null, before = null, ban_ghi_id = null;
  if (tim === 'p') { const p = await store.getProject(id); if (!p) return bad(res, 'Không tìm thấy dự án', 404); du_an_id = p.id; }
  if (tim === 'tp') { const t = await store.getTp(id); if (!t) return bad(res, 'Không tìm thấy hợp đồng đầu vào', 404); du_an_id = t.du_an_id; }
  if (tim === 'vb') { const v = await vanBanOf(body.loai, Number(body.vb_id)); if (!v) return bad(res, 'Không tìm thấy HĐ / PL', 404); du_an_id = v.du_an_id; }
  if (tim === 'r') {
    before = await store.auditInfo(kind, id);
    if (!before) return bad(res, 'Không tìm thấy dòng số liệu (có thể đã bị xóa)', 404);
    ban_ghi_id = id;
    du_an_id = (await store.listProjects()).find((p) => p.ma_du_an === before.ma_du_an)?.id || null;
  }
  if (kind === 'sddk') du_an_id = Number(body.du_an_id) || null;
  // Kiểm tra dữ liệu lúc gửi
  let data = null;
  if (method !== 'DELETE' && KIEM[kind]) { const v = KIEM[kind](body, method, before); if (v.errors.length) return bad(res, v.errors); data = v.data; }
  // Xóa HĐ / PL, HĐ thầu phụ: kiểm tra Passcode NGAY lúc gửi (không lưu Passcode vào hồ sơ)
  if (method === 'DELETE' && (kind === 'thau_phu' || kind === 'tp_hd_pl' || (kind === 'doanh_thu' && (await store.getRevenue(id))?.loai === 'hd'))) {
    if (!(await requirePasscode(req, res))) return;
  }
  delete body.passcode;
  // Nội dung hồ sơ: trước → sau
  const hanh_dong = method === 'POST' ? 'Thêm' : method === 'DELETE' ? 'Xóa' : 'Sửa';
  let noi_dung = '';
  if (kind === 'td') noi_dung = method === 'DELETE' ? `Xóa số liệu TĐ${m[2]}` : `Chốt / sửa TĐ${m[2]}: DT ${audit.money(soTien(body.dt))} · CP ${audit.money(soTien(body.cp))}${body.ngay ? ' · ngày ' + String(body.ngay).split('-').reverse().join('/') : ''}`;
  else if (kind === 'bh') noi_dung = ['DT-CP dự kiến / BH-Khác', body.ns_cp !== undefined && `DT-CP dự kiến: ${audit.money(soTien(body.ns_cp))}`, body.bh_khac !== undefined && `BH/Khác: ${audit.money(soTien(body.bh_khac))}`].filter(Boolean).join(' | ');
  else if (kind === 'dieu_chinh' && method === 'POST') { const v = await vanBanOf(body.loai, Number(body.vb_id)); noi_dung = `Đợt điều chỉnh ${body.loai === 'tp' ? 'HĐ đầu vào' : 'doanh thu'} ${v?.so_hieu || ''} · ${data.so_tien > 0 ? '+' : ''}${audit.money(data.so_tien)}${data.noi_dung ? ' · ' + data.noi_dung : ''}`; }
  else if ((kind === 'qt_vb' || kind === 'qt_tp') && method === 'PUT') noi_dung = `${audit.describe(kind, before)} | Nhập số quyết toán ${audit.money(data.gt_qt)} -> khoá văn bản`;
  else if (kind === 'qt_vb' || kind === 'qt_tp') noi_dung = `${audit.describe(kind, before)} | Mở khoá: bỏ số quyết toán`;
  else if (kind === 'qt_dt') noi_dung = `${audit.describe('qt_dt', before)} | ${data.dong ? 'Đóng' : 'Mở'} quyết toán${data.ngay_qt ? ' ngày ' + String(data.ngay_qt).split('-').reverse().join('/') : ''} · ${data.items.filter((x) => x.gt_qt !== null).length}/${data.items.length} văn bản có số QT`;
  else if (kind === 'ty_le') { const f = (x) => (x === undefined || x === null || String(x).trim() === '' ? '—' : String(x).replace('.', ',') + '%');
    noi_dung = `Dự trù % doanh thu – gián tiếp TĐ1 ${f(body.pt_gt1)} · TĐ2 ${f(body.pt_gt2)} · tài chính TĐ1 ${f(body.pt_tc1)} · TĐ2 ${f(body.pt_tc2)}`; }
  else if (kind === 'sddk') noi_dung = `${du_an_id ? 'Số dư đầu kỳ dự án' : 'Số dư đầu kỳ chung (công ty)'}: ${audit.money(soTien(body.so_tien))}`;
  else if (method === 'POST') noi_dung = audit.describe(kind, { ...data, tp: data?.so_ma || '', hd: '', so_hieu: [data?.ma_loai, data?.so_ma || data?.so_hieu].filter(Boolean).join(' ') }) || doi_tuong;
  else if (method === 'PUT') { const d = audit.diff(kind, before, { ...before, ...data }); noi_dung = audit.describe(kind, before) + (d ? ` | ${d}` : ''); }
  else noi_dung = audit.describe(kind, before);
  if (kind === 'thau_phu' && method === 'POST' && data?.gia_tri !== undefined) noi_dung += ` · HĐ gốc ${audit.money(data.gia_tri)}`;
  const tien = (kind === 'qt_vb' || kind === 'qt_tp') ? (method === 'PUT' ? data.gt_qt : before?.gt_qt ?? null) : kind === 'qt_dt' ? data.items.reduce((a, x) => a + (x.gt_qt || 0), 0) : method === 'DELETE' ? (before?.gia_tri ?? before?.so_tien ?? null)
    : kind === 'td' ? soTien(body.cp) : kind === 'sddk' ? soTien(body.so_tien) : kind === 'bh' ? soTien(body.bh_khac) : kind === 'ty_le' ? null
      : (data?.gia_tri ?? data?.so_tien ?? null);
  const du_an = du_an_id ? (await store.listProjects()).find((p) => p.id === du_an_id)?.ma_du_an || '' : before?.ma_du_an || '';
  const hs = await store.addDuyet({ hanh_dong, doi_tuong, loai: kind, ban_ghi_id, du_an, du_an_id, noi_dung: noi_dung.slice(0, 1000), so_tien: tien === null ? null : Math.round(tien),
    nguoi_nhap_id: req.user.id, nguoi_nhap: req.user.username, ho_ten_nhap: req.user.full_name || '', yeu_cau: { method, path: req.path, body } });
  audit.log(req, 'Gửi duyệt', doi_tuong, `${hanh_dong} · ${noi_dung}`.slice(0, 1000), { du_an });
  dyBao({ loai: 'gui', uid: req.user.id, du_an_id });
  res.status(202).json({ cho_duyet: true, id: hs.id, thong_bao: `Đã gửi duyệt: ${hanh_dong.toLowerCase()} ${doi_tuong.toLowerCase()}. Số liệu chưa tính vào tổng cho tới khi Quản trị / Lãnh đạo duyệt.` });
}));
// Kênh đẩy thông báo tức thì (Server-Sent Events): có hồ sơ mới / duyệt / từ chối / hủy -> mọi máy đang mở web cập nhật ngay, không chờ 30 giây
const dyKenh = new Set();
function dyBao(d) {
  const msg = `event: duyet\ndata: ${JSON.stringify({ ...d, t: Date.now() })}\n\n:${' '.repeat(512)}\n\n`; // đệm để không bị giữ lại ở máy chủ trung gian
  for (const c of dyKenh) { try { c.write(msg); } catch { dyKenh.delete(c); } }
}
// Ghi lại yêu cầu gốc khi duyệt (gửi tới chính máy chủ, dưới tên người nhập)
async function ghiYeuCau(hs, approver) {
  const y = typeof hs.yeu_cau === 'string' ? JSON.parse(hs.yeu_cau) : hs.yeu_cau;
  const u = hs.nguoi_nhap_id && (await store.getUserById(hs.nguoi_nhap_id));
  const uid = u && u.active !== false ? u.id : approver.id; // người nhập đã bị khóa -> ghi dưới tên người duyệt
  const r = await fetch(`http://127.0.0.1:${PORT}/api${y.path}`, { method: y.method,
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch', 'X-Noi-Bo': NOI_BO, 'X-Noi-Bo-User': String(uid) },
    body: y.method === 'GET' ? undefined : JSON.stringify(y.body || {}) });
  const b = await r.json().catch(() => ({}));
  return r.ok ? { ok: true, id: Number(b?.id) || null } : { ok: false, loi: (b.errors || ['Lỗi ' + r.status]).join('; ') };
}
// V01.01.12.26: gửi 1 lệnh ghi nội bộ dưới tên người dùng (qua đủ các bước khoá như nhập tay; không qua hàng chờ duyệt) – dùng cho tự tăng gói
async function goiNoiBo(y, uid) { return ghiYeuCau({ yeu_cau: y, nguoi_nhap_id: uid }, { id: uid }); }
// Hồ sơ tự động cho thao tác KHÔNG phải chờ (Quản trị / Lãnh đạo tự nhập, thông tin dự án…) – để có lịch sử. Không tạo khi đang ghi lúc duyệt.
const KHONG_DUYET = new Set(['Tài khoản', 'Cài đặt', 'Liên hệ', 'Mục tiêu năm', 'Dữ liệu mẫu', 'Cá nhân', 'Ảnh công trình']);
audit.onGhi(({ req, hanh_dong, doi_tuong, kind, ban_ghi_id, du_an, noi_dung }) => {
  if (req.user && req.noiBo === undefined && !KHONG_DUYET.has(doi_tuong)) dyBao({ loai: 'ghi', uid: req.user.id, du_an });
  if (!req.user || req.noiBo !== undefined || KHONG_DUYET.has(doi_tuong)) return;
  const tu = QUYEN.duyet.includes(req.user.role);
  store.addDuyet({ hanh_dong, doi_tuong, loai: kind || '', ban_ghi_id, du_an, noi_dung, nguoi_nhap_id: req.user.id, nguoi_nhap: req.user.username, ho_ten_nhap: req.user.full_name || '',
    ...(tu ? { trang_thai: 'duyet', nguoi_duyet_id: req.user.id, nguoi_duyet: req.user.full_name || req.user.username, ly_do: 'Tự duyệt (người nhập có quyền duyệt)' } : {}) })
    .catch((e) => console.error('Lỗi tạo hồ sơ duyệt:', e.message));
});
api.use(audit.middleware); // ghi nhật ký mọi thao tác thêm / sửa / xóa

// ---------- Phê duyệt ----------
// Số hồ sơ để hiện chuông / số trên tab: người duyệt = số chờ duyệt; người nhập = số của mình bị từ chối trong 7 ngày, số đang chờ
api.get('/duyet/dem', quyen('nop'), wrap(async (req, res) => {
  const out = { la_duyet: laDuyet(req), cua_toi_cho: await store.countDuyet('cho', req.user.id), cua_toi_tu_choi: await store.countDuyet('tu_choi', req.user.id, 7) };
  if (out.la_duyet) out.cho = await store.countDuyet('cho');
  res.json(out);
}));
// Danh sách: ?tt=cho|duyet|tu_choi (trống = tất cả) &q= &trang= ; người nhập chỉ xem hồ sơ của mình
api.get('/duyet', quyen('nop'), wrap(async (req, res) => {
  const tt = ['cho', 'duyet', 'tu_choi', 'huy'].includes(req.query.tt) ? req.query.tt : '';
  const trang = Math.max(0, Math.min(1000, Number(req.query.trang) || 0)), LIM = 50;
  const du_an_id = parseId(req.query.du_an); // mục "Chờ duyệt" trong Nhập liệu: mọi hồ sơ của dự án đó
  const r = await store.listDuyet({ tt, du_an_id, q: String(req.query.q || '').trim().slice(0, 100),
    nguoi_nhap_id: du_an_id || (laDuyet(req) && req.query.cua_toi !== '1') ? null : req.user.id, limit: LIM, offset: trang * LIM });
  r.rows = r.rows.map(({ yeu_cau, ...x }) => x); // không trả yêu cầu gốc ra trình duyệt
  res.json({ ...r, trang, moi_trang: LIM, la_duyet: laDuyet(req) });
}));
// Nhãn "Chờ duyệt" / "Bị từ chối" trên các dòng số liệu ở trang nhập liệu
api.get('/duyet/nhan', quyen('nop'), wrap(async (_req, res) => res.json(await store.nhanDuyet())));
// Duyệt / từ chối: { ids: [..], hanh_dong: 'duyet' | 'tu_choi', ly_do }
api.post('/duyet/xu-ly', quyen('duyet'), wrap(async (req, res) => {
  const ids = [...new Set((Array.isArray(req.body?.ids) ? req.body.ids : []).map(Number).filter((x) => Number.isInteger(x) && x > 0))].slice(0, 1000);
  const hd = req.body?.hanh_dong === 'tu_choi' ? 'tu_choi' : req.body?.hanh_dong === 'duyet' ? 'duyet' : null;
  const ly_do = String(req.body?.ly_do || '').replace(/[<>]/g, '').trim().slice(0, 500);
  if (!ids.length || !hd) return bad(res, 'Chưa chọn hồ sơ hoặc thao tác không hợp lệ');
  if (hd === 'tu_choi' && !ly_do) return bad(res, 'Từ chối cần ghi lý do');
  const ten = req.user.full_name || req.user.username, xong = [], loi = [];
  for (const id of ids.sort((a, b) => a - b)) { // theo thứ tự gửi: thêm trước, sửa / xóa sau
    const hs = await store.getDuyet(id);
    if (!hs || hs.trang_thai !== 'cho') continue;
    if (hd === 'duyet' && hs.yeu_cau) { // ghi vào số liệu
      const g = await ghiYeuCau(hs, req.user).catch((e) => ({ ok: false, loi: e.message }));
      if (!g.ok) { await store.capNhatDuyet(id, { loi: g.loi.slice(0, 500) }); loi.push(`${hs.hanh_dong} ${hs.doi_tuong}${hs.du_an ? ' · ' + hs.du_an : ''}: ${g.loi}`); continue; }
      const r2 = await store.capNhatDuyet(id, { trang_thai: 'duyet', ban_ghi_id: hs.hanh_dong === 'Thêm' ? g.id : null, nguoi_duyet_id: req.user.id, nguoi_duyet: ten, ly_do, loi: '' });
      if (r2) xong.push(r2);
    } else {
      const r2 = await store.capNhatDuyet(id, { trang_thai: hd, nguoi_duyet_id: req.user.id, nguoi_duyet: ten, ly_do });
      if (r2) xong.push(r2);
    }
  }
  for (const r of xong.slice(0, 200)) {
    audit.log(req, hd === 'duyet' ? 'Duyệt' : 'Từ chối', 'Phê duyệt', `${r.hanh_dong} ${r.doi_tuong}${r.du_an ? ' · ' + r.du_an : ''} (người nhập ${r.ho_ten_nhap || r.nguoi_nhap})${ly_do ? ' | Lý do: ' + ly_do : ''}`);
  }
  if (xong.length > 200) audit.log(req, hd === 'duyet' ? 'Duyệt' : 'Từ chối', 'Phê duyệt', `… và ${xong.length - 200} hồ sơ khác`);
  if (xong.length || loi.length) dyBao({ loai: hd, uid: req.user.id, ghi: hd === 'duyet' && xong.length > 0 });
  res.json({ ok: !loi.length, so: xong.length, loi });
}));
// Thử đường truyền tức thì (công khai, không chứa số liệu): 3 nhịp cách nhau 1 giây rồi đóng
app.get('/su-kien-thu', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
  res.flushHeaders?.(); res.write(':' + ' '.repeat(2048) + '\n\n');
  let n = 0; const t = setInterval(() => { res.write(`data: nhip ${++n} ${Date.now()}\n\n:${' '.repeat(512)}\n\n`); if (n >= 3) { clearInterval(t); res.end(); } }, 1000);
  req.on('close', () => clearInterval(t));
});
// Kết nối nhận thông báo tức thì (trình duyệt tự nối lại khi rớt mạng); nhịp giữ kết nối 20 giây
api.get('/duyet/su-kien', quyen('nop'), (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no', Connection: 'keep-alive' });
  res.flushHeaders?.();
  res.write(':' + ' '.repeat(2048) + '\nretry: 3000\n\n'); // đệm 2 KB đầu: đẩy qua bộ đệm của máy chủ trung gian (Railway) ngay
  if (dyKenh.size > 500) { res.end(); return; } // giới hạn số kết nối
  dyKenh.add(res);
  const nhip = setInterval(() => { try { res.write(': nhip\n\n'); } catch { /* đã đóng */ } }, 20000);
  req.on('close', () => { clearInterval(nhip); dyKenh.delete(res); });
});
// Hủy hồ sơ còn chờ: người nhập tự hủy nội dung nhập sai (chưa duyệt -> chưa ghi gì vào số liệu) hoặc người duyệt hủy. Ghi nhật ký.
api.post('/duyet/huy', quyen('nop'), wrap(async (req, res) => {
  const ids = [...new Set((Array.isArray(req.body?.ids) ? req.body.ids : []).map(Number).filter((x) => Number.isInteger(x) && x > 0))].slice(0, 500);
  if (!ids.length) return bad(res, 'Chưa chọn hồ sơ');
  let so = 0;
  for (const id of ids) {
    const hs = await store.getDuyet(id);
    if (!hs || hs.trang_thai !== 'cho') continue;
    if (hs.nguoi_nhap_id !== req.user.id && !laDuyet(req)) return bad(res, 'Chỉ người nhập hoặc người duyệt được hủy hồ sơ này', 403);
    const tu = hs.nguoi_nhap_id === req.user.id;
    const r = await store.capNhatDuyet(id, { trang_thai: 'huy', nguoi_duyet_id: req.user.id, nguoi_duyet: req.user.full_name || req.user.username,
      ly_do: tu ? 'Người nhập tự hủy (chưa duyệt, chưa tính vào số liệu)' : 'Người duyệt hủy' });
    if (r) { so++; dyBao({ loai: 'huy', uid: req.user.id }); audit.log(req, 'Hủy gửi duyệt', 'Phê duyệt', `${hs.hanh_dong} ${hs.doi_tuong}${hs.du_an ? ' · ' + hs.du_an : ''} · ${hs.noi_dung}`.slice(0, 1000), { du_an: hs.du_an }); }
  }
  res.json({ ok: true, so });
}));

// ---------- Nhật ký hoạt động ----------
const SU_KIEN = { xuat_excel: 'Excel', xuat_pptx: 'PowerPoint', in_pdf: 'In / PDF', xuat_csv: 'CSV' };
const LOG_PAGE_DEPTH = 10000; // xem theo trang tối đa 10.000 dòng mới nhất (sâu hơn: lọc theo ngày hoặc xuất CSV)
api.post('/nhat-ky/su-kien', wrap(async (req, res) => {
  const loai = SU_KIEN[req.body?.loai];
  if (!loai) return bad(res, 'Sự kiện không hợp lệ');
  audit.log(req, 'Xuất báo cáo', 'Báo cáo', `${loai} · ${String(req.body?.pham_vi || '').replace(/[<>]/g, '').slice(0, 200)}`);
  res.json({ ok: true });
}));
api.get('/nhat-ky', quyen('nhat_ky'), wrap(async (req, res) => {
  const q = req.query;
  const date = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '');
  const limit = Math.min(500, Math.max(1, Number(q.limit) || 100));
  // Chuyển trang theo số: lấy page × limit dòng mới nhất rồi cắt trang; giới hạn độ sâu để không giải nén quá nhiều lưu trữ
  const page = q.before ? 1 : Math.min(Math.max(1, parseInt(q.page, 10) || 1), Math.max(1, Math.floor(LOG_PAGE_DEPTH / limit)));
  const rows = await store.listLogs({
    user_id: parseId(q.user_id), hanh_dong: audit.HANH_DONG.includes(q.hanh_dong) ? q.hanh_dong : '',
    q: String(q.q || '').trim().slice(0, 100), tu: date(q.tu), den: date(q.den), before: parseId(q.before), limit: page * limit,
  });
  res.json({ items: rows.slice((page - 1) * limit, page * limit), more: rows.length > page * limit, page, max_page: Math.max(1, Math.floor(LOG_PAGE_DEPTH / limit)),
    hanh_dong: audit.HANH_DONG, ...(q.before ? {} : { thong_ke: await store.logStats(), tai_khoan: (await store.listUsers()).map((u) => ({ id: u.id, username: u.username, full_name: u.full_name })) }) });
}));

api.get('/auth/me', (req, res) => res.json(req.user));

// ---------- Xác thực 2 lớp (tự bật / tắt ở mục Cá nhân; Quản trị gỡ giúp ở trang Tài khoản) ----------
const otpCho = new Map(); // userId -> { secret, het } khóa đang chờ xác nhận (10 phút)
api.get('/auth/2fa', wrap(async (req, res) => {
  const s = await store.getSettings();
  res.json({ bat: Boolean((await store.getTotp(req.user.id))?.totp_on), bat_buoc: batBuoc2Lop(s, req.user) });
}));
api.post('/auth/2fa/tao', wrap(async (req, res) => {
  if (req.user.khach) return bad(res, 'Tài khoản khách không dùng xác thực 2 lớp', 403);
  if (!(await auth.verifyPassword(String(req.body?.current_password || ''), await store.getPasswordHash(req.user.id)))) return bad(res, 'Mật khẩu hiện tại không đúng', 403);
  const secret = totp.newSecret();
  otpCho.set(req.user.id, { secret, het: Date.now() + 10 * 60e3 });
  const s = await store.getSettings();
  res.json({ khoa: secret.replace(/(.{4})/g, '$1 ').trim(), url: totp.otpauthUrl(secret, req.user.username, s.ten_he_thong || 'MyMoney') });
}));
api.post('/auth/2fa/bat', wrap(async (req, res) => {
  const c = otpCho.get(req.user.id);
  if (!c || c.het < Date.now()) return bad(res, 'Hết thời gian thiết lập, vui lòng bắt đầu lại');
  if (!totp.verify(c.secret, req.body?.ma_otp)) return bad(res, 'Mã 6 số không đúng – kiểm tra giờ trên điện thoại và nhập mã mới nhất');
  await store.setTotp(req.user.id, totp.seal(c.secret), true);
  otpCho.delete(req.user.id);
  audit.log(req, 'Sửa', 'Tài khoản', 'Bật xác thực 2 lớp');
  res.json({ ok: true });
}));
api.post('/auth/2fa/tat', wrap(async (req, res) => {
  if (batBuoc2Lop(await store.getSettings(), req.user)) return bad(res, 'Vai trò của bạn bắt buộc dùng xác thực 2 lớp – không tự tắt được', 403);
  const t = await store.getTotp(req.user.id);
  if (!t?.totp_on) return res.json({ ok: true });
  if (!(await auth.verifyPassword(String(req.body?.current_password || ''), await store.getPasswordHash(req.user.id)))) return bad(res, 'Mật khẩu hiện tại không đúng', 403);
  if (!totp.verify(totp.open(t.totp_secret), req.body?.ma_otp, req.user.id)) return bad(res, 'Mã 6 số không đúng');
  await store.setTotp(req.user.id, null, false);
  audit.log(req, 'Sửa', 'Tài khoản', 'Tắt xác thực 2 lớp');
  res.json({ ok: true });
}));


api.post('/auth/change-password', wrap(async (req, res) => {
  if (req.user.khach) return bad(res, 'Tài khoản khách không đổi được mật khẩu', 403);
  const { current_password, new_password } = req.body || {};
  const hash = await store.getPasswordHash(req.user.id);
  if (!(await auth.verifyPassword(current_password || '', hash))) return bad(res, 'Mật khẩu hiện tại không đúng');
  if (String(new_password) === String(current_password)) return bad(res, 'Mật khẩu mới phải khác mật khẩu hiện tại');
  const errors = passwordErrors(new_password, req.user.username);
  if (errors.length) return bad(res, errors);
  await store.updateUser(req.user.id, { password_hash: await auth.hashPassword(new_password) });
  await store.deleteUserSessions(req.user.id, req.sessionHash); // đăng xuất các thiết bị khác
  res.json({ ok: true });
}));

// ---------- Cài đặt hệ thống ----------
const PASSCODE_KEY = 'xoa_hd_passcode';
api.get('/settings', wrap(async (_req, res) => {
  const s = await store.getSettings();
  res.json({ ten_cong_ty: s.ten_cong_ty, ten_he_thong: s.ten_he_thong, passcode_set: Boolean(s[PASSCODE_KEY]) });
}));

// Đặt / đổi Passcode xóa HĐ/PL (chỉ Quản trị, phải nhập lại mật khẩu đăng nhập)
api.put('/settings/passcode', auth.requireRole('admin'), wrap(async (req, res) => {
  const { current_password, passcode, passcode2 } = req.body || {};
  const hash = await store.getPasswordHash(req.user.id);
  if (!(await auth.verifyPassword(current_password || '', hash))) return bad(res, 'Mật khẩu đăng nhập không đúng');
  if (String(passcode) !== String(passcode2)) return bad(res, 'Passcode nhập lại không khớp');
  const errors = passcodeErrors(passcode);
  if (errors.length) return bad(res, errors);
  await store.saveSettings({ [PASSCODE_KEY]: await auth.hashPassword(String(passcode)) });
  console.log(`[NHẬT KÝ] ${new Date().toISOString()} ${req.user.username} đã đặt/đổi Passcode xóa HĐ/PL`);
  res.json({ ok: true });
}));

// ---------- Bảo mật nâng cao (chỉ Quản trị) ----------
api.get('/settings/bao-mat', auth.requireRole('admin'), wrap(async (_req, res) => {
  const s = await store.getSettings();
  const ds = await store.listUsers();
  res.json({ bat_buoc_2_lop: s.bat_buoc_2_lop === '1', vai: VAI_BAT_BUOC_2_LOP,
    chua_bat: ds.filter((u) => u.active && !u.khach && VAI_BAT_BUOC_2_LOP.includes(u.role) && !u.totp_on).map((u) => u.full_name || u.username) });
}));
api.put('/settings/bao-mat', auth.requireRole('admin'), wrap(async (req, res) => {
  if (!(await auth.verifyPassword(String(req.body?.current_password || ''), await store.getPasswordHash(req.user.id)))) return bad(res, 'Mật khẩu đăng nhập không đúng');
  const bat = Boolean(req.body?.bat_buoc_2_lop);
  if (bat && !req.user.totp_on) return bad(res, 'Bạn cần tự bật xác thực 2 lớp (mục Cá nhân) trước khi bắt buộc cho người khác');
  await store.saveSettings({ bat_buoc_2_lop: bat ? '1' : '0' });
  audit.log(req, 'Sửa', 'Cài đặt', bat ? 'Bắt buộc xác thực 2 lớp cho Quản trị / Lãnh đạo / Kỹ thuật' : 'Bỏ bắt buộc xác thực 2 lớp');
  res.json({ ok: true });
}));

// ---------- Sao lưu toàn bộ dữ liệu (chỉ Quản trị) ----------
// Tự động mỗi ngày lúc 02:00 (giờ Việt Nam) + nút "Sao lưu ngay"; giữ 7 bản mới nhất trong CSDL (chống xóa nhầm / nhập sai).
// Tải về: phải nhập Passcode xóa; mỗi lần tải ghi nhật ký. Không chống được mất toàn bộ CSDL -> nên tải 1 bản về máy mỗi tuần.
async function taoSaoLuu(ly_do) {
  const t0 = Date.now();
  const json = JSON.stringify({ he_thong: 'MYMONEY-BKS', phien_ban: PHIEN_BAN?.ma || '', tao_luc: new Date().toISOString(), du_lieu: await store.dumpAll() },
    (_k, v) => (typeof v === 'bigint' ? String(v) : v));
  const buf = zlib.gzipSync(Buffer.from(json, 'utf8'), { level: 9 });
  const r = await store.addBackup(ly_do, buf, 7);
  console.log(`[SAO LƯU] ${ly_do}: ${(buf.length / 1024).toFixed(0)} KB trong ${Date.now() - t0} ms`);
  return r;
}
// V05.01.12.26: người dùng yêu cầu reset số Doanh thu – Chi phí của dự án DA-05 (giữ dự án) – chạy đúng 1 lần, sao lưu toàn bộ trước khi xoá
async function resetDemo05() {
  const KEY = 'reset_da05_01122026', MA = 'DA-05';
  try {
    if ((await store.getSettings())[KEY]) return;
    const da = (await store.listProjects()).find((d) => String(d.ma_du_an).trim().toUpperCase() === MA);
    if (!da) return console.log('[RESET DA-05] không tìm thấy dự án DA-05 – bỏ qua');
    await taoSaoLuu('Trước khi reset số DA-05');
    const n = await store.resetProjectData(da.id);
    await store.saveSettings({ [KEY]: new Date().toISOString() });
    console.log('[RESET DA-05] đã xoá:', JSON.stringify(n));
  } catch (e) { console.error('[RESET DA-05] lỗi, chưa xoá gì:', e.message); }
}
let saoLuuNgay = '';
function henSaoLuu() {
  setInterval(() => {
    const vn = new Date(Date.now() + 7 * 3600e3);
    const ngay = vn.toISOString().slice(0, 10);
    if (vn.getUTCHours() === 2 && saoLuuNgay !== ngay && dbState.ready) {
      saoLuuNgay = ngay;
      taoSaoLuu('Tự động hằng ngày').catch((e) => console.error('Lỗi sao lưu tự động:', e.message));
    }
  }, 5 * 60e3).unref();
}
api.get('/sao-luu', auth.requireRole('admin'), wrap(async (_req, res) => res.json({ items: await store.listBackups() })));
api.post('/sao-luu', auth.requireRole('admin'), wrap(async (req, res) => {
  const r = await taoSaoLuu('Sao lưu ngay – ' + (req.user.full_name || req.user.username));
  audit.log(req, 'Thêm', 'Sao lưu', 'Tạo bản sao lưu dữ liệu');
  res.status(201).json(r);
}));
api.post('/sao-luu/:id/tai', auth.requireRole('admin'), wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  if (!(await requirePasscode(req, res))) return;
  const b = await store.getBackup(id);
  if (!b) return bad(res, 'Không tìm thấy bản sao lưu', 404);
  const ten = 'mymoney-saoluu-' + new Date(b.tao_luc).toISOString().slice(0, 16).replace(/[-:T]/g, '') + '.json.gz';
  audit.log(req, 'Xuất báo cáo', 'Sao lưu', `Tải bản sao lưu #${id} (${ten})`);
  security.log(`${req.user.username} tải bản sao lưu #${id} từ IP ${req.ip}`);
  res.set({ 'Content-Type': 'application/gzip', 'Content-Disposition': `attachment; filename="${ten}"` });
  res.send(Buffer.from(b.du_lieu));
}));

// Chống dò passcode: sai 5 lần / 15 phút / tài khoản -> khóa xóa
const passFails = new Map();
const PASS_WINDOW = 15 * 60e3;
function passcodeLocked(uid) {
  const a = passFails.get(uid);
  if (!a || Date.now() - a.first > PASS_WINDOW) return 0;
  return a.count >= 5 ? Math.ceil((a.first + PASS_WINDOW - Date.now()) / 60e3) : 0;
}
// Kiểm tra Passcode xóa (gửi lỗi và trả false nếu không hợp lệ)
async function requirePasscode(req, res) {
  if (req.noiBo !== undefined) return true; // ghi khi duyệt: Passcode đã kiểm tra lúc người nhập gửi
  const stored = (await store.getSettings())[PASSCODE_KEY];
  if (!stored) { bad(res, 'Quản trị chưa đặt Passcode xóa (tab Cài đặt). Chưa thể xóa.', 403); return false; }
  const wait = passcodeLocked(req.user.id);
  if (wait) { bad(res, `Nhập sai Passcode quá nhiều lần. Thử lại sau ${wait} phút`, 429); return false; }
  if (!(await auth.verifyPassword(String(req.body?.passcode ?? ''), stored))) {
    const left = passcodeFailed(req.user.id);
    bad(res, left > 0 ? `Passcode không đúng (còn ${left} lần thử)` : 'Passcode không đúng. Đã khóa chức năng xóa 15 phút', 403);
    return false;
  }
  passFails.delete(req.user.id);
  return true;
}
function passcodeFailed(uid) {
  const a = passFails.get(uid);
  if (!a || Date.now() - a.first > PASS_WINDOW) passFails.set(uid, { first: Date.now(), count: 1 });
  else a.count++;
  return 5 - passFails.get(uid).count;
}
api.put('/settings', auth.requireRole('admin'), wrap(async (req, res) => {
  const { data, errors } = validateSettings(req.body || {});
  if (errors.length) return bad(res, errors);
  await store.saveSettings(data);
  res.json(data);
}));

// ---------- Tab Liên hệ: Thông tin hệ thống & hỗ trợ ----------
//   Phiên bản tự động theo version.json; Quản trị có thể ghi đè – bản ghi đè chỉ áp dụng đến lần phát hành kế tiếp
const CONTACT_KEY = 'lien_he';
const CONTACT_DEFAULT = { ten: 'Hệ thống nội bộ', so_huu: 'Ban Kiểm soát', phat_trien: 'Le Phan Vinh Tu', sdt: '0794 570 057', mail: 'lephanvinhtu.tu@gmail.com' };
async function readContact() {
  let saved = {};
  try { saved = JSON.parse((await store.getSettings())[CONTACT_KEY] || '{}'); } catch {}
  const info = { ...CONTACT_DEFAULT, ...saved };
  const override = saved.phien_ban && saved.phien_ban_goc === PHIEN_BAN.ma ? saved.phien_ban : '';
  delete info.phien_ban; delete info.phien_ban_goc;
  return { ...info, phien_ban: override ? { ma: override, tu_dong: PHIEN_BAN.ma, ghi_de: true } : { ...PHIEN_BAN, ghi_de: false } };
}
api.get('/lien-he', wrap(async (_req, res) => res.json(await readContact())));
api.put('/lien-he', quyen('lien_he'), wrap(async (req, res) => {
  const { data, errors } = validateContact(req.body || {});
  if (errors.length) return bad(res, errors);
  const save = { ...data, phien_ban_goc: data.phien_ban ? PHIEN_BAN.ma : '' };
  if (data.phien_ban === PHIEN_BAN.ma) { save.phien_ban = ''; save.phien_ban_goc = ''; } // trùng số tự động -> không cần ghi đè
  await store.saveSettings({ [CONTACT_KEY]: JSON.stringify(save) });
  console.log(`[NHẬT KÝ] ${req.user.username} sửa thông tin Liên hệ${save.phien_ban ? ` (ghi đè phiên bản ${save.phien_ban})` : ''}`);
  res.json(await readContact());
}));

// ---------- Quản lý tài khoản (chỉ Quản trị) ----------
const users = express.Router();
users.use(quyen('tai_khoan'));
// IT quản lý tài khoản nhưng không đụng tới tài khoản / vai trò Quản trị và không xóa tài khoản
const laIT = (req) => req.user.role === 'it';

users.get('/', wrap(async (_req, res) => res.json(await store.listUsers())));

users.post('/', wrap(async (req, res) => {
  const { data, errors } = validateUser(req.body || {}, true);
  if (errors.length) return bad(res, errors);
  if (laIT(req) && data.role === 'admin') return bad(res, 'Kỹ thuật hệ thống không được tạo tài khoản Quản trị', 403);
  const id = await store.createUser({ ...data, password_hash: await auth.hashPassword(data.password) });
  res.status(201).json({ id });
}));

// Tạo tài khoản khách: Chỉ xem, tên + mật khẩu tự sinh (chỉ hiện 1 lần), dùng KHACH_PHUT phút từ lần đăng nhập đầu
users.post('/khach', wrap(async (req, res) => {
  const ghi = String(req.body?.ghi_chu || '').replace(/[<>]/g, '').trim().slice(0, 60);
  const rnd = (set, n) => Array.from(crypto.randomBytes(n), (b) => set[b % set.length]).join('');
  const LO = 'abcdefghjkmnpqrstuvwxyz', UP = 'ABCDEFGHJKMNPQRSTUVWXYZ', SO = '23456789', DB = '@#$%&*!?';
  const pw = [...rnd(UP, 3) + rnd(LO, 4) + rnd(SO, 3) + rnd(DB, 2)];
  for (let i = pw.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [pw[i], pw[j]] = [pw[j], pw[i]]; } // trộn thứ tự
  const password = pw.join(''), password_hash = await auth.hashPassword(password);
  let id = null, username = '';
  for (let i = 0; i < 5 && !id; i++) { // trùng tên (rất hiếm) thì sinh lại
    username = 'khach-' + rnd(LO + SO, 6);
    try { id = await store.createUser({ username, full_name: ghi ? `Khách – ${ghi}` : 'Khách', role: 'viewer', active: true, khach: true, password_hash }); } catch (e) { if (i === 4) throw e; }
  }
  audit.log(req, 'Thêm', 'Tài khoản khách', `${username} (${ghi ? `Khách – ${ghi}` : 'Khách'}, Chỉ xem) – dùng ${KHACH_PHUT} phút từ lần đăng nhập đầu, chỉ trên 1 thiết bị; chưa đăng nhập sau ${KHACH_CHUA_DUNG_GIO} giờ thì tự xóa`);
  res.status(201).json({ id, username, password, phut: KHACH_PHUT, chua_dung_gio: KHACH_CHUA_DUNG_GIO });
}));

users.put('/:id', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  const target = await store.getUserById(id);
  if (!target) return bad(res, 'Không tìm thấy tài khoản', 404);
  if (target.khach) return bad(res, 'Tài khoản khách không sửa được – chỉ xóa hoặc tạo tài khoản khách mới');
  const { data, errors } = validateUser(req.body || {}, false, target.username);
  if (errors.length) return bad(res, errors);
  if (laIT(req) && (target.role === 'admin' || data.role === 'admin')) return bad(res, 'Kỹ thuật hệ thống không được sửa tài khoản Quản trị hoặc cấp quyền Quản trị', 403);

  const isSelf = id === req.user.id;
  if (isSelf && (data.role !== 'admin' || !data.active)) return bad(res, 'Không thể tự hạ quyền hoặc khóa chính mình');
  const losesAdmin = target.role === 'admin' && target.active && (data.role !== 'admin' || !data.active);
  if (losesAdmin && (await store.countActiveAdmins(id)) === 0) return bad(res, 'Hệ thống phải còn ít nhất 1 Quản trị đang hoạt động');

  const fields = { full_name: data.full_name, role: data.role, active: data.active };
  if (data.password) fields.password_hash = await auth.hashPassword(data.password);
  await store.updateUser(id, fields);
  // Đổi mật khẩu / khóa / đổi quyền -> buộc đăng nhập lại
  if (data.password || !data.active || data.role !== target.role) {
    await store.deleteUserSessions(id, isSelf ? req.sessionHash : '');
  }
  res.json({ id });
}));

// ---------- Phiên đăng nhập của 1 tài khoản (quản trị): xem và buộc đăng xuất ----------
const sessionTarget = async (req, res) => {
  const id = parseId(req.params.id);
  const u = id && (await store.getUserById(id));
  if (!u) { bad(res, 'Không tìm thấy tài khoản', 404); return null; }
  if (laIT(req) && u.role === 'admin') { bad(res, 'Kỹ thuật hệ thống không xem / đăng xuất phiên của Quản trị', 403); return null; }
  return u;
};
users.get('/:id/sessions', wrap(async (req, res) => {
  const u = await sessionTarget(req, res); if (!u) return;
  const rows = await store.listUserSessions(u.id);
  res.json(rows.map(({ token_hash, ua, ...r }) => ({ ...r, thiet_bi: audit.device(ua), hien_tai: token_hash === req.sessionHash })));
}));
// Đăng xuất 1 phiên (sid) hoặc tất cả phiên (không có sid); không đăng xuất chính phiên quản trị đang dùng
users.delete('/:id/sessions/:sid?', wrap(async (req, res) => {
  const u = await sessionTarget(req, res); if (!u) return;
  const sid = req.params.sid ? String(req.params.sid).replace(/[^0-9a-f]/gi, '').slice(0, 16) : '';
  if (sid) {
    if (req.sessionHash && req.sessionHash.startsWith(sid)) return bad(res, 'Không thể đăng xuất phiên bạn đang dùng (dùng nút Đăng xuất)');
    const s = await store.deleteSessionById(u.id, sid);
    if (!s) return bad(res, 'Phiên đã kết thúc hoặc không tồn tại', 404);
    audit.log(req, 'Đăng xuất', 'Tài khoản', `Quản trị buộc đăng xuất 1 phiên của ${u.username} · ${audit.device(s.ua)} · IP ${s.ip || '—'}`);
    return res.json({ ok: true, so_phien: 1 });
  }
  const n = (await store.listUserSessions(u.id)).filter((x) => x.token_hash !== req.sessionHash).length;
  await store.deleteUserSessions(u.id, req.sessionHash || '');
  audit.log(req, 'Đăng xuất', 'Tài khoản', `Quản trị buộc đăng xuất tất cả phiên của ${u.username} (${n} phiên)`);
  res.json({ ok: true, so_phien: n });
}));

users.delete('/:id/2fa', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const target = id && (await store.getUserById(id));
  if (!target) return bad(res, 'Không tìm thấy tài khoản', 404);
  if (laIT(req) && target.role === 'admin') return bad(res, 'Kỹ thuật hệ thống không được sửa tài khoản Quản trị', 403);
  await store.setTotp(id, null, false);
  await store.deleteUserSessions(id);
  audit.log(req, 'Sửa', 'Tài khoản', `Gỡ xác thực 2 lớp của ${target.username} (mất điện thoại / đổi máy)`);
  res.json({ ok: true });
}));
users.delete('/:id', wrap(async (req, res) => {
  if (laIT(req)) return bad(res, 'Kỹ thuật hệ thống chỉ được khóa, không được xóa tài khoản', 403);
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  if (id === req.user.id) return bad(res, 'Không thể xóa tài khoản đang đăng nhập');
  const target = await store.getUserById(id);
  if (!target) return bad(res, 'Không tìm thấy tài khoản', 404);
  if (target.role === 'admin' && target.active && (await store.countActiveAdmins(id)) === 0) {
    return bad(res, 'Hệ thống phải còn ít nhất 1 Quản trị đang hoạt động');
  }
  await store.deleteUser(id);
  res.status(204).end();
}));
api.use('/users', users);

// ---------- Dự án ----------

api.get('/du-an', wrap(async (_req, res) => res.json(await store.listProjects())));
// Tình trạng tự động theo số liệu (không trả số tiền): [{ id, tt }]
api.get('/du-an-tinh-trang', wrap(async (_req, res) => res.json((await reportProjects()).map((d) => ({ id: d.id, tt: d.trang_thai_tu_dong, khoa: Boolean(d.con_lai?.khoa), mo: daMo(d.id) })))));
// Mở khoá tạm dự án đã khoá số (còn lại = 0) – cần Passcode; Khoá lại ngay
api.post('/du-an/:id/mo-khoa-so', canMoKhoa, wrap(async (req, res) => {
  const p = await store.getProject(parseId(req.params.id)); if (!p) return bad(res, 'Không tìm thấy dự án', 404);
  if (!(await requirePasscode(req, res))) return;
  daMoKhoa.add(p.id); await luuMoKhoa();
  console.log(`[NHẬT KÝ] ${new Date().toISOString()} ${req.user.username} đã MỞ KHOÁ SỐ dự án "${p.ma_du_an}" (#${p.id})`);
  res.json({ ok: true });
}));
api.post('/du-an/:id/khoa-so', canMoKhoa, wrap(async (req, res) => {
  const id = parseId(req.params.id); daMoKhoa.delete(id); await luuMoKhoa(); res.json({ ok: true });
}));

api.post('/du-an', canHd, wrap(async (req, res) => {
  const { data, errors } = validateProject(req.body || {});
  if (errors.length) return bad(res, errors);
  res.status(201).json(await store.createProject(data, req.user.id));
}));

api.put('/du-an/:id', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  const { data, errors } = validateProject(req.body || {});
  if (errors.length) return bad(res, errors);
  const ok = await store.updateProject(id, data, req.user.id);
  ok ? res.json({ id }) : bad(res, 'Không tìm thấy dự án', 404);
}));

// Sửa riêng ngày bắt đầu / kết thúc (từ khung công trình ở Báo cáo): để trống = hệ thống tự lấy theo ngày ký HĐ / ngày quyết toán
api.put('/du-an/:id/ngay', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const cur = id && (await store.listProjects()).find((p) => p.id === id);
  if (!cur) return bad(res, 'Không tìm thấy dự án', 404);
  const iso = (x) => (x === null || x === '' || x === undefined ? null : String(x));
  const { data, errors } = validateProject({ ...cur, ngay_bat_dau: iso(req.body?.ngay_bat_dau), ngay_ket_thuc: iso(req.body?.ngay_ket_thuc) });
  if (errors.length) return bad(res, errors);
  await store.updateProject(id, data, req.user.id);
  res.json({ id, ngay_bat_dau: data.ngay_bat_dau, ngay_ket_thuc: data.ngay_ket_thuc });
}));

// Số liệu nhập tay của công trình: DT-CP dự kiến (mục I) · BH/Khác + ghi chú (mục IV)
// V10.16: % dự trù chi phí gián tiếp / tài chính (× doanh thu) tại TĐ1, TĐ2 – trống = không dùng (TĐ2 trống = theo TĐ1)
api.put('/du-an/:id/ty-le', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const cur = id && (await store.listProjects()).find((p) => p.id === id);
  if (!cur) return bad(res, 'Không tìm thấy dự án', 404);
  const d = {}, errs = [];
  for (const k of ['pt_gt1', 'pt_gt2', 'pt_tc1', 'pt_tc2']) {
    const raw = req.body?.[k] === undefined ? cur[k] : req.body[k];
    const v = raw === null || raw === undefined || String(raw).trim() === '' ? null : Number(String(raw).replace(',', '.'));
    if (v !== null && (!Number.isFinite(v) || v < 0 || v > 100)) errs.push('Tỷ lệ phải từ 0 đến 100 (%)');
    d[k] = v === null ? null : Math.round(v * 1000) / 1000;
  }
  // V15.17: hoặc nhập SỐ TIỀN dự trù (net, trước VAT) – có số thì dùng số, bỏ %
  for (const k of ['tien_gt1', 'tien_gt2', 'tien_tc1', 'tien_tc2']) {
    const raw = req.body?.[k] === undefined ? cur[k] : req.body[k];
    const v = raw === null || raw === undefined || String(raw).trim() === '' ? null : Number(String(raw).replace(/[.\s]/g, '').replace(',', '.'));
    if (v !== null && (!Number.isFinite(v) || v < 0 || v > 1e15)) errs.push('Số tiền dự trù không hợp lệ (số ≥ 0)');
    d[k] = v === null ? null : Math.round(v);
    if (d[k] !== null) d['pt_' + k.slice(5)] = null;
  }
  // V16.17: công thức đã gõ (chỉ để hiện lại) + cách tính khối
  for (const k of ['ct_gt1', 'ct_gt2', 'ct_tc1', 'ct_tc2']) { const raw = req.body?.[k] === undefined ? cur[k] : req.body[k]; d[k] = raw === null || raw === undefined || String(raw).trim() === '' ? null : String(raw).trim().slice(0, 200); }
  for (const k of ['cach_gt', 'cach_tc']) { const raw = req.body?.[k] === undefined ? cur[k] : req.body[k]; d[k] = ['khoan', 'nhap'].includes(raw) ? raw : null; }
  if (errs.length) return bad(res, errs[0]);
  await store.setProjectPt(id, d, req.user.id);
  const f = (k) => (d['tien_' + k] !== null && d['tien_' + k] !== undefined ? new Intl.NumberFormat('vi-VN').format(d['tien_' + k]) + ' đ' : d['pt_' + k] === null || d['pt_' + k] === undefined ? '—' : String(d['pt_' + k]).replace('.', ',') + '%');
  const cc = (x) => (x === 'khoan' ? 'theo khoản' : x === 'nhap' ? 'theo số nhập' : 'tự động');
  audit.log(req, 'Sửa', 'Dự án', `Dự trù gián tiếp TĐ1 ${f('gt1')} · TĐ2 ${f('gt2')} (${cc(d.cach_gt)}) · tài chính TĐ1 ${f('tc1')} · TĐ2 ${f('tc2')} (${cc(d.cach_tc)})`, { du_an: cur.ma_du_an });
  res.json({ id, ...d });
}));

api.put('/du-an/:id/bh', canAny, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const cur = id && (await store.listProjects()).find((p) => p.id === id);
  if (!cur) return bad(res, 'Không tìm thấy dự án', 404);
  const raw = String(req.body?.bh_khac ?? '').replace(/[.,\s]/g, '');
  const bh = raw === '' ? 0 : Number(raw);
  if (!Number.isInteger(bh) || Math.abs(bh) > 1e15) return bad(res, 'BH/Khác phải là số nguyên (đồng)');
  const ghi = String(req.body?.ghi_chu_bh ?? '').trim().slice(0, 300);
  // DT-CP dự kiến – chi phí (trước VAT): không gửi -> giữ nguyên
  const rawNs = req.body?.ns_cp === undefined ? null : String(req.body.ns_cp).replace(/[.,\s]/g, '');
  const ns = rawNs === null ? Number(cur.ns_cp) || 0 : rawNs === '' ? 0 : Number(rawNs);
  if (!Number.isInteger(ns) || ns < 0 || ns > 1e15) return bad(res, 'DT-CP dự kiến phải là số nguyên không âm (đồng)');
  // DT-CP dự kiến: Lãnh đạo (QUYEN.ns) · BH/Khác + ghi chú: Kế toán (QUYEN.tien); đổi trường không thuộc quyền -> từ chối
  const doi = (a, b) => (Number(a) || 0) !== (Number(b) || 0);
  if (doi(ns, cur.ns_cp) && !QUYEN.ns.includes(req.user.role)) return bad(res, 'Bạn không có quyền sửa DT-CP dự kiến', 403);
  if ((doi(bh, cur.bh_khac) || ghi !== (cur.ghi_chu_bh || '')) && !QUYEN.tien.includes(req.user.role)) return bad(res, 'Bạn không có quyền sửa BH/Khác, ghi chú', 403);
  await store.setProjectBh(id, { bh_khac: bh, ghi_chu_bh: ghi, ns_cp: ns }, req.user.id);
  const f = (x) => new Intl.NumberFormat('vi-VN').format(Number(x) || 0);
  audit.log(req, 'Sửa', 'Dự án', `DT-CP dự kiến ${f(ns)} đ · BH/Khác ${f(bh)} đ · Ghi chú: ${ghi || '—'} | Trước: DT-CP dự kiến ${f(cur.ns_cp)} đ · BH ${f(cur.bh_khac)} đ · ${cur.ghi_chu_bh || '—'}`, { du_an: cur.ma_du_an });
  res.json({ id, bh_khac: bh, ghi_chu_bh: ghi, ns_cp: ns });
}));

// Dữ liệu sẽ bị xóa theo dự án (hiện trước khi xác nhận, ghi vào nhật ký)
async function projectImpact(id) {
  const [rev, tv, cost, tp, td] = await Promise.all([store.listRevenue(id), store.listTienVe(id), store.listCost(id), store.listTp(id), store.listThoiDiem(id)]);
  const c = tp.contracts || tp;
  return { hd_pl: rev.filter((r) => r.loai === 'hd').length, nt_qt: rev.filter((r) => r.loai === 'qt').length, tien_ve: tv.length,
    chi_phi: cost.length, thau_phu: c.length, tp_thanh_toan: (tp.pays || c.flatMap((x) => x.pays || [])).length, thoi_diem: td.length };
}
const impactTxt = (x) => `${x.hd_pl} dòng HĐ/PL, ${x.nt_qt} nghiệm thu/QT, ${x.tien_ve} tiền về, ${x.thau_phu} HĐ thầu phụ (${x.tp_thanh_toan} thanh toán), ${x.chi_phi} chi phí, ${x.thoi_diem} thời điểm TĐ`;
api.get('/du-an/:id/impact', canXoaDa, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id || !(await store.getProject(id))) return bad(res, 'Không tìm thấy dự án', 404);
  res.json(await projectImpact(id));
}));
// Xóa dự án: xóa luôn toàn bộ dữ liệu liên quan -> bắt buộc Passcode xóa (như xóa HĐ/PL, HĐ thầu phụ)
api.delete('/du-an/:id', canXoaDa, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  const p = await store.getProject(id);
  if (!p) return bad(res, 'Không tìm thấy dự án', 404);
  if (!(await requirePasscode(req, res))) return;
  const x = await projectImpact(id);
  const ok = await store.deleteProject(id);
  if (!ok) return bad(res, 'Không tìm thấy dự án', 404);
  console.log(`[NHẬT KÝ] ${new Date().toISOString()} ${req.user.username} đã XÓA DỰ ÁN ${p.ma_du_an} – ${p.ten_du_an}: ${impactTxt(x)}`);
  audit.log(req, 'Xóa', 'Dự án', `Xóa dự án ${p.ma_du_an} – ${p.ten_du_an} (có Passcode) · kèm ${impactTxt(x)}`, { du_an: p.ma_du_an });
  res.status(204).end();
}));

// Nâng cấp dữ liệu (1 lần): HĐ thầu phụ chưa gắn HĐ CĐT mà ghi chú / số HĐTP chứa đúng 1 số HĐ CĐT -> tự gắn
async function migrateTpHdCdt() {
  const KEY = 'mig_tp_hd_cdt';
  if ((await store.getSettings())[KEY]) return 0;
  let n = 0;
  for (const p of await store.listProjects()) {
    const masters = (await store.listRevenue(p.id)).filter((r) => r.loai === 'hd' && r.ma_loai === 'HĐ' && r.so_ma);
    if (!masters.length) continue;
    for (const t of (await store.listTp(p.id)).contracts) {
      if (t.hd_cdt_id) continue;
      const text = `${t.ghi_chu} ${t.so_ma}`.toLowerCase();
      const hit = masters.filter((m) => text.includes(String(m.so_ma).toLowerCase()));
      // nhiều số khớp (vd "01/04" nằm trong "01/04/2025") -> lấy số dài nhất nếu duy nhất
      const best = hit.sort((a, b) => b.so_ma.length - a.so_ma.length).filter((m, i, a) => m.so_ma.length === a[0].so_ma.length);
      if (best.length === 1) { await store.setTpHdCdt(t.id, best[0].id); n++; }
    }
  }
  await store.saveSettings({ [KEY]: new Date().toISOString() });
  if (n) console.log(`[NHẬT KÝ] Tự gắn ${n} HĐ thầu phụ vào HĐ chủ đầu tư theo ghi chú`);
  return n;
}

// ---------- Dashboard tổng: số liệu từ Doanh thu + Chi phí của mọi dự án ----------
api.get('/dashboard', wrap(async (_req, res) => {
  const list = await store.listProjects();
  const du_an = await Promise.all(list.map(async (p) => {
    const [rev, tienVe, cost, tp] = await Promise.all([
      store.listRevenue(p.id), store.listTienVe(p.id), store.listCost(p.id), store.listTp(p.id)]);
    return {
      id: p.id, ma_du_an: p.ma_du_an, ten_du_an: p.ten_du_an,
      ...summarizeProject({ rev: rev.map(calcLine), tienVe, cost: cost.map(costLine), tp: buildContracts(tp) }),
    };
  }));
  res.json({ du_an });
}));

// ---------- Báo cáo tổng quan (tab Báo cáo): toàn bộ số liệu liên kết + dòng chi tiết để xuất ----------
// Số liệu báo cáo của các dự án (withCost: kèm dòng chi phí gốc cho bản xuất Excel mẫu trình ký)
async function reportProjects({ withCost = false } = {}) {
  const list = await store.listProjects();
  const du_an = await Promise.all(list.map(async (p) => {
    const [rev, tienVe, cost, tp, duTru] = await Promise.all([
      store.listRevenue(p.id), store.listTienVe(p.id), store.listCost(p.id), store.listTp(p.id), store.listDuTru(p.id)]);
    const lines = sortCost(cost).map(costLine);
    const d = projectReport(p, { rev: sortRevenue(rev).map(calcLine), tienVe: sortTienVe(tienVe), cost: lines, tp: buildContracts(tp), duTru });
    if (withCost) d.chi_tiet_cp = costLinesFor(lines);
    return d;
  }));
  const tds = await store.listThoiDiem();
  for (const d of du_an) d.thoi_diem = tds.filter((t) => t.du_an_id === d.id).map(({ du_an_id, ...t }) => t);
  for (const d of du_an) d.mo_khoa_so = daMo(d.id); // V02.19.11.26: đang mở khoá tạm (dự án khoá số)
  return du_an;
}
// Số dư đầu kỳ (nhập tay, đồng): 1 số chung của công ty + số từng dự án – lưu trong Cài đặt (không đổi cấu trúc kho dữ liệu)
const SDDK_KEY = 'so_du_dau_ky';
const sddkOf = (s) => { try { const o = JSON.parse(s[SDDK_KEY] || '{}'); return { chung: Number(o.chung) || 0, du_an: o.du_an && typeof o.du_an === 'object' ? o.du_an : {} }; } catch { return { chung: 0, du_an: {} }; } };
api.put('/so-du-dau-ky', auth.requireRole('admin', 'ke_toan'), wrap(async (req, res) => {
  const id = Number(req.body?.du_an_id) || 0; // 0 = số dư chung
  const raw = req.body?.so_tien;
  const v = raw === '' || raw === null || raw === undefined ? 0 : Number(raw);
  if (!Number.isSafeInteger(v) || Math.abs(v) > 1e15) return bad(res, 'Số dư đầu kỳ phải là số nguyên (đồng)');
  const s = await store.getSettings();
  const o = sddkOf(s);
  let ten = 'Số dư chung (công ty)';
  if (id) {
    const p = (await store.listProjects()).find((x) => x.id === id);
    if (!p) return bad(res, 'Không tìm thấy dự án', 404);
    ten = `${p.ma_du_an} – ${p.ten_du_an}`;
  }
  const cu = id ? Number(o.du_an[id]) || 0 : o.chung;
  if (id) { if (v) o.du_an[id] = v; else delete o.du_an[id]; } else o.chung = v;
  await store.saveSettings({ [SDDK_KEY]: JSON.stringify(o) });
  audit.log(req, 'Sửa', 'Số dư đầu kỳ', `${ten}: ${cu.toLocaleString('vi-VN')} → ${v.toLocaleString('vi-VN')} đ`);
  res.json(o);
}));
api.get('/bao-cao', quyen('bao_cao'), wrap(async (req, res) => {
  const du_an = await reportProjects();
  const s = await store.getSettings();
  res.json({
    so_du_dau_ky: sddkOf(s),
    lap_luc: new Date().toISOString(), nguoi_lap: req.user.full_name || req.user.username,
    ten_cong_ty: s.ten_cong_ty, ten_he_thong: s.ten_he_thong, phien_ban: PHIEN_BAN.ma, cong_ty: congTy(s.ten_cong_ty),
    khoi: KHOI_CHI_PHI.map((k) => ({ code: k.code, ten: k.ten })), du_an,
    muc_tieu: await readTargets(), la_quan_tri: req.user.role === 'admin',
  });
}));

// Xuất Excel theo mẫu trình ký (logo, font, bố cục) – ?ids=1,2,3 (bỏ trống = tất cả dự án)
api.get('/bao-cao/dtcp.xlsx', quyen('xuat'), wrap(async (req, res) => {
  const ids = String(req.query.ids || '').split(',').map(Number).filter(Boolean);
  const all = await reportProjects({ withCost: true });
  const du_an = ids.length ? all.filter((d) => ids.includes(d.id)) : all;
  if (!du_an.length) return bad(res, 'Không có dự án để xuất');
  const ngay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  let tien = null; // ?tien=USD|EUR -> quy đổi theo tỷ giá Vietcombank (giá bán) mới nhất
  if (['USD', 'EUR'].includes(req.query.tien)) { const tg = await layTyGia(store); if (!tg?.[req.query.tien]) return bad(res, 'Chưa lấy được tỷ giá – thử lại sau hoặc xuất bằng VND'); tien = { ma: req.query.tien, ty_gia: tg[req.query.tien], ngay: tg.ngay }; }
  const buf = await buildDtcp({ du_an, ngay, nguoi_lap: req.user.full_name || req.user.username, ten_cong_ty: (await store.getSettings()).ten_cong_ty, tien,
    dau_vet: `Xuất bởi ${req.user.full_name || req.user.username} (${req.user.username}) lúc ${new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}` });
  audit.log(req, 'Xuất báo cáo', 'Báo cáo', `Excel mẫu trình ký (DT–CP) · ${du_an.length} dự án`);
  const ten = `BaoCao_DTCP_${ngay.replace(/-/g, '')}.xlsx`;
  res.set({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${ten}"` });
  res.send(Buffer.from(buf));
}));

// ---------- Thời điểm chốt số thực tế của công trình (TĐ1–TĐ3) ----------
const tdVal = (b) => {
  const errors = [];
  const td = Number(b.td), ngay = String(b.ngay || ''), dt = Number(b.dt), cp = Number(b.cp);
  if (![1, 2, 3].includes(td)) errors.push('Thời điểm phải là TĐ1, TĐ2 hoặc TĐ3');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay) || Number.isNaN(Date.parse(ngay))) errors.push('Nhập ngày chốt số hợp lệ');
  if (!Number.isInteger(dt) || dt < 0 || dt > 1e15) errors.push('Doanh thu phải là số nguyên không âm (đồng)');
  if (!Number.isInteger(cp) || cp < 0 || cp > 1e15) errors.push('Chi phí phải là số nguyên không âm (đồng)');
  return { data: { td, ngay, dt, cp, ghi_chu: String(b.ghi_chu || '').trim().slice(0, 200) }, errors };
};
const TD_TEN = { 1: 'Ký hợp đồng', 2: 'Có phát sinh', 3: 'Quyết toán' };
const tdTxt = (t) => (t ? `${TD_TEN[t.td] || ''} · ${t.ngay.split('-').reverse().join('/')} · DT ${new Intl.NumberFormat('vi-VN').format(t.dt)} đ · CP ${new Intl.NumberFormat('vi-VN').format(t.cp)} đ` : '—');
api.put('/du-an/:id/thoi-diem/:td', canTd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const p = id && (await store.getProject(id));
  if (!p) return bad(res, 'Không tìm thấy công trình', 404);
  const { data, errors } = tdVal({ ...(req.body || {}), td: req.params.td });
  if (errors.length) return bad(res, errors);
  const all = await store.listThoiDiem(id);
  const old = all.find((t) => t.td === data.td);
  // TĐ gần nhất trước / sau đã chốt (TĐ2 có thể bỏ trống khi không phát sinh: TĐ3 chỉ cần TĐ1)
  const prev = all.filter((t) => t.td < data.td).sort((a, b) => b.td - a.td)[0], next = all.filter((t) => t.td > data.td).sort((a, b) => a.td - b.td)[0];
  if (data.td > 1 && !all.some((t) => t.td === 1)) return bad(res, `Cần chốt TĐ1 (ký hợp đồng) trước khi nhập TĐ${data.td}`);
  if (prev && data.ngay < prev.ngay) return bad(res, `Ngày TĐ${data.td} không được trước ngày TĐ${prev.td} (${prev.ngay.split('-').reverse().join('/')})`);
  if (next && data.ngay > next.ngay) return bad(res, `Ngày TĐ${data.td} không được sau ngày TĐ${next.td} (${next.ngay.split('-').reverse().join('/')})`);
  await store.setThoiDiem(id, data.td, data, req.user.id);
  audit.log(req, old ? 'Sửa' : 'Thêm', 'Thời điểm', `TĐ${data.td} · ${tdTxt(data)}${old ? ` | Trước: ${tdTxt(old)}` : ''}`, { du_an: p.ma_du_an });
  res.json(await store.listThoiDiem(id));
}));
api.delete('/du-an/:id/thoi-diem/:td', canTd, wrap(async (req, res) => {
  const id = parseId(req.params.id), td = Number(req.params.td);
  const p = id && (await store.getProject(id));
  if (!p) return bad(res, 'Không tìm thấy công trình', 404);
  const all = await store.listThoiDiem(id);
  const old = all.find((t) => t.td === td);
  if (all.some((t) => t.td > td)) return bad(res, `Xóa TĐ${Math.max(...all.map((t) => t.td))} trước (xóa từ thời điểm sau cùng)`);
  if (!old || !(await store.deleteThoiDiem(id, td))) return bad(res, 'Thời điểm chưa có số liệu', 404);
  audit.log(req, 'Xóa', 'Thời điểm', `TĐ${td} · ${tdTxt(old)}`, { du_an: p.ma_du_an });
  res.status(204).end();
}));

// ---------- Mục tiêu năm (Báo cáo) ----------
const TARGET_KEY = 'muc_tieu';
async function readTargets() {
  try { return JSON.parse((await store.getSettings())[TARGET_KEY] || '{}'); } catch { return {}; }
}
api.get('/muc-tieu', wrap(async (_req, res) => res.json(await readTargets())));
api.put('/muc-tieu', auth.requireRole('admin'), wrap(async (req, res) => {
  const { data, errors } = validateTarget(req.body || {});
  if (errors.length) return bad(res, errors);
  const all = await readTargets();
  const { nam, ...t } = data;
  if (Object.values(t).every((x) => x === null)) delete all[nam]; else all[nam] = t;
  await store.saveSettings({ [TARGET_KEY]: JSON.stringify(all) });
  console.log(`[NHẬT KÝ] ${req.user.username} đặt mục tiêu năm ${nam}: ${JSON.stringify(t)}`);
  res.json(all);
}));

// ---------- Dữ liệu mẫu (tester) – chỉ Quản trị ----------
const demoProjects = async () => (await store.listProjects()).filter((p) => p.ma_du_an.startsWith(DEMO_PREFIX));
api.get('/demo', auth.requireRole('admin'), wrap(async (_req, res) => res.json({ count: (await demoProjects()).length })));
api.post('/demo', auth.requireRole('admin'), wrap(async (req, res) => {
  if ((await demoProjects()).length) return bad(res, 'Đã có dữ liệu mẫu (DEMO-...). Hãy xóa dữ liệu mẫu trước khi tạo lại.', 409);
  const seed = Number.isInteger(req.body?.seed) ? req.body.seed : 22; // bộ số mẫu đã chọn: mọi công trình có lãi, không cảnh báo
  const t0 = Date.now();
  try {
    const count = await seedDemo(store, req.user.id, seed);
    console.log(`[NHẬT KÝ] ${req.user.username} tạo dữ liệu mẫu (${Date.now() - t0} ms):`, JSON.stringify(count));
    res.status(201).json({ count, ms: Date.now() - t0 });
  } catch (e) {
    for (const p of await demoProjects()) await store.deleteProject(p.id); // tạo lỗi giữa chừng -> dọn sạch
    throw e;
  }
}));
api.delete('/demo', auth.requireRole('admin'), wrap(async (req, res) => {
  if (!(await requirePasscode(req, res))) return;
  const list = await demoProjects();
  for (const p of list) await store.deleteProject(p.id);
  console.log(`[NHẬT KÝ] ${req.user.username} xóa ${list.length} dự án dữ liệu mẫu`);
  res.json({ deleted: list.length });
}));

// ---------- Ảnh công trình (1 ảnh đại diện / dự án, lưu trong CSDL) ----------
const IMG_MAX = 3 * 1024 * 1024;
function imageMime(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 12 && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}
api.get('/du-an/:id/anh', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const img = id && (await store.getProjectImage(id));
  if (!img) return res.status(404).end();
  const etag = `"anh-${id}-${img.v}"`;
  res.set({ 'Cache-Control': 'private, max-age=86400', ETag: etag });
  if (req.headers['if-none-match'] === etag) return res.status(304).end();
  res.type(img.mime).send(img.data);
}));
api.put('/du-an/:id/anh', canHd, express.raw({ type: () => true, limit: IMG_MAX }), wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id || !(await store.getProject(id))) return bad(res, 'Không tìm thấy công trình', 404);
  const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  const mime = imageMime(buf);
  if (!mime) return bad(res, 'Chỉ nhận ảnh JPG, PNG hoặc WEBP');
  await store.setProjectImage(id, mime, buf);
  console.log(`[NHẬT KÝ] ${req.user.username} cập nhật ảnh công trình #${id} (${Math.round(buf.length / 1024)} KB)`);
  res.json({ ok: true });
}));
api.delete('/du-an/:id/anh', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  await store.deleteProjectImage(id);
  res.status(204).end();
}));

// ---------- Doanh thu theo công trình ----------
api.get('/du-an/:id/doanh-thu', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  const du_an = await store.getProject(id);
  if (!du_an) return bad(res, 'Không tìm thấy công trình', 404);
  const tien_ve = sortTienVe(await store.listTienVe(id)).map((r) => ({ ...r, nhan: tienVeLabel(r) }));
  const items = markTamTinh(sortRevenue(await store.listRevenue(id)).map(calcLine), tien_ve); // tạm tính = HĐ chưa quyết toán
  res.json({ du_an, items, tong: summarize(items), tien_ve, tong_tien_ve: summarizeTienVe(tien_ve) });
}));

// Doanh thu tổng hợp TẤT CẢ dự án (chỉ xem): số HĐ/PL ghi kèm mã dự án để không gộp nhầm HĐ trùng số giữa các dự án
api.get('/doanh-thu-tong', wrap(async (_req, res) => {
  const projects = await store.listProjects();
  const items = [], tien_ve = [];
  for (const p of projects) {
    const [rev, tv] = await Promise.all([store.listRevenue(p.id), store.listTienVe(p.id)]);
    for (const r of markTamTinh(sortRevenue(rev).map(calcLine), tv))
      items.push({ ...r, du_an_id: p.id, ma_du_an: p.ma_du_an, so_ma: r.so_ma ? `${p.ma_du_an} · ${r.so_ma}` : r.so_ma, so_hieu: `${p.ma_du_an} · ${r.so_hieu}` });
    for (const t of sortTienVe(tv)) tien_ve.push({ ...t, du_an_id: p.id, ma_du_an: p.ma_du_an, nhan: `${p.ma_du_an} · ${tienVeLabel(t)}` });
  }
  res.json({ tat_ca: true, so_du_an: projects.length, du_an: { id: 0, ma_du_an: 'Tất cả', ten_du_an: `Tất cả dự án (${projects.length})`, chu_dau_tu: '' },
    items, tong: summarize(items), tien_ve, tong_tien_ve: summarizeTienVe(tien_ve) });
}));

// ---------- TĐ3: số quyết toán từng văn bản (nhập là khoá; HĐ + mọi PL có số -> đóng HĐ) ----------
api.put('/doanh-thu/:id/qt', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const r = id && (await store.getRevenue(id));
  if (!r || r.loai !== 'hd') return bad(res, 'Không tìm thấy HĐ / PL', 404);
  const { data, errors } = soQt(req.body || {});
  if (errors.length) return bad(res, errors);
  const g = await nhomHd(r.du_an_id, r.so_ma);
  const du = g.ds.every((x) => x.id === id || (x.gt_qt !== null && x.gt_qt !== undefined));
  const ngay = g.head?.ngay_qt || data.ngay_qt || new Date().toISOString().slice(0, 10);
  await store.setQuyetToanDt(g.head?.id || 0, { ngay_qt: g.head ? ngay : null, dong: Boolean(g.head) && du, items: [{ id, gt_qt: data.gt_qt }] }, req.user.id);
  res.json({ ok: true, dong: Boolean(g.head) && du });
}));
api.delete('/doanh-thu/:id/qt', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const r = id && (await store.getRevenue(id));
  if (!r || r.loai !== 'hd') return bad(res, 'Không tìm thấy HĐ / PL', 404);
  const g = await nhomHd(r.du_an_id, r.so_ma);
  await store.setQuyetToanDt(g.head?.id || 0, { ngay_qt: g.head?.ngay_qt || null, dong: false, items: [{ id, gt_qt: null }] }, req.user.id);
  res.json({ ok: true });
}));
api.put('/tp-hd-pl/:id/qt', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const l = id && (await store.getTpLine(id));
  if (!l) return bad(res, 'Không tìm thấy dòng HĐ/PL', 404);
  if (await lockedErr(res, l.tp_id)) return;
  const { data, errors } = soQt(req.body || {});
  if (errors.length) return bad(res, errors);
  await store.setTpLineQt(id, data.gt_qt, req.user.id);
  res.json({ ok: true });
}));
api.delete('/tp-hd-pl/:id/qt', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const l = id && (await store.getTpLine(id));
  if (!l) return bad(res, 'Không tìm thấy dòng HĐ/PL', 404);
  await store.setTpLineQt(id, null, req.user.id);
  res.json({ ok: true });
}));

// ---------- V01.26: Trình / duyệt / trả lại / mở khoá TĐ1 (giá cơ sở) – người lập ≠ người duyệt ----------
async function bcCua(id) {
  const du_an = await store.getProject(id); if (!du_an) return null;
  const items = sortCost(await store.listCost(id)).map(costLine), thau_phu = buildContracts(await store.listTp(id));
  const [revAll, tienVe, du_tru] = await Promise.all([store.listRevenue(id), store.listTienVe(id), store.listDuTru(id)]);
  return projectReport(du_an, { rev: sortRevenue(revAll).map(calcLine), tienVe: sortTienVe(tienVe), cost: items, tp: thau_phu, duTru: du_tru });
}
// V06.26.11.26: TĐ2, TĐ3 cùng cách TĐ1 – Trình → Duyệt / Trả lại → Khoá. TĐk chỉ trình khi TĐ(k−1) đã duyệt; mở khoá TĐk khi TĐ(k+1) chưa trình.
// Số trình: DT, CP, LN tại TĐk (trước VAT, cùng số Báo cáo mục IV: TĐ1 ký · TĐ2 điều chỉnh · TĐ3 quyết toán)
function soTd(m, k) {
  const dt = [m.dt.goc.gt, m.dt.ps.gt, m.dt.qt.gt][k - 1];
  const tp = [m.cp.tp_goc.gt, m.cp.tp_ps.gt, m.cp.tp_qt.gt][k - 1], kh = k === 1 ? m.cp.khac.gt : m.cp.khac_td?.gt?.[k - 1] ?? m.cp.khac.gt;
  const cp = tp + kh + (m.cp.dtru?.gt?.[k - 1] || 0);
  return { dt, cp, ln: dt - cp };
}
const TD_TEN_S = { 1: 'TĐ1', 2: 'TĐ2', 3: 'TĐ3' };
async function tdDuyetHandler(req, res, k) {
  const id = parseId(req.params.id), d = id && (await store.getProject(id));
  if (!d) return bad(res, 'Không tìm thấy dự án', 404);
  const T = TD_TEN_S[k], viec = req.body?.viec, tt = d[`td${k}_tt`] || '', ten = req.user.full_name || req.user.username || '';
  if (viec === 'trinh') {
    if (!QUYEN.hd.includes(req.user.role)) return bad(res, `Không có quyền trình ${T}`, 403);
    if (!['', 'tra'].includes(tt)) return bad(res, tt === 'trinh' ? `${T} đang chờ duyệt` : `${T} đã duyệt`);
    if (k > 1 && d[`td${k - 1}_tt`] !== 'duyet') return bad(res, `Chưa trình được ${T}: TĐ${k - 1} chưa được duyệt`);
    const so = soTd((await bcCua(id)).moc, k);
    if (!(so.dt > 0)) return bad(res, `Chưa có doanh thu ${T} (HĐ chủ đầu tư) – chưa trình được`);
    if (!(so.cp > 0)) return bad(res, `Chi phí ${T} đang = 0 – chưa trình được. Nhập chi phí (gói, HĐ, khoản hoặc bảng DT-CP) trước.`); // V07.26.11.26
    await store.setProjectTd(id, k, { tt: 'trinh', trinh_by: req.user.id, trinh_ten: ten, so: JSON.stringify(so) });
    audit.log(req, 'Trình', 'Dự án', `Trình duyệt ${T}: doanh thu ${fmtD(so.dt)} · chi phí ${fmtD(so.cp)} · lợi nhuận ${fmtD(so.ln)}`, { du_an: d.ma_du_an });
    return res.json({ ok: true });
  }
  if (!laDuyet(req)) return bad(res, `Chỉ Quản trị / Lãnh đạo được duyệt, trả lại hoặc mở khoá ${T}`, 403);
  if (viec === 'duyet' || viec === 'tra') {
    if (tt !== 'trinh') return bad(res, `${T} chưa được trình`);
    if (d[`td${k}_trinh_by`] === req.user.id && req.user.role !== 'admin') return bad(res, `Người lập không tự duyệt / trả lại ${T} của mình – nhờ người khác có quyền duyệt`); // Quản trị toàn quyền
    if (viec === 'tra') { const ly = String(req.body?.ly_do || '').trim().slice(0, 300); if (!ly) return bad(res, 'Nhập lý do trả lại');
      await store.setProjectTd(id, k, { tt: 'tra', ly_do: ly }); audit.log(req, 'Trả lại', 'Dự án', `Trả lại ${T}: ${ly}`, { du_an: d.ma_du_an }); return res.json({ ok: true }); }
    const so = soTd((await bcCua(id)).moc, k);
    await store.setProjectTd(id, k, { tt: 'duyet', duyet_ten: ten, so: JSON.stringify(so) });
    audit.log(req, 'Duyệt', 'Dự án', `Duyệt ${T} (khoá): doanh thu ${fmtD(so.dt)} · chi phí ${fmtD(so.cp)} · lợi nhuận ${fmtD(so.ln)}`, { du_an: d.ma_du_an });
    return res.json({ ok: true });
  }
  if (viec === 'mo') {
    if (tt !== 'duyet') return bad(res, `${T} chưa duyệt – không cần mở khoá`);
    if (k < 3 && ['trinh', 'duyet'].includes(d[`td${k + 1}_tt`])) return bad(res, `TĐ${k + 1} đã trình / đã duyệt – mở khoá TĐ${k + 1} trước`);
    if (!(await requirePasscode(req, res))) return;
    await store.setProjectTd(id, k, { tt: '', ly_do: 'Mở khoá sau khi đã duyệt' });
    audit.log(req, 'Mở khoá', 'Dự án', `Mở khoá ${T} đã duyệt`, { du_an: d.ma_du_an });
    return res.json({ ok: true });
  }
  return bad(res, 'Việc không hợp lệ');
}
api.post('/du-an/:id/td1', wrap((req, res) => tdDuyetHandler(req, res, 1)));
// V17.27.11.26: gặp khoá TĐ đã duyệt khi đang sửa -> mở khoá TĐk và các TĐ sau (đã trình / đã duyệt) bằng 1 lần Passcode; các TĐ đó về "Lập", cần trình duyệt lại
api.post('/du-an/:id/mo-td/:k([123])', wrap(async (req, res) => {
  const id = parseId(req.params.id), k = Number(req.params.k), d = id && (await store.getProject(id));
  if (!d) return bad(res, 'Không tìm thấy dự án', 404);
  if (!laDuyet(req)) return bad(res, `Chỉ Quản trị / Lãnh đạo được mở khoá TĐ${k}`, 403);
  if (!(await requirePasscode(req, res))) return;
  const mo = [];
  for (let j = 3; j >= k; j--) if (['trinh', 'duyet'].includes(d[`td${j}_tt`])) { await store.setProjectTd(id, j, { tt: '', ly_do: `Mở khoá để sửa (từ TĐ${k})` }); mo.push('TĐ' + j); }
  if (mo.length) audit.log(req, 'Mở khoá', 'Dự án', `Mở khoá ${mo.reverse().join(', ')} để sửa số liệu – cần trình duyệt lại`, { du_an: d.ma_du_an });
  res.json({ ok: true, mo });
}));
api.post('/du-an/:id/td/:k([123])', wrap((req, res) => tdDuyetHandler(req, res, Number(req.params.k))));
const fmtD = (x) => new Intl.NumberFormat('vi-VN').format(Math.round(Number(x) || 0)) + ' đ';

// ---------- Dự trù chi phí theo nhóm (Đợt B): TĐ1 dự trù · TĐ2 điều chỉnh / ngoài dự trù · TĐ3 quyết toán ----------
api.post('/du-an/:id/du-tru', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id || !(await store.getProject(id))) return bad(res, 'Không tìm thấy công trình', 404);
  const { data, errors } = validateDuTru(req.body || {});
  if (errors.length) return bad(res, errors);
  if (data.loai !== 'ky') data.hd_cdt_id = null; // chỉ gói (dòng TĐ1) mới gắn HĐ CĐT
  if (data.loai === 'ky') { const ps = Number(req.body?.td_ps); data.td_ps = [2, 3].includes(ps) ? ps : null; data.la_cp = req.body?.la_cp === true || null; } // V10.26.11.26: + HĐ / + CP khác phát sinh tại TĐ2 / TĐ3
  if (['ky', 'dc'].includes(data.loai) && req.body?.dtcp) { data.dtcp = true; // V06.26.11.26: cả dòng điều chỉnh TĐ2 nhập ở bảng DT-CP TĐ2
    data.ct_nhap = String(req.body.ct_nhap ?? '').trim().slice(0, 200) || null; } // V01.26: dòng nhập ở bảng DT-CP TĐ1
  if (['ky', 'dc'].includes(data.loai)) { const con = String(req.body?.nhom_con || ''); if (con) { if (!NHOM_CHI_PHI.find((n) => n.code === data.nhom)?.sub.some((x) => x.code === con)) return bad(res, 'Hạng mục không thuộc nhóm'); data.nhom_con = con; } } // V03.26 Vật tư chính / phụ · V05.27.11.26 + khoản lương / thưởng
  if (data.hd_cdt_id) { const e = await checkHeadRef(data.hd_cdt_id, id); if (e) return bad(res, 'HĐ chủ đầu tư: ' + e); }
  // V04.17: đợt điều chỉnh TĐ2 của riêng 1 khoản (gián tiếp / tài chính): khoản TĐ1 cùng dự án, cùng nhóm, chưa đóng
  const gr = req.body?.goi_ref === '' || req.body?.goi_ref == null ? null : Number(req.body.goi_ref);
  if (gr !== null) {
    if (data.loai !== 'dc') return bad(res, 'Chỉ đợt điều chỉnh (TĐ2) mới gắn vào 1 khoản');
    const g = Number.isInteger(gr) && gr > 0 ? await store.getDuTru(gr) : null;
    if (!g || g.du_an_id !== id || g.loai !== 'ky') return bad(res, 'Khoản dự trù không thuộc dự án này');
    if (g.nhom !== data.nhom) return bad(res, 'Khoản dự trù khác nhóm với đợt điều chỉnh');
    if (g.tinh_trang === 'dong') return bad(res, 'Khoản đã đóng – mở lại trước khi điều chỉnh');
    data.goi_ref = gr;
  }
  res.status(201).json(await store.createDuTru(id, data, req.user.id));
}));
// V27.12: dòng mua lẻ gắn gói – gói TĐ1 cùng dự án, CÙNG NHÓM; gắn mới thì gói chưa đóng (giữ gắn cũ thì cho qua)
async function checkGoiLe(goiId, duAnId, nhom, giuCu = false) {
  const g = await store.getDuTru(goiId);
  if (!g || g.du_an_id !== duAnId || g.loai !== 'ky') return 'Gói chi phí không thuộc dự án này';
  if (g.nhom !== nhom) return 'Gói chi phí khác nhóm với dòng mua lẻ';
  if (g.tinh_trang === 'dong' && !giuCu) return 'Gói chi phí đã đóng – mở lại gói trước khi gắn';
  return null;
}
// Gói chi phí phải là dòng dự trù TĐ1 của cùng dự án, chưa đóng
async function checkGoi(goiId, duAnId) {
  const g = await store.getDuTru(goiId);
  if (!g || g.du_an_id !== duAnId || g.loai !== 'ky') return 'Gói chi phí không thuộc dự án này (chọn dòng dự trù TĐ1)';
  if (g.tinh_trang === 'dong') return 'Gói chi phí đã đóng – mở lại gói trước khi gắn HĐ';
  return null;
}
api.put('/du-tru/:id', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const cur = id && (await store.getDuTru(id));
  if (!cur) return bad(res, 'Không tìm thấy dòng dự trù', 404);
  // Chỉ đổi HĐ chủ đầu tư của gói – không gửi số tiền
  if (req.body && 'hd_cdt_id' in req.body && !('so_tien' in req.body) && !('tinh_trang' in req.body)) {
    if (cur.loai !== 'ky') return bad(res, 'Chỉ gói chi phí (dòng TĐ1) mới gắn HĐ chủ đầu tư');
    const hd = req.body.hd_cdt_id === '' || req.body.hd_cdt_id === null ? null : Number(req.body.hd_cdt_id);
    if (hd !== null) { if (!Number.isInteger(hd) || hd <= 0) return bad(res, 'HĐ chủ đầu tư không hợp lệ'); const e = await checkHeadRef(hd, cur.du_an_id); if (e) return bad(res, 'HĐ chủ đầu tư: ' + e); }
    await store.setDuTruCdt(id, hd);
    return res.json({ ok: true });
  }
  // V04.17: chốt số TĐ3 của 1 khoản gián tiếp / tài chính (trống = bỏ chốt -> TĐ3 = thực chi)
  if (req.body && 'gt_chot' in req.body && !('so_tien' in req.body)) {
    const kh = NHOM_CHI_PHI.find((n) => n.code === cur.nhom)?.khoi;
    if (cur.loai !== 'ky' || !(['B2', 'B3'].includes(kh) || cur.la_cp)) return bad(res, 'Chỉ khoản chi phí gián tiếp / tài chính hoặc CP khác mới chốt số'); // V12.26.11.26: + CP khác
    const raw = req.body.gt_chot, v = raw === '' || raw === null ? null : Number(String(raw).replace(/\./g, '').replace(',', '.'));
    if (v !== null && (!Number.isFinite(v) || v < 0 || v > 1e15)) return bad(res, 'Số chốt không hợp lệ (số ≥ 0)');
    await store.setDuTruChot(id, v === null ? null : Math.round(v));
    return res.json({ ok: true });
  }
  // Chỉ đổi tình trạng gói (tạm tính / đã xác định / đóng) – không gửi số tiền
  if (req.body && 'tinh_trang' in req.body && !('so_tien' in req.body)) {
    const tt = ['', 'xd', 'dong'].includes(req.body.tinh_trang) ? req.body.tinh_trang : null;
    if (tt === null || cur.loai !== 'ky') return bad(res, 'Tình trạng gói không hợp lệ (chỉ dòng dự trù TĐ1)');
    await store.setDuTruTT(id, tt);
    return res.json({ ok: true });
  }
  const { data, errors } = validateDuTru({ ...req.body, nhom: cur.nhom, loai: cur.loai }, true);
  if (!errors.length && cur.loai === 'dc' && data.so_tien === 0) errors.push('Đợt điều chỉnh: nhập số tăng (+) hoặc giảm (−) khác 0');
  if (!errors.length && cur.loai !== 'dc' && data.so_tien < 0) errors.push('Dự trù / quyết toán không được âm');
  if (errors.length) return bad(res, errors);
  await store.updateDuTru(id, data, req.user.id);
  if (cur.dtcp && req.body && 'ct_nhap' in req.body) await store.setDuTruCt(id, String(req.body.ct_nhap ?? '').trim().slice(0, 200));
  res.json({ ok: true });
}));
api.delete('/du-tru/:id', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id || !(await store.getDuTru(id))) return bad(res, 'Không tìm thấy dòng dự trù', 404);
  await store.deleteDuTru(id);
  res.json({ ok: true });
}));

// ---------- Đợt điều chỉnh (TĐ2) của HĐ / PL và Quyết toán HĐ (TĐ3) – Đợt A ----------
// Văn bản HĐ / PL: doanh thu (dòng loại hd) hoặc HĐ đầu vào (dòng tp_hd_pl) -> { du_an_id, so_hieu, tp_id }
async function vanBanOf(loai, id) {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (loai === 'dt') { const r = await store.getRevenue(id); return r && r.loai === 'hd' ? { du_an_id: r.du_an_id, so_hieu: r.so_hieu } : null; }
  if (loai === 'tp') { const l = await store.getTpLine(id); const t = l && (await store.getTp(l.tp_id)); return t ? { du_an_id: t.du_an_id, so_hieu: `${l.ma_loai} ${t.so_ma}`, tp_id: t.id } : null; }
  return null;
}
api.post('/dieu-chinh', canHd, wrap(async (req, res) => {
  const { data, errors } = validateDieuChinh(req.body || {});
  if (errors.length) return bad(res, errors);
  const v = await vanBanOf(data.loai, data.vb_id);
  if (!v) return bad(res, 'Không tìm thấy HĐ / PL', 404);
  if (v.tp_id && (await lockedErr(res, v.tp_id))) return;
  res.status(201).json(await store.createDieuChinh(data, req.user.id));
}));
api.put('/dieu-chinh/:id', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const cur = id && (await store.getDieuChinh(id));
  if (!cur) return bad(res, 'Không tìm thấy đợt điều chỉnh', 404);
  const { data, errors } = validateDieuChinh(req.body || {}, true);
  if (errors.length) return bad(res, errors);
  if (cur.loai === 'tp') { const v = await vanBanOf('tp', cur.vb_id); if (v?.tp_id && (await lockedErr(res, v.tp_id))) return; }
  await store.updateDieuChinh(id, data, req.user.id);
  res.json({ ok: true });
}));
api.delete('/dieu-chinh/:id', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const cur = id && (await store.getDieuChinh(id));
  if (!cur) return bad(res, 'Không tìm thấy đợt điều chỉnh', 404);
  if (cur.loai === 'tp') { const v = await vanBanOf('tp', cur.vb_id); if (v?.tp_id && (await lockedErr(res, v.tp_id))) return; }
  await store.deleteDieuChinh(id);
  res.json({ ok: true });
}));
// Quyết toán HĐ CĐT (id = dòng HĐ gốc): giá trị QT từng văn bản cùng Số mã (HĐ + PL), đóng / mở quyết toán – đóng HĐ là đóng cả các PL
api.put('/doanh-thu/:id/quyet-toan', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const head = id && (await store.getRevenue(id));
  if (!head || head.loai !== 'hd' || head.ma_loai !== 'HĐ') return bad(res, 'Chỉ quyết toán ở dòng HĐ gốc', 404);
  const { data, errors } = validateQuyetToan(req.body || {});
  if (errors.length) return bad(res, errors);
  const cung = new Set((await store.listRevenue(head.du_an_id)).filter((r) => r.loai === 'hd' && String(r.so_ma).toLowerCase() === String(head.so_ma).toLowerCase()).map((r) => r.id));
  if (data.items.some((x) => !cung.has(x.id))) return bad(res, 'Có dòng không thuộc HĐ này');
  await store.setQuyetToanDt(id, data, req.user.id);
  res.json({ ok: true });
}));

// ---------- Giá trị tiền về ----------
api.post('/du-an/:id/tien-ve', canTien, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  if (!(await store.getProject(id))) return bad(res, 'Không tìm thấy công trình', 404);
  const { data, errors } = validateTienVe(req.body || {});
  if (errors.length) return bad(res, errors);
  const refErr = await checkHeadRef(data.hd_id, id);
  if (refErr) return bad(res, refErr);
  res.status(201).json(await store.createTienVe(id, data, req.user.id));
}));

api.put('/tien-ve/:id', canTien, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  const cur = await store.getTienVe(id);
  if (!cur) return bad(res, 'Không tìm thấy dòng tiền về', 404);
  const { data, errors } = validateTienVe(req.body || {});
  if (errors.length) return bad(res, errors);
  const refErr = await checkHeadRef(data.hd_id, cur.du_an_id);
  if (refErr) return bad(res, refErr);
  const ok = await store.updateTienVe(id, data, req.user.id);
  ok ? res.json({ id }) : bad(res, 'Không tìm thấy dòng tiền về', 404);
}));

api.delete('/tien-ve/:id', canTien, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  const ok = await store.deleteTienVe(id);
  ok ? res.status(204).end() : bad(res, 'Không tìm thấy dòng tiền về', 404);
}));

api.post('/du-an/:id/doanh-thu', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  if (!(await store.getProject(id))) return bad(res, 'Không tìm thấy công trình', 404);
  const { data, errors } = validateRevenue(req.body || {});
  if (errors.length) return bad(res, errors);
  const refErr = await checkHdRef(data, id);
  if (refErr) return bad(res, refErr);
  res.status(201).json(await store.createRevenue(id, data, req.user.id));
}));

// Phải là hợp đồng gốc (HĐ) của cùng công trình
async function checkHeadRef(hdId, duAnId) {
  const hd = await store.getRevenue(hdId);
  if (!hd || hd.loai !== 'hd' || hd.du_an_id !== duAnId) return 'Số HĐ không thuộc công trình này, hãy chọn lại';
  return hd.ma_loai === 'HĐ' ? null : 'Chỉ chọn hợp đồng gốc (HĐ), không chọn phụ lục';
}

// Mục 1: không trùng tên "HĐ/PL + Số mã" trong cùng công trình
// Mục 2: dòng HT/QT phải tham chiếu 1 dòng HĐ/PL của cùng công trình
async function checkHdRef(data, duAnId, selfId = 0) {
  if (data.loai === 'hd') {
    const list = await store.listRevenue(duAnId);
    // PL cùng Số mã với một HĐ đã có -> dùng đúng cách viết của HĐ đó (gộp nhóm chính xác)
    if (data.ma_loai !== 'HĐ') {
      const head = list.find((r) => r.loai === 'hd' && r.ma_loai === 'HĐ' && r.id !== selfId &&
        String(r.so_ma).toLowerCase() === data.so_ma.toLowerCase());
      if (head) { data.so_ma = head.so_ma; data.so_hieu = `${data.ma_loai} ${data.so_ma}`; }
    }
    const dup = list.some((r) =>
      r.loai === 'hd' && r.id !== selfId && String(r.so_hieu).toLowerCase() === data.so_hieu.toLowerCase());
    return dup ? `"${data.so_hieu}" đã có trong công trình này` : null;
  }
  // Chỉ gắn với hợp đồng gốc (HĐ), không gắn vào phụ lục để tránh nhiễu số liệu
  return checkHeadRef(data.hd_id, duAnId);
}

api.put('/doanh-thu/:id', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  const cur = await store.getRevenue(id);
  if (!cur) return bad(res, 'Không tìm thấy dòng doanh thu', 404);
  // Không cho đổi loại dòng (HĐ/PL ↔ HT/QT) khi sửa
  const { data, errors } = validateRevenue({ ...(req.body || {}), loai: cur.loai });
  if (errors.length) return bad(res, errors);
  const refErr = await checkHdRef(data, cur.du_an_id, id);
  if (refErr) return bad(res, refErr);
  if (cur.loai === 'hd' && cur.ma_loai === 'HĐ' && data.ma_loai !== 'HĐ') {
    const { qt, tv } = await store.countRevenueRefs(id);
    if (qt || tv) return bad(res, `Không đổi được loại của "${cur.so_hieu}" vì đang có dòng HT/QT hoặc Tiền về gắn vào HĐ này`);
  }
  const ok = await store.updateRevenue(id, data, req.user.id);
  ok ? res.json({ id }) : bad(res, 'Không tìm thấy dòng doanh thu', 404);
}));

// Phạm vi ảnh hưởng khi xóa 1 dòng HĐ/PL (để hiện cho người dùng xác nhận)
async function contractImpact(cur) {
  const items = (await store.listRevenue(cur.du_an_id)).map(calcLine);
  const self = items.find((r) => r.id === cur.id);
  const out = { so_hieu: cur.so_hieu, sau_vat: self?.sau_vat || 0, pls: [], qt: { n: 0, sau_vat: 0 }, tv: { n: 0, so_tien: 0 } };
  if (cur.loai !== 'hd' || cur.ma_loai !== 'HĐ') return out;
  const so = String(cur.so_ma).toLowerCase();
  out.pls = items.filter((r) => r.loai === 'hd' && r.ma_loai !== 'HĐ' && String(r.so_ma).toLowerCase() === so)
    .map((r) => ({ so_hieu: r.so_hieu, sau_vat: r.sau_vat }));
  const qts = items.filter((r) => r.loai === 'qt' && r.hd_id === cur.id);
  out.qt = { n: qts.length, sau_vat: qts.reduce((s, r) => s + r.sau_vat, 0) };
  const tvs = (await store.listTienVe(cur.du_an_id)).filter((r) => r.hd_id === cur.id);
  out.tv = { n: tvs.length, so_tien: tvs.reduce((s, r) => s + r.so_tien, 0) };
  return out;
}

api.get('/doanh-thu/:id/impact', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const cur = id && (await store.getRevenue(id));
  if (!cur) return bad(res, 'Không tìm thấy dòng doanh thu', 404);
  const im = await contractImpact(cur);
  // HĐ thầu phụ đang gắn HĐ CĐT này (không bị xóa, chỉ chuyển về "Chưa gắn HĐ CĐT")
  im.tp = cur.ma_loai === 'HĐ' ? (await store.listTp(cur.du_an_id)).contracts.filter((t) => t.hd_cdt_id === cur.id).length : 0;
  res.json(im);
}));

api.delete('/doanh-thu/:id', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  const cur = await store.getRevenue(id);
  if (!cur) return bad(res, 'Không tìm thấy dòng doanh thu', 404);
  const cascade = req.body?.cascade === true;
  if (cur.loai === 'hd') {
    const { qt, tv } = await store.countRevenueRefs(id);
    if ((qt || tv) && !cascade) {
      const parts = [qt && `${qt} dòng Hoàn thành/Quyết toán`, tv && `${tv} dòng Tiền về`].filter(Boolean).join(' và ');
      return bad(res, `Không xóa được "${cur.so_hieu}": đang được ${parts} tham chiếu. Chọn "Xóa toàn bộ hợp đồng" để xóa kèm.`, 409);
    }
    // Xóa Số HĐ/PL phải nhập Passcode do Quản trị đặt
    if (!(await requirePasscode(req, res))) return;
    // Xóa toàn bộ hợp đồng: HĐ + PL cùng Số mã + HT/QT + Tiền về
    if (cascade && cur.ma_loai === 'HĐ') {
      const im = await contractImpact(cur);
      await store.deleteContractCascade(cur);
      console.log(`[NHẬT KÝ] ${new Date().toISOString()} ${req.user.username} đã XÓA TOÀN BỘ HỢP ĐỒNG "${cur.so_hieu}" ` +
        `(công trình #${cur.du_an_id}): HĐ ${im.sau_vat}đ; ${im.pls.length} PL [${im.pls.map((p) => p.so_hieu).join(', ')}]; ` +
        `${im.qt.n} dòng HT/QT ${im.qt.sau_vat}đ; ${im.tv.n} dòng tiền về ${im.tv.so_tien}đ`);
      return res.status(204).end();
    }
  }
  const ok = await store.deleteRevenue(id);
  if (ok && cur.loai === 'hd') console.log(`[NHẬT KÝ] ${new Date().toISOString()} ${req.user.username} đã xóa "${cur.so_hieu}" (công trình #${cur.du_an_id}, dòng #${id})`);
  ok ? res.status(204).end() : bad(res, 'Không tìm thấy dòng doanh thu', 404);
}));

// ---------- Chi phí công trình ----------
api.get('/du-an/:id/chi-phi', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  const du_an = await store.getProject(id);
  if (!du_an) return bad(res, 'Không tìm thấy công trình', 404);
  const items = sortCost(await store.listCost(id)).map(costLine);
  const thau_phu = buildContracts(await store.listTp(id));
  // Nhóm 1 Thầu phụ = giá trị HT/QT của các HĐTP (+ dòng thầu phụ nhập kiểu cũ nếu có)
  const tpAsCost = thau_phu.map((c) => ({ nhom: c.nhom || 'thau_phu', gia_tri: c.qt_gia_tri, tien_vat: c.qt_tien_vat, sau_vat: c.qt_sau_vat, tam_tinh: c.tam_tinh }));
  // Danh sách HĐ chủ đầu tư (HĐ gốc) để gộp / gắn thầu phụ, theo thứ tự như tab Doanh thu
  const [revAll, tienVe, du_tru] = await Promise.all([store.listRevenue(id), store.listTienVe(id), store.listDuTru(id)]);
  const hd_cdt = sortRevenue(revAll.filter((r) => r.loai === 'hd' && r.ma_loai === 'HĐ'))
    .map((r) => ({ id: r.id, so_ma: r.so_ma, so_hieu: r.so_hieu, ngay: r.ngay }));
  // Doanh thu sau VAT tại TĐ1 / TĐ2 / TĐ3 (cùng cách tính Báo cáo) – để tính tỷ trọng chi phí so với doanh thu
  const bc = projectReport(du_an, { rev: sortRevenue(revAll).map(calcLine), tienVe: sortTienVe(tienVe), cost: items, tp: thau_phu, duTru: du_tru });
  const dt_td = [bc.moc?.dt?.goc?.sv || 0, bc.moc?.dt?.ps?.sv || 0, bc.moc?.dt?.qt?.sv || 0];
  const dt_td_gt = [bc.moc?.dt?.goc?.gt || 0, bc.moc?.dt?.ps?.gt || 0, bc.moc?.dt?.qt?.gt || 0];
  // V10.16: chi phí theo khối × TĐ (sau VAT, cùng số Báo cáo) + dự trù % gián tiếp / tài chính
  const cp_khoi = ['B1', 'B2', 'B3'].reduce((o, kh) => { o[kh] = [0, 1, 2].map((j) => (bc.cp_td_nhom || []).filter((n) => n.khoi === kh).reduce((a, n) => a + n.sv[j], 0)); return o; }, {});
  const cp_nhom = (bc.cp_td_nhom || []).map((n) => ({ code: n.code, khoi: n.khoi, ten: n.ten, gt: n.gt, sv: n.sv })); // V01.26: bảng DT-CP TĐ1
  res.json({ du_an, items, thau_phu, hd_cdt, tong_tp: summarizeContracts(thau_phu), tong: summarizeCost([...items, ...tpAsCost]), du_tru, dt_td, dt_td_gt, cp_khoi, cp_nhom, pt_td: bc.moc?.cp?.pt_td || {} });
}));

// Chi phí tổng hợp TẤT CẢ dự án (chỉ xem): ghép dữ liệu từng dự án, tính tổng bằng cùng hàm như từng dự án
api.get('/chi-phi-tong', wrap(async (_req, res) => {
  const projects = await store.listProjects();
  const items = [], thau_phu = [], hd_cdt = [];
  for (const p of projects) {
    const [cost, tp, rev] = await Promise.all([store.listCost(p.id), store.listTp(p.id), store.listRevenue(p.id)]);
    for (const r of sortCost(cost).map(costLine)) items.push({ ...r, du_an_id: p.id, ma_du_an: p.ma_du_an });
    for (const c of buildContracts(tp)) thau_phu.push({ ...c, du_an_id: p.id, ma_du_an: p.ma_du_an });
    for (const r of sortRevenue(rev.filter((x) => x.loai === 'hd' && x.ma_loai === 'HĐ')))
      hd_cdt.push({ id: r.id, so_ma: r.so_ma, so_hieu: `${p.ma_du_an} · ${r.so_hieu}`, ngay: r.ngay, du_an_id: p.id });
  }
  const tpAsCost = thau_phu.map((c) => ({ nhom: c.nhom || 'thau_phu', gia_tri: c.qt_gia_tri, tien_vat: c.qt_tien_vat, sau_vat: c.qt_sau_vat, tam_tinh: c.tam_tinh }));
  res.json({ tat_ca: true, so_du_an: projects.length, du_an: { id: 0, ma_du_an: 'Tất cả', ten_du_an: `Tất cả dự án (${projects.length})`, chu_dau_tu: '' },
    items, thau_phu, hd_cdt, tong_tp: summarizeContracts(thau_phu), tong: summarizeCost([...items, ...tpAsCost]) });
}));

api.post('/du-an/:id/chi-phi', canTien, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  if (!(await store.getProject(id))) return bad(res, 'Không tìm thấy công trình', 404);
  const { data, errors } = validateCost({ ...(req.body || {}), _new: true });
  if (errors.length) return bad(res, errors);
  if (data.goi_id) { const e = await checkGoiLe(data.goi_id, id, data.nhom); if (e) return bad(res, e); }
  // V22.28.11.26: nhóm Thầu phụ chỉ ghi chi trực tiếp khi gắn khoản CP khác (thanh toán CP khác); còn lại nhập theo HĐ
  if (data.nhom === 'thau_phu' && !data.tp_ref && !(await store.getDuTru(data.goi_id))?.la_cp) return bad(res, 'Thầu phụ nhập theo hợp đồng (bảng 1. Thầu phụ) – chi phí khác ngoài HĐ: bấm "+ CP khác" trong hộp HĐ ›');
  res.status(201).json(await store.createCost(id, data, req.user.id));
}));

api.put('/chi-phi/:id', canTien, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  const { data, errors } = validateCost(req.body || {});
  if (errors.length) return bad(res, errors);
  const cur = await store.getCostRef(id);
  if (!cur) return bad(res, 'Không tìm thấy dòng chi phí', 404);
  if (data.goi_id) { const e = await checkGoiLe(data.goi_id, cur.du_an_id, data.nhom, data.goi_id === cur.goi_id); if (e) return bad(res, e); }
  const ok = await store.updateCost(id, data, req.user.id);
  ok ? res.json({ id }) : bad(res, 'Không tìm thấy dòng chi phí', 404);
}));

api.delete('/chi-phi/:id', canTien, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return bad(res, 'ID không hợp lệ');
  const ok = await store.deleteCost(id);
  ok ? res.status(204).end() : bad(res, 'Không tìm thấy dòng chi phí', 404);
}));

// ---------- Thầu phụ theo hợp đồng ----------
const LOCK_MSG = 'Hợp đồng đã quyết toán và thanh toán đủ (còn lại = 0) – đã khóa số. Muốn sửa: bấm 🔓 Mở khoá dự án (Passcode – mở 1 lần cho cả dự án).';
// Mở khóa tạm (sau khi nhập đúng Passcode): tpId -> hết hạn; khóa lại khi đóng bảng chi tiết hoặc sau 60 phút
const tpMoKhoa = new Map();
const TP_MO_KHOA_MS = 60 * 60 * 1000;
async function tpIsLocked(tpId) {
  const exp = tpMoKhoa.get(tpId);
  if (exp && exp > Date.now()) return false;
  if (exp) tpMoKhoa.delete(tpId);
  const tp = await store.getTp(tpId);
  if (!tp || daMo(tp.du_an_id)) return false;
  const c = buildContracts(await store.listTp(tp.du_an_id)).find((x) => x.id === tpId);
  return Boolean(c?.khoa_so); // khóa sửa: đã quyết toán + còn lại = 0
}
async function lockedErr(res, tpId) {
  if (await tpIsLocked(tpId)) { khoaDa(res, LOCK_MSG, (await store.getTp(tpId))?.du_an_id); return true; }
  return false;
}
async function tpOf(req, res) {
  const id = parseId(req.params.id);
  const tp = id && (await store.getTp(id));
  if (!tp) { bad(res, 'Không tìm thấy hợp đồng thầu phụ', 404); return null; }
  return tp;
}

api.post('/du-an/:id/thau-phu', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id || !(await store.getProject(id))) return bad(res, 'Không tìm thấy công trình', 404);
  const t = validateTp(req.body || {});
  const l = validateTpLine({ ...(req.body?.hd || {}), ma_loai: 'HĐ' });
  const errors = [...t.errors, ...l.errors];
  if (errors.length) return bad(res, errors);
  if (t.data.hd_cdt_id) { const e = await checkHeadRef(t.data.hd_cdt_id, id); if (e) return bad(res, 'HĐ chủ đầu tư: ' + e); }
  if (t.data.goi_id) { const e = await checkGoi(t.data.goi_id, id); if (e) return bad(res, e);
    if (!t.data.hd_cdt_id) t.data.hd_cdt_id = (await store.getDuTru(t.data.goi_id))?.hd_cdt_id || null; } // chưa chọn HĐ CĐT -> theo gói
  const pvId = parseId(req.body?.pv_id); // V06.01.12.26: HĐ ký cho 1 phần việc (khu Gói & Thầu phụ)
  if (pvId) { const e = await phanViec.kiemNoiHd(pvId, id, t.data.goi_id || null); if (e) return bad(res, e); }
  const tao = await store.createTp(id, t.data, l.data, req.user.id);
  if (pvId && tao?.id) await phanViec.noiHd(req, pvId, tao.id);
  res.status(201).json(tao);
}));

// Gợi ý khi nhập HĐ đầu vào: nhà thầu đã có + hạng mục từng thi công (gộp theo tên, không phân biệt hoa thường)
api.get('/thau-phu-goi-y', wrap(async (_req, res) => {
  const m = new Map();
  for (const r of await store.listTpGoiY()) {
    const k = r.doi_tac.trim().toLowerCase(); if (!k) continue;
    const o = m.get(k) || { doi_tac: r.doi_tac.trim(), nhom: r.nhom, so_hd: 0, hang_muc: [] };
    o.so_hd++;
    const hm = String(r.hang_muc || '').trim();
    if (hm) { const h = o.hang_muc.find((x) => x.ten.toLowerCase() === hm.toLowerCase()); if (h) { h.n++; if (!h.du_an.includes(r.ma_du_an)) h.du_an.push(r.ma_du_an); } else o.hang_muc.push({ ten: hm, n: 1, du_an: [r.ma_du_an] }); }
    m.set(k, o);
  }
  res.json([...m.values()].map((o) => ({ ...o, hang_muc: o.hang_muc.sort((a, b) => b.n - a.n) })).sort((a, b) => b.so_hd - a.so_hd || a.doi_tac.localeCompare(b.doi_tac, 'vi')));
}));

api.put('/thau-phu/:id', canHd, wrap(async (req, res) => {
  const tp = await tpOf(req, res); if (!tp) return;
  const body = req.body || {};
  const { data, errors } = validateTp(body);
  if (errors.length) return bad(res, errors);
  if (!('hd_cdt_id' in body)) data.hd_cdt_id = tp.hd_cdt_id ?? null; // không gửi -> giữ nguyên liên kết
  if (!('hang_muc' in body)) data.hang_muc = tp.hang_muc || '';   // không gửi -> giữ nguyên hạng mục
  if (data.hd_cdt_id) { const e = await checkHeadRef(data.hd_cdt_id, tp.du_an_id); if (e) return bad(res, 'HĐ chủ đầu tư: ' + e); }
  if (data.goi_id) { const e = await checkGoi(data.goi_id, tp.du_an_id); if (e) return bad(res, e); }
  const goi = { goi_id: data.goi_id, phat_sinh: data.phat_sinh }; delete data.goi_id; delete data.phat_sinh;
  await store.updateTp(tp.id, data, req.user.id);
  await store.setTpGoi(tp.id, goi);
  res.json({ id: tp.id });
}));

api.delete('/thau-phu/:id', canHd, wrap(async (req, res) => {
  const tp = await tpOf(req, res); if (!tp) return;
  if (!(await requirePasscode(req, res))) return;
  const c = buildContracts(await store.listTp(tp.du_an_id)).find((x) => x.id === tp.id);
  await store.deleteTp(tp.id);
  console.log(`[NHẬT KÝ] ${new Date().toISOString()} ${req.user.username} đã XÓA HĐ THẦU PHỤ "${tp.so_ma}" (công trình #${tp.du_an_id}): ` +
    `${c.lines.length} dòng HĐ/PL, HĐ ${c.hd_sau_vat}đ, HT/QT ${c.qt_sau_vat}đ, ${c.pays.length} dòng thanh toán ${c.da_tt}đ`);
  res.status(204).end();
}));

api.post('/thau-phu/:id/hd-pl', canHd, wrap(async (req, res) => {
  const tp = await tpOf(req, res); if (!tp) return;
  if (await lockedErr(res, tp.id)) return;
  const { data, errors } = validateTpLine(req.body || {});
  if (errors.length) return bad(res, errors);
  res.status(201).json(await store.createTpLine(tp.id, data, req.user.id));
}));

api.put('/tp-hd-pl/:id', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const cur = id && (await store.getTpLine(id));
  if (!cur) return bad(res, 'Không tìm thấy dòng HĐ/PL', 404);
  if (await lockedErr(res, cur.tp_id)) return;
  const { data, errors } = validateTpLine(req.body || {});
  if (errors.length) return bad(res, errors);
  if ((cur.ma_loai === 'HĐ') !== (data.ma_loai === 'HĐ')) return bad(res, 'Không đổi được dòng HĐ gốc thành PL (và ngược lại)');
  if (req.body?.giu_qt) data.gia_tri_qt = cur.gia_tri_qt ?? null; // nhập theo tab TĐ1: không đụng số quyết toán
  await store.updateTpLine(id, data, req.user.id);
  res.json({ id });
}));

api.delete('/tp-hd-pl/:id', canHd, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const cur = id && (await store.getTpLine(id));
  if (!cur) return bad(res, 'Không tìm thấy dòng HĐ/PL', 404);
  if (cur.ma_loai === 'HĐ') return bad(res, 'Dòng HĐ gốc không xóa riêng được. Hãy xóa cả hợp đồng thầu phụ.');
  if (await lockedErr(res, cur.tp_id)) return;
  if (!(await requirePasscode(req, res))) return;
  await store.deleteTpLine(id);
  const tp = await store.getTp(cur.tp_id);
  console.log(`[NHẬT KÝ] ${new Date().toISOString()} ${req.user.username} đã xóa "${cur.ma_loai} ${tp?.so_ma}" (HĐ thầu phụ #${cur.tp_id})`);
  res.status(204).end();
}));

api.post('/thau-phu/:id/thanh-toan', canTien, wrap(async (req, res) => {
  const tp = await tpOf(req, res); if (!tp) return;
  if (await lockedErr(res, tp.id)) return;
  const { data, errors } = validateTpPay(req.body || {});
  if (errors.length) return bad(res, errors);
  const r = await store.createTpPay(tp.id, data, req.user.id);
  res.status(201).json(r);
}));

// Mở khóa tạm HĐ đầu vào đã thanh toán đủ (cần Passcode); số liệu giữ nguyên
api.post('/thau-phu/:id/mo-khoa', canMoKhoa, wrap(async (req, res) => {
  const tp = await tpOf(req, res); if (!tp) return;
  if (!(await requirePasscode(req, res))) return;
  tpMoKhoa.set(tp.id, Date.now() + TP_MO_KHOA_MS);
  console.log(`[NHẬT KÝ] ${new Date().toISOString()} ${req.user.username} đã MỞ KHÓA HĐ đầu vào "${tp.so_ma}" (#${tp.id}) để điều chỉnh`);
  res.json({ ok: true, het_han: TP_MO_KHOA_MS / 60000 });
}));
// Khóa lại (đóng bảng chi tiết): nếu Còn lại vẫn = 0 thì tự khóa như cũ
api.post('/thau-phu/:id/khoa', canMoKhoa, wrap(async (req, res) => {
  const tp = await tpOf(req, res); if (!tp) return;
  tpMoKhoa.delete(tp.id);
  res.json({ ok: true });
}));

api.put('/tp-thanh-toan/:id', canTien, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const cur = id && (await store.getTpPay(id));
  if (!cur) return bad(res, 'Không tìm thấy dòng thanh toán', 404);
  if (await lockedErr(res, cur.tp_id)) return;
  const { data, errors } = validateTpPay(req.body || {});
  if (errors.length) return bad(res, errors);
  await store.updateTpPay(id, data, req.user.id);
  res.json({ id });
}));

api.delete('/tp-thanh-toan/:id', canTien, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const cur = id && (await store.getTpPay(id));
  if (!cur) return bad(res, 'Không tìm thấy dòng thanh toán', 404);
  if (await lockedErr(res, cur.tp_id)) return;
  await store.deleteTpPay(id);
  res.status(204).end();
}));

// V01.01.12.26: khu Gói & Thầu phụ + Thông báo (mô-đun riêng lib/phan-viec.js)
const phanViec = require('./lib/phan-viec')(api, { store, auth, QUYEN, wrap, bad, parseId, audit, laDuyet, goiNoiBo, dyBao, daKhoaSo });
app.use('/api', api);
app.use('/api', (_req, res) => bad(res, 'Không tìm thấy API', 404));

// Xử lý lỗi chung
app.use((err, req, res, _next) => {
  if (err.code === '23505') {
    const msg = /thau-phu$|thau-phu\/\d+$/.test(req.path) ? 'Số hợp đồng này đã có trong công trình (thầu phụ, vật tư, MMTB, nhân công dùng chung danh sách số HĐ)'
      : req.path.includes('hd-pl') ? 'Loại HĐ/PL này đã có trong hợp đồng thầu phụ'
      : req.path.includes('thanh-toan') ? 'Trùng dữ liệu: số đợt thanh toán / quyết toán này đã có'
      : req.path.includes('tien-ve')
      ? 'Trùng dữ liệu: số đợt thanh toán này đã có trong HĐ, hoặc HĐ đã có dòng Quyết toán'
      : /users/.test(err.table || err.detail || '') || req.path.includes('/users') || req.path.includes('/setup')
        ? 'Tên đăng nhập đã tồn tại' : 'Mã dự án đã tồn tại';
    return bad(res, msg, 409);
  }
  if (err.type === 'entity.parse.failed') return bad(res, 'Dữ liệu JSON không hợp lệ');
  if (err.type === 'entity.too.large') return bad(res, req.path.endsWith('/anh') ? 'Ảnh quá lớn (tối đa 3 MB)' : 'Dữ liệu gửi lên quá lớn', 413);
  console.error(err);
  bad(res, 'Lỗi máy chủ', 500);
});

// =====================================================================
// Chẩn đoán lỗi CSDL
// =====================================================================
function dbHint(msg = '') {
  if (/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(msg)) return 'Không tìm thấy máy chủ CSDL. Service PostgreSQL chưa có, sai tên trong ${{...}}, hoặc nằm ở project/môi trường khác.';
  if (/ECONNREFUSED/i.test(msg)) return 'Máy chủ CSDL từ chối kết nối. Service PostgreSQL chưa chạy xong (chờ 1–2 phút) hoặc đang lỗi.';
  if (/password authentication|authentication failed/i.test(msg)) return 'Sai mật khẩu CSDL. Hãy dùng tham chiếu ${{Postgres.DATABASE_URL}} thay vì dán tay giá trị cũ.';
  if (/does not exist/i.test(msg)) return 'Tên database trong DATABASE_URL không tồn tại.';
  if (/timeout|ETIMEDOUT/i.test(msg)) return 'Hết thời gian chờ kết nối CSDL. Kiểm tra service PostgreSQL có đang Active.';
  if (/Invalid URL|invalid connection|getaddrinfo .*undefined/i.test(msg)) return 'DATABASE_URL sai định dạng. Phải có dạng postgresql://user:pass@host:5432/db';
  if (/SSL|certificate/i.test(msg)) return 'Lỗi SSL khi kết nối CSDL.';
  return 'Kiểm tra biến DATABASE_URL và service PostgreSQL trên Railway.';
}

function dbErrorPage() {
  const e = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="10"><title>Chưa kết nối CSDL</title><link rel="icon" href="/img/favicon.png?v=mm1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700&display=swap&subset=vietnamese"><link rel="stylesheet" href="/style.css"></head>
<body class="auth-page"><div class="auth-box wide"><div class="auth-brand"><img class="logo-full" src="/img/logo-full.png?v=mm1" alt="MyMoney">
<h1>Chưa kết nối được cơ sở dữ liệu</h1><p class="muted">Web đang chạy, đang tự thử kết nối lại (lần ${dbState.attempts}). Trang tự tải lại sau 10 giây.</p></div>
<div class="stack">
<div><b>Chi tiết lỗi:</b> xem Railway → Deploy Logs (không hiện ra trang công khai để tránh lộ thông tin máy chủ).</div></div></div>
<div class="auth-foot">Produced by the Supervisory Board</div></body></html>`;
}

// =====================================================================
// Khởi động: mở cổng web NGAY, rồi kết nối CSDL (tự thử lại mãi, không tắt web)
// =====================================================================
console.log(`Khởi động... PORT=${PORT} | CSDL: ${store.kind} | DATABASE_URL: ${store.target}`);
baoVeMa.build(); // rút gọn + làm rối mã giao diện (vài giây, trước khi mở cổng)
app.listen(PORT, '0.0.0.0', () => console.log(`Server chạy tại cổng ${PORT}`));

(async function connectDb() {
  for (;;) {
    dbState.attempts++;
    try {
      await store.init();
      await phanViec.init(); // bảng riêng khu Gói & Thầu phụ, Thông báo (chỉ THÊM)
      const n = await store.migrateHdCodes();
      if (n) console.log(`Đã tách Loại/Số mã cho ${n} dòng HĐ/PL cũ`);
      const m = await store.migrateQtToHead();
      if (m) console.log(`Đã chuyển ${m} dòng HT/QT từ phụ lục sang HĐ gốc`);
      const t = await store.migrateTienVeHd();
      if (t) console.log(`Đã gắn HĐ cho ${t} dòng tiền về cũ`);
      await migrateTpHdCdt();
      await napMoKhoa();
      await resetDemo05();
      dbState.ready = true;
      dbState.error = null;
      audit.startPrune();
      henSaoLuu();
      donKhach(); setInterval(donKhach, 60e3).unref(); // dọn tài khoản khách hết hạn mỗi phút
      console.log(`Đã kết nối CSDL (${store.kind}) sau ${dbState.attempts} lần thử`);
      return;
    } catch (e) {
      dbState.error = e.message || String(e);
      console.error(`Kết nối CSDL thất bại (lần ${dbState.attempts}): ${dbState.error} -> ${dbHint(dbState.error)}`);
      await new Promise((r) => setTimeout(r, Math.min(30000, 3000 * dbState.attempts)));
    }
  }
})();

// Không để lỗi bất ngờ làm sập web
process.on('unhandledRejection', (e) => console.error('Lỗi chưa xử lý:', e));
