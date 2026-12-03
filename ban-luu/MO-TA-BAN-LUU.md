# Mô tả bản lưu V01.03.12.26 (03/12/2026)

Điểm lưu: nhánh `luu-toan-bo-03.12.26-09h19` · mã lần lưu `570b58e` · trùng bản web đang chạy.

## 1. Hệ thống làm gì

Quản lý hiệu quả tài chính dự án xây dựng theo **3 thời điểm**:
- **TĐ1 – Ký HĐ:** dự trù ban đầu.
- **TĐ2 – Điều chỉnh:** sau các đợt điều chỉnh.
- **TĐ3 – Quyết toán:** số chốt / thực chi.

Gồm: Dự án · Doanh thu (HĐ chủ đầu tư, phụ lục, nghiệm thu, quyết toán, tiền về) · Chi phí (bảng DT-CP, gói, HĐ đầu vào, phần việc, CP khác, gián tiếp, tài chính) · Báo cáo & Dashboard · Duyệt · Thông báo · Nhật ký · Xuất Excel / PowerPoint / PDF.

## 2. Thay đổi chính từ 01/12 đến bản này

| Phiên bản | Nội dung |
|---|---|
| V01–V03.01.12 | Thông báo thành nút chuông (giữa VND và sáng/tối) |
| V04–V05.01.12 | Reset số Doanh thu – Chi phí dự án DA-05 (có sao lưu trước) |
| V06–V07.01.12 | Phần việc của gói nối 2 chiều với HĐ đầu vào; gộp khu "Gói & Thầu phụ" vào Chi phí › HĐ › |
| V08–V11.01.12 | Gói tự tăng / tự giảm theo phần việc; gói đã đóng: phần việc chưa ký không tính |
| V12.01.12 | Nút "＋ Chi tiền" → "＋ Thêm chi phí" |
| V13–V17.01.12 | Hộp HĐ đầu vào và CP khác tách 2 thẻ GIÁ TRỊ / THANH TOÁN |
| V18–V20.01.12 | Sửa gợi ý phần việc; TĐ1 hiện phần việc đã ký; "Còn lại chưa giao" đúng theo HĐ tại TĐ (điều chỉnh, VAT HĐ), trừ mua lẻ (theo rà soát số liệu) |
| V21.01.12 | Dọn mã + tài liệu bàn giao (PR #1) |
| V22–V24.01.12 | "+ Tạo HĐ mới" từ phần việc; nút "Thao tác ▾" gộp nút; màu theo TĐ (navy / cà phê / teal) |
| V01.03.12 | Số tổng giữa vòng tròn Cơ cấu chi phí không tràn |

## 3. Quy tắc số liệu chính

- Gói mở ở TĐ2/TĐ3 = MAX(gói ± điều chỉnh, HĐ + mua lẻ). Gói đóng = HĐ đã ký + mua lẻ.
- Dự trù chung chỉ giữ phần chưa chia cho khoản chi tiết cùng hạng mục.
- Gián tiếp / tài chính TĐ3 lấy theo thứ tự ưu tiên:
  1. Số chốt, nếu đã có.
  2. Nếu chưa có số chốt nhưng đã chi: lấy thực chi.
  3. Nếu chưa chi: lấy số TĐ2.
- Lần chi tính từ TĐ ghi chi, không sớm hơn TĐ của khoản.
- Phần việc: chưa ký = giá trị phần việc × VAT gói; đã ký = giá trị HĐ sau VAT tại TĐ đang xem.
  - **Còn lại chưa giao** = giá trị gói − phần việc − mua lẻ đã chi.
- Công thức chi phí có 2 bản (máy chủ `lib/report.js` ↔ giao diện `public/app.js`), luôn kiểm khớp bằng bài `doi-chieu-cp`.

## 4. Kết quả kiểm thử tại bản này

| Bài | Kết quả |
|---|---|
| Đối chiếu tổng (`tester.js`) | 4.518 ĐẠT, 0 LỖI |
| Gói / HĐ / khoá (`kiem-tra-goi.js`) | 246 ĐẠT, 0 LỖI |
| Máy chủ ↔ giao diện (`doi-chieu-cp`) | 73 KHỚP, 0 LỆCH |
| Phần việc ↔ HĐ (`pv-noi-hd`) | 30 ĐẠT |
| Gói tự giảm (`pv-giam`) | 12 ĐẠT |
| Còn lại chưa giao (`pv-con-lai`) | 7 ĐẠT |
| Phần việc / Thông báo (`phan-viec`) | 37 ĐẠT |
| Hộp HĐ 2 thẻ (`hd-2the`) | 13 ĐẠT |
| Dò mọi trang (`do-toan-bo`, máy tính + iPhone) | 0 lỗi trang, không tràn |

## 5. Việc còn chờ quyết

1. Gộp nút "Thao tác ▾" cho bảng Doanh thu / tiền về.
2. Nút "Xem gói" ở Thông báo → mở hộp HĐ › của dự án, rồi xoá hẳn trang "Gói & Thầu phụ" cũ.
3. Ô số tổng trang Chi phí có đổi sang màu theo TĐ không.
4. Ô giữa vòng tròn có luôn hiện gọn Tỷ / Triệu không.
5. Kiểm Dashboard ↔ Báo cáo với HĐ CĐT quyết toán kiểu mới (chưa dựng ca thử).

Tài liệu bàn giao đầy đủ cho lập trình viên: `docs/BAN-GIAO-CODE.md` (trong zip).
