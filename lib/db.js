// Lớp dữ liệu: PostgreSQL khi có DATABASE_URL (Railway),
// ngược lại dùng bộ nhớ tạm để chạy thử (mất dữ liệu khi khởi động lại).
const { Pool } = require('pg');

// Danh sách dự án: A→Z theo mã, số so theo giá trị (DA-2 trước DA-10), rồi theo tên
const collator = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });
const sortProjects = (rows) => rows.sort((a, b) =>
  collator.compare(a.ma_du_an, b.ma_du_an) || collator.compare(a.ten_du_an, b.ten_du_an) || a.id - b.id);

const PROJECT_FIELDS = ['ma_du_an', 'ten_du_an', 'chu_dau_tu', 'gia_tri_hd', 'da_giai_ngan', 'tien_do', 'trang_thai', 'ngay_bat_dau', 'ngay_ket_thuc', 'loai_cong_trinh', 'dia_diem', 'khu_vuc', 'vi_do', 'kinh_do'];
// Không thao tác quá IDLE (mặc định 60 phút, đổi bằng biến SESSION_IDLE_MIN) -> phiên hết hạn, phải đăng nhập lại
const IDLE_SEC = Math.max(1, Number(process.env.SESSION_IDLE_MIN) || 60) * 60;
const ONLINE_SEC = 75; // trực tuyến nếu phiên gửi tín hiệu trong 75 giây gần nhất (trang mở gửi mỗi 20 giây)
const USER_COLS = 'id, username, full_name, role, active, created_at, last_login_at, last_seen_at, khach, het_han, totp_on';
// ---------- Nhật ký: lưu trữ nén ----------
// Nhật ký gần đây (LOG_HOT_DAYS, mặc định 7 ngày) để nguyên dạng; cũ hơn gom theo ngày, nén Brotli thành 1 khối.
// Khi xem thêm / lọc / tìm kiếm sẽ tự giải nén và trả về đúng định dạng như dòng thường.
const zlib = require('zlib');
const LOG_HOT_DAYS = Math.max(0, Number(process.env.LOG_HOT_DAYS ?? 7));
const LOG_KEYS = ['id', 'at', 'user_id', 'username', 'ho_ten', 'hanh_dong', 'doi_tuong', 'du_an', 'noi_dung', 'ip'];
const vnDate = (t) => new Date(new Date(t).getTime() + 7 * 3600e3).toISOString().slice(0, 10); // ngày theo giờ Việt Nam
// Lưu theo cột, id và thời gian lưu dạng chênh lệch (số nhỏ, lặp lại nhiều -> nén tốt hơn)
function packLogs(rows) {
  rows = [...rows].sort((a, b) => Number(a.id) - Number(b.id));
  const delta = (arr) => arr.map((x, i) => (i ? x - arr[i - 1] : x));
  const c = LOG_KEYS.map((k) => {
    if (k === 'id') return delta(rows.map((r) => Number(r.id)));
    if (k === 'at') return delta(rows.map((r) => new Date(r.at).getTime()));
    return rows.map((r) => r[k] ?? null);
  });
  const raw = Buffer.from(JSON.stringify({ v: 1, k: LOG_KEYS, c }));
  return zlib.brotliCompressSync(raw, { params: {
    [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
    [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } });
}
function unpackLogs(buf) {
  const o = JSON.parse(zlib.brotliDecompressSync(buf).toString());
  const n = o.c[0].length, out = [];
  let id = 0, at = 0;
  for (let i = 0; i < n; i++) {
    id += o.c[0][i]; at += o.c[1][i];
    const r = { id, at: new Date(at).toISOString(), luu_tru: true };
    for (let j = 2; j < o.k.length; j++) r[o.k[j]] = o.c[j][i];
    out.push(r);
  }
  return out;
}
const rawSize = (rows) => Buffer.byteLength(JSON.stringify(rows.map((r) => LOG_KEYS.map((k) => r[k]))));
const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
function matchLog(l, f) {
  if (f.user_id && Number(l.user_id) !== f.user_id) return false;
  if (f.hanh_dong && l.hanh_dong !== f.hanh_dong) return false;
  if (f.before && Number(l.id) >= f.before) return false;
  if (f.tu && vnDate(l.at) < f.tu) return false;
  if (f.den && vnDate(l.at) > f.den) return false;
  if (f.q) { const qq = fold(f.q); if (![l.username, l.ho_ten, l.doi_tuong, l.du_an, l.noi_dung, l.ip].some((x) => fold(x).includes(qq))) return false; }
  return true;
}
// Gộp nhật ký gần đây (đã lọc, tối đa limit+1 dòng id lớn nhất) với các ngày lưu trữ (xếp max_id giảm dần):
// đọc từng ngày cho tới khi đủ limit+1 dòng VÀ ngày kế tiếp không thể chứa dòng nào lớn hơn dòng thứ limit+1
async function mergeArchive(rows, days, f, load) {
  rows = [...rows].sort((a, b) => b.id - a.id);
  for (const d of days) {
    if (rows.length > f.limit && d.max_id < rows[f.limit].id) break;
    const data = await load(d);
    if (!data) continue;
    rows.push(...unpackLogs(data).filter((l) => matchLog(l, f)));
    rows.sort((a, b) => b.id - a.id);
    if (rows.length > f.limit + 1) rows.length = f.limit + 1;
  }
  return rows.slice(0, f.limit + 1);
}
const groupByDay = (rows) => rows.reduce((m, r) => { const d = vnDate(r.at); (m[d] ||= []).push(r); return m; }, {});

const DEFAULT_SETTINGS = { ten_cong_ty: '', ten_he_thong: 'Quản lý dự án' };

const dupError = () => Object.assign(new Error('duplicate'), { code: '23505' });

// =====================================================================
// PostgreSQL
// =====================================================================
// Ngăn dữ liệu riêng (schema) của BKS trong PostgreSQL – mặc định "bks".
// Lý do: kho dữ liệu Railway dùng chung với hệ thống cũ (Quản lý tài chính) có bảng trùng tên
// (users, sessions, settings) nằm ở ngăn "public". BKS chỉ đọc/ghi trong ngăn của mình, KHÔNG đụng dữ liệu cũ.
const DB_SCHEMA = (process.env.DB_SCHEMA || 'bks').trim();
if (!/^[a-z_][a-z0-9_]{0,62}$/.test(DB_SCHEMA)) throw new Error('DB_SCHEMA không hợp lệ (chỉ chữ thường, số, _)');

function pgStore(url) {
  const pool = new Pool({
    connectionString: url,
    options: `-c search_path=${DB_SCHEMA}`, // mọi lệnh chỉ thấy ngăn BKS
    // Kết nối nội bộ Railway (*.railway.internal) không cần SSL; kết nối public thì cần.
    ssl: /railway\.internal|localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false },
    max: 10,
    connectionTimeoutMillis: 10000,
  });
  // Bắt lỗi kết nối rớt (Postgres khởi động lại...) để không làm sập web
  pool.on('error', (e) => console.error('Lỗi kết nối PostgreSQL (tự kết nối lại khi cần):', e.message));
  const q = (sql, params) => pool.query(sql, params);

  return {
    kind: 'postgres',
    async sql(text, params) { return (await q(text, params)).rows; }, // V01.01.12.26: cho mô-đun riêng (lib/phan-viec.js) tự quản bảng của mình

    async init() {
      await q(`CREATE SCHEMA IF NOT EXISTS ${DB_SCHEMA}`);
      console.log(`CSDL: dùng ngăn dữ liệu "${DB_SCHEMA}"`);
      await q(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          username TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          full_name TEXT NOT NULL DEFAULT '',
          role TEXT NOT NULL DEFAULT 'viewer',
          active BOOLEAN NOT NULL DEFAULT true,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          last_login_at TIMESTAMPTZ
        );
        ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ; -- lần truy cập gần nhất
        ALTER TABLE users ADD COLUMN IF NOT EXISTS khach BOOLEAN NOT NULL DEFAULT false; -- tài khoản khách dùng 1 lần (Chỉ xem)
        ALTER TABLE users ADD COLUMN IF NOT EXISTS het_han TIMESTAMPTZ; -- khách: hết hạn = lần đăng nhập đầu + 30 phút
        ALTER TABLE users ADD COLUMN IF NOT EXISTS thiet_bi TEXT; -- khách: mã (băm) thiết bị đăng nhập đầu – chỉ dùng trên 1 thiết bị
        ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret TEXT; -- xác thực 2 lớp: khóa bí mật (đã mã hóa)
        ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_on BOOLEAN NOT NULL DEFAULT false; -- đã bật xác thực 2 lớp
        CREATE TABLE IF NOT EXISTS sao_luu ( -- bản sao lưu toàn bộ dữ liệu (nén), giữ các bản mới nhất
          id SERIAL PRIMARY KEY,
          tao_luc TIMESTAMPTZ NOT NULL DEFAULT now(),
          ly_do TEXT NOT NULL DEFAULT '',
          kich_thuoc INTEGER NOT NULL DEFAULT 0,
          du_lieu BYTEA NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions (
          token_hash TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
        -- Nhật ký hoạt động (thêm / sửa / xóa, đăng nhập, xuất báo cáo) cho quản trị theo dõi
        CREATE TABLE IF NOT EXISTS nhat_ky (
          id BIGSERIAL PRIMARY KEY,
          at TIMESTAMPTZ NOT NULL DEFAULT now(),
          user_id INTEGER,
          username TEXT NOT NULL DEFAULT '',
          ho_ten TEXT NOT NULL DEFAULT '',
          hanh_dong TEXT NOT NULL,
          doi_tuong TEXT NOT NULL DEFAULT '',
          du_an TEXT NOT NULL DEFAULT '',
          noi_dung TEXT NOT NULL DEFAULT '',
          ip TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS nhat_ky_at_idx ON nhat_ky(at DESC, id DESC);
        -- Phê duyệt: mỗi lần thêm / sửa / xóa số liệu dự án – doanh thu – chi phí là 1 hồ sơ (chờ / đã duyệt / từ chối) + lịch sử
        CREATE TABLE IF NOT EXISTS duyet (
          id BIGSERIAL PRIMARY KEY,
          at TIMESTAMPTZ NOT NULL DEFAULT now(),
          hanh_dong TEXT NOT NULL,
          doi_tuong TEXT NOT NULL DEFAULT '',
          loai TEXT NOT NULL DEFAULT '',
          ban_ghi_id INTEGER,
          du_an TEXT NOT NULL DEFAULT '',
          noi_dung TEXT NOT NULL DEFAULT '',
          nguoi_nhap_id INTEGER,
          nguoi_nhap TEXT NOT NULL DEFAULT '',
          ho_ten_nhap TEXT NOT NULL DEFAULT '',
          trang_thai TEXT NOT NULL DEFAULT 'cho',
          nguoi_duyet_id INTEGER,
          nguoi_duyet TEXT NOT NULL DEFAULT '',
          duyet_luc TIMESTAMPTZ,
          ly_do TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS duyet_tt_idx ON duyet(trang_thai, id DESC);
        CREATE INDEX IF NOT EXISTS duyet_bg_idx ON duyet(loai, ban_ghi_id, id DESC);
        -- Duyệt trước khi ghi (V02.09.11.26): yêu cầu gốc (phương thức, đường dẫn, dữ liệu) – chỉ ghi vào số liệu khi được duyệt
        ALTER TABLE duyet ADD COLUMN IF NOT EXISTS yeu_cau JSONB;
        ALTER TABLE duyet ADD COLUMN IF NOT EXISTS so_tien NUMERIC(18,0);
        ALTER TABLE duyet ADD COLUMN IF NOT EXISTS du_an_id INTEGER;
        ALTER TABLE duyet ADD COLUMN IF NOT EXISTS loi TEXT NOT NULL DEFAULT '';
        -- Hồ sơ cũ (trước V02): cùng người tự thêm rồi tự xóa khi còn chờ duyệt -> đóng cả hai (Đã hủy), không cần duyệt
        UPDATE duyet t SET trang_thai='huy', ly_do='Người nhập tự thêm rồi tự xóa khi chưa duyệt'
          WHERE t.trang_thai='cho' AND t.yeu_cau IS NULL AND t.ban_ghi_id IS NOT NULL
            AND EXISTS (SELECT 1 FROM duyet a WHERE a.loai=t.loai AND a.ban_ghi_id=t.ban_ghi_id AND a.nguoi_nhap_id=t.nguoi_nhap_id AND a.hanh_dong='Thêm' AND a.trang_thai IN ('cho', 'huy') AND a.yeu_cau IS NULL)
            AND EXISTS (SELECT 1 FROM duyet x WHERE x.loai=t.loai AND x.ban_ghi_id=t.ban_ghi_id AND x.nguoi_nhap_id=t.nguoi_nhap_id AND x.hanh_dong='Xóa' AND x.trang_thai IN ('cho', 'huy') AND x.yeu_cau IS NULL);
        -- Nhật ký cũ: mỗi ngày 1 khối nén Brotli
        CREATE TABLE IF NOT EXISTS nhat_ky_luu (
          ngay DATE PRIMARY KEY,
          so_dong INTEGER NOT NULL,
          min_id BIGINT NOT NULL,
          max_id BIGINT NOT NULL,
          goc INTEGER NOT NULL,
          data BYTEA NOT NULL
        );
        ALTER TABLE sessions ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ; -- tín hiệu trực tuyến của phiên
        ALTER TABLE sessions ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ; -- lần người dùng thao tác thật
        ALTER TABLE sessions ADD COLUMN IF NOT EXISTS ip TEXT NOT NULL DEFAULT ''; -- IP lúc đăng nhập (quản trị xem / buộc đăng xuất phiên)
        ALTER TABLE sessions ADD COLUMN IF NOT EXISTS ua TEXT NOT NULL DEFAULT ''; -- trình duyệt lúc đăng nhập
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS du_an (
          id SERIAL PRIMARY KEY,
          ma_du_an TEXT UNIQUE NOT NULL,
          ten_du_an TEXT NOT NULL,
          chu_dau_tu TEXT,
          gia_tri_hd NUMERIC(18,0) DEFAULT 0,
          da_giai_ngan NUMERIC(18,0) DEFAULT 0,
          tien_do NUMERIC(5,2) DEFAULT 0,
          trang_thai TEXT DEFAULT 'Chuẩn bị',
          ngay_bat_dau DATE,
          ngay_ket_thuc DATE,
          created_at TIMESTAMPTZ DEFAULT now(),
          updated_at TIMESTAMPTZ DEFAULT now()
        );
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS created_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS loai_cong_trinh TEXT NOT NULL DEFAULT '';
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS dia_diem TEXT NOT NULL DEFAULT '';
        -- Vị trí công trình cho bản đồ phân bổ dự án: khu vực (phường / quận) + tọa độ (vĩ độ, kinh độ)
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS khu_vuc TEXT NOT NULL DEFAULT '';
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS vi_do DOUBLE PRECISION;
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS kinh_do DOUBLE PRECISION;
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS bh_khac BIGINT NOT NULL DEFAULT 0; -- BH/Khác (nhập tay, đồng) – bảng chi tiết thời điểm
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS ghi_chu_bh TEXT NOT NULL DEFAULT '';
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS pt_gt1 NUMERIC(6,3); ALTER TABLE du_an ADD COLUMN IF NOT EXISTS pt_gt2 NUMERIC(6,3); -- V10.16: % dự trù gián tiếp TĐ1 / TĐ2 (× doanh thu)
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS pt_tc1 NUMERIC(6,3); ALTER TABLE du_an ADD COLUMN IF NOT EXISTS pt_tc2 NUMERIC(6,3); -- % dự trù tài chính TĐ1 / TĐ2
        -- V15.17: dự trù gián tiếp / tài chính nhập SỐ TIỀN (net, trước VAT) thay cho % – có số thì dùng số
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS tien_gt1 NUMERIC(18,0); ALTER TABLE du_an ADD COLUMN IF NOT EXISTS tien_gt2 NUMERIC(18,0);
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS tien_tc1 NUMERIC(18,0); ALTER TABLE du_an ADD COLUMN IF NOT EXISTS tien_tc2 NUMERIC(18,0);
        -- V16.17: công thức người dùng gõ (hiển thị lại) · cách tính khối: 'khoan' = cộng khoản, 'nhap' = số / % / công thức nhập (trống = tự: có khoản -> khoản)
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS ct_gt1 TEXT; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS ct_gt2 TEXT; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS ct_tc1 TEXT; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS ct_tc2 TEXT;
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS cach_gt TEXT; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS cach_tc TEXT;
        -- V01.26: bảng DT-CP TĐ1 – dòng dự trù nhập ở bảng (dtcp) + công thức đã gõ; trình / duyệt / khoá TĐ1 (td1_tt: '' đang lập · trinh · duyet · tra)
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td1_tt TEXT NOT NULL DEFAULT ''; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td1_trinh_by INTEGER; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td1_trinh_ten TEXT;
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td1_trinh_at TIMESTAMPTZ; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td1_duyet_ten TEXT; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td1_duyet_at TIMESTAMPTZ;
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td1_so TEXT; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td1_ly_do TEXT;
        -- V06.26.11.26: trình / duyệt / khoá TĐ2, TĐ3 (cùng cách TĐ1)
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td2_tt TEXT NOT NULL DEFAULT ''; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td2_trinh_by INTEGER; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td2_trinh_ten TEXT;
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td2_trinh_at TIMESTAMPTZ; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td2_duyet_ten TEXT; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td2_duyet_at TIMESTAMPTZ;
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td2_so TEXT; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td2_ly_do TEXT;
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td3_tt TEXT NOT NULL DEFAULT ''; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td3_trinh_by INTEGER; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td3_trinh_ten TEXT;
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td3_trinh_at TIMESTAMPTZ; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td3_duyet_ten TEXT; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td3_duyet_at TIMESTAMPTZ;
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td3_so TEXT; ALTER TABLE du_an ADD COLUMN IF NOT EXISTS td3_ly_do TEXT;
        ALTER TABLE du_an ADD COLUMN IF NOT EXISTS ns_cp BIGINT NOT NULL DEFAULT 0; -- DT-CP dự kiến: chi phí dự kiến (trước VAT, đồng, nhập tay)
        -- Ảnh đại diện công trình (lưu trong CSDL vì ổ đĩa Railway không bền)
        -- Số thực tế chốt tại 3 thời điểm của công trình (TĐ1–TĐ3), nhập tay để đối chiếu với số hệ thống
        CREATE TABLE IF NOT EXISTS du_an_thoi_diem (
          du_an_id INTEGER NOT NULL REFERENCES du_an(id) ON DELETE CASCADE,
          td SMALLINT NOT NULL CHECK (td BETWEEN 1 AND 3),
          ngay DATE NOT NULL,
          dt NUMERIC(18,0) NOT NULL DEFAULT 0,
          cp NUMERIC(18,0) NOT NULL DEFAULT 0,
          ghi_chu TEXT NOT NULL DEFAULT '',
          updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (du_an_id, td)
        );
        CREATE TABLE IF NOT EXISTS du_an_anh (
          du_an_id INTEGER PRIMARY KEY REFERENCES du_an(id) ON DELETE CASCADE,
          mime TEXT NOT NULL,
          data BYTEA NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS doanh_thu (
          id SERIAL PRIMARY KEY,
          du_an_id INTEGER NOT NULL REFERENCES du_an(id) ON DELETE CASCADE,
          loai TEXT NOT NULL CHECK (loai IN ('hd','qt')),
          so_hieu TEXT NOT NULL,
          ngay DATE,
          gia_tri NUMERIC(18,0) NOT NULL DEFAULT 0,
          vat SMALLINT NOT NULL DEFAULT 0 CHECK (vat BETWEEN 0 AND 100),
          ghi_chu TEXT NOT NULL DEFAULT '',
          created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS doanh_thu_du_an_idx ON doanh_thu(du_an_id, loai);
        ALTER TABLE doanh_thu ADD COLUMN IF NOT EXISTS hd_id INTEGER REFERENCES doanh_thu(id);
        CREATE INDEX IF NOT EXISTS doanh_thu_hd_idx ON doanh_thu(hd_id);
        ALTER TABLE doanh_thu ADD COLUMN IF NOT EXISTS ma_loai TEXT;
        ALTER TABLE doanh_thu ADD COLUMN IF NOT EXISTS so_ma TEXT;
        CREATE TABLE IF NOT EXISTS tien_ve (
          id SERIAL PRIMARY KEY,
          du_an_id INTEGER NOT NULL REFERENCES du_an(id) ON DELETE CASCADE,
          loai TEXT NOT NULL CHECK (loai IN ('tam_ung','dot','quyet_toan')),
          dot SMALLINT CHECK ((loai = 'dot') = (dot IS NOT NULL)),
          so_tien NUMERIC(18,0) NOT NULL DEFAULT 0 CHECK (so_tien >= 0),
          ngay DATE,
          ghi_chu TEXT NOT NULL DEFAULT '',
          created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        -- Tiền về gắn theo HĐ: số đợt & Quyết toán là duy nhất trong từng HĐ
        ALTER TABLE tien_ve ADD COLUMN IF NOT EXISTS hd_id INTEGER REFERENCES doanh_thu(id);
        DROP INDEX IF EXISTS tien_ve_dot_uq;
        DROP INDEX IF EXISTS tien_ve_qt_uq;
        CREATE UNIQUE INDEX IF NOT EXISTS tien_ve_dot_hd_uq ON tien_ve(du_an_id, COALESCE(hd_id, 0), dot) WHERE loai = 'dot';
        CREATE UNIQUE INDEX IF NOT EXISTS tien_ve_qt_hd_uq ON tien_ve(du_an_id, COALESCE(hd_id, 0)) WHERE loai = 'quyet_toan';
        CREATE INDEX IF NOT EXISTS tien_ve_hd_idx ON tien_ve(hd_id);
        CREATE TABLE IF NOT EXISTS chi_phi (
          id SERIAL PRIMARY KEY,
          du_an_id INTEGER NOT NULL REFERENCES du_an(id) ON DELETE CASCADE,
          nhom TEXT NOT NULL,
          nhom_con TEXT,
          noi_dung TEXT NOT NULL,
          doi_tac TEXT NOT NULL DEFAULT '',
          so_ct TEXT NOT NULL DEFAULT '',
          ngay DATE,
          gia_tri NUMERIC(18,0) NOT NULL DEFAULT 0,
          vat SMALLINT NOT NULL DEFAULT 0 CHECK (vat BETWEEN 0 AND 100),
          ghi_chu TEXT NOT NULL DEFAULT '',
          created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS chi_phi_du_an_idx ON chi_phi(du_an_id, nhom);
        -- Thầu phụ theo hợp đồng
        CREATE TABLE IF NOT EXISTS tp_hop_dong (
          id SERIAL PRIMARY KEY,
          du_an_id INTEGER NOT NULL REFERENCES du_an(id) ON DELETE CASCADE,
          so_ma TEXT NOT NULL,
          doi_tac TEXT NOT NULL DEFAULT '',
          ghi_chu TEXT NOT NULL DEFAULT '',
          created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS tp_hop_dong_uq ON tp_hop_dong(du_an_id, lower(so_ma));
        -- HĐ thầu phụ thuộc HĐ chủ đầu tư nào (xóa HĐ CĐT -> về nhóm "Chưa gắn")
        ALTER TABLE tp_hop_dong ADD COLUMN IF NOT EXISTS hd_cdt_id INTEGER REFERENCES doanh_thu(id) ON DELETE SET NULL;
        -- Loại hợp đồng đầu vào: thau_phu | vat_tu | may_moc | nhan_cong (HĐ cũ = thầu phụ)
        ALTER TABLE tp_hop_dong ADD COLUMN IF NOT EXISTS nhom TEXT NOT NULL DEFAULT 'thau_phu';
        -- Hạng mục thi công của HĐ đầu vào; lần đầu thêm cột: nội dung đang ghi ở Ghi chú chuyển sang Hạng mục
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'tp_hop_dong' AND column_name = 'hang_muc') THEN
            ALTER TABLE tp_hop_dong ADD COLUMN hang_muc TEXT NOT NULL DEFAULT '';
            UPDATE tp_hop_dong SET hang_muc = ghi_chu, ghi_chu = '' WHERE ghi_chu <> '';
          END IF;
        END $$;
        CREATE TABLE IF NOT EXISTS tp_hd_pl (
          id SERIAL PRIMARY KEY,
          tp_id INTEGER NOT NULL REFERENCES tp_hop_dong(id) ON DELETE CASCADE,
          ma_loai TEXT NOT NULL,
          ngay DATE,
          gia_tri NUMERIC(18,0) NOT NULL DEFAULT 0,
          vat SMALLINT NOT NULL DEFAULT 0 CHECK (vat BETWEEN 0 AND 100),
          gia_tri_qt NUMERIC(18,0),
          ghi_chu TEXT NOT NULL DEFAULT '',
          updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS tp_hd_pl_uq ON tp_hd_pl(tp_id, ma_loai);
        -- Thuộc thời điểm (TĐ1 ký HĐ / TĐ2 phát sinh / TĐ3 quyết toán); để trống = mặc định: HĐ gốc -> TĐ1, phụ lục -> TĐ2
        ALTER TABLE tp_hd_pl ADD COLUMN IF NOT EXISTS td SMALLINT CHECK (td BETWEEN 1 AND 3);
        -- V02.18.11.26: mục thêm vào HĐ đầu vào phát sinh tại TĐ nào (trống = TĐ1). TĐ2: không tính TĐ1 · TĐ3: không tính TĐ1, TĐ2
        ALTER TABLE tp_hd_pl ADD COLUMN IF NOT EXISTS td_ps SMALLINT;
        ALTER TABLE tp_hd_pl ADD COLUMN IF NOT EXISTS la_cp BOOLEAN; -- V04.18: phụ lục loại "chi phí khác" (ghi như phụ lục phát sinh)
        ALTER TABLE chi_phi ADD COLUMN IF NOT EXISTS td_ps SMALLINT; -- chi phí không gắn HĐ phát sinh tại TĐ2 / TĐ3 (trống = TĐ1)
        ALTER TABLE chi_phi ADD COLUMN IF NOT EXISTS tp_ref INTEGER; -- V03.18: chi phí khác nhập từ hộp HĐ đầu vào nào (chỉ để hiện kèm, KHÔNG cộng vào giá trị HĐ)
        -- Giá trị theo thời điểm (trước VAT, nhập tay): TĐ1 · TĐ2 (trống = TĐ1) · TĐ3 (trống = quyết toán / TĐ2). Cả 3 trống = dòng cũ (HĐ gốc = TĐ1, PL = từ TĐ2)
        ALTER TABLE tp_hd_pl ADD COLUMN IF NOT EXISTS gt_td1 NUMERIC(18,0);
        ALTER TABLE tp_hd_pl ADD COLUMN IF NOT EXISTS gt_td2 NUMERIC(18,0);
        ALTER TABLE tp_hd_pl ADD COLUMN IF NOT EXISTS gt_td3 NUMERIC(18,0);
        -- Doanh thu: HĐ / PL thuộc thời điểm nào (TĐ1 ký HĐ · TĐ2 điều chỉnh – mỗi phụ lục 1 đợt · TĐ3 quyết toán); trống = HĐ gốc TĐ1, PL TĐ2
        ALTER TABLE doanh_thu ADD COLUMN IF NOT EXISTS td SMALLINT CHECK (td BETWEEN 1 AND 3);
        -- Đợt A (V23.10.11.26): mỗi HĐ / PL có 3 thời điểm độc lập – TĐ1 = giá trị ký (gia_tri) · TĐ2 = TĐ1 + các đợt điều chỉnh (bảng dieu_chinh)
        --  · TĐ3 = giá trị quyết toán từng văn bản (gt_qt; trống = TĐ2). Quyết toán đóng theo HĐ gốc (qt_dong, ngay_qt ở dòng HĐ) – đóng cả các PL của HĐ
        CREATE TABLE IF NOT EXISTS dieu_chinh (
          id SERIAL PRIMARY KEY,
          loai TEXT NOT NULL CHECK (loai IN ('dt', 'tp')),
          vb_id INTEGER NOT NULL,
          ngay DATE,
          noi_dung TEXT NOT NULL DEFAULT '',
          so_tien NUMERIC(18,0) NOT NULL DEFAULT 0,
          created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS dieu_chinh_vb_idx ON dieu_chinh(loai, vb_id);
        ALTER TABLE dieu_chinh ADD COLUMN IF NOT EXISTS vat NUMERIC(5,2); -- V14.11.11.26: VAT riêng của đợt (trống = VAT của HĐ / PL)
        -- Đợt B (V24.10.11.26): dự trù chi phí theo nhóm – loai 'ky' = dự trù ban đầu (TĐ1) · 'dc' = đợt điều chỉnh / ngoài dự trù (TĐ2) · 'qt' = quyết toán (TĐ3)
        CREATE TABLE IF NOT EXISTS du_tru (
          id SERIAL PRIMARY KEY,
          du_an_id INTEGER NOT NULL REFERENCES du_an(id) ON DELETE CASCADE,
          nhom TEXT NOT NULL,
          loai TEXT NOT NULL DEFAULT 'ky',
          ngay DATE,
          noi_dung TEXT NOT NULL DEFAULT '',
          so_tien NUMERIC(18,0) NOT NULL DEFAULT 0,
          vat NUMERIC(5,2) NOT NULL DEFAULT 0,
          created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS du_tru_da_idx ON du_tru(du_an_id);
        -- Gói chi phí: mỗi dòng dự trù TĐ1 là 1 gói (tạm tính); TĐ2 gắn HĐ đầu vào thật vào gói (goi_id) -> HĐ thay giá trị gói;
        -- HĐ tạo ở TĐ2 không gắn gói = phát sinh ngoài TĐ1 (TĐ1 = 0). tinh_trang gói: '' tạm tính · 'xd' đã xác định · 'dong' đã đóng (TĐ2 = 0)
        ALTER TABLE du_tru ADD COLUMN IF NOT EXISTS tinh_trang TEXT NOT NULL DEFAULT '';
        ALTER TABLE du_tru ADD COLUMN IF NOT EXISTS hd_cdt_id INTEGER; -- V28: gói chi phí thuộc HĐ chủ đầu tư nào
        -- V04.17: khoản gián tiếp / tài chính – đợt điều chỉnh TĐ2 của riêng 1 khoản (goi_ref = id dòng TĐ1) · số chốt TĐ3 của khoản (trống = thực chi)
        ALTER TABLE du_tru ADD COLUMN IF NOT EXISTS goi_ref INTEGER;
        ALTER TABLE du_tru ADD COLUMN IF NOT EXISTS gt_chot NUMERIC(18,0);
        -- (V10.26.11.26: chuyển xuống sau lệnh tạo bảng du_tru – kho dữ liệu mới tạo được)
        ALTER TABLE du_tru ADD COLUMN IF NOT EXISTS dtcp BOOLEAN NOT NULL DEFAULT false; ALTER TABLE du_tru ADD COLUMN IF NOT EXISTS ct_nhap TEXT;
        ALTER TABLE du_tru ADD COLUMN IF NOT EXISTS td_ps SMALLINT; ALTER TABLE du_tru ADD COLUMN IF NOT EXISTS la_cp BOOLEAN; -- V10.26.11.26: khoản phát sinh tại TĐ2 / TĐ3 (TĐ trước = 0) · CP khác của nhóm
        ALTER TABLE du_tru ADD COLUMN IF NOT EXISTS nhom_con TEXT; -- V03.26: dòng bảng DT-CP tách theo hạng mục (Vật tư chính / phụ)
        ALTER TABLE tp_hop_dong ADD COLUMN IF NOT EXISTS goi_id INTEGER;
        ALTER TABLE chi_phi ADD COLUMN IF NOT EXISTS goi_id INTEGER; -- V27.12: dòng mua lẻ gắn vào gói chi phí (trừ dần phần tạm tính của gói)
        ALTER TABLE tp_hop_dong ADD COLUMN IF NOT EXISTS phat_sinh BOOLEAN NOT NULL DEFAULT false;
        ALTER TABLE doanh_thu ADD COLUMN IF NOT EXISTS gt_qt NUMERIC(18,0);
        ALTER TABLE doanh_thu ADD COLUMN IF NOT EXISTS qt_dong BOOLEAN NOT NULL DEFAULT false;
        ALTER TABLE doanh_thu ADD COLUMN IF NOT EXISTS ngay_qt DATE;
        ALTER TABLE doanh_thu ADD COLUMN IF NOT EXISTS gt_td1 NUMERIC(18,0);
        ALTER TABLE doanh_thu ADD COLUMN IF NOT EXISTS gt_td2 NUMERIC(18,0);
        ALTER TABLE doanh_thu ADD COLUMN IF NOT EXISTS gt_td3 NUMERIC(18,0);
        CREATE TABLE IF NOT EXISTS tp_thanh_toan (
          id SERIAL PRIMARY KEY,
          tp_id INTEGER NOT NULL REFERENCES tp_hop_dong(id) ON DELETE CASCADE,
          loai TEXT NOT NULL CHECK (loai IN ('tam_ung','dot','quyet_toan')),
          dot SMALLINT,
          so_tien NUMERIC(18,0) NOT NULL DEFAULT 0 CHECK (so_tien >= 0),
          ngay DATE,
          ghi_chu TEXT NOT NULL DEFAULT '',
          updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS tp_tt_dot_uq ON tp_thanh_toan(tp_id, dot) WHERE loai = 'dot';
        -- Quyết toán chia nhiều đợt (QT đợt 1, 2...): bỏ ràng buộc 1 dòng QT/HĐ, dòng QT cũ thành đợt 1
        DROP INDEX IF EXISTS tp_tt_qt_uq;
        UPDATE tp_thanh_toan SET dot = 1 WHERE loai = 'quyet_toan' AND dot IS NULL;
        CREATE UNIQUE INDEX IF NOT EXISTS tp_tt_qtdot_uq ON tp_thanh_toan(tp_id, dot) WHERE loai = 'quyet_toan';
      `);
    },
    // ---------- Xác thực 2 lớp ----------
    async getTotp(id) {
      const { rows } = await q('SELECT totp_secret, totp_on FROM users WHERE id=$1', [id]);
      return rows[0] || null;
    },
    async setTotp(id, secret, on) {
      await q('UPDATE users SET totp_secret=$2, totp_on=$3 WHERE id=$1', [id, secret, Boolean(on)]);
    },
    // ---------- Sao lưu toàn bộ dữ liệu (chỉ ngăn của hệ thống này; bỏ phiên đăng nhập và chính các bản sao lưu) ----------
    async dumpAll() {
      const { rows: bang } = await q(
        `SELECT table_name FROM information_schema.tables WHERE table_schema=$1 AND table_type='BASE TABLE' ORDER BY table_name`, [DB_SCHEMA]);
      const out = {};
      for (const { table_name: t } of bang) {
        if (t === 'sessions' || t === 'sao_luu' || !/^[a-z_][a-z0-9_]*$/.test(t)) continue;
        out[t] = (await q(`SELECT * FROM "${t}"`)).rows;
      }
      return out;
    },
    async addBackup(ly_do, buf, giu = 7) {
      const { rows } = await q('INSERT INTO sao_luu(ly_do, kich_thuoc, du_lieu) VALUES($1,$2,$3) RETURNING id, tao_luc', [ly_do, buf.length, buf]);
      await q('DELETE FROM sao_luu WHERE id NOT IN (SELECT id FROM sao_luu ORDER BY id DESC LIMIT $1)', [giu]);
      return rows[0];
    },
    async listBackups() {
      const { rows } = await q('SELECT id, tao_luc, ly_do, kich_thuoc FROM sao_luu ORDER BY id DESC');
      return rows;
    },
    async getBackup(id) {
      const { rows } = await q('SELECT id, tao_luc, du_lieu FROM sao_luu WHERE id=$1', [id]);
      return rows[0] || null;
    },
    async ping() { await q('SELECT 1'); },

    // Dữ liệu cũ của mục 1 (chỉ có so_hieu): tách thành Loại + Số mã
    async migrateHdCodes() {
      const { splitSoHieu } = require('./revenue');
      const { rows } = await q(`SELECT id, so_hieu FROM doanh_thu WHERE loai='hd' AND (ma_loai IS NULL OR so_ma IS NULL)`);
      for (const r of rows) {
        const s = splitSoHieu(r.so_hieu);
        await q('UPDATE doanh_thu SET ma_loai=$1, so_ma=$2, so_hieu=$3 WHERE id=$4', [s.ma_loai, s.so_ma, `${s.ma_loai} ${s.so_ma}`, r.id]);
      }
      return rows.length;
    },
    // Tiền về cũ chưa có HĐ: công trình chỉ có đúng 1 HĐ gốc thì tự gắn vào HĐ đó
    async migrateTienVeHd() {
      const { rowCount } = await q(
        `UPDATE tien_ve t SET hd_id = h.id
         FROM (SELECT du_an_id, min(id) AS id FROM doanh_thu WHERE loai='hd' AND ma_loai='HĐ'
               GROUP BY du_an_id HAVING count(*) = 1) h
         WHERE t.hd_id IS NULL AND t.du_an_id = h.du_an_id`);
      return rowCount;
    },
    // Dòng HT/QT đang gắn vào phụ lục -> chuyển sang HĐ gốc cùng Số mã (nếu có)
    async migrateQtToHead() {
      const { rowCount } = await q(
        `UPDATE doanh_thu qt SET hd_id = h.id
         FROM doanh_thu p, doanh_thu h
         WHERE qt.loai='qt' AND qt.hd_id=p.id AND p.ma_loai<>'HĐ'
           AND h.du_an_id=p.du_an_id AND h.loai='hd' AND h.ma_loai='HĐ' AND lower(h.so_ma)=lower(p.so_ma)`);
      return rowCount;
    },

    // ---------- Cài đặt ----------
    async getSettings() {
      const { rows } = await q('SELECT key, value FROM settings');
      const s = { ...DEFAULT_SETTINGS };
      for (const r of rows) s[r.key] = r.value;
      return s;
    },
    async saveSettings(obj) {
      for (const [k, v] of Object.entries(obj)) {
        await q('INSERT INTO settings(key, value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value', [k, v]);
      }
    },

    // ---------- Tài khoản ----------
    async countUsers() {
      const { rows } = await q('SELECT count(*)::int AS n FROM users');
      return rows[0].n;
    },
    // Tạo admin đầu tiên – khóa để 2 người setup cùng lúc không tạo trùng
    async createFirstAdmin(u, settings) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        await c.query('SELECT pg_advisory_xact_lock(918273)');
        const { rows } = await c.query('SELECT count(*)::int AS n FROM users');
        if (rows[0].n > 0) { await c.query('ROLLBACK'); return null; }
        const r = await c.query(
          `INSERT INTO users(username, password_hash, full_name, role) VALUES($1,$2,$3,'admin') RETURNING id`,
          [u.username, u.password_hash, u.full_name]);
        for (const [k, v] of Object.entries(settings)) {
          await c.query('INSERT INTO settings(key, value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value', [k, v]);
        }
        await c.query('COMMIT');
        return r.rows[0].id;
      } catch (e) {
        await c.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
    async listUsers() {
      // online: còn ít nhất 1 phiên đăng nhập hợp lệ vừa gửi tín hiệu trong ONLINE_SEC giây (đăng xuất = xóa phiên -> offline ngay)
      const { rows } = await q(`SELECT ${USER_COLS}, EXISTS (SELECT 1 FROM sessions s WHERE s.user_id = users.id AND s.expires_at > now()
          AND s.last_seen_at > now() - make_interval(secs => $1)) AS online,
          (SELECT count(*)::int FROM sessions s WHERE s.user_id = users.id AND s.expires_at > now()
          AND COALESCE(s.last_active_at, s.created_at) > now() - make_interval(secs => $2)) AS so_phien FROM users ORDER BY id`, [ONLINE_SEC, IDLE_SEC]);
      return rows;
    },
    async getUserById(id) {
      const { rows } = await q(`SELECT ${USER_COLS} FROM users WHERE id=$1`, [id]);
      return rows[0] || null;
    },
    async getUserForLogin(username) {
      const { rows } = await q(`SELECT ${USER_COLS}, password_hash FROM users WHERE username=$1`, [username]);
      return rows[0] || null;
    },
    async getPasswordHash(id) {
      const { rows } = await q('SELECT password_hash FROM users WHERE id=$1', [id]);
      return rows[0]?.password_hash || null;
    },
    async createUser(u) {
      const { rows } = await q(
        `INSERT INTO users(username, password_hash, full_name, role, active, khach) VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
        [u.username, u.password_hash, u.full_name, u.role, u.active, Boolean(u.khach)]);
      return rows[0].id;
    },
    async updateUser(id, f) {
      const keys = Object.keys(f);
      if (!keys.length) return true;
      const sets = keys.map((k, i) => `${k}=$${i + 1}`).join(',');
      const { rowCount } = await q(`UPDATE users SET ${sets} WHERE id=$${keys.length + 1}`, [...keys.map((k) => f[k]), id]);
      return rowCount > 0;
    },
    async deleteUser(id) {
      const { rowCount } = await q('DELETE FROM users WHERE id=$1', [id]);
      return rowCount > 0;
    },
    async countActiveAdmins(excludeId = 0) {
      const { rows } = await q(`SELECT count(*)::int AS n FROM users WHERE role='admin' AND active AND id<>$1`, [excludeId]);
      return rows[0].n;
    },
    async touchLogin(id) { await q('UPDATE users SET last_login_at=now(), last_seen_at=now() WHERE id=$1', [id]); },
    // Khách: bắt đầu tính giờ ở lần đăng nhập đầu (đã có thì giữ nguyên) -> trả hạn
    async startGuestClock(id, minutes) {
      const { rows } = await q('UPDATE users SET het_han = COALESCE(het_han, now() + make_interval(mins => $2)) WHERE id=$1 AND khach RETURNING het_han', [id, minutes]);
      return rows[0]?.het_han || null;
    },
    // Khách: gắn thiết bị ở lần đăng nhập đầu (đã gắn thì giữ) -> trả mã thiết bị đã gắn
    async bindGuestDevice(id, dev) {
      const { rows } = await q('UPDATE users SET thiet_bi = COALESCE(thiet_bi, $2) WHERE id=$1 AND khach RETURNING thiet_bi', [id, dev]);
      return rows[0]?.thiet_bi || null;
    },
    // Khách cần xóa: đã hết hạn, hoặc tạo quá lâu mà chưa đăng nhập
    async listExpiredGuests(unusedHours) {
      const { rows } = await q(`SELECT id, username, full_name, het_han, created_at FROM users
        WHERE khach AND (het_han < now() OR (het_han IS NULL AND created_at < now() - make_interval(hours => $1)))`, [unusedHours]);
      return rows;
    },
    // active = người dùng thao tác thật (không phải tín hiệu tự động) -> gia hạn thời gian không thao tác
    async touchSeen(id, hash, active) {
      await q(`WITH s AS (UPDATE sessions SET last_seen_at=now(), last_active_at=CASE WHEN $3 THEN now() ELSE last_active_at END WHERE token_hash=$2)
        UPDATE users SET last_seen_at=now() WHERE id=$1`, [id, hash || '', Boolean(active)]);
    },
    // rời trang: lùi mốc tín hiệu ra ngoài khung trực tuyến (vẫn tính là vừa hoạt động cho thời hạn không thao tác)
    async setSessionAway(hash) { await q('UPDATE sessions SET last_seen_at=now() - make_interval(secs => $2) WHERE token_hash=$1', [hash, ONLINE_SEC + 5]); },

    // ---------- Phiên đăng nhập ----------
    async createSession(hash, userId, expires, meta = {}) {
      await q('INSERT INTO sessions(token_hash, user_id, expires_at, last_seen_at, last_active_at, ip, ua) VALUES($1,$2,$3,now(),now(),$4,$5)',
        [hash, userId, expires, String(meta.ip || '').slice(0, 64), String(meta.ua || '').slice(0, 300)]);
      await q('DELETE FROM sessions WHERE expires_at < now()');
    },
    async getSessionUser(hash) {
      const { rows } = await q(
        `SELECT u.id, u.username, u.full_name, u.role, u.active, u.khach, u.het_han, u.totp_on
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash=$1 AND s.expires_at > now()
           AND COALESCE(s.last_active_at, s.created_at) > now() - make_interval(secs => $2)`, [hash, IDLE_SEC]);
      return rows[0] || null;
    },
    async deleteSession(hash) { await q('DELETE FROM sessions WHERE token_hash=$1', [hash]); },
    async deleteUserSessions(userId, exceptHash = '') {
      await q('DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2', [userId, exceptHash]);
    },
    // Phiên còn hiệu lực của 1 tài khoản (chưa hết hạn, chưa quá thời gian không thao tác); id = 16 ký tự đầu của mã băm
    async listUserSessions(userId) {
      const { rows } = await q(`SELECT left(token_hash, 16) AS id, token_hash, created_at, last_seen_at, last_active_at, ip, ua,
          (last_seen_at > now() - make_interval(secs => $2)) AS online FROM sessions
        WHERE user_id=$1 AND expires_at > now() AND COALESCE(last_active_at, created_at) > now() - make_interval(secs => $3)
        ORDER BY COALESCE(last_active_at, created_at) DESC`, [userId, ONLINE_SEC, IDLE_SEC]);
      return rows;
    },
    async deleteSessionById(userId, sid) {
      const { rows } = await q("DELETE FROM sessions WHERE user_id=$1 AND left(token_hash, 16)=$2 RETURNING ip, ua", [userId, sid]);
      return rows[0] || null;
    },

    // ---------- Phê duyệt ----------
    async addDuyet(e) {
      const { rows } = await q(`INSERT INTO duyet(hanh_dong, doi_tuong, loai, ban_ghi_id, du_an, noi_dung, nguoi_nhap_id, nguoi_nhap, ho_ten_nhap, trang_thai, nguoi_duyet_id, nguoi_duyet, duyet_luc, ly_do, yeu_cau, so_tien, du_an_id)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING id`,
        [e.hanh_dong, e.doi_tuong || '', e.loai || '', e.ban_ghi_id || null, e.du_an || '', e.noi_dung || '', e.nguoi_nhap_id || null, e.nguoi_nhap || '', e.ho_ten_nhap || '',
          e.trang_thai || 'cho', e.nguoi_duyet_id || null, e.nguoi_duyet || '', e.trang_thai && e.trang_thai !== 'cho' ? new Date() : null, e.ly_do || '',
          e.yeu_cau ? JSON.stringify(e.yeu_cau) : null, e.so_tien ?? null, e.du_an_id || null]);
      return rows[0];
    },
    async getDuyet(id) {
      const { rows } = await q('SELECT *, so_tien::float8 AS so_tien FROM duyet WHERE id=$1', [id]);
      return rows[0] || null;
    },
    // Cập nhật kết quả 1 hồ sơ đang chờ (duyệt xong / hủy / ghi lỗi khi duyệt) – chỉ khi còn 'cho'
    async capNhatDuyet(id, d) {
      const { rows } = await q(`UPDATE duyet SET trang_thai=COALESCE($2, trang_thai), ban_ghi_id=COALESCE($3, ban_ghi_id), nguoi_duyet_id=COALESCE($4, nguoi_duyet_id),
          nguoi_duyet=COALESCE($5, nguoi_duyet), duyet_luc=CASE WHEN $2::text IS NULL THEN duyet_luc ELSE now() END, ly_do=COALESCE($6, ly_do), loi=COALESCE($7, loi)
        WHERE id=$1 AND trang_thai='cho' RETURNING *`, [id, d.trang_thai ?? null, d.ban_ghi_id ?? null, d.nguoi_duyet_id ?? null, d.nguoi_duyet ?? null, d.ly_do ?? null, d.loi ?? null]);
      return rows[0] || null;
    },
    // f: { tt: 'cho' | 'duyet' | 'tu_choi' | '', nguoi_nhap_id, q, limit, offset }
    async listDuyet(f) {
      const w = [], v = [];
      if (f.tt) { v.push(f.tt); w.push(`trang_thai=$${v.length}`); }
      if (f.nguoi_nhap_id) { v.push(f.nguoi_nhap_id); w.push(`nguoi_nhap_id=$${v.length}`); }
      if (f.du_an_id) { v.push(f.du_an_id); w.push(`du_an_id=$${v.length}`); }
      if (f.q) { v.push('%' + f.q + '%'); const k = v.length; w.push(`(du_an ILIKE $${k} OR noi_dung ILIKE $${k} OR ho_ten_nhap ILIKE $${k} OR nguoi_nhap ILIKE $${k} OR doi_tuong ILIKE $${k})`); }
      const where = w.length ? 'WHERE ' + w.join(' AND ') : '';
      const { rows: [{ n }] } = await q(`SELECT count(*)::int AS n FROM duyet ${where}`, v);
      v.push(f.limit || 50, f.offset || 0);
      const { rows } = await q(`SELECT *, so_tien::float8 AS so_tien FROM duyet ${where} ORDER BY id DESC LIMIT $${v.length - 1} OFFSET $${v.length}`, v);
      return { tong: n, rows };
    },
    async countDuyet(tt, nguoiNhapId = null, ngay = 0) {
      const v = [tt], w = ['trang_thai=$1'];
      if (nguoiNhapId) { v.push(nguoiNhapId); w.push(`nguoi_nhap_id=$${v.length}`); }
      if (ngay) { v.push(ngay); w.push(`at > now() - make_interval(days => $${v.length})`); }
      const { rows } = await q(`SELECT count(*)::int AS n FROM duyet WHERE ${w.join(' AND ')}`, v);
      return rows[0].n;
    },
    // Duyệt / từ chối các hồ sơ đang chờ -> trả các hồ sơ đã xử lý
    async xuLyDuyet(ids, d) {
      const { rows } = await q(`UPDATE duyet SET trang_thai=$2, nguoi_duyet_id=$3, nguoi_duyet=$4, duyet_luc=now(), ly_do=$5
        WHERE id = ANY($1::bigint[]) AND trang_thai='cho' RETURNING *`, [ids, d.trang_thai, d.nguoi_duyet_id, d.nguoi_duyet, d.ly_do || '']);
      return rows;
    },
    // Nhãn trên dòng số liệu: hồ sơ mới nhất của từng bản ghi còn "chờ" hoặc "từ chối"
    async nhanDuyet() {
      const { rows } = await q(`SELECT * FROM (SELECT DISTINCT ON (loai, ban_ghi_id) loai, ban_ghi_id, trang_thai, ly_do, hanh_dong FROM duyet
        WHERE ban_ghi_id IS NOT NULL ORDER BY loai, ban_ghi_id, id DESC) x WHERE trang_thai IN ('cho', 'tu_choi')`);
      return rows;
    },

    // ---------- Nhật ký hoạt động ----------
    async addLog(e) {
      await q('INSERT INTO nhat_ky(user_id, username, ho_ten, hanh_dong, doi_tuong, du_an, noi_dung, ip) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
        [e.user_id || null, e.username || '', e.ho_ten || '', e.hanh_dong, e.doi_tuong || '', e.du_an || '', e.noi_dung || '', e.ip || '']);
    },
    async listLogs(f) {
      const w = [], v = [];
      const add = (sql, val) => { v.push(val); w.push(sql.replace('?', '$' + v.length)); };
      if (f.user_id) add('user_id = ?', f.user_id);
      if (f.hanh_dong) add('hanh_dong = ?', f.hanh_dong);
      if (f.tu) add("at >= (?::date)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'", f.tu);
      if (f.den) add("at < ((?::date) + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'", f.den);
      if (f.before) add('id < ?', f.before);
      // Tìm chữ: lọc trong JS (không phân biệt dấu, giống hệt phần lưu trữ); nhật ký gần đây chỉ vài ngày nên nhẹ
      v.push(f.q ? 100000 : f.limit + 1);
      let { rows } = await q(`SELECT id, at, user_id, username, ho_ten, hanh_dong, doi_tuong, du_an, noi_dung, ip FROM nhat_ky
        ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY id DESC LIMIT $${v.length}`, v);
      rows.forEach((r) => { r.id = Number(r.id); });
      if (f.q) rows = rows.filter((l) => matchLog(l, { q: f.q })).slice(0, f.limit + 1);
      // Mở thêm các ngày lưu trữ nén (id lớn trước), lọc giống hệt; dừng khi chắc chắn không còn dòng nào mới hơn
      const { rows: days } = await q(`SELECT ngay::text AS ngay, max_id::float8 AS max_id FROM nhat_ky_luu
        WHERE ($1::date IS NULL OR ngay >= $1) AND ($2::date IS NULL OR ngay <= $2) AND ($3::bigint IS NULL OR min_id < $3) ORDER BY max_id DESC`,
        [f.tu || null, f.den || null, f.before || null]);
      return mergeArchive(rows, days, f, async (d) => (await q('SELECT data FROM nhat_ky_luu WHERE ngay=$1', [d.ngay])).rows[0]?.data);
    },
    // Chuyển nhật ký cũ hơn hotDays ngày vào khối nén theo ngày
    async archiveLogs(hotDays = LOG_HOT_DAYS) {
      const { rows } = await q(`SELECT id, at, user_id, username, ho_ten, hanh_dong, doi_tuong, du_an, noi_dung, ip FROM nhat_ky
        WHERE at < date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh' - make_interval(days => $1) ORDER BY id`, [hotDays]);
      if (!rows.length) return 0;
      rows.forEach((r) => { r.id = Number(r.id); });
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        for (const [ngay, part] of Object.entries(groupByDay(rows))) {
          const { rows: [old] } = await c.query('SELECT data FROM nhat_ky_luu WHERE ngay=$1 FOR UPDATE', [ngay]);
          const seen = new Set(part.map((r) => r.id));
          const all = [...(old ? unpackLogs(old.data).filter((r) => !seen.has(r.id)).map(({ luu_tru, ...r }) => r) : []), ...part];
          const ids = all.map((r) => r.id);
          await c.query(`INSERT INTO nhat_ky_luu(ngay, so_dong, min_id, max_id, goc, data) VALUES($1,$2,$3,$4,$5,$6)
            ON CONFLICT (ngay) DO UPDATE SET so_dong=EXCLUDED.so_dong, min_id=EXCLUDED.min_id, max_id=EXCLUDED.max_id, goc=EXCLUDED.goc, data=EXCLUDED.data`,
            [ngay, all.length, Math.min(...ids), Math.max(...ids), rawSize(all), packLogs(all)]);
        }
        await c.query('DELETE FROM nhat_ky WHERE id = ANY($1::bigint[])', [rows.map((r) => r.id)]);
        await c.query('COMMIT');
      } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
      await q('VACUUM nhat_ky').catch(() => {}); // cho phép tái sử dụng chỗ trống của các dòng đã chuyển vào lưu trữ
      return rows.length;
    },
    async logStats() {
      const { rows: [h] } = await q(`SELECT count(*)::int AS n, COALESCE(sum(octet_length(username)+octet_length(ho_ten)+octet_length(hanh_dong)+octet_length(doi_tuong)
        +octet_length(du_an)+octet_length(noi_dung)+octet_length(ip)+24),0)::int AS bytes FROM nhat_ky`);
      const { rows: [a] } = await q('SELECT count(*)::int AS ngay, COALESCE(sum(so_dong),0)::int AS n, COALESCE(sum(goc),0)::int AS goc, COALESCE(sum(octet_length(data)),0)::int AS nen FROM nhat_ky_luu');
      return { hot_days: LOG_HOT_DAYS, hot: h, arch: a };
    },
    async pruneLogs(days) {
      const { rowCount: a } = await q('DELETE FROM nhat_ky WHERE at < now() - make_interval(days => $1)', [days]);
      const { rowCount: b } = await q("DELETE FROM nhat_ky_luu WHERE ngay < (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - $1::int", [days]);
      return a + b;
    },
    // Thông tin 1 bản ghi để ghi nhật ký (trước / sau khi sửa, trước khi xóa)
    async auditInfo(kind, id) {
      const SQL = {
        du_an: `SELECT p.ma_du_an, p.ten_du_an AS ten, p.chu_dau_tu, p.trang_thai, p.tien_do::float8 AS tien_do,
          to_char(p.ngay_bat_dau,'YYYY-MM-DD') AS ngay_bat_dau, to_char(p.ngay_ket_thuc,'YYYY-MM-DD') AS ngay_ket_thuc FROM du_an p WHERE p.id=$1`,
        doanh_thu: `SELECT p.ma_du_an, d.loai, d.so_hieu, to_char(d.ngay,'YYYY-MM-DD') AS ngay, d.gia_tri::float8 AS gia_tri, d.vat, d.td, d.gt_td1::float8 AS gt_td1, d.gt_td2::float8 AS gt_td2, d.gt_td3::float8 AS gt_td3
          FROM doanh_thu d JOIN du_an p ON p.id=d.du_an_id WHERE d.id=$1`,
        tien_ve: `SELECT p.ma_du_an, t.loai, t.dot, t.so_tien::float8 AS so_tien, to_char(t.ngay,'YYYY-MM-DD') AS ngay, h.so_hieu AS hd
          FROM tien_ve t JOIN du_an p ON p.id=t.du_an_id LEFT JOIN doanh_thu h ON h.id=t.hd_id WHERE t.id=$1`,
        chi_phi: `SELECT p.ma_du_an, c.nhom, c.nhom_con, c.noi_dung, c.doi_tac, to_char(c.ngay,'YYYY-MM-DD') AS ngay, c.gia_tri::float8 AS gia_tri, c.vat
          FROM chi_phi c JOIN du_an p ON p.id=c.du_an_id WHERE c.id=$1`,
        thau_phu: `SELECT p.ma_du_an, t.so_ma, t.doi_tac FROM tp_hop_dong t JOIN du_an p ON p.id=t.du_an_id WHERE t.id=$1`,
        du_tru: `SELECT p.ma_du_an, d.nhom, d.loai, to_char(d.ngay,'YYYY-MM-DD') AS ngay, d.noi_dung, d.so_tien::float8 AS so_tien, d.vat::float8 AS vat
          FROM du_tru d JOIN du_an p ON p.id = d.du_an_id WHERE d.id=$1`,
        dieu_chinh: `SELECT COALESCE(p1.ma_du_an, p2.ma_du_an) AS ma_du_an, COALESCE(r.so_hieu, l.ma_loai || ' ' || t.so_ma) AS vb, d.loai,
            to_char(d.ngay,'YYYY-MM-DD') AS ngay, d.noi_dung, d.so_tien::float8 AS so_tien
          FROM dieu_chinh d LEFT JOIN doanh_thu r ON d.loai='dt' AND r.id=d.vb_id LEFT JOIN du_an p1 ON p1.id=r.du_an_id
            LEFT JOIN tp_hd_pl l ON d.loai='tp' AND l.id=d.vb_id LEFT JOIN tp_hop_dong t ON t.id=l.tp_id LEFT JOIN du_an p2 ON p2.id=t.du_an_id WHERE d.id=$1`,
        qt_vb: `SELECT p.ma_du_an, d.so_hieu, d.gt_qt::float8 AS gt_qt FROM doanh_thu d JOIN du_an p ON p.id=d.du_an_id WHERE d.id=$1`,
        qt_tp: `SELECT p.ma_du_an, l.ma_loai || ' ' || t.so_ma AS so_hieu, l.gia_tri_qt::float8 AS gt_qt FROM tp_hd_pl l JOIN tp_hop_dong t ON t.id=l.tp_id JOIN du_an p ON p.id=t.du_an_id WHERE l.id=$1`,
        qt_dt: `SELECT p.ma_du_an, d.so_hieu, d.qt_dong, to_char(d.ngay_qt,'YYYY-MM-DD') AS ngay_qt FROM doanh_thu d JOIN du_an p ON p.id=d.du_an_id WHERE d.id=$1`,
        tp_hd_pl: `SELECT p.ma_du_an, t.so_ma AS tp, l.ma_loai, to_char(l.ngay,'YYYY-MM-DD') AS ngay, l.gia_tri::float8 AS gia_tri, l.vat, l.gia_tri_qt::float8 AS gia_tri_qt, l.td, l.gt_td1::float8 AS gt_td1, l.gt_td2::float8 AS gt_td2, l.gt_td3::float8 AS gt_td3
          FROM tp_hd_pl l JOIN tp_hop_dong t ON t.id=l.tp_id JOIN du_an p ON p.id=t.du_an_id WHERE l.id=$1`,
        tp_thanh_toan: `SELECT p.ma_du_an, t.so_ma AS tp, x.loai, x.dot, x.so_tien::float8 AS so_tien, to_char(x.ngay,'YYYY-MM-DD') AS ngay
          FROM tp_thanh_toan x JOIN tp_hop_dong t ON t.id=x.tp_id JOIN du_an p ON p.id=t.du_an_id WHERE x.id=$1`,
        users: `SELECT username, full_name, role, active FROM users WHERE id=$1`,
      };
      if (!SQL[kind]) return null;
      const { rows } = await q(SQL[kind], [id]);
      return rows[0] || null;
    },

    // ---------- Dự án ----------
    async listProjects() {
      const { rows } = await q(
        `SELECT d.id, d.ma_du_an, d.ten_du_an, d.chu_dau_tu,
                d.gia_tri_hd::float8 AS gia_tri_hd, d.da_giai_ngan::float8 AS da_giai_ngan,
                d.tien_do::float8 AS tien_do, d.trang_thai,
                to_char(d.ngay_bat_dau,'YYYY-MM-DD') AS ngay_bat_dau,
                to_char(d.ngay_ket_thuc,'YYYY-MM-DD') AS ngay_ket_thuc, d.loai_cong_trinh, d.dia_diem, d.khu_vuc, d.vi_do, d.kinh_do,
                d.bh_khac::float8 AS bh_khac, d.ghi_chu_bh, d.ns_cp::float8 AS ns_cp,
                d.pt_gt1::float8 AS pt_gt1, d.pt_gt2::float8 AS pt_gt2, d.pt_tc1::float8 AS pt_tc1, d.pt_tc2::float8 AS pt_tc2,
                d.tien_gt1::float8 AS tien_gt1, d.tien_gt2::float8 AS tien_gt2, d.tien_tc1::float8 AS tien_tc1, d.tien_tc2::float8 AS tien_tc2,
                d.ct_gt1, d.ct_gt2, d.ct_tc1, d.ct_tc2, d.cach_gt, d.cach_tc,
                d.td1_tt, d.td1_trinh_by, d.td1_trinh_ten, to_char(d.td1_trinh_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM/YYYY HH24:MI') AS td1_trinh_at, d.td1_duyet_ten, to_char(d.td1_duyet_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM/YYYY HH24:MI') AS td1_duyet_at, d.td1_so, d.td1_ly_do, d.td2_tt, d.td2_trinh_by, d.td2_trinh_ten, to_char(d.td2_trinh_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM/YYYY HH24:MI') AS td2_trinh_at, d.td2_duyet_ten, to_char(d.td2_duyet_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM/YYYY HH24:MI') AS td2_duyet_at, d.td2_so, d.td2_ly_do, d.td3_tt, d.td3_trinh_by, d.td3_trinh_ten, to_char(d.td3_trinh_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM/YYYY HH24:MI') AS td3_trinh_at, d.td3_duyet_ten, to_char(d.td3_duyet_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM/YYYY HH24:MI') AS td3_duyet_at, d.td3_so, d.td3_ly_do,
                (a.du_an_id IS NOT NULL) AS co_anh, COALESCE(floor(extract(epoch FROM a.updated_at))::bigint, 0) AS anh_v,
                u.full_name AS nguoi_cap_nhat, d.updated_at
         FROM du_an d LEFT JOIN users u ON u.id = COALESCE(d.updated_by, d.created_by)
         LEFT JOIN du_an_anh a ON a.du_an_id = d.id
         ORDER BY d.id`);
      return sortProjects(rows);
    },
    async createProject(d, userId) {
      const cols = [...PROJECT_FIELDS, 'created_by', 'updated_by'];
      const vals = [...PROJECT_FIELDS.map((f) => d[f]), userId, userId];
      const { rows } = await q(
        `INSERT INTO du_an (${cols.join(',')}) VALUES (${cols.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING id`, vals);
      return rows[0];
    },
    async updateProject(id, d, userId) {
      const sets = PROJECT_FIELDS.map((f, i) => `${f}=$${i + 1}`).join(',');
      const n = PROJECT_FIELDS.length;
      const { rowCount } = await q(
        `UPDATE du_an SET ${sets}, updated_by=$${n + 1}, updated_at=now() WHERE id=$${n + 2}`,
        [...PROJECT_FIELDS.map((f) => d[f]), userId, id]);
      return rowCount > 0;
    },
    async setProjectPt(id, d, userId) { // V10.16: % dự trù gián tiếp / tài chính
      const { rowCount } = await q('UPDATE du_an SET pt_gt1=$1, pt_gt2=$2, pt_tc1=$3, pt_tc2=$4, tien_gt1=$7, tien_gt2=$8, tien_tc1=$9, tien_tc2=$10, ct_gt1=$11, ct_gt2=$12, ct_tc1=$13, ct_tc2=$14, cach_gt=$15, cach_tc=$16, updated_by=$5, updated_at=now() WHERE id=$6', [d.pt_gt1, d.pt_gt2, d.pt_tc1, d.pt_tc2, userId, id, d.tien_gt1, d.tien_gt2, d.tien_tc1, d.tien_tc2, d.ct_gt1, d.ct_gt2, d.ct_tc1, d.ct_tc2, d.cach_gt, d.cach_tc]);
      return rowCount > 0;
    },
    async setProjectBh(id, d, userId) {
      const { rowCount } = await q('UPDATE du_an SET bh_khac=$1, ghi_chu_bh=$2, ns_cp=$3, updated_by=$4, updated_at=now() WHERE id=$5', [d.bh_khac, d.ghi_chu_bh, d.ns_cp, userId, id]);
      return rowCount > 0;
    },
    async deleteProject(id) {
      const { rowCount } = await q('DELETE FROM du_an WHERE id=$1', [id]);
      return rowCount > 0;
    },
    // V04.01.12.26: xoá toàn bộ số Doanh thu – Chi phí của 1 dự án, GIỮ thông tin dự án (mã, tên, địa điểm…)
    async resetProjectData(id) {
      const c = await pool.connect(); const n = {};
      const x = async (k, sql) => { n[k] = (await c.query(sql, [id])).rowCount; };
      const coBang = async (t) => (await c.query('SELECT to_regclass($1) AS r', [`${DB_SCHEMA}.${t}`])).rows[0].r;
      try {
        await c.query('BEGIN');
        await x('dieu_chinh', `DELETE FROM dieu_chinh WHERE (loai='dt' AND vb_id IN (SELECT id FROM doanh_thu WHERE du_an_id=$1)) OR (loai='tp' AND vb_id IN (SELECT id FROM tp_hop_dong WHERE du_an_id=$1))`);
        if (await coBang('phan_viec')) { await x('phan_viec_ls', 'DELETE FROM phan_viec_ls WHERE du_an_id=$1'); await x('phan_viec', 'DELETE FROM phan_viec WHERE du_an_id=$1'); }
        if (await coBang('thong_bao')) { await c.query('DELETE FROM thong_bao_doc WHERE tb_id IN (SELECT id FROM thong_bao WHERE du_an_id=$1)', [id]); await x('thong_bao', 'DELETE FROM thong_bao WHERE du_an_id=$1'); }
        await x('duyet_cho', "DELETE FROM duyet WHERE du_an_id=$1 AND trang_thai='cho'");
        await x('tp_hop_dong', 'DELETE FROM tp_hop_dong WHERE du_an_id=$1'); // kéo theo phụ lục, thanh toán thầu phụ
        await x('chi_phi', 'DELETE FROM chi_phi WHERE du_an_id=$1');
        await x('du_tru', 'DELETE FROM du_tru WHERE du_an_id=$1');
        await x('tien_ve', 'DELETE FROM tien_ve WHERE du_an_id=$1');
        await x('doanh_thu', 'DELETE FROM doanh_thu WHERE du_an_id=$1');
        await x('thoi_diem', 'DELETE FROM du_an_thoi_diem WHERE du_an_id=$1');
        await c.query(`UPDATE du_an SET pt_gt1=NULL, pt_gt2=NULL, pt_tc1=NULL, pt_tc2=NULL, tien_gt1=NULL, tien_gt2=NULL, tien_tc1=NULL, tien_tc2=NULL,
          ct_gt1=NULL, ct_gt2=NULL, ct_tc1=NULL, ct_tc2=NULL, cach_gt=NULL, cach_tc=NULL, ns_cp=0, __TT__, updated_at=now() WHERE id=$1`.replace('__TT__', "td1_tt='', td1_trinh_by=NULL, td1_trinh_ten=NULL, td1_trinh_at=NULL, td1_duyet_ten=NULL, td1_duyet_at=NULL, td1_so=NULL, td1_ly_do=NULL, td2_tt='', td2_trinh_by=NULL, td2_trinh_ten=NULL, td2_trinh_at=NULL, td2_duyet_ten=NULL, td2_duyet_at=NULL, td2_so=NULL, td2_ly_do=NULL, td3_tt='', td3_trinh_by=NULL, td3_trinh_ten=NULL, td3_trinh_at=NULL, td3_duyet_ten=NULL, td3_duyet_at=NULL, td3_so=NULL, td3_ly_do=NULL"), [id]);
        await c.query('COMMIT');
      } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
      return n;
    },
    // ---------- Thời điểm chốt số (TĐ1–TĐ3) ----------
    async listThoiDiem(duAnId) {
      const { rows } = await q(`SELECT t.du_an_id, t.td, to_char(t.ngay,'YYYY-MM-DD') AS ngay, t.dt::float8 AS dt, t.cp::float8 AS cp, t.ghi_chu,
          u.full_name AS nguoi_cap_nhat, t.updated_at
        FROM du_an_thoi_diem t LEFT JOIN users u ON u.id = t.updated_by ${duAnId ? 'WHERE t.du_an_id=$1' : ''} ORDER BY t.du_an_id, t.td`, duAnId ? [duAnId] : []);
      return rows;
    },
    async setThoiDiem(duAnId, td, d, userId) {
      await q(`INSERT INTO du_an_thoi_diem(du_an_id, td, ngay, dt, cp, ghi_chu, updated_by, updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,now())
        ON CONFLICT (du_an_id, td) DO UPDATE SET ngay=EXCLUDED.ngay, dt=EXCLUDED.dt, cp=EXCLUDED.cp, ghi_chu=EXCLUDED.ghi_chu, updated_by=EXCLUDED.updated_by, updated_at=now()`,
      [duAnId, td, d.ngay, d.dt, d.cp, d.ghi_chu, userId]);
    },
    async deleteThoiDiem(duAnId, td) {
      const { rowCount } = await q('DELETE FROM du_an_thoi_diem WHERE du_an_id=$1 AND td=$2', [duAnId, td]);
      return rowCount > 0;
    },
    async getProjectImage(id) {
      const { rows } = await q('SELECT mime, data, floor(extract(epoch FROM updated_at))::bigint AS v FROM du_an_anh WHERE du_an_id=$1', [id]);
      return rows[0] ? { mime: rows[0].mime, data: rows[0].data, v: Number(rows[0].v) } : null;
    },
    async setProjectImage(id, mime, data) {
      await q(`INSERT INTO du_an_anh(du_an_id, mime, data, updated_at) VALUES($1,$2,$3,now())
               ON CONFLICT(du_an_id) DO UPDATE SET mime=EXCLUDED.mime, data=EXCLUDED.data, updated_at=now()`, [id, mime, data]);
    },
    async deleteProjectImage(id) {
      const { rowCount } = await q('DELETE FROM du_an_anh WHERE du_an_id=$1', [id]);
      return rowCount > 0;
    },
    async getProject(id) {
      const { rows } = await q(`SELECT id, ma_du_an, ten_du_an, chu_dau_tu, pt_gt1::float8 AS pt_gt1, pt_gt2::float8 AS pt_gt2, pt_tc1::float8 AS pt_tc1, pt_tc2::float8 AS pt_tc2, tien_gt1::float8 AS tien_gt1, tien_gt2::float8 AS tien_gt2, tien_tc1::float8 AS tien_tc1, tien_tc2::float8 AS tien_tc2, ct_gt1, ct_gt2, ct_tc1, ct_tc2, cach_gt, cach_tc, td1_tt, td1_trinh_by, td1_trinh_ten, to_char(td1_trinh_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM/YYYY HH24:MI') AS td1_trinh_at, td1_duyet_ten, to_char(td1_duyet_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM/YYYY HH24:MI') AS td1_duyet_at, td1_so, td1_ly_do, td2_tt, td2_trinh_by, td2_trinh_ten, to_char(td2_trinh_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM/YYYY HH24:MI') AS td2_trinh_at, td2_duyet_ten, to_char(td2_duyet_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM/YYYY HH24:MI') AS td2_duyet_at, td2_so, td2_ly_do, td3_tt, td3_trinh_by, td3_trinh_ten, to_char(td3_trinh_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM/YYYY HH24:MI') AS td3_trinh_at, td3_duyet_ten, to_char(td3_duyet_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM/YYYY HH24:MI') AS td3_duyet_at, td3_so, td3_ly_do FROM du_an WHERE id=$1`, [id]);
      return rows[0] || null;
    },

    // ---------- Doanh thu ----------
    // ---------- Đợt điều chỉnh (TĐ2) & quyết toán HĐ (TĐ3) ----------
    async listDieuChinh(duAnId, loai) {
      const sql = loai === 'tp'
        ? `SELECT d.id, d.loai, d.vb_id, to_char(d.ngay,'YYYY-MM-DD') AS ngay, d.noi_dung, d.so_tien::float8 AS so_tien, d.vat::float8 AS vat FROM dieu_chinh d
             JOIN tp_hd_pl l ON l.id = d.vb_id JOIN tp_hop_dong t ON t.id = l.tp_id WHERE d.loai = 'tp' AND t.du_an_id = $1 ORDER BY d.ngay NULLS LAST, d.id`
        : `SELECT d.id, d.loai, d.vb_id, to_char(d.ngay,'YYYY-MM-DD') AS ngay, d.noi_dung, d.so_tien::float8 AS so_tien, d.vat::float8 AS vat FROM dieu_chinh d
             JOIN doanh_thu r ON r.id = d.vb_id WHERE d.loai = 'dt' AND r.du_an_id = $1 ORDER BY d.ngay NULLS LAST, d.id`;
      return (await q(sql, [duAnId])).rows;
    },
    async getDieuChinh(id) {
      const { rows } = await q(`SELECT d.id, d.loai, d.vb_id, to_char(d.ngay,'YYYY-MM-DD') AS ngay, d.noi_dung, d.so_tien::float8 AS so_tien, d.vat::float8 AS vat,
          COALESCE(r.du_an_id, t.du_an_id) AS du_an_id
        FROM dieu_chinh d LEFT JOIN doanh_thu r ON d.loai = 'dt' AND r.id = d.vb_id
          LEFT JOIN tp_hd_pl l ON d.loai = 'tp' AND l.id = d.vb_id LEFT JOIN tp_hop_dong t ON t.id = l.tp_id WHERE d.id = $1`, [id]);
      return rows[0] || null;
    },
    async createDieuChinh(d, userId) {
      const { rows } = await q('INSERT INTO dieu_chinh(loai, vb_id, ngay, noi_dung, so_tien, created_by, updated_by, vat) VALUES($1,$2,$3,$4,$5,$6,$6,$7) RETURNING id',
        [d.loai, d.vb_id, d.ngay || null, d.noi_dung || '', d.so_tien, userId, d.vat ?? null]);
      return rows[0];
    },
    async updateDieuChinh(id, d, userId) {
      const { rowCount } = await q('UPDATE dieu_chinh SET ngay=$1, noi_dung=$2, so_tien=$3, updated_by=$4, updated_at=now(), vat=$6 WHERE id=$5',
        [d.ngay || null, d.noi_dung || '', d.so_tien, userId, id, d.vat ?? null]);
      return rowCount > 0;
    },
    async deleteDieuChinh(id) { const { rowCount } = await q('DELETE FROM dieu_chinh WHERE id=$1', [id]); return rowCount > 0; },
    // Quyết toán HĐ CĐT: ghi giá trị QT từng văn bản (HĐ + các PL cùng Số mã) và đóng / mở quyết toán ở dòng HĐ gốc
    async setQuyetToanDt(headId, d, userId) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        for (const it of d.items) await c.query('UPDATE doanh_thu SET gt_qt=$1, updated_by=$2, updated_at=now() WHERE id=$3', [it.gt_qt, userId, it.id]);
        await c.query('UPDATE doanh_thu SET qt_dong=$1, ngay_qt=$2, updated_by=$3, updated_at=now() WHERE id=$4', [Boolean(d.dong), d.ngay_qt || null, userId, headId]);
        await c.query('COMMIT');
      } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
      return true;
    },
    async listRevenue(duAnId) {
      const { rows } = await q(
        `SELECT r.id, r.du_an_id, r.loai, r.so_hieu, to_char(r.ngay,'YYYY-MM-DD') AS ngay,
                r.gia_tri::text AS gia_tri, r.vat, r.ghi_chu, r.hd_id, h.so_hieu AS hd_so_hieu, r.ma_loai, r.so_ma,
                r.gt_td1::float8 AS gt_td1, r.gt_td2::float8 AS gt_td2, r.gt_td3::float8 AS gt_td3, r.td,
                r.gt_qt::float8 AS gt_qt, r.qt_dong, to_char(r.ngay_qt,'YYYY-MM-DD') AS ngay_qt,
                u.full_name AS nguoi_cap_nhat, r.updated_at
         FROM doanh_thu r
         LEFT JOIN doanh_thu h ON h.id = r.hd_id
         LEFT JOIN users u ON u.id = COALESCE(r.updated_by, r.created_by)
         WHERE r.du_an_id=$1 ORDER BY r.loai, r.ngay NULLS LAST, r.id`, [duAnId]);
      return rows.map((r) => ({ ...r, gia_tri: Number(r.gia_tri) }));
    },
    async getRevenue(id) {
      const { rows } = await q('SELECT id, du_an_id, loai, so_hieu, ma_loai, so_ma FROM doanh_thu WHERE id=$1', [id]);
      return rows[0] || null;
    },
    async createRevenue(duAnId, d, userId) {
      const { rows } = await q(
        `INSERT INTO doanh_thu(du_an_id, loai, so_hieu, ngay, gia_tri, vat, ghi_chu, hd_id, ma_loai, so_ma, created_by, updated_by, gt_td1, gt_td2, gt_td3, td)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,$12,$13,$14,$15) RETURNING id`,
        [duAnId, d.loai, d.so_hieu, d.ngay, d.gia_tri, d.vat, d.ghi_chu, d.hd_id, d.ma_loai, d.so_ma, userId, d.gt_td1 ?? null, d.gt_td2 ?? null, d.gt_td3 ?? null, d.td ?? null]);
      return rows[0];
    },
    async updateRevenue(id, d, userId) {
      const { rowCount } = await q(
        `UPDATE doanh_thu SET loai=$1, so_hieu=$2, ngay=$3, gia_tri=$4, vat=$5, ghi_chu=$6, hd_id=$7, ma_loai=$8, so_ma=$9,
                updated_by=$10, updated_at=now(), gt_td1=$12, gt_td2=$13, gt_td3=$14, td=$15
         WHERE id=$11`, [d.loai, d.so_hieu, d.ngay, d.gia_tri, d.vat, d.ghi_chu, d.hd_id, d.ma_loai, d.so_ma, userId, id, d.gt_td1 ?? null, d.gt_td2 ?? null, d.gt_td3 ?? null, d.td ?? null]);
      return rowCount > 0;
    },
    async deleteRevenue(id) {
      const { rowCount } = await q('DELETE FROM doanh_thu WHERE id=$1', [id]);
      return rowCount > 0;
    },
    // Xóa HĐ gốc + PL cùng Số mã + HT/QT và Tiền về gắn vào HĐ (1 giao dịch, lỗi thì không xóa gì)
    async deleteContractCascade(hd) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        await c.query('DELETE FROM tien_ve WHERE hd_id=$1', [hd.id]);
        await c.query(`DELETE FROM doanh_thu WHERE hd_id=$1 AND loai='qt'`, [hd.id]);
        await c.query(`DELETE FROM doanh_thu WHERE du_an_id=$1 AND loai='hd' AND ma_loai<>'HĐ' AND lower(so_ma)=lower($2)`, [hd.du_an_id, hd.so_ma]);
        await c.query('DELETE FROM doanh_thu WHERE id=$1', [hd.id]);
        await c.query('COMMIT');
      } catch (e) {
        await c.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
    async countRevenueRefs(hdId) {
      const { rows } = await q(
        `SELECT (SELECT count(*) FROM doanh_thu WHERE hd_id=$1)::int AS qt, (SELECT count(*) FROM tien_ve WHERE hd_id=$1)::int AS tv`, [hdId]);
      return rows[0];
    },

    // ---------- Giá trị tiền về ----------
    async listTienVe(duAnId) {
      const { rows } = await q(
        `SELECT t.id, t.du_an_id, t.loai, t.dot, t.so_tien::text AS so_tien, to_char(t.ngay,'YYYY-MM-DD') AS ngay,
                t.ghi_chu, t.hd_id, h.so_hieu AS hd_so_hieu, u.full_name AS nguoi_cap_nhat
         FROM tien_ve t
         LEFT JOIN doanh_thu h ON h.id = t.hd_id
         LEFT JOIN users u ON u.id = COALESCE(t.updated_by, t.created_by)
         WHERE t.du_an_id=$1`, [duAnId]);
      return rows.map((r) => ({ ...r, so_tien: Number(r.so_tien) }));
    },
    async createTienVe(duAnId, d, userId) {
      const { rows } = await q(
        `INSERT INTO tien_ve(du_an_id, loai, dot, so_tien, ngay, ghi_chu, hd_id, created_by, updated_by)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$8) RETURNING id`,
        [duAnId, d.loai, d.dot, d.so_tien, d.ngay, d.ghi_chu, d.hd_id, userId]);
      return rows[0];
    },
    async updateTienVe(id, d, userId) {
      const { rowCount } = await q(
        `UPDATE tien_ve SET loai=$1, dot=$2, so_tien=$3, ngay=$4, ghi_chu=$5, hd_id=$6, updated_by=$7, updated_at=now() WHERE id=$8`,
        [d.loai, d.dot, d.so_tien, d.ngay, d.ghi_chu, d.hd_id, userId, id]);
      return rowCount > 0;
    },
    async getTienVe(id) {
      const { rows } = await q('SELECT id, du_an_id FROM tien_ve WHERE id=$1', [id]);
      return rows[0] || null;
    },
    async deleteTienVe(id) {
      const { rowCount } = await q('DELETE FROM tien_ve WHERE id=$1', [id]);
      return rowCount > 0;
    },

    // ---------- Dự trù chi phí theo nhóm (Đợt B) ----------
    // Gắn / bỏ gắn gói cho HĐ đầu vào (chỉ đổi khi có gửi) · đổi tình trạng gói
    async setTpGoi(id, d) {
      if (d.goi_id !== undefined) await q('UPDATE tp_hop_dong SET goi_id=$1 WHERE id=$2', [d.goi_id, id]);
      if (d.phat_sinh !== undefined) await q('UPDATE tp_hop_dong SET phat_sinh=$1 WHERE id=$2', [Boolean(d.phat_sinh), id]);
    },
    async setDuTruCdt(id, hd) { const { rowCount } = await q('UPDATE du_tru SET hd_cdt_id=$1, updated_at=now() WHERE id=$2', [hd || null, id]); return rowCount > 0; },
    async setDuTruTT(id, tt) { const { rowCount } = await q('UPDATE du_tru SET tinh_trang=$1, updated_at=now() WHERE id=$2', [tt, id]); return rowCount > 0; },
    async listDuTru(duAnId) {
      return (await q(`SELECT d.id, d.du_an_id, d.nhom, d.loai, to_char(d.ngay,'YYYY-MM-DD') AS ngay, d.noi_dung, d.so_tien::float8 AS so_tien, d.vat::float8 AS vat, d.tinh_trang, d.hd_cdt_id, d.goi_ref, d.gt_chot::float8 AS gt_chot, d.dtcp, d.ct_nhap, d.nhom_con, d.td_ps, d.la_cp,
          u.full_name AS nguoi_cap_nhat FROM du_tru d LEFT JOIN users u ON u.id = COALESCE(d.updated_by, d.created_by)
        WHERE d.du_an_id = $1 ORDER BY d.nhom, d.ngay NULLS FIRST, d.id`, [duAnId])).rows;
    },
    async getDuTru(id) {
      const { rows } = await q(`SELECT id, du_an_id, nhom, loai, to_char(ngay,'YYYY-MM-DD') AS ngay, noi_dung, so_tien::float8 AS so_tien, vat::float8 AS vat, tinh_trang, hd_cdt_id, goi_ref, gt_chot::float8 AS gt_chot, dtcp, ct_nhap, nhom_con, td_ps, la_cp FROM du_tru WHERE id = $1`, [id]);
      return rows[0] || null;
    },
    async createDuTru(duAnId, d, userId) {
      const { rows } = await q('INSERT INTO du_tru(du_an_id, nhom, loai, ngay, noi_dung, so_tien, vat, created_by, updated_by, hd_cdt_id, goi_ref, dtcp, ct_nhap, nhom_con, td_ps, la_cp) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id',
        [duAnId, d.nhom, d.loai, d.ngay || null, d.noi_dung || '', d.so_tien, d.vat || 0, userId, d.hd_cdt_id || null, d.goi_ref || null, Boolean(d.dtcp), d.ct_nhap || null, d.nhom_con || null, d.td_ps || null, d.la_cp || null]);
      return rows[0];
    },
    async updateDuTru(id, d, userId) {
      const { rowCount } = await q('UPDATE du_tru SET ngay=$1, noi_dung=$2, so_tien=$3, vat=$4, updated_by=$5, updated_at=now() WHERE id=$6',
        [d.ngay || null, d.noi_dung || '', d.so_tien, d.vat || 0, userId, id]);
      return rowCount > 0;
    },
    async setDuTruChot(id, v) { const { rowCount } = await q('UPDATE du_tru SET gt_chot=$1, updated_at=now() WHERE id=$2', [v, id]); return rowCount > 0; },
    async setDuTruCt(id, ct) { await q('UPDATE du_tru SET ct_nhap=$1 WHERE id=$2', [ct || null, id]); },
    async setProjectTd(id, k, d) { // V01.26 TĐ1 · V06.26.11.26: chung cho TĐ1 / TĐ2 / TĐ3 (k chỉ là 1, 2, 3)
      k = [1, 2, 3].includes(Number(k)) ? Number(k) : 1;
      const { rowCount } = await q(`UPDATE du_an SET td${k}_tt=$1, td${k}_trinh_by=COALESCE($2, td${k}_trinh_by), td${k}_trinh_ten=COALESCE($3, td${k}_trinh_ten), td${k}_trinh_at=CASE WHEN $2::int IS NULL THEN td${k}_trinh_at ELSE now() END,
        td${k}_duyet_ten=$4, td${k}_duyet_at=CASE WHEN $4::text IS NULL THEN NULL ELSE now() END, td${k}_so=COALESCE($5, td${k}_so), td${k}_ly_do=$6, updated_at=now() WHERE id=$7`, [d.tt, d.trinh_by ?? null, d.trinh_ten ?? null, d.duyet_ten ?? null, d.so ?? null, d.ly_do ?? null, id]);
      return rowCount > 0;
    },
    async setProjectTd1(id, d) { return this.setProjectTd(id, 1, d); },
    async deleteDuTru(id) { await q('UPDATE tp_hop_dong SET goi_id=NULL WHERE goi_id=$1', [id]); await q('UPDATE chi_phi SET goi_id=NULL WHERE goi_id=$1', [id]); await q("DELETE FROM du_tru WHERE goi_ref=$1 AND loai='dc'", [id]); const { rowCount } = await q('DELETE FROM du_tru WHERE id=$1', [id]); return rowCount > 0; },

    // ---------- Chi phí ----------
    async listCost(duAnId) {
      const { rows } = await q(
        `SELECT c.id, c.du_an_id, c.nhom, c.nhom_con, c.noi_dung, c.doi_tac, c.so_ct, to_char(c.ngay,'YYYY-MM-DD') AS ngay,
                c.gia_tri::text AS gia_tri, c.vat, c.ghi_chu, c.goi_id, c.td_ps, c.tp_ref, u.full_name AS nguoi_cap_nhat
         FROM chi_phi c LEFT JOIN users u ON u.id = COALESCE(c.updated_by, c.created_by)
         WHERE c.du_an_id=$1`, [duAnId]);
      return rows.map((r) => ({ ...r, gia_tri: Number(r.gia_tri) }));
    },
    async createCost(duAnId, d, userId) {
      const { rows } = await q(
        `INSERT INTO chi_phi(du_an_id, nhom, nhom_con, noi_dung, doi_tac, so_ct, ngay, gia_tri, vat, ghi_chu, created_by, updated_by, goi_id, td_ps, tp_ref)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,$12,$13,$14) RETURNING id`,
        [duAnId, d.nhom, d.nhom_con, d.noi_dung, d.doi_tac, d.so_ct, d.ngay, d.gia_tri, d.vat, d.ghi_chu, userId, d.goi_id || null, d.td_ps ?? null, d.tp_ref ?? null]);
      return rows[0];
    },
    async updateCost(id, d, userId) {
      const { rowCount } = await q(
        `UPDATE chi_phi SET nhom=$1, nhom_con=$2, noi_dung=$3, doi_tac=$4, so_ct=$5, ngay=$6, gia_tri=$7, vat=$8, ghi_chu=$9,
                updated_by=$10, updated_at=now(), goi_id=$12 WHERE id=$11`,
        [d.nhom, d.nhom_con, d.noi_dung, d.doi_tac, d.so_ct, d.ngay, d.gia_tri, d.vat, d.ghi_chu, userId, id, d.goi_id || null]);
      return rowCount > 0;
    },
    async getCostRef(id) { const { rows } = await q('SELECT id, du_an_id, goi_id, td_ps FROM chi_phi WHERE id=$1', [id]); return rows[0] || null; },
    async deleteCost(id) {
      const { rowCount } = await q('DELETE FROM chi_phi WHERE id=$1', [id]);
      return rowCount > 0;
    },

    // ---------- Thầu phụ theo hợp đồng ----------
    async listTp(duAnId) {
      const num = (v) => (v === null ? null : Number(v));
      const contracts = (await q(
        `SELECT t.id, t.du_an_id, t.nhom, t.so_ma, t.doi_tac, t.hang_muc, t.ghi_chu, t.hd_cdt_id, t.goi_id, t.phat_sinh, u.full_name AS nguoi_cap_nhat
         FROM tp_hop_dong t LEFT JOIN users u ON u.id = COALESCE(t.updated_by, t.created_by)
         WHERE t.du_an_id=$1 ORDER BY t.id`, [duAnId])).rows;
      const lines = (await q(
        `SELECT l.id, l.tp_id, l.ma_loai, to_char(l.ngay,'YYYY-MM-DD') AS ngay, l.gia_tri::text AS gia_tri, l.vat,
                l.gia_tri_qt::text AS gia_tri_qt, l.ghi_chu, l.td, l.gt_td1::float8 AS gt_td1, l.gt_td2::float8 AS gt_td2, l.gt_td3::float8 AS gt_td3, l.td_ps, l.la_cp
         FROM tp_hd_pl l JOIN tp_hop_dong t ON t.id = l.tp_id WHERE t.du_an_id=$1`, [duAnId])).rows
        .map((r) => ({ ...r, gia_tri: Number(r.gia_tri), gia_tri_qt: num(r.gia_tri_qt) }));
      const pays = (await q(
        `SELECT p.id, p.tp_id, p.loai, p.dot, p.so_tien::text AS so_tien, to_char(p.ngay,'YYYY-MM-DD') AS ngay, p.ghi_chu
         FROM tp_thanh_toan p JOIN tp_hop_dong t ON t.id = p.tp_id WHERE t.du_an_id=$1`, [duAnId])).rows
        .map((r) => ({ ...r, so_tien: Number(r.so_tien) }));
      return { contracts, lines, pays };
    },
    async setTpHdCdt(id, hdId) { await q('UPDATE tp_hop_dong SET hd_cdt_id=$1 WHERE id=$2', [hdId, id]); },
    async getTp(id) {
      const { rows } = await q('SELECT id, du_an_id, so_ma, hd_cdt_id, hang_muc FROM tp_hop_dong WHERE id=$1', [id]);
      return rows[0] || null;
    },
    // Tạo HĐTP kèm dòng HĐ gốc (1 giao dịch)
    async createTp(duAnId, d, hd, userId) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const { rows } = await c.query(
          `INSERT INTO tp_hop_dong(du_an_id, nhom, so_ma, doi_tac, ghi_chu, hd_cdt_id, created_by, updated_by, hang_muc, goi_id, phat_sinh) VALUES($1,$2,$3,$4,$5,$6,$7,$7,$8,$9,$10) RETURNING id`,
          [duAnId, d.nhom || 'thau_phu', d.so_ma, d.doi_tac, d.ghi_chu, d.hd_cdt_id ?? null, userId, d.hang_muc || '', d.goi_id ?? null, Boolean(d.phat_sinh)]);
        await c.query(
          `INSERT INTO tp_hd_pl(tp_id, ma_loai, ngay, gia_tri, vat, gia_tri_qt, ghi_chu, updated_by, td, gt_td1, gt_td2, gt_td3, td_ps) VALUES($1,'HĐ',$2,$3,$4,$5,'',$6,$7,$8,$9,$10,$11)`,
          [rows[0].id, hd.ngay, hd.gia_tri, hd.vat, hd.gia_tri_qt, userId, hd.td ?? null, hd.gt_td1 ?? null, hd.gt_td2 ?? null, hd.gt_td3 ?? null, hd.td_ps ?? null]);
        await c.query('COMMIT');
        return rows[0];
      } catch (e) {
        await c.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
    async updateTp(id, d, userId) {
      const { rowCount } = await q('UPDATE tp_hop_dong SET so_ma=$1, doi_tac=$2, ghi_chu=$3, hd_cdt_id=$4, updated_by=$5, updated_at=now(), nhom=COALESCE($7, nhom), hang_muc=$8 WHERE id=$6',
        [d.so_ma, d.doi_tac, d.ghi_chu, d.hd_cdt_id ?? null, userId, id, d.nhom || null, d.hang_muc || '']);
      return rowCount > 0;
    },
    // Bộ nhớ gợi ý: nhà thầu / nhà cung cấp và các hạng mục đã từng làm (mọi dự án)
    async listTpGoiY() {
      const { rows } = await q(`SELECT t.doi_tac, t.hang_muc, t.nhom, t.so_ma, p.ma_du_an FROM tp_hop_dong t JOIN du_an p ON p.id = t.du_an_id
        WHERE t.doi_tac <> '' ORDER BY t.id DESC LIMIT 5000`);
      return rows;
    },
    async deleteTp(id) {
      const { rowCount } = await q('DELETE FROM tp_hop_dong WHERE id=$1', [id]);
      return rowCount > 0;
    },
    async tpLocked(tpId) {
      const { rows } = await q(`SELECT 1 FROM tp_thanh_toan WHERE tp_id=$1 AND loai='quyet_toan' LIMIT 1`, [tpId]);
      return rows.length > 0;
    },
    async getTpLine(id) {
      const { rows } = await q('SELECT id, tp_id, ma_loai, gia_tri_qt::text AS gia_tri_qt FROM tp_hd_pl WHERE id=$1', [id]);
      return rows[0] ? { ...rows[0], gia_tri_qt: rows[0].gia_tri_qt === null ? null : Number(rows[0].gia_tri_qt) } : null;
    },
    async setTpLineQt(id, v, userId) {
      const { rowCount } = await q('UPDATE tp_hd_pl SET gia_tri_qt=$1, updated_by=$2, updated_at=now() WHERE id=$3', [v, userId, id]);
      return rowCount > 0;
    },
    async createTpLine(tpId, d, userId) {
      const { rows } = await q(
        'INSERT INTO tp_hd_pl(tp_id, ma_loai, ngay, gia_tri, vat, gia_tri_qt, ghi_chu, updated_by, td, gt_td1, gt_td2, gt_td3, td_ps, la_cp) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id',
        [tpId, d.ma_loai, d.ngay, d.gia_tri, d.vat, d.gia_tri_qt, d.ghi_chu, userId, d.td ?? null, d.gt_td1 ?? null, d.gt_td2 ?? null, d.gt_td3 ?? null, d.td_ps ?? null, d.la_cp || null]);
      return rows[0];
    },
    async updateTpLine(id, d, userId) {
      const { rowCount } = await q(
        'UPDATE tp_hd_pl SET ma_loai=$1, ngay=$2, gia_tri=$3, vat=$4, gia_tri_qt=$5, ghi_chu=$6, updated_by=$7, updated_at=now(), td=$9, gt_td1=$10, gt_td2=$11, gt_td3=$12 WHERE id=$8',
        [d.ma_loai, d.ngay, d.gia_tri, d.vat, d.gia_tri_qt, d.ghi_chu, userId, id, d.td ?? null, d.gt_td1 ?? null, d.gt_td2 ?? null, d.gt_td3 ?? null]);
      return rowCount > 0;
    },
    async deleteTpLine(id) {
      const { rowCount } = await q('DELETE FROM tp_hd_pl WHERE id=$1', [id]);
      return rowCount > 0;
    },
    async getTpPay(id) {
      const { rows } = await q('SELECT id, tp_id, loai, so_tien::text AS so_tien FROM tp_thanh_toan WHERE id=$1', [id]);
      return rows[0] || null;
    },
    async createTpPay(tpId, d, userId) {
      const { rows } = await q(
        'INSERT INTO tp_thanh_toan(tp_id, loai, dot, so_tien, ngay, ghi_chu, updated_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',
        [tpId, d.loai, d.dot, d.so_tien, d.ngay, d.ghi_chu, userId]);
      return rows[0];
    },
    async updateTpPay(id, d, userId) {
      const { rowCount } = await q(
        'UPDATE tp_thanh_toan SET loai=$1, dot=$2, so_tien=$3, ngay=$4, ghi_chu=$5, updated_by=$6, updated_at=now() WHERE id=$7',
        [d.loai, d.dot, d.so_tien, d.ngay, d.ghi_chu, userId, id]);
      return rowCount > 0;
    },
    async deleteTpPay(id) {
      const { rowCount } = await q('DELETE FROM tp_thanh_toan WHERE id=$1', [id]);
      return rowCount > 0;
    },
  };
}

// =====================================================================
// Bộ nhớ tạm (chạy thử trên máy)
// =====================================================================
function memoryStore() {
  const db = { duTru: [], seqDtr: 0, dieuChinh: [], seqDc: 0, users: [], sessions: new Map(), settings: { ...DEFAULT_SETTINGS }, projects: [], images: new Map(), revenue: [], tienVe: [], cost: [], tp: [], tpLines: [], tpPays: [], seqU: 0, seqP: 0, seqR: 0, seqT: 0, seqC: 0, seqTp: 0, logs: [], logArch: new Map(), seqL: 0, thoiDiem: [] };
  const pub = (u) => u && (({ password_hash, totp_secret, ...rest }) => ({ ...rest, totp_on: Boolean(rest.totp_on) }))(u);
  const saoLuu = []; let seqSl = 0;
  const now = () => new Date().toISOString();
  const userName = (id) => db.users.find((u) => u.id === id)?.full_name || null;

  return {
    kind: 'memory',
    async init() {},
    async ping() {},
    async getTotp(id) { const u = db.users.find((x) => x.id === id); return u ? { totp_secret: u.totp_secret || null, totp_on: Boolean(u.totp_on) } : null; },
    async setTotp(id, secret, on) { const u = db.users.find((x) => x.id === id); if (u) { u.totp_secret = secret; u.totp_on = Boolean(on); } },
    async dumpAll() {
      const out = {};
      for (const [k, v] of Object.entries(db)) {
        if (k === 'sessions') continue;
        out[k] = v instanceof Map ? [...v.entries()].map(([key, val]) => ({ key, val: Buffer.isBuffer(val) ? val.toString('base64') : val })) : v;
      }
      return out;
    },
    async addBackup(ly_do, buf, giu = 7) {
      const r = { id: ++seqSl, tao_luc: now(), ly_do, kich_thuoc: buf.length, du_lieu: buf };
      saoLuu.unshift(r); saoLuu.splice(giu);
      return { id: r.id, tao_luc: r.tao_luc };
    },
    async listBackups() { return saoLuu.map(({ du_lieu, ...r }) => r); },
    async getBackup(id) { return saoLuu.find((r) => r.id === id) || null; },

    async migrateHdCodes() { return 0; },
    async migrateQtToHead() { return 0; },
    async migrateTienVeHd() { return 0; },

    async getSettings() { return { ...db.settings }; },
    async saveSettings(obj) { Object.assign(db.settings, obj); },

    async countUsers() { return db.users.length; },
    async createFirstAdmin(u, settings) {
      if (db.users.length) return null;
      Object.assign(db.settings, settings);
      return this.createUser({ ...u, role: 'admin', active: true });
    },
    async listUsers() {
      const t = Date.now() - ONLINE_SEC * 1000;
      const on = new Set([...db.sessions.values()].filter((s) => s.expires > new Date() && s.seen > t).map((s) => s.userId));
      const live = [...db.sessions.values()].filter((s) => s.expires > new Date() && Date.now() - (s.act ?? s.seen) <= IDLE_SEC * 1000);
      return db.users.map((u) => ({ ...pub(u), online: on.has(u.id), so_phien: live.filter((s) => s.userId === u.id).length }));
    },
    async getUserById(id) { return pub(db.users.find((u) => u.id === id)) || null; },
    async getUserForLogin(username) {
      const u = db.users.find((x) => x.username === username);
      return u ? { ...u } : null;
    },
    async getPasswordHash(id) { return db.users.find((u) => u.id === id)?.password_hash || null; },
    async createUser(u) {
      if (db.users.some((x) => x.username === u.username)) throw dupError();
      const row = { id: ++db.seqU, username: u.username, password_hash: u.password_hash, full_name: u.full_name, role: u.role, active: u.active, created_at: now(), last_login_at: null, last_seen_at: null, khach: Boolean(u.khach), het_han: null };
      db.users.push(row);
      return row.id;
    },
    async updateUser(id, f) {
      const u = db.users.find((x) => x.id === id);
      if (!u) return false;
      Object.assign(u, f);
      return true;
    },
    async deleteUser(id) {
      const n = db.users.length;
      db.users = db.users.filter((u) => u.id !== id);
      for (const [h, s] of db.sessions) if (s.userId === id) db.sessions.delete(h);
      for (const p of [...db.projects, ...db.revenue, ...db.tienVe, ...db.cost]) {
        if (p.created_by === id) p.created_by = null;
        if (p.updated_by === id) p.updated_by = null;
      }
      return db.users.length < n;
    },
    async countActiveAdmins(excludeId = 0) {
      return db.users.filter((u) => u.role === 'admin' && u.active && u.id !== excludeId).length;
    },
    async touchLogin(id) { const t = now(); await this.updateUser(id, { last_login_at: t, last_seen_at: t }); },
    async startGuestClock(id, minutes) {
      const u = db.users.find((x) => x.id === id && x.khach);
      if (!u) return null;
      if (!u.het_han) u.het_han = new Date(Date.now() + minutes * 60e3).toISOString();
      return u.het_han;
    },
    async bindGuestDevice(id, dev) {
      const u = db.users.find((x) => x.id === id && x.khach);
      if (!u) return null;
      if (!u.thiet_bi) u.thiet_bi = dev;
      return u.thiet_bi;
    },
    async listExpiredGuests(unusedHours) {
      const t = Date.now();
      return db.users.filter((u) => u.khach && ((u.het_han && new Date(u.het_han) < t) || (!u.het_han && t - new Date(u.created_at) > unusedHours * 3600e3)))
        .map((u) => ({ id: u.id, username: u.username, full_name: u.full_name, het_han: u.het_han, created_at: u.created_at }));
    },
    async touchSeen(id, hash, active) { const s = db.sessions.get(hash); if (s) { s.seen = Date.now(); if (active) s.act = Date.now(); } await this.updateUser(id, { last_seen_at: now() }); },
    async setSessionAway(hash) { const s = db.sessions.get(hash); if (s) s.seen = Date.now() - (ONLINE_SEC + 5) * 1000; },

    async createSession(hash, userId, expires, meta = {}) {
      db.sessions.set(hash, { userId, expires, seen: Date.now(), act: Date.now(), created: new Date(), ip: String(meta.ip || ''), ua: String(meta.ua || '') });
      for (const [h, s] of db.sessions) if (s.expires < new Date()) db.sessions.delete(h);
    },
    async getSessionUser(hash) {
      const s = db.sessions.get(hash);
      if (!s || s.expires < new Date() || Date.now() - (s.act ?? s.seen) > IDLE_SEC * 1000) return null;
      const u = db.users.find((x) => x.id === s.userId);
      return u ? { id: u.id, username: u.username, full_name: u.full_name, role: u.role, active: u.active, khach: Boolean(u.khach), het_han: u.het_han || null, totp_on: Boolean(u.totp_on) } : null;
    },
    async deleteSession(hash) { db.sessions.delete(hash); },
    async deleteUserSessions(userId, exceptHash = '') {
      for (const [h, s] of db.sessions) if (s.userId === userId && h !== exceptHash) db.sessions.delete(h);
    },
    async listUserSessions(userId) {
      const t = Date.now();
      return [...db.sessions.entries()].filter(([, s]) => s.userId === userId && s.expires > new Date() && t - (s.act ?? s.seen) <= IDLE_SEC * 1000)
        .map(([h, s]) => ({ id: h.slice(0, 16), token_hash: h, created_at: s.created || null, last_seen_at: new Date(s.seen), last_active_at: new Date(s.act ?? s.seen),
          ip: s.ip || '', ua: s.ua || '', online: t - s.seen <= ONLINE_SEC * 1000 }))
        .sort((a, b) => b.last_active_at - a.last_active_at);
    },
    async deleteSessionById(userId, sid) {
      for (const [h, s] of db.sessions) if (s.userId === userId && h.slice(0, 16) === sid) { db.sessions.delete(h); return { ip: s.ip || '', ua: s.ua || '' }; }
      return null;
    },

    async addDuyet(e) {
      db.duyet = db.duyet || []; db.seqD = db.seqD || 0;
      db.duyet.push({ id: ++db.seqD, at: now(), hanh_dong: e.hanh_dong, doi_tuong: e.doi_tuong || '', loai: e.loai || '', ban_ghi_id: e.ban_ghi_id || null, du_an: e.du_an || '',
        noi_dung: e.noi_dung || '', nguoi_nhap_id: e.nguoi_nhap_id || null, nguoi_nhap: e.nguoi_nhap || '', ho_ten_nhap: e.ho_ten_nhap || '', trang_thai: e.trang_thai || 'cho',
        nguoi_duyet_id: e.nguoi_duyet_id || null, nguoi_duyet: e.nguoi_duyet || '', duyet_luc: e.trang_thai && e.trang_thai !== 'cho' ? now() : null, ly_do: e.ly_do || '',
        yeu_cau: e.yeu_cau || null, so_tien: e.so_tien ?? null, du_an_id: e.du_an_id || null, loi: '' });
      return { id: db.seqD };
    },
    async getDuyet(id) { const r = (db.duyet || []).find((x) => x.id === Number(id)); return r ? { ...r } : null; },
    async capNhatDuyet(id, d) {
      const r = (db.duyet || []).find((x) => x.id === Number(id) && x.trang_thai === 'cho');
      if (!r) return null;
      for (const k of ['trang_thai', 'ban_ghi_id', 'nguoi_duyet_id', 'nguoi_duyet', 'ly_do', 'loi']) if (d[k] !== undefined && d[k] !== null) r[k] = d[k];
      if (d.trang_thai) r.duyet_luc = now();
      return { ...r };
    },
    async listDuyet(f) {
      const qq = String(f.q || '').toLowerCase();
      const all = (db.duyet || []).filter((r) => (!f.tt || r.trang_thai === f.tt) && (!f.nguoi_nhap_id || r.nguoi_nhap_id === f.nguoi_nhap_id) && (!f.du_an_id || r.du_an_id === f.du_an_id)
        && (!qq || [r.du_an, r.noi_dung, r.ho_ten_nhap, r.nguoi_nhap, r.doi_tuong].some((x) => String(x).toLowerCase().includes(qq)))).sort((a, b) => b.id - a.id);
      const o = f.offset || 0;
      return { tong: all.length, rows: all.slice(o, o + (f.limit || 50)).map((r) => ({ ...r })) };
    },
    async countDuyet(tt, nguoiNhapId = null, ngay = 0) {
      const t = Date.now() - ngay * 86400e3;
      return (db.duyet || []).filter((r) => r.trang_thai === tt && (!nguoiNhapId || r.nguoi_nhap_id === nguoiNhapId) && (!ngay || new Date(r.at) > t)).length;
    },
    async xuLyDuyet(ids, d) {
      const set = new Set(ids.map(Number)), out = [];
      for (const r of db.duyet || []) {
        if (set.has(r.id) && r.trang_thai === 'cho') {
          Object.assign(r, { trang_thai: d.trang_thai, nguoi_duyet_id: d.nguoi_duyet_id, nguoi_duyet: d.nguoi_duyet, duyet_luc: now(), ly_do: d.ly_do || '' });
          out.push({ ...r });
        }
      }
      return out;
    },
    async nhanDuyet() {
      const m = new Map();
      for (const r of db.duyet || []) if (r.ban_ghi_id) { const k = r.loai + ':' + r.ban_ghi_id; if (!m.has(k) || m.get(k).id < r.id) m.set(k, r); }
      return [...m.values()].filter((r) => r.trang_thai === 'cho' || r.trang_thai === 'tu_choi').map(({ loai, ban_ghi_id, trang_thai, ly_do, hanh_dong }) => ({ loai, ban_ghi_id, trang_thai, ly_do, hanh_dong }));
    },

    async addLog(e) {
      db.logs.push({ id: ++db.seqL, at: now(), user_id: e.user_id || null, username: e.username || '', ho_ten: e.ho_ten || '', hanh_dong: e.hanh_dong,
        doi_tuong: e.doi_tuong || '', du_an: e.du_an || '', noi_dung: e.noi_dung || '', ip: e.ip || '' });
      if (db.logs.length > 20000) db.logs.splice(0, db.logs.length - 20000);
    },
    async listLogs(f) {
      const out = [];
      for (let i = db.logs.length - 1; i >= 0 && out.length <= f.limit; i--) if (matchLog(db.logs[i], f)) out.push({ ...db.logs[i] });
      const days = [...db.logArch.entries()].map(([ngay, x]) => ({ ngay, max_id: x.max_id, min_id: x.min_id }))
        .filter((d) => (!f.tu || d.ngay >= f.tu) && (!f.den || d.ngay <= f.den) && (!f.before || d.min_id < f.before))
        .sort((a, b) => b.max_id - a.max_id);
      return mergeArchive(out, days, f, async (d) => db.logArch.get(d.ngay)?.data);
    },
    async archiveLogs(hotDays = LOG_HOT_DAYS) {
      const cut = new Date(vnDate(Date.now()) + 'T00:00:00+07:00').getTime() - hotDays * 86400e3;
      const old = db.logs.filter((l) => new Date(l.at).getTime() < cut);
      if (!old.length) return 0;
      for (const [ngay, part] of Object.entries(groupByDay(old))) {
        const prev = db.logArch.get(ngay);
        const all = [...(prev ? unpackLogs(prev.data).map(({ luu_tru, ...r }) => r) : []), ...part];
        const ids = all.map((r) => r.id);
        db.logArch.set(ngay, { so_dong: all.length, min_id: Math.min(...ids), max_id: Math.max(...ids), goc: rawSize(all), data: packLogs(all) });
      }
      db.logs = db.logs.filter((l) => new Date(l.at).getTime() >= cut);
      return old.length;
    },
    async logStats() {
      const a = [...db.logArch.values()];
      return { hot_days: LOG_HOT_DAYS, hot: { n: db.logs.length, bytes: rawSize(db.logs) },
        arch: { ngay: a.length, n: a.reduce((s, x) => s + x.so_dong, 0), goc: a.reduce((s, x) => s + x.goc, 0), nen: a.reduce((s, x) => s + x.data.length, 0) } };
    },
    async pruneLogs(days) {
      const t = Date.now() - days * 86400e3, n = db.logs.length;
      db.logs = db.logs.filter((l) => new Date(l.at).getTime() >= t);
      let k = 0;
      for (const d of [...db.logArch.keys()]) if (d < vnDate(t)) { db.logArch.delete(d); k++; }
      return n - db.logs.length + k;
    },
    async auditInfo(kind, id) {
      const P = (pid) => db.projects.find((x) => x.id === pid);
      const pick = (o, keys) => o && Object.fromEntries(keys.map((k) => [k, o[k] ?? null]));
      switch (kind) {
        case 'du_an': { const p = P(id); return p && { ma_du_an: p.ma_du_an, ten: p.ten_du_an, chu_dau_tu: p.chu_dau_tu, trang_thai: p.trang_thai, tien_do: Number(p.tien_do) || 0, ngay_bat_dau: p.ngay_bat_dau || null, ngay_ket_thuc: p.ngay_ket_thuc || null }; }
        case 'doanh_thu': { const r = db.revenue.find((x) => x.id === id); return r && { ma_du_an: P(r.du_an_id)?.ma_du_an, ...pick(r, ['loai', 'so_hieu', 'ngay', 'gia_tri', 'vat', 'td', 'gt_td1', 'gt_td2', 'gt_td3']) }; }
        case 'tien_ve': { const t = db.tienVe.find((x) => x.id === id); return t && { ma_du_an: P(t.du_an_id)?.ma_du_an, ...pick(t, ['loai', 'dot', 'so_tien', 'ngay']), hd: db.revenue.find((x) => x.id === t.hd_id)?.so_hieu || null }; }
        case 'chi_phi': { const c = db.cost.find((x) => x.id === id); return c && { ma_du_an: P(c.du_an_id)?.ma_du_an, ...pick(c, ['nhom', 'nhom_con', 'noi_dung', 'doi_tac', 'ngay', 'gia_tri', 'vat']) }; }
        case 'thau_phu': { const t = db.tp.find((x) => x.id === id); return t && { ma_du_an: P(t.du_an_id)?.ma_du_an, so_ma: t.so_ma, doi_tac: t.doi_tac }; }
        case 'du_tru': { const x = db.duTru.find((y) => y.id === id); return x && { ma_du_an: P(x.du_an_id)?.ma_du_an, nhom: x.nhom, loai: x.loai, ngay: x.ngay, noi_dung: x.noi_dung, so_tien: x.so_tien, vat: x.vat }; }
        case 'dieu_chinh': { const x = db.dieuChinh.find((y) => y.id === id); if (!x) return null;
          const r = x.loai === 'dt' ? db.revenue.find((y) => y.id === x.vb_id) : null, l = x.loai === 'tp' ? db.tpLines.find((y) => y.id === x.vb_id) : null, t = l && db.tp.find((y) => y.id === l.tp_id);
          return { ma_du_an: P(r ? r.du_an_id : t?.du_an_id)?.ma_du_an, vb: r ? r.so_hieu : l ? `${l.ma_loai} ${t?.so_ma}` : '', loai: x.loai, ngay: x.ngay, noi_dung: x.noi_dung, so_tien: x.so_tien }; }
        case 'qt_vb': { const r = db.revenue.find((x) => x.id === id); return r && { ma_du_an: P(r.du_an_id)?.ma_du_an, so_hieu: r.so_hieu, gt_qt: r.gt_qt ?? null }; }
        case 'qt_tp': { const l = db.tpLines.find((x) => x.id === id); const t = l && db.tp.find((x) => x.id === l.tp_id); return l && t && { ma_du_an: P(t.du_an_id)?.ma_du_an, so_hieu: `${l.ma_loai} ${t.so_ma}`, gt_qt: l.gia_tri_qt ?? null }; }
        case 'qt_dt': { const r = db.revenue.find((x) => x.id === id); return r && { ma_du_an: P(r.du_an_id)?.ma_du_an, so_hieu: r.so_hieu, qt_dong: Boolean(r.qt_dong), ngay_qt: r.ngay_qt || null }; }
        case 'tp_hd_pl': { const l = db.tpLines.find((x) => x.id === id); const t = l && db.tp.find((x) => x.id === l.tp_id); return l && t && { ma_du_an: P(t.du_an_id)?.ma_du_an, tp: t.so_ma, ...pick(l, ['ma_loai', 'ngay', 'gia_tri', 'vat', 'gia_tri_qt', 'td', 'gt_td1', 'gt_td2', 'gt_td3']) }; }
        case 'tp_thanh_toan': { const x = db.tpPays.find((y) => y.id === id); const t = x && db.tp.find((y) => y.id === x.tp_id); return x && t && { ma_du_an: P(t.du_an_id)?.ma_du_an, tp: t.so_ma, ...pick(x, ['loai', 'dot', 'so_tien', 'ngay']) }; }
        case 'users': { const u = db.users.find((x) => x.id === id); return u && pick(u, ['username', 'full_name', 'role', 'active']); }
        default: return null;
      }
    },

    async listProjects() {
      return sortProjects([...db.projects])
        .map((p) => ({ loai_cong_trinh: '', dia_diem: '', khu_vuc: '', vi_do: null, kinh_do: null, bh_khac: 0, ghi_chu_bh: '', ns_cp: 0, ...p, co_anh: db.images.has(p.id), anh_v: db.images.get(p.id)?.v || 0, nguoi_cap_nhat: userName(p.updated_by ?? p.created_by) }));
    },
    async getProjectImage(id) { return db.images.get(id) || null; },
    async setProjectImage(id, mime, data) { db.images.set(id, { mime, data, v: Math.floor(Date.now() / 1000) }); },
    async deleteProjectImage(id) { return db.images.delete(id);
    },
    async createProject(d, userId) {
      if (db.projects.some((p) => p.ma_du_an === d.ma_du_an)) throw dupError();
      const p = { id: ++db.seqP, ...d, created_by: userId, updated_by: userId, updated_at: now() };
      db.projects.push(p);
      return { id: p.id };
    },
    async setProjectPt(id, d, userId) { const p = db.projects.find((x) => x.id === id); if (!p) return false; Object.assign(p, { pt_gt1: d.pt_gt1, pt_gt2: d.pt_gt2, pt_tc1: d.pt_tc1, pt_tc2: d.pt_tc2, tien_gt1: d.tien_gt1, tien_gt2: d.tien_gt2, tien_tc1: d.tien_tc1, tien_tc2: d.tien_tc2, ct_gt1: d.ct_gt1, ct_gt2: d.ct_gt2, ct_tc1: d.ct_tc1, ct_tc2: d.ct_tc2, cach_gt: d.cach_gt, cach_tc: d.cach_tc, updated_by: userId }); return true; },
    async setProjectBh(id, d, userId) {
      const p = db.projects.find((x) => x.id === id);
      if (!p) return false;
      Object.assign(p, { bh_khac: d.bh_khac, ghi_chu_bh: d.ghi_chu_bh, ns_cp: d.ns_cp, updated_by: userId, updated_at: now() });
      return true;
    },
    async updateProject(id, d, userId) {
      const p = db.projects.find((x) => x.id === id);
      if (!p) return false;
      if (db.projects.some((x) => x.ma_du_an === d.ma_du_an && x.id !== id)) throw dupError();
      Object.assign(p, d, { updated_by: userId, updated_at: now() });
      return true;
    },
    async listThoiDiem(duAnId) {
      return db.thoiDiem.filter((t) => !duAnId || t.du_an_id === duAnId).sort((a, b) => a.du_an_id - b.du_an_id || a.td - b.td)
        .map((t) => ({ ...t, nguoi_cap_nhat: userName(t.updated_by) }));
    },
    async setThoiDiem(duAnId, td, d, userId) {
      db.thoiDiem = db.thoiDiem.filter((t) => !(t.du_an_id === duAnId && t.td === td));
      db.thoiDiem.push({ du_an_id: duAnId, td, ngay: d.ngay, dt: d.dt, cp: d.cp, ghi_chu: d.ghi_chu, updated_by: userId, updated_at: now() });
    },
    async deleteThoiDiem(duAnId, td) {
      const n = db.thoiDiem.length;
      db.thoiDiem = db.thoiDiem.filter((t) => !(t.du_an_id === duAnId && t.td === td));
      return db.thoiDiem.length < n;
    },
    async resetProjectData(id) {
      const tpIds = new Set(db.tp.filter((t) => t.du_an_id === id).map((t) => t.id)), dtIds = new Set(db.revenue.filter((r) => r.du_an_id === id).map((r) => r.id));
      const n = { doanh_thu: dtIds.size, tp_hop_dong: tpIds.size, chi_phi: db.cost.filter((r) => r.du_an_id === id).length, du_tru: db.duTru.filter((r) => r.du_an_id === id).length };
      db.dieuChinh = db.dieuChinh.filter((d) => !(d.loai === 'dt' ? dtIds.has(d.vb_id) : tpIds.has(d.vb_id)));
      db.thoiDiem = db.thoiDiem.filter((t) => t.du_an_id !== id); db.revenue = db.revenue.filter((r) => r.du_an_id !== id); db.tienVe = db.tienVe.filter((r) => r.du_an_id !== id);
      db.cost = db.cost.filter((r) => r.du_an_id !== id); db.duTru = db.duTru.filter((r) => r.du_an_id !== id);
      db.tp = db.tp.filter((t) => !tpIds.has(t.id)); db.tpLines = db.tpLines.filter((l) => !tpIds.has(l.tp_id)); db.tpPays = db.tpPays.filter((p) => !tpIds.has(p.tp_id));
      const p = db.projects.find((x) => x.id === id);
      if (p) { for (const k of ['pt_gt1', 'pt_gt2', 'pt_tc1', 'pt_tc2', 'tien_gt1', 'tien_gt2', 'tien_tc1', 'tien_tc2', 'ct_gt1', 'ct_gt2', 'ct_tc1', 'ct_tc2', 'cach_gt', 'cach_tc']) p[k] = null;
        p.ns_cp = 0; for (const k of [1, 2, 3]) { p[`td${k}_tt`] = ''; for (const f of ['trinh_by', 'trinh_ten', 'trinh_at', 'duyet_ten', 'duyet_at', 'so', 'ly_do']) p[`td${k}_${f}`] = null; } }
      return n;
    },
    async deleteProject(id) {
      const n = db.projects.length;
      db.thoiDiem = db.thoiDiem.filter((t) => t.du_an_id !== id);
      db.projects = db.projects.filter((p) => p.id !== id);
      db.images.delete(id);
      db.revenue = db.revenue.filter((r) => r.du_an_id !== id);
      db.tienVe = db.tienVe.filter((r) => r.du_an_id !== id);
      db.cost = db.cost.filter((r) => r.du_an_id !== id);
      const tpIds = new Set(db.tp.filter((t) => t.du_an_id === id).map((t) => t.id));
      db.tp = db.tp.filter((t) => !tpIds.has(t.id));
      db.tpLines = db.tpLines.filter((l) => !tpIds.has(l.tp_id));
      db.tpPays = db.tpPays.filter((p) => !tpIds.has(p.tp_id));
      return db.projects.length < n;
    },
    async getProject(id) {
      const p = db.projects.find((x) => x.id === id);
      return p ? { id: p.id, ma_du_an: p.ma_du_an, ten_du_an: p.ten_du_an, chu_dau_tu: p.chu_dau_tu, pt_gt1: p.pt_gt1 ?? null, pt_gt2: p.pt_gt2 ?? null, pt_tc1: p.pt_tc1 ?? null, pt_tc2: p.pt_tc2 ?? null, tien_gt1: p.tien_gt1 ?? null, tien_gt2: p.tien_gt2 ?? null, tien_tc1: p.tien_tc1 ?? null, tien_tc2: p.tien_tc2 ?? null, ct_gt1: p.ct_gt1 ?? null, ct_gt2: p.ct_gt2 ?? null, ct_tc1: p.ct_tc1 ?? null, ct_tc2: p.ct_tc2 ?? null, cach_gt: p.cach_gt ?? null, cach_tc: p.cach_tc ?? null,
        td1_tt: p.td1_tt || '', td1_trinh_by: p.td1_trinh_by ?? null, td1_trinh_ten: p.td1_trinh_ten ?? null, td1_trinh_at: p.td1_trinh_at ?? null, td1_duyet_ten: p.td1_duyet_ten ?? null, td1_duyet_at: p.td1_duyet_at ?? null, td1_so: p.td1_so ?? null, td1_ly_do: p.td1_ly_do ?? null, td2_tt: p.td2_tt || '', td2_trinh_by: p.td2_trinh_by ?? null, td2_trinh_ten: p.td2_trinh_ten ?? null, td2_trinh_at: p.td2_trinh_at ?? null, td2_duyet_ten: p.td2_duyet_ten ?? null, td2_duyet_at: p.td2_duyet_at ?? null, td2_so: p.td2_so ?? null, td2_ly_do: p.td2_ly_do ?? null, td3_tt: p.td3_tt || '', td3_trinh_by: p.td3_trinh_by ?? null, td3_trinh_ten: p.td3_trinh_ten ?? null, td3_trinh_at: p.td3_trinh_at ?? null, td3_duyet_ten: p.td3_duyet_ten ?? null, td3_duyet_at: p.td3_duyet_at ?? null, td3_so: p.td3_so ?? null, td3_ly_do: p.td3_ly_do ?? null } : null;
    },

    async listDieuChinh(duAnId, loai) {
      const ok = loai === 'tp'
        ? new Set(db.tpLines.filter((l) => db.tp.find((t) => t.id === l.tp_id && t.du_an_id === duAnId)).map((l) => l.id))
        : new Set(db.revenue.filter((r) => r.du_an_id === duAnId).map((r) => r.id));
      return db.dieuChinh.filter((x) => x.loai === loai && ok.has(x.vb_id)).sort((a, b) => String(a.ngay || '9999').localeCompare(String(b.ngay || '9999')) || a.id - b.id).map((x) => ({ ...x }));
    },
    async getDieuChinh(id) {
      const x = db.dieuChinh.find((y) => y.id === Number(id)); if (!x) return null;
      const du_an_id = x.loai === 'tp' ? db.tp.find((t) => t.id === db.tpLines.find((l) => l.id === x.vb_id)?.tp_id)?.du_an_id : db.revenue.find((r) => r.id === x.vb_id)?.du_an_id;
      return { ...x, du_an_id: du_an_id ?? null };
    },
    async createDieuChinh(d, userId) { const x = { id: ++db.seqDc, loai: d.loai, vb_id: d.vb_id, ngay: d.ngay || null, noi_dung: d.noi_dung || '', so_tien: d.so_tien, vat: d.vat ?? null, created_by: userId }; db.dieuChinh.push(x); return { id: x.id }; },
    async updateDieuChinh(id, d) { const x = db.dieuChinh.find((y) => y.id === Number(id)); if (!x) return false; Object.assign(x, { ngay: d.ngay || null, noi_dung: d.noi_dung || '', so_tien: d.so_tien, vat: d.vat ?? null }); return true; },
    async deleteDieuChinh(id) { const n = db.dieuChinh.length; db.dieuChinh = db.dieuChinh.filter((y) => y.id !== Number(id)); return db.dieuChinh.length < n; },
    async setQuyetToanDt(headId, d) {
      for (const it of d.items) { const r = db.revenue.find((x) => x.id === it.id); if (r) r.gt_qt = it.gt_qt; }
      const h = db.revenue.find((x) => x.id === headId); if (h) { h.qt_dong = Boolean(d.dong); h.ngay_qt = d.ngay_qt || null; }
      return true;
    },
    async listRevenue(duAnId) {
      const key = (r) => [r.loai, r.ngay || '9999-99-99', String(r.id).padStart(10, '0')].join('|');
      return db.revenue.filter((r) => r.du_an_id === duAnId)
        .sort((a, b) => (key(a) < key(b) ? -1 : 1))
        .map((r) => ({
          ...r,
          hd_id: r.hd_id ?? null,
          hd_so_hieu: db.revenue.find((h) => h.id === r.hd_id)?.so_hieu ?? null,
          nguoi_cap_nhat: userName(r.updated_by ?? r.created_by),
        }));
    },
    async getRevenue(id) {
      const r = db.revenue.find((x) => x.id === id);
      return r ? { id: r.id, du_an_id: r.du_an_id, loai: r.loai, so_hieu: r.so_hieu, ma_loai: r.ma_loai, so_ma: r.so_ma } : null;
    },
    async deleteContractCascade(hd) {
      const so = String(hd.so_ma).toLowerCase();
      db.tp.forEach((t) => { if (t.hd_cdt_id === hd.id) t.hd_cdt_id = null; });
      db.tienVe = db.tienVe.filter((r) => r.hd_id !== hd.id);
      db.revenue = db.revenue.filter((r) => !(r.loai === 'qt' && r.hd_id === hd.id) && r.id !== hd.id &&
        !(r.du_an_id === hd.du_an_id && r.loai === 'hd' && r.ma_loai !== 'HĐ' && String(r.so_ma).toLowerCase() === so));
    },
    async countRevenueRefs(hdId) {
      return { qt: db.revenue.filter((r) => r.hd_id === hdId).length, tv: db.tienVe.filter((r) => r.hd_id === hdId).length };
    },
    async createRevenue(duAnId, d, userId) {
      const r = { id: ++db.seqR, du_an_id: duAnId, ...d, created_by: userId, updated_by: userId, updated_at: now() };
      db.revenue.push(r);
      return { id: r.id };
    },
    async updateRevenue(id, d, userId) {
      const r = db.revenue.find((x) => x.id === id);
      if (!r) return false;
      Object.assign(r, d, { updated_by: userId, updated_at: now() });
      return true;
    },
    async deleteRevenue(id) {
      db.tp.forEach((t) => { if (t.hd_cdt_id === id) t.hd_cdt_id = null; });
      const n = db.revenue.length;
      db.revenue = db.revenue.filter((r) => r.id !== id);
      return db.revenue.length < n;
    },

    async listTienVe(duAnId) {
      return db.tienVe.filter((r) => r.du_an_id === duAnId)
        .map((r) => ({
          ...r,
          hd_id: r.hd_id ?? null,
          hd_so_hieu: db.revenue.find((h) => h.id === r.hd_id)?.so_hieu ?? null,
          nguoi_cap_nhat: userName(r.updated_by ?? r.created_by),
        }));
    },
    async getTienVe(id) {
      const r = db.tienVe.find((x) => x.id === id);
      return r ? { id: r.id, du_an_id: r.du_an_id } : null;
    },
    _tvConflict(duAnId, d, exceptId = 0) {
      return db.tienVe.some((r) => r.du_an_id === duAnId && r.id !== exceptId && r.loai === d.loai && (r.hd_id ?? 0) === (d.hd_id ?? 0) &&
        ((d.loai === 'dot' && r.dot === d.dot) || d.loai === 'quyet_toan'));
    },
    async createTienVe(duAnId, d, userId) {
      if (this._tvConflict(duAnId, d)) throw dupError();
      const r = { id: ++db.seqT, du_an_id: duAnId, ...d, created_by: userId, updated_by: userId };
      db.tienVe.push(r);
      return { id: r.id };
    },
    async updateTienVe(id, d, userId) {
      const r = db.tienVe.find((x) => x.id === id);
      if (!r) return false;
      if (this._tvConflict(r.du_an_id, d, id)) throw dupError();
      Object.assign(r, d, { updated_by: userId });
      return true;
    },
    async deleteTienVe(id) {
      const n = db.tienVe.length;
      db.tienVe = db.tienVe.filter((r) => r.id !== id);
      return db.tienVe.length < n;
    },

    async listDuTru(duAnId) {
      return db.duTru.filter((x) => x.du_an_id === duAnId && db.projects.some((p) => p.id === duAnId))
        .sort((a, b) => a.nhom.localeCompare(b.nhom) || String(a.ngay || '').localeCompare(String(b.ngay || '')) || a.id - b.id)
        .map((x) => ({ ...x, nguoi_cap_nhat: userName(x.updated_by ?? x.created_by) }));
    },
    async getDuTru(id) { const x = db.duTru.find((y) => y.id === Number(id)); return x ? { ...x } : null; },
    async createDuTru(duAnId, d, userId) { const x = { id: ++db.seqDtr, du_an_id: duAnId, nhom: d.nhom, loai: d.loai, ngay: d.ngay || null, noi_dung: d.noi_dung || '', so_tien: d.so_tien, vat: d.vat || 0, hd_cdt_id: d.hd_cdt_id || null, goi_ref: d.goi_ref || null, gt_chot: null, dtcp: Boolean(d.dtcp), ct_nhap: d.ct_nhap || null, nhom_con: d.nhom_con || null, td_ps: d.td_ps || null, la_cp: d.la_cp || null, created_by: userId, updated_by: userId }; db.duTru.push(x); return { id: x.id }; },
    async updateDuTru(id, d, userId) { const x = db.duTru.find((y) => y.id === Number(id)); if (!x) return false; Object.assign(x, { ngay: d.ngay || null, noi_dung: d.noi_dung || '', so_tien: d.so_tien, vat: d.vat || 0, updated_by: userId }); return true; },
    async setDuTruChot(id, v) { const x = db.duTru.find((y) => y.id === Number(id)); if (!x) return false; x.gt_chot = v; return true; },
    async setDuTruCt(id, ct) { const x = db.duTru.find((y) => y.id === Number(id)); if (x) x.ct_nhap = ct || null; },
    async setProjectTd(id, k, d) { const p = db.projects.find((x) => x.id === id); if (!p) return false; k = [1, 2, 3].includes(Number(k)) ? Number(k) : 1; const F = (x) => `td${k}_${x}`;
      const gio = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).replace(',', '');
      p[F('tt')] = d.tt; if (d.trinh_by != null) { p[F('trinh_by')] = d.trinh_by; p[F('trinh_ten')] = d.trinh_ten; p[F('trinh_at')] = gio; }
      p[F('duyet_ten')] = d.duyet_ten ?? null; p[F('duyet_at')] = d.duyet_ten ? gio : null; if (d.so != null) p[F('so')] = d.so; p[F('ly_do')] = d.ly_do ?? null; return true; },
    async setProjectTd1(id, d) { return this.setProjectTd(id, 1, d); },
    async deleteDuTru(id) { for (const t of db.tp) if (t.goi_id === Number(id)) t.goi_id = null; for (const c of db.cost) if (c.goi_id === Number(id)) c.goi_id = null; const n = db.duTru.length; db.duTru = db.duTru.filter((y) => y.id !== Number(id) && !(y.loai === 'dc' && y.goi_ref === Number(id))); return db.duTru.length < n; },
    async setTpGoi(id, d) { const t = db.tp.find((x) => x.id === id); if (!t) return; if (d.goi_id !== undefined) t.goi_id = d.goi_id; if (d.phat_sinh !== undefined) t.phat_sinh = Boolean(d.phat_sinh); },
    async setDuTruCdt(id, hd) { const x = db.duTru.find((y) => y.id === Number(id)); if (!x) return false; x.hd_cdt_id = hd || null; return true; },
    async setDuTruTT(id, tt) { const x = db.duTru.find((y) => y.id === Number(id)); if (!x) return false; x.tinh_trang = tt; return true; },
    async listCost(duAnId) {
      return db.cost.filter((r) => r.du_an_id === duAnId).map((r) => ({ ...r, nguoi_cap_nhat: userName(r.updated_by ?? r.created_by) }));
    },
    async createCost(duAnId, d, userId) {
      const r = { id: ++db.seqC, du_an_id: duAnId, ...d, created_by: userId, updated_by: userId };
      db.cost.push(r);
      return { id: r.id };
    },
    async updateCost(id, d, userId) {
      const r = db.cost.find((x) => x.id === id);
      if (!r) return false;
      const { td_ps: _bo, tp_ref: _bo2, ...dd } = d; // sửa dòng: giữ nguyên "phát sinh tại TĐ" và HĐ nhập từ
      Object.assign(r, dd, { updated_by: userId });
      return true;
    },
    async getCostRef(id) { const r = db.cost.find((x) => x.id === Number(id)); return r ? { id: r.id, du_an_id: r.du_an_id, goi_id: r.goi_id ?? null, td_ps: r.td_ps ?? null } : null; },
    async deleteCost(id) {
      const n = db.cost.length;
      db.cost = db.cost.filter((r) => r.id !== id);
      return db.cost.length < n;
    },

    async listTp(duAnId) {
      const contracts = db.tp.filter((t) => t.du_an_id === duAnId)
        .map((t) => ({ ...t, nguoi_cap_nhat: userName(t.updated_by ?? t.created_by) }));
      const ids = new Set(contracts.map((t) => t.id));
      return { contracts, lines: db.tpLines.filter((l) => ids.has(l.tp_id)).map((l) => ({ ...l })), pays: db.tpPays.filter((p) => ids.has(p.tp_id)).map((p) => ({ ...p })) };
    },
    async getTp(id) {
      const t = db.tp.find((x) => x.id === id);
      return t ? { id: t.id, du_an_id: t.du_an_id, so_ma: t.so_ma, hd_cdt_id: t.hd_cdt_id ?? null, hang_muc: t.hang_muc || '' } : null;
    },
    _tpDup(duAnId, soMa, exceptId = 0) {
      return db.tp.some((t) => t.du_an_id === duAnId && t.id !== exceptId && t.so_ma.toLowerCase() === soMa.toLowerCase());
    },
    async createTp(duAnId, d, hd, userId) {
      if (this._tpDup(duAnId, d.so_ma)) throw dupError();
      const t = { id: ++db.seqTp, du_an_id: duAnId, hd_cdt_id: null, ...d, nhom: d.nhom || 'thau_phu', created_by: userId, updated_by: userId };
      db.tp.push(t);
      db.tpLines.push({ id: ++db.seqTp, tp_id: t.id, ma_loai: 'HĐ', ngay: hd.ngay, gia_tri: hd.gia_tri, vat: hd.vat, gia_tri_qt: hd.gia_tri_qt, ghi_chu: '', td: hd.td ?? null, gt_td1: hd.gt_td1 ?? null, gt_td2: hd.gt_td2 ?? null, gt_td3: hd.gt_td3 ?? null, td_ps: hd.td_ps ?? null });
      return { id: t.id };
    },
    async setTpHdCdt(id, hdId) { const t = db.tp.find((x) => x.id === id); if (t) t.hd_cdt_id = hdId; },
    async updateTp(id, d, userId) {
      const t = db.tp.find((x) => x.id === id);
      if (!t) return false;
      if (this._tpDup(t.du_an_id, d.so_ma, id)) throw dupError();
      Object.assign(t, d, { nhom: d.nhom || t.nhom || 'thau_phu', updated_by: userId });
      return true;
    },
    async listTpGoiY() {
      return db.tp.filter((t) => t.doi_tac).slice().reverse().map((t) => ({ doi_tac: t.doi_tac, hang_muc: t.hang_muc || '', nhom: t.nhom || 'thau_phu', so_ma: t.so_ma,
        ma_du_an: db.projects.find((p) => p.id === t.du_an_id)?.ma_du_an || '' }));
    },
    async deleteTp(id) {
      const n = db.tp.length;
      db.tp = db.tp.filter((t) => t.id !== id);
      db.tpLines = db.tpLines.filter((l) => l.tp_id !== id);
      db.tpPays = db.tpPays.filter((p) => p.tp_id !== id);
      return db.tp.length < n;
    },
    async tpLocked(tpId) { return db.tpPays.some((p) => p.tp_id === tpId && p.loai === 'quyet_toan'); },
    async getTpLine(id) {
      const l = db.tpLines.find((x) => x.id === id);
      return l ? { id: l.id, tp_id: l.tp_id, ma_loai: l.ma_loai, gia_tri_qt: l.gia_tri_qt ?? null } : null;
    },
    async setTpLineQt(id, v) { const l = db.tpLines.find((x) => x.id === Number(id)); if (!l) return false; l.gia_tri_qt = v; return true; },
    async createTpLine(tpId, d) {
      if (db.tpLines.some((l) => l.tp_id === tpId && l.ma_loai === d.ma_loai)) throw dupError();
      const l = { id: ++db.seqTp, tp_id: tpId, ...d };
      db.tpLines.push(l);
      return { id: l.id };
    },
    async updateTpLine(id, d) {
      const l = db.tpLines.find((x) => x.id === id);
      if (!l) return false;
      if (db.tpLines.some((x) => x.tp_id === l.tp_id && x.id !== id && x.ma_loai === d.ma_loai)) throw dupError();
      const { td_ps: _bo, la_cp: _bo2, ...dd } = d; // sửa dòng: giữ nguyên "phát sinh tại TĐ" và loại "chi phí khác"
      Object.assign(l, dd);
      return true;
    },
    async deleteTpLine(id) {
      const n = db.tpLines.length;
      db.tpLines = db.tpLines.filter((l) => l.id !== id);
      return db.tpLines.length < n;
    },
    async getTpPay(id) {
      const p = db.tpPays.find((x) => x.id === id);
      return p ? { id: p.id, tp_id: p.tp_id, loai: p.loai, so_tien: p.so_tien } : null;
    },
    _payDup(tpId, d, exceptId = 0) {
      return db.tpPays.some((p) => p.tp_id === tpId && p.id !== exceptId && p.loai === d.loai && (d.loai === 'dot' || d.loai === 'quyet_toan') && p.dot === d.dot);
    },
    async createTpPay(tpId, d) {
      if (this._payDup(tpId, d)) throw dupError();
      const p = { id: ++db.seqTp, tp_id: tpId, ...d };
      db.tpPays.push(p);
      return { id: p.id };
    },
    async updateTpPay(id, d) {
      const p = db.tpPays.find((x) => x.id === id);
      if (!p) return false;
      if (this._payDup(p.tp_id, d, id)) throw dupError();
      Object.assign(p, d);
      return true;
    },
    async deleteTpPay(id) {
      const n = db.tpPays.length;
      db.tpPays = db.tpPays.filter((p) => p.id !== id);
      return db.tpPays.length < n;
    },
  };
}

const DB_URL = (process.env.DATABASE_URL || '').trim();
if (!DB_URL && process.env.RAILWAY_ENVIRONMENT) {
  console.warn('CẢNH BÁO: DATABASE_URL đang rỗng -> dùng bộ nhớ tạm, dữ liệu và tài khoản sẽ mất khi khởi động lại. ' +
    'Hãy thêm service PostgreSQL và đặt DATABASE_URL=${{Postgres.DATABASE_URL}}');
}

function describeUrl(url) {
  if (!url) return 'không có (DATABASE_URL rỗng)';
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.username ? u.username + ':***@' : ''}${u.host}${u.pathname}`;
  } catch {
    return 'sai định dạng (không phải dạng postgresql://...)';
  }
}

const store = DB_URL ? pgStore(DB_URL) : memoryStore();
// Đợt A: mọi nơi đọc HĐ / PL (doanh thu, HĐ đầu vào) nhận giá trị hiện hành = TĐ2 (giá trị ký + các đợt điều chỉnh);
//  giá trị ký giữ ở gia_tri_ky (TĐ1), danh sách đợt ở dot. Ô nhập / sửa dòng dùng gia_tri_ky.
function apDieuChinh(rows, dc) {
  const m = new Map();
  for (const x of dc) { if (!m.has(x.vb_id)) m.set(x.vb_id, []); m.get(x.vb_id).push(x); }
  return rows.map((r) => {
    const ds = m.get(r.id) || [];
    const tong = ds.reduce((a, x) => a + (Number(x.so_tien) || 0), 0);
    return { ...r, gia_tri_ky: Number(r.gia_tri) || 0, gia_tri: (Number(r.gia_tri) || 0) + tong, dc_tong: tong, dot: ds };
  });
}
{
  const lr = store.listRevenue.bind(store), lt = store.listTp.bind(store);
  store.listRevenue = async (duAnId) => {
    const rows = await lr(duAnId);
    return rows.length ? apDieuChinh(rows.map((r) => (r.loai === 'hd' ? r : { ...r })), await store.listDieuChinh(duAnId, 'dt')).map((r) => (r.loai === 'hd' ? r : { ...r, gia_tri: r.gia_tri_ky, dot: [], dc_tong: 0 })) : rows;
  };
  store.listTp = async (duAnId) => {
    const r = await lt(duAnId);
    if (r.lines.length) r.lines = apDieuChinh(r.lines, await store.listDieuChinh(duAnId, 'tp'));
    return r;
  };
}
store.target = describeUrl(DB_URL);
store.IDLE_SEC = IDLE_SEC;
module.exports = store;
