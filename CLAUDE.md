# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Quy ước làm việc của dự án – Hệ thống BKS (Quản lý hiệu quả dự án)

Người dùng là quản lý dự án xây dựng / tài chính / Ban Kiểm soát, **không biết lập trình**.

> **Claude mới tiếp nhận:** đọc `docs/BAN-GIAO-CLAUDE-19112026.md` trước (tình trạng hệ thống, GitHub, Railway, quy tắc nghiệp vụ, việc đang chờ).

## Giao tiếp
- **Tiết kiệm token:** không đọc / chụp / quét thừa, báo ngắn; chỉ kiểm tra đủ phần bị ảnh hưởng.
- Luôn trả lời **tiếng Việt**, ngắn gọn, thẳng vấn đề, **không dùng thuật ngữ IT** khi báo cáo.
- Cuối mỗi yêu cầu báo **3 ý**: *Đã làm gì* / *Đã kiểm tra gì* / *Việc cần tôi quyết*.
- Không nhắc lại việc đổi mật khẩu tài khoản thử (người dùng đã yêu cầu).
- Không tự lấy ảnh từ Internet.

## Hai vai (người dùng ghi ở đầu tin nhắn)
- **`Dev:`** → sửa mã theo quy trình dưới. Chi tiết: `.claude/agents/dev.md`.
- **`Revi:`** → chỉ rà soát, không sửa tệp, không lưu GitHub. Chi tiết: `.claude/agents/revi.md`.

## Nhánh
- Chỉ làm trên **`staging`**. Chỉ khi người dùng nói **"chuyển qua chính"** mới đưa lên **`main`**.
- Nhánh `backup-qltc-V3.06.11.2026` = mã hệ thống cũ "Quản lý tài chính" (V3.06.11.2026). KHÔNG xóa.

## Quy trình mỗi yêu cầu (vai dev)
1. Làm thay đổi.
2. Tăng phiên bản: `node scripts/bump-version.js` (dạng `Vlần.dd.mm.yy`, giờ Việt Nam, lưu `version.json`).
3. Chạy thử: `npm start` (không có DATABASE_URL = bộ nhớ tạm), Quản trị → Cài đặt → Tạo dữ liệu mẫu,
   rồi đối chiếu số liệu: `node scripts/tester.js <url> <tài khoản> <mật khẩu>` (~4.500 kiểm tra, phải 0 LỖI).
   Thay đổi về gói / HĐ đầu vào / khóa: chạy thêm `node scripts/kiem-tra-goi.js <url localhost> <tài khoản> <mật khẩu>` (phải 0 LỖI).
   Chụp màn hình máy tính (1366px) + điện thoại (iPhone 13) các trang bị ảnh hưởng, kiểm tra không tràn ngang.
4. Lưu lên GitHub nhánh `staging` (Railway tự cập nhật).
5. Cập nhật `docs/TOM-TAT-PHIEN.md`.
   **Chốt ngày:** lần lưu cuối mỗi ngày (hoặc đầu phiên nếu ngày trước chưa chốt) đẩy thêm nhánh chốt
   `git push -f origin HEAD:refs/heads/chot-dd.mm.yy` (nhãn tag bị chặn trong môi trường này → dùng nhánh) và cập nhật 1 dòng ở `docs/PHIEN-BAN-LUU.md`.
   KHÔNG xóa nhánh `chot-*`.
6. Báo 3 ý.

## Điểm khôi phục & quay lại (người dùng có thể làm sai, cần quay về phiên trước)
- **Đầu mỗi phiên, TRƯỚC lần sửa đầu tiên:** đẩy điểm khôi phục `git push origin HEAD:refs/heads/phien-dd.mm.yy-HHhMM`
  (giờ VN, trỏ vào bản đang chạy) + thêm 1 dòng ở `docs/PHIEN-BAN-LUU.md`. Phiên chỉ hỏi/rà soát, không sửa thì không cần.
- Mỗi lần lưu đều có mã phiên bản (`Vlần.dd.mm.yy`) ở đầu dòng mô tả → quay về được từng lần sửa, không chỉ từng phiên.
- Người dùng nhắn **"quay về bản <tên điểm / mã phiên bản>"** → làm:
  1. Đẩy điểm khôi phục của bản hiện tại (`phien-...`) để có thể quay ngược lại nếu đổi ý.
  2. Đưa mã về đúng bản cũ bằng 1 lần lưu MỚI (`git checkout <bản> -- . && git commit`) – không xóa lịch sử, không `reset --hard`/`push -f` lên `staging`.
  3. Tăng phiên bản, lưu `staging` (Railway tự chạy lại), báo 3 ý.
- **Lưu ý báo người dùng:** quay về chỉ đổi MÃ (giao diện, công thức); **dữ liệu đã nhập không quay lại** (kho dữ liệu chỉ thêm, bản cũ vẫn đọc được).
  Nếu cần bỏ dữ liệu nhập sai → sửa / xóa trên web, hoặc báo để Claude hỗ trợ riêng.
- KHÔNG xóa nhánh `phien-*`, `chot-*`, `backup-*`, `quanlytaichinh06112026` (bản lưu của sếp), `quanlytaichinh19112026` (bản lưu V01.19.11.26 để quay lại), `qltc-tu061126`, `qltc-tu061126-rv1`, `nentoi1`, `luu-toan-bo-*` (điểm lưu toàn bộ mã theo yêu cầu) (bản lưu).

## Lỗi
- **Lỗi lớn** (dữ liệu, công thức tiền, phân quyền, cấu trúc kho dữ liệu): **dừng lại, báo người dùng trước**.
- **Lỗi nhỏ**: tự sửa và báo lại.

## An toàn dữ liệu
- Không lưu mật khẩu / khóa bí mật vào tệp.
- **Kho dữ liệu Railway dùng chung với hệ thống cũ.** BKS chỉ dùng ngăn (schema) `bks` – biến `DB_SCHEMA`, mặc định `bks`
  (`lib/db.js`). Dữ liệu cũ nằm ở ngăn `public` (users, sessions, settings, projects, revenues, costs, daily_entries) – KHÔNG đụng, KHÔNG xóa.
- Thay đổi cấu trúc chỉ THÊM (`CREATE ... IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`), không DROP / đổi tên cột đang dùng.
- Ghi qua API cần header `X-Requested-With: fetch` + `Origin`; giới hạn 120 lệnh ghi/phút (quá thì bị chặn IP 10 phút) → ghi chậm.

## Kỹ thuật (tóm tắt) – chi tiết xem `README.md`, `docs/ban-giao/HUONG-DAN-BUILD.md`
- Node.js ≥ 18 + Express 4 + PostgreSQL (`pg`) + ExcelJS. Giao diện HTML/JS thuần (`views/`, `public/`).
- `server.js` (API) · `lib/db.js` (lưu trữ) · `lib/dashboard.js`, `lib/report.js` (công thức báo cáo) · `lib/demo.js` (dữ liệu mẫu DEMO-xx)
  · `lib/security.js` (CSP, giới hạn tần suất) · `lib/audit.js` (nhật ký).
- Bản thử: đặt biến `APP_ENV=staging` trên Railway để hiện nhãn thử nghiệm.
- **Ngôn ngữ (Việt Nam / English):** `public/i18n.js` (dịch chữ trên trang khi chọn English) + từ điển `public/i18n-en.js`
  (`exact`: nguyên câu; `patterns`: câu có số liệu, `{}` = chỗ số). **Thêm chữ giao diện mới → thêm câu dịch vào `i18n-en.js`**
  theo thuật ngữ: Chủ đầu tư = Employer, Thầu phụ = Subcontractor, HĐ đầu vào = Procurement contract, Phụ lục = Addendum,
  Tạm ứng = Advance, Nghiệm thu = Certified, Quyết toán = Final account, Tiền về = Collections, TĐ1/2/3 = M1/M2/M3.
  **Thu = Tiền về = Collections, Chi = Expenditure (tiền chi ra)**, Thực thu / Thực chi = Actual collections / Actual expenditure,
  Còn lại thực = Net actual cash. KHÔNG dùng In / Out, Cash in / Cash out, Receipts.
  Dữ liệu người dùng nhập không dịch. Chưa dịch: Trợ lý, trang Hướng dẫn, nhật ký hoạt động, file Excel/PowerPoint xuất ra, dữ liệu mẫu.

## Chạy thử & kiểm thử (chi tiết)
- Không có lint / build riêng. Kiểm tra cú pháp nhanh: `node --check public/app.js` (và tệp vừa sửa).
- Máy chủ: `PORT=3002 node server.js` (không có `DATABASE_URL` = bộ nhớ tạm, mất khi tắt). Có PostgreSQL thì đặt `DATABASE_URL` (ngăn `bks`).
- Khi khởi động, `lib/bao-ve-ma.js` thu gọn + làm rối toàn bộ JS/CSS trong `public/` (~15 giây) → **sửa giao diện phải khởi động lại máy chủ** mới thấy; chờ log "kết nối CSDL" trước khi chạy thử.
- Dữ liệu mẫu: `BKS_PASS=... node scripts/kiem-tra-them/seed.js` (tạo tài khoản admin + 12 dự án DEMO-01…12 trên cổng 3002).
- Đối chiếu tổng: `node scripts/tester.js http://127.0.0.1:3002 admin <mk>` (~4.518 điểm, phải 0 LỖI) · gói / HĐ / khoá: `node scripts/kiem-tra-goi.js …` (246).
- Chạy 1 bài riêng: `BKS_PASS=<mk> BKS_PC=<passcode 8 số> node scripts/kiem-tra-them/<tên>.js [url]` (Playwright; in `KẾT QUẢ: n ĐẠT, m LỖI`).
  Tên bài nói lên phạm vi: `luong`, `du-tru-chung`, `chi-tiet-khoan`, `mot-bang`, `chi-theo-khoan`, `cp-khac`, `cpk-thanh-toan`, `goi-td2`, `hd-hang-muc`,
  `td23`, `tdk`, `duyet`, `phan-viec` (phần việc của gói, tự tăng gói, Thông báo), `pv-noi-hd` (phần việc ↔ HĐ đầu vào, gộp trong hộp HĐ ›), `pv-giam` (gói tự giảm theo phần việc), `hd-2the` (hộp HĐ đầu vào 2 thẻ Giá trị / Thanh toán), `pv-con-lai` (còn lại chưa giao: điều chỉnh, VAT HĐ, mua lẻ), `khoa-du-an`, `mo-khoa-1-lan`, `sau-viec`, `chan-xem-ma`, `doi-chieu-cp` (máy chủ = thẻ tổng = Báo cáo mục IV), `do-toan-bo` (dò mọi trang / hộp, máy tính + điện thoại).
- Tài liệu PDF "Hướng dẫn nhập liệu Doanh thu – Chi phí" (ảnh chụp đánh số chú thích): `BKS_PASS=... node scripts/tao-huong-dan-pdf.js` (máy chủ thử đã seed) → `public/tai-lieu/HUONG-DAN-NHAP-LIEU.pdf` (tải ở trang Hướng dẫn, cần đăng nhập). Đổi giao diện nhập liệu thì chạy lại để cập nhật ảnh.
- Giới hạn 120 lệnh ghi/phút → **khởi động lại máy chủ + seed lại giữa các bài**; không chạy song song nhiều bài trên cùng 1 máy chủ.
- `node_modules` có thể chưa cài trong phiên: cài (`npm i`) hoặc trỏ tạm; **không** đưa `node_modules` lên GitHub.

## Kiến trúc – những điểm phải nắm
- **3 thời điểm TĐ1 / TĐ2 / TĐ3** là trục của mọi số liệu. Cột `td_ps` (khoản / dòng HĐ / lần chi) = phát sinh từ TĐ nào (TĐ trước = 0).
  Lần chi tính từ TĐ ghi chi, không sớm hơn TĐ của khoản; phần đã chi trừ vào dự trù khoản cũng theo TĐ.
- **Công thức chi phí có 2 bản phải luôn khớp nhau** (sửa 1 bên phải sửa bên kia, kiểm bằng `doi-chieu-cp`):
  máy chủ `lib/report.js` (`duTruNhom`, `goiLeOf`, `projectReport0`) ↔ giao diện `public/app.js` (`dtrRem`, `leGoi`, `ptKhoan`, `dtcpCon`, `dtrTd`, thẻ tổng `costKpiTd`).
- Bảng `du_tru`: `loai` ky (gói / khoản) · dc (điều chỉnh; `goi_ref` = gói) · qt (quyết toán cả nhóm). Cờ: `dtcp` (dòng nhập ở bảng DT-CP = dự trù chung), `la_cp` (CP khác),
  `nhom_con` (hạng mục: Vật tư chính / phụ, Lương / Thưởng…), `gt_chot` (số chốt TĐ3), `tinh_trang` 'dong' (gói đóng). Tiền đã chi = `chi_phi.goi_id` gắn khoản.
- Quy tắc chính: gói mở TĐ2/TĐ3 = MAX(gói ± đ/c, HĐ + mua lẻ); dự trù chung chỉ giữ phần chưa chia cho khoản chi tiết cùng hạng mục;
  gián tiếp / tài chính TĐ3 = số chốt → đã có chi thì thực chi → chưa chi = TĐ2.
- **Khoá** (middleware trong `server.js`, theo thứ tự): quyết toán HĐ / văn bản → TĐ đã trình / duyệt (trả 423 kèm `mo_td`) → khoá số dự án (423 kèm `mo_khoa_da`)
  → hàng chờ duyệt (`DUYET_TRUOC`) → nhật ký. `public/common.js` `api()` bắt 423 và hỏi Passcode mở rồi làm tiếp. Mở khoá dự án lưu ở cài đặt `mo_khoa_du_an`.
- Giao diện là HTML/JS thuần, 1 trang (`views/index.html` + `public/*.js`). `dlgShell` dùng lại hộp theo id (xử lý bấm theo lần mở hiện tại).
  Ghi chú hướng dẫn không hiện sẵn: dùng `hintI(...)` hoặc class `to-hint` (tự chuyển vào nút ⓘ cạnh tiêu đề).
- Bản đồ mã chi tiết (sơ đồ, 107 đường API, mục lục hàm): `docs/SO-DO-CAU-TRUC-CODE.md` (tạo lại mục lục: `node scripts/tao-muc-luc.js`).
