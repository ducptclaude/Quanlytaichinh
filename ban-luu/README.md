# Gói bản lưu mã nguồn – Hệ thống BKS (Quản trị tài chính dự án)

**Phiên bản:** V01.03.12.26 · **Ngày lưu:** 03/12/2026 · **Điểm lưu trên GitHub:** nhánh `luu-toan-bo-03.12.26-09h19` (mã lần lưu `570b58e`)
**Kho mã:** `ducptclaude/Quanlytaichinh` · **Web đang chạy:** https://quanlytaichinh.up.railway.app

## 1. Trong gói có gì

| Tệp | Nội dung |
|---|---|
| `quanlytaichinh-V01.03.12.26.zip` | Toàn bộ mã nguồn tại điểm lưu (122 tệp, ~2 MB). **Không** gồm thư viện cài thêm (`node_modules`), mật khẩu, khoá bí mật hay dữ liệu thật. |
| `README.md` | Tệp này – cách dùng gói. |
| `MO-TA-BAN-LUU.md` | Mô tả bản lưu: tính năng chính, quy tắc số liệu, kết quả kiểm thử, việc còn chờ. |

Trong tệp zip:

```
quanlytaichinh-V01.03.12.26/
├── server.js            Máy chủ (đường API, khoá, phân quyền, hàng chờ duyệt)
├── lib/                 Lưu trữ (db.js), công thức báo cáo (report.js, dashboard.js), phần việc (phan-viec.js)…
├── public/              Giao diện: app.js (nhập liệu), report.js (báo cáo), phan-viec.js, style.css, i18n…
├── views/               Trang HTML (index.html, login…)
├── scripts/             Bài kiểm thử tự động + scripts/README.md (danh sách từng bài)
├── docs/                Tài liệu: BAN-GIAO-CODE.md (bàn giao mã), SO-DO-CAU-TRUC-CODE.md, TOM-TAT-PHIEN.md, PHIEN-BAN-LUU.md
├── CLAUDE.md            Quy ước làm việc của dự án
├── package.json         Danh sách thư viện cần cài
└── .env.example         Mẫu biến môi trường (không chứa giá trị thật)
```

## 2. Chạy thử trên máy (dành cho người kỹ thuật)

Cần Node.js ≥ 18.

```bash
unzip quanlytaichinh-V01.03.12.26.zip
cd quanlytaichinh-V01.03.12.26
npm install
PORT=3002 npm start
```

- Không đặt `DATABASE_URL` → chạy bằng bộ nhớ tạm (mất dữ liệu khi tắt). Có PostgreSQL thì đặt `DATABASE_URL`; hệ thống chỉ dùng ngăn `bks`.
- Mở http://localhost:3002, tạo tài khoản Quản trị lần đầu, rồi Quản trị › Cài đặt › **Tạo dữ liệu mẫu** (12 dự án DEMO).
- Kiểm thử: xem `scripts/README.md` (vd `node scripts/tester.js http://127.0.0.1:3002 admin <mật khẩu>` – phải 0 LỖI).

## 3. Quay lại đúng bản này

- Trên GitHub: nhắn Claude **"quay về bản luu-toan-bo-03.12.26-09h19"** – Claude đưa mã về bản này bằng 1 lần lưu mới (không xoá lịch sử).
- Quay về chỉ đổi **mã** (giao diện, công thức); **dữ liệu đã nhập trên web không đổi**.

## 4. Lưu ý an toàn

- Gói **không** chứa mật khẩu, Passcode, khoá kết nối kho dữ liệu. Các giá trị này nằm ở cài đặt Railway.
- Kho dữ liệu Railway dùng chung với hệ thống cũ: hệ thống này chỉ dùng ngăn `bks`, không đụng ngăn `public`.
