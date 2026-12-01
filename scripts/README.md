# scripts/ – công cụ kiểm thử và vận hành

Không có bộ kiểm thử tự động chạy theo `npm test`. Mọi kiểm tra là script độc lập, chạy tay trên **máy thử** (bộ nhớ tạm, không DATABASE_URL).
TUYỆT ĐỐI không chạy các bài có GHI dữ liệu trên máy chủ thật (Railway).

## Cách chạy chuẩn

```bash
npm i                                     # lần đầu (Playwright cần để chạy các bài giao diện: npm i playwright)
PORT=3006 node server.js                  # máy chủ thử, chờ log "kết nối CSDL" (~15 giây vì bước thu gọn mã)
BKS_URL=http://127.0.0.1:3006 BKS_PASS='<mk>' node scripts/kiem-tra-them/seed.js   # tạo tài khoản admin + 12 dự án DEMO-01…12
node scripts/tester.js http://127.0.0.1:3006 admin '<mk>'                          # ~4.518 điểm, phải 0 LỖI
node scripts/kiem-tra-goi.js http://127.0.0.1:3006 admin '<mk>'                    # 246 điểm, phải 0 LỖI
BKS_URL=http://127.0.0.1:3006 BKS_PASS='<mk>' BKS_PC=<passcode 8 số> node scripts/kiem-tra-them/<tên>.js
```

- Địa chỉ máy chủ: biến `BKS_URL` (mặc định `http://127.0.0.1:3002`); nhiều bài còn nhận địa chỉ làm đối số 1.
- Giới hạn 120 lệnh ghi / phút / IP: **khởi động lại máy chủ + seed lại giữa các bài**, không chạy song song nhiều bài trên 1 máy chủ.
- Mỗi bài in `ĐẠT` / `LỖI` từng ý và dòng tổng; 0 LỖI là đạt.

## Script gốc

| Tệp | Việc làm |
|---|---|
| `bump-version.js` | Tăng mã phiên bản `Vlần.dd.mm.yy` (giờ VN) vào `version.json` – chạy mỗi lần lưu |
| `tao-muc-luc.js` | Tạo lại mục lục hàm cho `docs/SO-DO-CAU-TRUC-CODE.md` |
| `tester.js` | Tự tính lại độc lập số liệu từ API và đối chiếu Dashboard / Doanh thu / Chi phí / Báo cáo (chỉ đọc; chạy được với `--demo`) |
| `kiem-tra-goi.js` | Gói chi phí, HĐ đầu vào, khoá thanh toán, trình duyệt TĐ1 (tạo 1 dự án thử – GHI dữ liệu) |

## scripts/kiem-tra-them/ – bài theo từng chức năng

Cột "Kiểu": API = chỉ gọi API (không cần Playwright) · UI = Playwright (cần `npm i playwright`). "Cần" = dữ liệu / biến môi trường.

**Dựng dữ liệu**

| Tệp | Kiểu | Việc làm |
|---|---|---|
| `seed.js` | API | Tạo tài khoản `admin` + dữ liệu mẫu DEMO-01…12 (cần `BKS_PASS`) |

**Công thức và đối chiếu (nên chạy sau mỗi thay đổi về tiền)**

| Tệp | Kiểu | Việc làm |
|---|---|---|
| `doi-chieu-cp.js` | UI | Chi phí theo TĐ ở 3 nơi tính (máy chủ = thẻ tổng = Báo cáo mục IV), mọi dự án mẫu |
| `dcA.js` | API | Đợt A: mỗi HĐ / PL có 3 TĐ độc lập, điều chỉnh, quyết toán (tạo dự án DA-A cho `sweep.js`, `goall.js`) |
| `dcvat.js` | API | VAT riêng của đợt điều chỉnh |
| `cpk.js`, `cpps.js` | API | Chi phí khác (không gắn HĐ), phát sinh theo TĐ |
| `tdps.js` | API | HĐ đầu vào phát sinh tại TĐ1 / TĐ2 / TĐ3 |
| `tdk.js` | API | Nhập theo tab TĐ; TĐ3 có số = khoá văn bản; đủ hết = đóng (tạo dự án DA-TD cho `uiTD.js`) |
| `luong.js` | UI | Lương phát sinh liên tục theo tháng |
| `du-tru-chung.js` | UI | Dự trù chung chỉ giữ phần còn lại sau khoản chi tiết |
| `cp-khac.js` | UI | CP khác của nhóm theo quy tắc phát sinh |
| `chi-theo-khoan.js` | UI | Tiền chi gắn khoản tính theo TĐ của khoản |
| `lamtron.js` | UI | Xuất số tiền thật (mục II–IV) ra JSON để so trước / sau khi sửa công thức (tham số 1 = tệp xuất) |

**Giao diện hộp / bảng**

| Tệp | Kiểu | Việc làm |
|---|---|---|
| `chi-tiet-khoan.js` | UI | Nút "Chi tiết ›" dòng con gián tiếp: khoản theo 3 TĐ |
| `mot-bang.js` | UI | Hộp "Chi tiết ›" 1 bảng: khoản + các lần chi, "+ Chi", "Xoá" |
| `nhom-ps.js` | UI | Hộp chi tiết nhóm HĐ đầu vào: "+ HĐ", "+ CP khác" phát sinh TĐ2 / TĐ3 |
| `cpk-thanh-toan.js` | UI | CP khác: thanh toán ngay trong hộp HĐ › |
| `goi-td2.js` | UI | Hộp HĐ › tab TĐ2: dòng gói còn mở, nút "± Gói" |
| `hd-hang-muc.js` | UI | Nút "HĐ ›" ở dòng con (Vật tư chính / phụ) |
| `hd-2the.js` | UI | Hộp HĐ đầu vào tách 2 thẻ: ① Giá trị ② Thanh toán |
| `uiTD.js`, `uiDcForm.js` | UI | Thao tác 3 tab TĐ, form điều chỉnh TĐ2 (cần dữ liệu `tdk.js` / ghi ảnh chụp ở đối số 1) |
| `uiScreens.js` | UI | Nhiều cỡ màn hình: phóng to, tràn ngang, cỡ chữ (chụp ảnh ở đối số 1) |
| `goall.js` | UI | Gõ từng phím vào mọi ô tiền (cần dự án DA-A từ `dcA.js`) |
| `sweep.js` | UI | Quét 5 trang x 5 đơn vị tiền: lộ mã, NaN / undefined, đổi đơn vị (cần DA-A) |
| `do-toan-bo.js` | UI | Dò mọi trang / hộp, máy tính + điện thoại (cần dữ liệu mẫu) |

**Khoá, duyệt, quyền**

| Tệp | Kiểu | Việc làm |
|---|---|---|
| `duyet.js` | API | Quy trình duyệt: chờ duyệt không tính tổng, duyệt mới ghi, tự huỷ (cần `BKS_PC`) |
| `khoa-du-an.js` | API | Khoá số dự án (còn lại = 0), chặn ghi, mở khoá bằng Passcode |
| `mo-khoa-1-lan.js` | API | Mở khoá dự án 1 lần = mở mọi khoá số |
| `td23.js` | UI | Trình / duyệt / khoá TĐ2, TĐ3 + bảng DT-CP |
| `sau-viec.js` | UI | 6 việc rà soát: ghi chi khi TĐ đã duyệt thì khoá, cảnh báo chưa chọn khoản… |
| `chan-xem-ma.js` | UI | Chặn xem mã / công cụ lập trình với mọi vai trừ Quản trị |

**Phần việc (gói) và Thông báo**

| Tệp | Kiểu | Việc làm |
|---|---|---|
| `phan-viec.js` | API | Phần việc của gói, tự tăng gói, Thông báo |
| `pv-noi-hd.js` | UI | Phần việc ↔ HĐ đầu vào (gộp trong hộp HĐ ›) |
| `pv-giam.js` | API | Gói tự giảm theo phần việc |
| `pv-con-lai.js` | UI | "Còn lại chưa giao" của gói: HĐ điều chỉnh TĐ2, VAT theo HĐ, trừ mua lẻ |

## Quy ước khi thêm bài mới

- Đặt trong `scripts/kiem-tra-them/`, tên tiếng Việt không dấu, dòng đầu ghi mã phiên bản + mục đích.
- Dùng `BKS_URL` hoặc đối số 1 cho địa chỉ máy chủ; mật khẩu lấy từ `BKS_PASS`, passcode từ `BKS_PC` (không ghi cứng vào tệp).
- In `ĐẠT` / `LỖI` và dòng tổng `KẾT QUẢ: n ĐẠT, m LỖI`; thêm 1 dòng vào bảng trên.
