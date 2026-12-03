# Tóm tắt phiên làm việc

> Mục mới nhất ở trên cùng. Phần "PROJECT PROFIT" bên dưới là tóm tắt gốc đi kèm gói bàn giao (repo cũ `TuLee116/...`), giữ để tham khảo.

## V02.03.12.26 – Cập nhật trang Hướng dẫn + tài liệu PDF "Hướng dẫn nhập liệu Doanh thu – Chi phí"
- Trang Hướng dẫn (mục 3 Chi phí): theo giao diện mới – "Thao tác ▾" (+ Phần việc / + Hợp đồng / ± Gói / Đóng gói), hộp HĐ 2 thẻ GIÁ TRỊ HĐ / PL · THANH TOÁN, CP khác 2 thẻ, phần việc (còn lại chưa giao = gói − phần việc − mua lẻ, tự tăng / tự giảm, + Tạo HĐ mới, giá trị theo HĐ tại TĐ), gói đóng; "Đọc màu": màu TĐ1/2/3, nhãn phần việc, chuông 🔔.
- PDF 16 trang (`public/tai-lieu/HUONG-DAN-NHAP-LIEU.pdf`, nút tải ở đầu trang Hướng dẫn, cần đăng nhập): quy tắc chung · Doanh thu 6 ảnh (chọn dự án/TĐ, HĐ/PL TĐ1, điều chỉnh TĐ2, quyết toán TĐ3, HT/QT, tiền về) · Chi phí 9 ảnh (trang Chi phí, Bảng DT-CP, Thêm chi phí, hộp HĐ › gói–phần việc, Sửa phần việc, HĐ đầu vào 2 thẻ, CP khác, Lương – khoản & + Chi) · công thức cần nhớ + ví dụ. Mỗi ảnh có số tròn đỏ + khung đỏ, chú thích bên dưới; dữ liệu mẫu.
- Tạo lại tự động: `scripts/tao-huong-dan-pdf.js`.

## V01.03.12.26 – Vòng tròn "Cơ cấu chi phí": số tổng ở giữa không còn tràn
- Đơn vị "Đồng" làm số tổng dài hơn lỗ tròn → chữ tự thu nhỏ theo độ dài (10–18px) cho vừa. Đã thử số 17 ký tự (1.354.509.431.000) vừa trên máy tính + iPhone.

## V24.01.12.26 – Màu riêng từng TĐ ở trang nhập (giống bảng 3 TĐ của Báo cáo)
- TĐ1 xanh navy · TĐ2 cà phê · TĐ3 xanh teal: nút chọn TĐ (Chi phí, Doanh thu), nhãn "Bảng DT-CP TĐk", viền trên + chữ tiêu đề bảng DT-CP, tiêu đề hộp HĐ ›/HĐ đầu vào theo TĐ đang nhập (body[data-tdk]).

## V23.01.12.26 – Hộp HĐ ›: các nút mỗi dòng gộp vào 1 nút "Thao tác ▾"
- Dòng có từ 2 nút (gói: + Phần việc / + Hợp đồng / ± Gói / Đóng gói; phần việc: + Hợp đồng / Sửa / Lịch sử / Xoá) → 1 nút "Thao tác ▾" mở danh sách thả xuống (đặt theo nút, không bị khung bảng cắt; Esc / bấm ra ngoài / cuộn thì đóng). Dòng 1 nút (Chi tiết, Lịch sử gói, ± Nhóm) giữ nguyên. Trong danh sách ghi đầy đủ "Hợp đồng" thay "HĐ".
- Kiểm tra: pv-noi-hd 30 · goi-td2 7 · luong 17 · cp-khac 13 · cpk-thanh-toan 8 · nhom-ps 13.

## V22.01.12.26 – Hộp "Sửa phần việc": chọn "Đã ký HĐ" có nút "+ Tạo HĐ mới"
- Trước: "Đã ký HĐ" chỉ nối được HĐ đã có, không có chỗ nhập HĐ mới. Nay (TĐ2, chưa chọn HĐ có sẵn): nút "+ Tạo HĐ mới cho phần việc này" → mở form HĐ đầy đủ (số HĐ, ngày ký, giá trị, VAT), phần việc chọn sẵn, mang theo đối tác / giá trị đang gõ; lưu xong phần việc tự nối HĐ. TĐ1: ghi chú "HĐ ký cho gói nhập ở TĐ2". pv-noi-hd 28 ĐẠT.

## V21.01.12.26 – Chuẩn bị bàn giao mã (nhánh ban-giao-01.12.26)
- Dọn: xoá public/motion.js (không trang nào nạp), thư viện SheetJS trong public/vendor (không tham chiếu), 3 hằng không dùng (LOP, TP_TAG, NHOM_NGAN). Gom ban-giao/ vào docs/ban-giao/.
- Thêm docs/BAN-GIAO-CODE.md (kiến trúc, nghiệp vụ, nợ kỹ thuật) và scripts/README.md (liệt kê từng bài kiểm thử); các bài kiểm thử nhận địa chỉ máy chủ qua BKS_URL.
- Không đổi hành vi. Kiểm thử: tester 4.518 / 0 lỗi, kiem-tra-goi 246 / 0, pv-noi-hd 26, phan-viec 37, pv-giam 12, doi-chieu-cp 73 khớp, do-toan-bo 0 lỗi trang.

## V20.01.12.26 – Sửa theo rà soát số liệu (revi) – người dùng duyệt "ok cả 3"
- **"Còn lại chưa giao"** (hộp HĐ ›): (1) phần việc đã ký HĐ = giá trị HĐ sau VAT tại đúng TĐ đang xem (TĐ1 ký · TĐ2 sau điều chỉnh · TĐ3 quyết toán); (2) VAT theo từng dòng HĐ, không theo VAT gói; (3) trừ mua lẻ đã gắn gói + hiện dòng "Mua lẻ đã chi". Máy chủ: giá trị phần việc theo HĐ dùng TĐ2 (sau điều chỉnh) khi TĐ1 đã trình/duyệt; giá trị ký bỏ dòng phát sinh TĐ3.
- Lỗi nhỏ: nhớ số gói gốc chỉ khi tự tăng đã ghi / đang chờ duyệt; yêu cầu chưa duyệt / đã huỷ thì không báo nhầm "đã sửa tay". "Tháng hiện tại" của tình trạng dự án lấy theo giờ Việt Nam (khớp phần còn lại).
- Kiểm tra: bài mới `pv-con-lai` 7 ĐẠT · pv-noi-hd 26 · pv-giam 12 · phan-viec 37 · doi-chieu-cp 73 khớp · tester 4.518.
- Còn chờ: dựng ca thử Dashboard ↔ Báo cáo với HĐ CĐT quyết toán kiểu mới (revi mục 5).

## V19.01.12.26 – TĐ1 (và gói thu gọn): phần việc đã ký HĐ vẫn hiện để cộng khớp
- Hộp HĐ ›: phần việc "Đã ký HĐ" mà HĐ không hiện ngay dưới gói (TĐ1, hoặc gói đang thu gọn) nay hiện dòng riêng: nhãn xanh "✓ Đã ký HĐ" + số HĐ (bấm mở HĐ), giá trị theo HĐ → gói = đã ký + dự kiến + còn lại chưa giao. Gói mở ở TĐ2/TĐ3 vẫn hiện bằng nhãn trên dòng HĐ (không lặp). pv-noi-hd 26 ĐẠT.

## V18.01.12.26 – Sửa lỗi gợi ý khi chọn Phần việc trong form "Thêm HĐ cho gói"
- Lỗi: tự điền giá trị nhưng ô "Giá trị (sau VAT)" không tính lại (giữ số cũ); đổi phần việc thì nhà thầu / hạng mục vẫn giữ của phần việc trước.
- Sửa: đổi phần việc -> thay các ô do phần việc trước tự điền (ô người dùng tự gõ thì giữ), phần việc không có đối tác thì để trống; tính lại giá trị sau VAT. pv-noi-hd 25 ĐẠT.

## V17.01.12.26 – Thẻ đang chọn nổi bật + hộp CP khác cũng tách 2 thẻ
- Thẻ đang chọn: nền xanh đậm chuyển xanh ngọc, chữ trắng, có bóng. Bộ chuyển thẻ dùng chung cho mọi hộp (THE_HOP theo id hộp).
- Hộp CP khác (chi phí trực tiếp): 2 thẻ GIÁ TRỊ (giá trị phát sinh, điều chỉnh TĐ2, chốt TĐ3) · THANH TOÁN (bảng + ô ghi thanh toán). Mở mới = thẻ Giá trị; lưu xong giữ thẻ đang xem.
- Kiểm tra: cpk-thanh-toan 8 · cp-khac 13 · hd-2the 13.

## V16.01.12.26 – Chữ thẻ hộp HĐ đầu vào đậm hơn (font-weight 800)

## V15.01.12.26 – Thẻ hộp HĐ đầu vào: thanh chia đôi đầy khung, chữ hoa semi-bold, bỏ số
- Theo người dùng: giữ kiểu thanh chia đôi đầy khung (như V13), bỏ ① ② và bỏ dòng số gợi ý; chữ HOA, đậm vừa: "GIÁ TRỊ HĐ / PL" · "THANH TOÁN". hd-2the 13 ĐẠT.

## V14.01.12.26 – Thẻ hộp HĐ đầu vào kiểu hiện đại
- Bỏ số ① ②; thẻ kiểu gạch chân: tên thẻ đậm + dòng phụ nhỏ (HĐ + n PL · tổng; n lần · còn lại), thẻ đang chọn có vạch màu dưới; bỏ tiêu đề lặp trong thẻ. hd-2the 13 ĐẠT.

## V13.01.12.26 – Hộp chi tiết HĐ đầu vào tách 2 thẻ: ① Giá trị HĐ / PL · ② Thanh toán
- Dưới 4 ô tổng có thanh 2 thẻ: ① Giá trị HĐ / PL (bảng HĐ/PL, + Thêm PL, các đợt điều chỉnh TĐ2) · ② Thanh toán (bảng thanh toán, + Tạm ứng / Đợt / Quyết toán). Mở hộp mặc định thẻ ①; bấm ô "Giá trị thanh toán / còn lại" sang thẻ ②, ô "Tổng giá trị HĐ / HT-QT" về thẻ ①. Chuyển thẻ không mất số đang nhập dở. Nút "Xóa hợp đồng" để riêng dưới cùng.
- Kiểm tra: bài mới `hd-2the` 13 ĐẠT (máy tính + iPhone, không tràn).

## V12.01.12.26 – Nút "＋ Chi tiền" đổi thành "＋ Thêm chi phí"
- Nút ở bảng DT-CP (TĐ1, TĐ2) và tiêu đề hộp: "Thêm chi phí" / "Sửa chi phí" (hộp gồm gói dự trù TĐ1, HĐ đầu vào, mua lẻ / khoản đã chi – "Chi tiền" không đúng nghĩa). Hướng dẫn + câu dịch cập nhật.

## V11.01.12.26 – Gói đã đóng: phần việc chưa ký không tính (hiển thị) + bỏ thông báo thừa
- Hộp HĐ › (TĐ2/TĐ3): gói đã đóng -> phần việc chưa ký hiện mờ, nhãn "Không ký (gói đóng)", giá trị gạch ngang, không cộng; dòng còn lại thay bằng "Gói đã đóng: chỉ tính HĐ đã ký + mua lẻ…" (hết báo "vượt" sai). Mở lại gói -> hiện như cũ, phần việc giữ nguyên.
- Máy chủ: gói đã đóng không cảnh báo vượt / không tự tăng giảm. Công thức tiền không đổi (gói đóng vốn = HĐ + mua lẻ).
- Sửa lỗi V09: thông báo "Gói giữ…" hiện cả khi lưu phần việc bình thường -> nay chỉ hiện khi gói có phần đã tự tăng mà không giảm được.
- Kiểm tra: pv-noi-hd 23 · pv-giam 12 · phan-viec 37 · kiem-tra-goi 246.

## V10.01.12.26 – Lịch sử phần việc khi ký HĐ ghi rõ trước → sau
- Tạo HĐ từ phần việc: lịch sử "Chốt / ký HĐ" ghi trạng thái Dự kiến → Đã ký HĐ · đối tác cũ → mới (VD TĐ1 dự kiến IPC, TĐ2 ký với TEST) · giá trị cũ → mới · số HĐ. Kiểm tra: pv-giam 12 ĐẠT.

## V09.01.12.26 – Gói không tự giảm được thì báo lý do
- Lưu / xoá phần việc mà tổng < gói nhưng gói không giảm: hiện thông báo lý do (gói đóng · TĐ2 khoá · dự án khoá số · số gói TĐ1 nhập tay / tự tăng trước V08 · gói đã sửa tay · phần chênh là ± Gói tay). Người dùng báo DA-05 gói Kết cấu (tự tăng) chưa giảm – cần lý do để xử lý.

## V08.01.12.26 – Phần việc ↔ gói đồng bộ: hiển thị đúng cột + gói tự GIẢM (người dùng duyệt A + B)
- **A. Hiển thị** (hộp HĐ ›): dòng phần việc ghi giá trị ở cả cột TĐ trước và TĐ đang xem (phần việc = 1 số chung TĐ1→TĐ3); cột ± ghi "="; "% gói" đặt cạnh tên (TĐ2/3), TĐ1 vẫn ở cột tỷ trọng.
- **B. Gói tự giảm:** tổng phần việc giảm (sửa / xoá) → chỉ bớt phần gói đã **tự tăng**, không thấp hơn số gói gốc; ± Gói / sửa gói tay giữ nguyên.
  TĐ1 đang lập: gói TĐ1 về MAX(số gốc trước tự tăng, tổng phần việc) – bảng mới `pv_tu_tang` (goi_id, goc, gan); gói đã sửa tay sau lần tự tăng thì không tự giảm.
  TĐ1 đã trình / duyệt: bớt / xoá các đợt điều chỉnh TĐ2 "Tự tăng gói…" (mới nhất trước). Người nhập không có quyền duyệt → hồ sơ chờ duyệt; hồ sơ tự tăng còn chờ của gói bị huỷ khi phần việc giảm. Lịch sử gói ghi "Giảm gói".
- Kiểm tra: bài mới `pv-giam` 11 ĐẠT · pv-noi-hd 21 · phan-viec 37 · kiem-tra-goi 246.

## V07.01.12.26 – Gộp khu "Gói & Thầu phụ" vào Chi phí › HĐ › (bỏ mục menu riêng)
- Bỏ mục "Gói & Thầu phụ" ở menu Nhập liệu và thanh chuyển nhanh. Phần việc làm ngay trong hộp **HĐ ›** của dòng nhóm: dòng gói có **+ Phần việc**; dòng phần việc có + HĐ (TĐ2), Sửa, Lịch sử, Xoá; dòng "Còn lại chưa giao" có Lịch sử gói; nhãn phần việc trên HĐ bấm để sửa. Lưu xong hộp vẽ lại tại chỗ.
- Bỏ công tắc bật / tắt theo dự án (máy chủ không chặn "chưa bật" nữa). Hướng dẫn thêm quy tắc "Gói → Phần việc → HĐ".
- Kiểm tra: pv-noi-hd 21 ĐẠT (thêm / sửa / lịch sử trong hộp, menu không còn mục riêng) · phan-viec 37 ĐẠT.

## V06.01.12.26 – Nối 2 chiều khu Gói & Thầu phụ ↔ Chi phí › HĐ đầu vào (người dùng duyệt A + B + C)
- **A.** Bảng HĐ đầu vào (hộp nhóm): dưới mỗi gói hiện phần việc chưa ký HĐ (tên, trạng thái, đối tác, giá trị sau VAT theo VAT gói, % gói) + dòng "Còn lại chưa giao" (âm = "Phần việc vượt gói"). HĐ đã nối phần việc mang nhãn tên phần việc.
- **B.** Nút **+ HĐ** ở dòng phần việc, hoặc ô mới **Phần việc** trong form tạo HĐ gắn gói (TĐ2): tự điền đối tác, giá trị, hạng mục. Lưu xong phần việc tự **Đã ký HĐ**, nối HĐ, ghi lịch sử "Chốt / ký HĐ" (`pv_id` gửi kèm POST thau-phu; chặn phần việc đã nối HĐ khác / không thuộc gói; QS chờ duyệt thì nối khi duyệt).
- **C.** Phần việc đã ký + nối HĐ: giá trị = HĐ + PL (máy chủ tự lấy, sửa tay không đổi; ô giá trị khoá, ghi "theo HĐ"); kiểm vượt gói dùng giá trị này.
- Không đổi công thức tổng chi phí. Kiểm tra: bài mới `pv-noi-hd` 17 ĐẠT · tester 4.518 · kiem-tra-goi 246 · phan-viec 37 · doi-chieu-cp 73 khớp · hd-hang-muc 5.

## V05.01.12.26 – Reset đúng dự án DA-05 (mã trên web là "DA-05", không phải DEMO-05)
- Lệnh reset 1 lần đổi sang mã `DA-05` (dấu `reset_da05_01122026`), vẫn sao lưu toàn bộ trước khi xoá ("Trước khi reset số DA-05"). Cùng phạm vi xoá như V04.
- Lưu ý: V04 tìm "DEMO-05" – nếu web có dự án DEMO-05 thì nó đã bị reset (có bản sao lưu "Trước khi reset số DEMO-05").

## V04.01.12.26 – Reset số Doanh thu – Chi phí dự án mẫu DEMO-05 (giữ dự án)
- Người dùng yêu cầu reset DEMO-05 để nhập lại. Lệnh chạy **1 lần** khi máy chủ khởi động (dấu `reset_demo05_01122026` trong cài đặt), **sao lưu toàn bộ trước khi xoá** (Cài đặt › Sao lưu: "Trước khi reset số DEMO-05").
- Xoá: HĐ CĐT / phụ lục / nghiệm thu / tiền về, dự trù, HĐ đầu vào (+ phụ lục, thanh toán), lần chi, điều chỉnh, phần việc, thông báo, hồ sơ chờ duyệt, ngày TĐ; trạng thái TĐ1–3 về "đang lập"; % / tiền gián tiếp – tài chính, DT-CP dự kiến về trống. Giữ mã, tên, CĐT, địa điểm, ảnh.
- Kiểm tra trên PostgreSQL thử: DEMO-05 về 0, DEMO-04 / 06 nguyên vẹn, khởi động lại không chạy lần 2, trang Doanh thu / Chi phí / Báo cáo DEMO-05 không lỗi.

## V03.01.12.26 – Thông báo thành nút chuông (V02 + chuyển chuông vào giữa nút VND và nút sáng / tối)
- Bỏ mục "Thông báo" trên thanh menu; thay bằng **nút chuông** giữa nút VND và nút sáng / tối (góc phải trên), số chưa đọc hiện ở góc chuông. Vẫn chỉ Quản trị, Lãnh đạo, BKS thấy.
- Kiểm tra: bấm chuông mở đúng trang Thông báo, nút sáng lên; máy tính + iPhone không tràn, 0 lỗi trang.

## V01.01.12.26 – Khu "Gói & Thầu phụ" (phần việc) + trang "Thông báo" (đợt 1, người dùng duyệt mẫu ①–⑥, chọn phương án B)
- Menu mới Nhập liệu › **Gói & Thầu phụ** (tệp riêng `public/phan-viec.js`, `lib/phan-viec.js`; bảng riêng `phan_viec`, `phan_viec_ls`, `pv_bat`, `thong_bao`, `thong_bao_doc` – chỉ thêm).
  Chọn nhóm Thầu phụ / Vật tư / Máy móc / Nhân công (đối tác: Thầu phụ / Nhà cung cấp / Đơn vị cho thuê / Tổ đội). Mỗi gói chia **phần việc**: Chưa có · Dự kiến · Đã ký HĐ (nối HĐ đầu vào cùng nhóm).
- **Công tắc theo dự án** (mặc định tắt; dự án chưa bật nhập như cũ). Phần việc KHÔNG đổi tổng chi phí; xoá = ẩn, giữ lịch sử; lịch sử từng phần việc / cả gói.
- **Tổng phần việc vượt gói → tự tăng gói** qua đường ghi sẵn có: TĐ1 đang lập = sửa số gói TĐ1; TĐ1 đã trình/duyệt = thêm đợt điều chỉnh TĐ2 gắn gói.
  QS → hồ sơ **chờ duyệt** (sửa tiếp thì hồ sơ cũ tự huỷ, giữ số mới nhất); Quản trị → ghi ngay. Gói đóng / TĐ2 khoá / dự án khoá số → không tăng, chỉ cảnh báo.
- Tab **Thông báo** (Quản trị, Lãnh đạo, BKS; số trên tab): cảnh báo vượt gói (đã đọc theo từng người) + **chi phí đang chờ duyệt** (BKS xem, không duyệt).
- Kiểm tra: bài mới `scripts/kiem-tra-them/phan-viec.js` 37 ĐẠT · tester 4.638 ĐẠT · kiem-tra-goi 246 ĐẠT · máy tính + iPhone không tràn (điện thoại: bảng thành thẻ).
- Đợt 2 (chưa làm): Thay thầu phụ (chưa ký / đã ký – thanh lý), Tách phần việc, đối chiếu TĐ1 ↔ TĐ2 theo phần việc.

## V01.30.11.26 – Chặn xem mã / công cụ lập trình / sao chép cho mọi vai trừ Quản trị
- public/bao-ve.js: chongSaoChep bật cho mọi tài khoản trừ Quản trị (trước: chỉ Chỉ xem / khách). Chặn chuột phải, bôi đen, sao chép / cắt, kéo, Ctrl+S / U, F12, Ctrl+Shift+I / J / C / K; console im lặng. Ô nhập vẫn gõ / dán / sao chép. Ctrl+P (in) chỉ chặn vai Chỉ xem / khách.
- Dò công cụ lập trình: đổi từ đoán độ hẹp cửa sổ (dễ che nhầm khi mở thanh bên Edge) sang điểm dừng (debugger) – mở công cụ thì trang dừng + che nội dung.
- Sửa kèm (V07): hộp HĐ › lọc theo hạng mục – "Điều chỉnh cả nhóm" theo đúng hạng mục ghi trên dòng (trước dồn về Vật tư chính). Bài luong bấm đúng nút Vật tư phụ.
- Kiểm tra: chan-xem-ma 5 (mới: Quản trị không chặn, QS bị chặn, ô nhập sao chép được, in được), luong 17, hd-hang-muc 5, mot-bang 8, sau-viec 13, cpk-thanh-toan 6, tester 4518 – 0 lỗi; dò giao diện 0 lỗi, không tràn.

## V07.28.11.26 – Nút "HĐ ›" ở từng dòng con (Vật tư chính / phụ), mở thẳng phần của hạng mục
- Bảng DT-CP: dòng cha "Vật tư" bỏ nút; dòng Vật tư chính / Vật tư phụ có "HĐ ›" (như "Chi tiết ›" ở dòng lương).
- Hộp HĐ › lọc theo hạng mục (tpnCon khi vẽ hộp): chỉ gói / HĐ của hạng mục; dòng con đầu (Vật tư chính) gồm cả HĐ không gắn gói và điều chỉnh cả nhóm; tiêu đề ghi tên hạng mục.
- Kiểm tra: hd-hang-muc 5 (mới), goi-td2 7, sau-viec 13, cpk-thanh-toan 6 – 0 lỗi; dò giao diện 0 lỗi, không tràn.

## V06.28.11.26 – Nút "＋ Ghi khoản đã chi" đổi tên "＋ Chi tiền", bỏ ở TĐ3
- TĐ3 không còn nút (quyết toán, chốt số làm trong HĐ › / Chi tiết ›); TĐ1, TĐ2: "＋ Chi tiền" (tiêu đề hộp "Chi tiền" / "Sửa khoản chi tiền"); Hướng dẫn + i18n cập nhật; bài dò giao diện bỏ qua nút khi không có.
- Kiểm tra: sau-viec 13, mot-bang 8 – 0 lỗi; dò giao diện 0 lỗi, không tràn.

## V05.28.11.26 – Bỏ ghi chú hiện sẵn: hướng dẫn vào nút ⓘ (người dùng duyệt theo ảnh)
- Trang Chi phí: bỏ dòng hướng dẫn dưới thanh TĐ, ghi chú dưới bảng DT-CP, chữ bên phải dòng HĐ đầu vào, ghi chú hộp HĐ › và hộp Chi tiết → nút ⓘ (cạnh Bảng DT-CP, dòng HĐ đầu vào, tiêu đề Thành tiền, hộp HĐ ›, tiêu đề hộp Chi tiết); gợi ý gõ số vào nút Lưu bảng.
- Các trang khác: ghi chú hướng dẫn gắn class "to-hint" → tự ẩn, nội dung vào ⓘ cạnh tiêu đề gần nhất (hintHoa, chỉ xử lý khi đang hiện): Báo cáo (mũi tên), Duyệt (2), Dự án, Tài khoản (3), Cài đặt (Passcode, dữ liệu mẫu, sao lưu), Tài khoản của tôi (2), Doanh thu (giá trị hoàn thành), hộp Ghi khoản đã chi (2; sửa chữ lỗi thời "bảng 1. Hợp đồng đầu vào"), hộp HĐ đầu vào. Giữ dòng trạng thái / thông tin.
- ⓘ: máy tính rê chuột, điện thoại bấm hiện khung nhỏ.
- Kiểm tra: td23 25, mot-bang 8, sau-viec 13, goi-td2 7, cpk-thanh-toan 6, duyet 28, tester 4518 – 0 lỗi; dò giao diện 0 lỗi, không tràn.

## V04.28.11.26 – Thêm chi vào TĐ đã trình / duyệt: tự chuyển sang TĐ kế tiếp còn mở
- Người dùng chọn "tự chuyển": THÊM lần chi mà TĐ của nó đã trình / duyệt → máy chủ tự ghi td_ps = TĐ kế tiếp còn mở (TĐ sau vẫn kiểm khoá; hết TĐ mở thì vẫn hỏi Passcode). Sửa / xoá lần chi cũ vẫn khoá như V03.
- Hộp Chi tiết: lần chi ghi rõ "tính từ TĐk".
- Kiểm tra: sau-viec 13 (cập nhật mục 1), tdk 31, duyet 28, mo-khoa-1-lan 9+6, chi-theo-khoan 11, tester 4518 – 0 lỗi.

## V03.28.11.26 – Bảng DT-CP gọn, 3 TĐ cùng khung; 6 việc theo rà soát
- Bảng DT-CP: cột "Nguồn" thu thành "Lịch sử" (chỉ nút Lịch sử ›); phần tự động đưa vào rê chuột trên số; 1 dòng ghi chú nguồn dưới bảng. Bỏ ô trống ẩn ở TĐ2/TĐ3 (cột nhập chỉ TĐ1) → mọi dòng đúng số cột; khung cột cố định: Nội dung 34% cùng độ rộng ở 3 TĐ, số căn phải, không xuống dòng. Điện thoại: ẩn cột TĐ trước + Lịch sử (trước đây ẩn tiêu đề nhưng còn ô → lệch cột).
- (1) Ghi / sửa / xoá tiền đã chi: TĐ của lần chi (không sớm hơn TĐ khoản) hoặc TĐ sau đã trình / duyệt → khoá 423 + hỏi Passcode mở TĐ (server.js; db.getCostRef thêm td_ps).
- (2) Form ghi chi: gián tiếp / tài chính đã có khoản mà không chọn "Thuộc gói / khoản" → cảnh báo vàng (số cộng thêm).
- (3) Bỏ form thêm khoản trùng dưới bảng DT-CP (TĐ1) và lựa chọn "Khoản mới" (TĐ2/TĐ3) → thêm khoản chỉ ở hộp Chi tiết ›.
- (4) Xoá khoản: hộp 3 nút "Xoá khoản + n lần chi / Xoá khoản, giữ lần chi / Không xoá" (hộp Chi tiết, hộp khoản, hộp CP khác).
- (5) Nút "Sửa" lần chi / lần thanh toán (nội dung, ngày, số tiền) ở hộp Chi tiết, hộp khoản, hộp CP khác.
- (6) Hộp HĐ ›: dòng nhóm / TỔNG cộng cả đã trả, còn lại của CP khác.
- Kiểm tra: sau-viec 13 (mới), luong 17 (chuyển sang hộp Chi tiết), mot-bang 8, tester 4518, kiem-tra-goi 246, tdk 31, duyet 28, td23 25, doi-chieu-cp 73, chi-theo-khoan 11, chi-tiet-khoan 16, cp-khac 13, cpk-thanh-toan 6, goi-td2 7, du-tru-chung 9, mo-khoa-1-lan 9+6, khoa-du-an đạt – 0 lỗi; dò giao diện 0 lỗi, không tràn.

## V02.28.11.26 – Cập nhật Hướng dẫn + Trợ lý "Cách nhập"; sửa nhỏ theo rà soát (revi)
- Trang Hướng dẫn mục 3 viết lại theo cách nhập hiện tại: A. khối I (HĐ ›, + HĐ, ± Gói, Đóng gói, chưa ký HĐ, QT, thanh toán) · B. lương / gián tiếp / tài chính (dự trù chung, Chi tiết ›, + Chi, chốt, chi chưa gắn khoản) · C. CP khác (Thanh toán) · D. trình duyệt, khoá, mở khoá; ví dụ Lương BCH 50 / 95 / 140. Mục 1: sửa quy tắc "đúng TĐ", khoá số (mở 1 lần cho cả dự án), khoá TĐ đã duyệt, công thức gói và khoản gián tiếp TĐ3.
- Trợ lý: nhóm mới "⑧ Cách nhập" (5 câu: thầu phụ/vật tư, lương/gián tiếp, CP khác, khoá – trình duyệt, ghi sai/ghi trùng).
- Sửa nhỏ theo rà soát: "Đóng gói" hiện cả khi gói đã có HĐ; bỏ nút Xoá ở dòng dự trù chung trong hộp Chi tiết; nút "＋ Khoản mới (chia từ dự trù chung)"; ô ngày "+ Chi" / "Thanh toán" không chọn ngày tương lai; câu tổng kết TĐ3 nói đúng (theo chốt / thực chi); chữ hộp "+ CP khác" chỉ đúng chỗ thanh toán; bỏ mã thừa ghi chi CP khác.
- Kiểm tra: mot-bang 8, goi-td2 7, cpk-thanh-toan 6, cp-khac 13, du-tru-chung 9, chi-tiet-khoan 16, tester 4518 – 0 lỗi; Hướng dẫn + Trợ lý máy tính / điện thoại không tràn, 0 lỗi trang.

## V01.28.11.26 – CP khác: bấm tên mở hộp, thanh toán ngay trong hộp (như HĐ thầu phụ)
- Hộp HĐ › của nhóm: tên CP khác bấm được (mở hộp CP khác). Hộp CP khác có bảng "Thanh toán": các đợt (ngày, TĐ, số tiền, Xoá) + dòng "+ Thanh toán" (Enter = lưu); tiêu đề ghi đã trả / còn lại. Bỏ nút "Ghi chi cho khoản này" (chuyển sang form ngoài).
- Máy chủ: nhóm Thầu phụ cho ghi chi trực tiếp khi gắn khoản CP khác (la_cp); còn lại vẫn nhập theo HĐ (lib/validate.js, server.js POST chi-phi).
- Kiểm tra: cpk-thanh-toan 6 (mới), cp-khac 13, cpk 7, tester 4518, kiem-tra-goi 246, doi-chieu-cp 73 – 0 lỗi; dò giao diện 0 lỗi, không tràn.

## V21.27.11.26 – Lần chi tính từ TĐ ghi chi (lương tháng 12 nhập ở TĐ3 không vào TĐ2)
- Lỗi: V15 gán mọi lần chi theo TĐ của khoản → chi lương tháng 12 ghi ở TĐ3 cho khoản TĐ1 bị tính vào TĐ2.
- Sửa đúng gốc: lần chi tính từ TĐ ghi chi (không sớm hơn TĐ của khoản); phần đã chi trừ vào dự trù của khoản cũng theo TĐ (goiLeOf / leGoi có tham số TĐ) → TĐ trước không bị trừ mất (lỗi "dồn về TĐ3" cũ vẫn không tái diễn).
- Tình huống người dùng: Lương BCH TĐ1 50 · chi T10 50, T11 45 (TĐ2), T12 45 (TĐ3) → TĐ1 50, TĐ2 95, TĐ3 140.
- Kiểm tra: chi-theo-khoan 11, tester 4518, kiem-tra-goi 246, doi-chieu-cp 73, mot-bang 8, luong 17, chi-tiet-khoan 16, cp-khac 13, du-tru-chung 9, goi-td2 7, td23 25, tdk 31, nhom-ps 13 – 0 lỗi; dò giao diện 0 lỗi, không tràn.

## V20.27.11.26 – TĐ3 = chốt → thực chi → TĐ2; "chưa ký HĐ"; nút "± Gói" (người dùng duyệt)
- Công thức (gián tiếp / tài chính, TĐ3 từng khoản): có số chốt = số chốt; chưa chốt mà đã có chi = THỰC CHI (bỏ phần dự trù còn lại); chưa chi đồng nào = TĐ2. Dự trù chung: hạng mục đã có chi → TĐ3 = 0 (theo thực chi các khoản). Cách nhập % / số: khối đã có thực chi → theo khoản. Máy chủ duTruNhom + giao diện dtrRem.
- Hộp HĐ › (TĐ2/TĐ3): gói mở đã có HĐ hiện nhãn "chưa ký HĐ X" (phần dự trù chưa ký vẫn tính).
- Nút "± Gói" (TĐ2, gói mở): gõ số dự trù TĐ2 mới của riêng gói → ghi đợt điều chỉnh của gói (chênh lệch).
- Kiểm tra: goi-td2 7 (mới), kiem-tra-goi 246 (cập nhật số TĐ3 mục 5, 6, 9, 10 theo quy tắc mới), chi-theo-khoan 7 (TĐ3 93), tester 4518, doi-chieu-cp 73, td23 25, tdk 31, luong 17, mot-bang 8, cp-khac 13 – 0 lỗi; dò giao diện 0 lỗi, không tràn.

## V19.27.11.26 – Hộp Chi tiết hiện "Chi chưa gắn khoản" (nguyên nhân lương TĐ3 330 ≠ 140)
- Nguyên nhân: xoá khoản thì các lần chi của khoản giữ lại thành "chi chưa gắn khoản" (tính theo TĐ lúc ghi, VD TĐ3) – không hiện trong hộp Chi tiết nhưng vẫn cộng vào bảng DT-CP → bảng TĐ3 330, hộp 140.
- Sửa: hộp Chi tiết có mục "Chi chưa gắn khoản" (từng lần chi, TĐ1/2/3, Xoá); dòng Cộng cộng cả phần này → khớp bảng DT-CP. Xoá khoản: hỏi "xoá luôn n lần chi?" (OK = xoá, Huỷ = giữ).
- Kiểm tra: mot-bang 8, chi-tiet-khoan 16, luong 17, du-tru-chung 9, tester 4518 – 0 lỗi; điện thoại không tràn.

## V18.27.11.26 – Hộp "Chi tiết ›" gộp 1 bảng: khoản + các lần chi, ghi chi / xoá ngay tại chỗ
- Mỗi khoản có các dòng "↳ Đã chi" (ngày, số tiền) bên dưới; nút "+ Chi" mở dòng nhập ngay trong bảng (nội dung tự theo tên khoản, ngày hôm nay, số tiền, Enter = Lưu); "Xoá" ở từng lần chi và từng khoản.
- Hộp khoản (bấm tên khoản) cũng có nút Xoá ở từng lần chi. Nút thêm khoản đổi tên "＋ Khoản mới"; hướng dẫn rút gọn.
- Kiểm tra: mot-bang 6 (mới), chi-tiet-khoan 16, luong 17, du-tru-chung 9, chi-theo-khoan 7, tester 4518 – 0 lỗi; dò giao diện máy tính + điện thoại 0 lỗi, không tràn.

## V17.27.11.26 – Gặp khoá TĐ đã duyệt: hỏi mở khoá luôn rồi làm tiếp
- Lỗi khoá TĐ đã duyệt trả kèm `mo_td` {da, k} → trang hỏi Passcode "Mở khoá TĐk để sửa?" → API mới POST /api/du-an/:id/mo-td/:k mở TĐk và các TĐ sau đã trình / duyệt (về "Lập", ghi nhật ký) → làm tiếp thao tác.
- Kiểm tra: mo-khoa-1-lan 9 + khoá TĐ 6, td23 25, tdk 31, duyet 28, tester 4518 – 0 lỗi.

## V16.27.11.26 – Mở khoá dự án 1 lần = mở mọi khoá số (người dùng chọn A)
- Trước: 4 loại khoá riêng; khoá dự án (còn lại = 0) chỉ mở tạm 60 phút, lưu trong bộ nhớ → mỗi lần cập nhật bản mới tự khoá lại.
- Nay: Passcode 1 lần mở mọi khoá số của dự án: thu đủ chi đủ, HĐ / PL CĐT đã quyết toán, HĐ đầu vào đã QT / trả đủ, nhóm dự trù đã QT. Giữ mở tới khi bấm 🔒 Khoá lại; lưu ở cài đặt `mo_khoa_du_an` (không mất khi khởi động lại). Khoá TĐ đã trình / duyệt giữ riêng.
- Lỗi khoá trả kèm `mo_khoa_da` → trang tự hỏi Passcode "Mở khoá dự án?" rồi làm tiếp thao tác đang dở (public/common.js api).
- Thanh trạng thái Doanh thu / Chi phí và biểu tượng ở Báo cáo hiện cả khi dự án đang mở khoá (để Khoá lại).
- Kiểm tra: mo-khoa-1-lan 9, khoa-du-an đạt, PostgreSQL: mở → khởi động lại vẫn mở, khoá lại → khởi động lại vẫn khoá; giao diện tự hỏi Passcode rồi thêm được. tester 4518, kiem-tra-goi 246, td23 25, tdk 31, tdps 8, duyet 28, cp-khac 13, doi-chieu-cp 73 – 0 lỗi; dò giao diện 0 lỗi, không tràn.

## V15.27.11.26 – Sửa: tiền chi gắn khoản tính theo TĐ của khoản (lương bị dồn về TĐ3)
- Lỗi: ghi chi lương tháng 10 lúc đang mở tab TĐ3 → dòng chi bị coi là phát sinh TĐ3; phần đã chi vẫn bị trừ khỏi dự trù khoản ở TĐ1 / TĐ2 → TĐ1, TĐ2 thấp, dồn hết về TĐ3.
- Sửa: chi có gắn gói / khoản lấy TĐ của khoản (máy chủ lib/report.js projectReport0 + thẻ tổng trang Chi phí). Bài kiểm tra mới scripts/kiem-tra-them/chi-theo-khoan.js (mã cũ: TĐ2 = 47tr sai, mã mới 95tr đúng).
- Kiểm tra: tester 4518, kiem-tra-goi 246, doi-chieu-cp 73, chi-theo-khoan 7, luong 17, chi-tiet-khoan 16, cp-khac 13, du-tru-chung 9, nhom-ps 13 – 0 lỗi.

## V14.27.11.26 – Ghi khoản đã chi: Nội dung tự theo khoản đã chọn
- Chọn "Thuộc gói / khoản" (hoặc bấm "Ghi chi cho khoản này") → Nội dung tự điền tên khoản (VD Lương tháng 12); đã gõ nội dung riêng thì giữ nguyên.
- Danh sách khoản gián tiếp / tài chính ghi "dự trù X đ" / "chốt X đ" thay cho "gói X đ".
- Kiểm tra: tester 4518, luong 17, cp-khac 13, chi-tiet-khoan 16 – 0 lỗi.

## V13.27.11.26 – Lương: dự trù chung đã chia không nhận chi / chốt
- Hộp khoản "Dự trù chung" (đã có khoản chi tiết cùng hạng mục): ẩn "Chốt số khoản này", "Ghi chi cho khoản này", ghi chú ghi chi / chốt ở từng khoản; vẫn giữ Xoá.
- "Ghi khoản đã chi" › Thuộc gói / khoản: khoản cụ thể (Lương tháng 10…) lên đầu, bỏ dự trù chung đã chia khỏi danh sách.
- Kiểm tra: tester 4518, chi-tiet-khoan 16, luong 17, du-tru-chung 9, cp-khac 13 – 0 lỗi.

## V12.27.11.26 – Chống thêm trùng khi bấm Enter 2 lần
- Lỗi: bấm Enter / Thêm 2 lần khi máy chủ chưa trả lời → thêm 2 khoản giống nhau; Enter lần nữa sau khi lưu → thêm khoản trống (TĐ3 không bắt buộc số).
- Sửa: public/common.js chặn gửi lần 2 cùng biểu mẫu khi đang lưu / < 1 giây (áp mọi biểu mẫu); hộp Chi tiết TĐ3 bắt buộc nhập số chốt.
- Kiểm tra: Enter 3 lần → 1 khoản; tester 4518, chi-tiet-khoan 16, luong 17, du-tru-chung 9, cp-khac 13, td23 25, nhom-ps 13 – 0 lỗi; dò giao diện máy tính + điện thoại 0 lỗi, không tràn.

## V11.27.11.26 – Bảng DT-CP TĐ2 bỏ cột "Số cuối TĐ2"
- Người dùng: chi tiết từng mục đã nhập điều chỉnh (hoặc không) → giá trị cuối đã có, cột nhập TĐ2 thừa.
- TĐ2 / TĐ3: bảng chỉ xem, tự cộng từ chi tiết (HĐ › khối I, Chi tiết › gián tiếp / tài chính); bỏ nút Lưu bảng TĐ2, bỏ hàm dtcpLuuTd2. Số đã nhập trước đây vẫn giữ và vẫn tính.
- Chú thích nút "Đóng gói": TĐ2 = HĐ đã ký + mua lẻ (chưa có HĐ thì = 0).
- Bỏ bài kiểm tra td2-socuoi (chức năng đã bỏ); sửa td23. Kiểm tra: tester 4518, td23 25, du-tru-chung 9, doi-chieu-cp 73 – 0 lỗi; máy tính + điện thoại không tràn, 0 lỗi trang.

## V10.27.11.26 – Sửa công thức: chi phí gián tiếp / tài chính TĐ3 = TĐ2 khi chưa chốt
- Lỗi: TĐ3 gián tiếp / tài chính chỉ cộng số đã chốt + đã chi → khoản chưa chốt bị tính 0 (DA-05: −160 triệu).
- Nay (người dùng chọn A): khoản đã chốt TĐ3 = số chốt; chưa chốt = TĐ2 (đã chi nhiều hơn thì lấy đã chi). Áp cả cách nhập số / % doanh thu.
- Sửa ở máy chủ (lib/report.js duTruNhom, khối %/số nhập) và giao diện (dtrRem, ptKhoan, dtcpCon, dtrTd). Cập nhật số mong đợi kiem-tra-goi (mục 5, 6, 8–10, 13).
- Kiểm tra: tester 4518, kiem-tra-goi 246, doi-chieu-cp 73, chi-tiet-khoan 16, luong 17, cp-khac 13, du-tru-chung 9, td23 26, td2-socuoi 17, nhom-ps 13 – 0 lỗi.

## V09.27.11.26 – Hộp "Chi tiết ›": trình bày rõ dự trù chung và khoản chia từ dự trù
- Dòng dự trù nhập ở bảng DT-CP đổi tên **"Dự trù chung (chưa chia khoản)"**, luôn đứng đầu, ghi "còn chưa chia / đã chia hết".
- Khoản xác định sau (VD Lương tháng 10 ở TĐ2) hiện **↳ … [Chia từ dự trù]**, ô TĐ1 ghi "trong dự trù" (không phải "—").
- Dòng tóm tắt: Dự trù chung TĐ1 · đã chia cho các khoản · còn chưa chia / vượt dự trù (phần vượt mới làm tăng chi phí).
- Chỉ đổi cách hiển thị, công thức giữ nguyên. Kiểm tra: du-tru-chung 9, chi-tiet-khoan 16, luong 17 – 0 lỗi; dò giao diện máy tính + điện thoại 0 lỗi, không tràn.

## V08.27.11.26 – Rà soát toàn hệ thống + sơ đồ cấu trúc code + gỡ mã thừa
- `docs/SO-DO-CAU-TRUC-CODE.md`: toàn cảnh (sơ đồ), chuỗi kiểm tra 1 lệnh ghi, bảng dữ liệu, bản đồ công thức (nơi tính trùng máy chủ ↔ giao diện), màn hình → hàm, kiểm thử,
  kết quả rà soát + đề xuất tinh gọn, 107 đường dẫn API (kèm dòng), mục lục hàm tên:dòng (sinh bằng `scripts/tao-muc-luc.js`).
- Đường dẫn giao diện ↔ máy chủ: khớp hết. Gỡ 20 hàm + 6 biến không dùng (~310 dòng; khu Báo cáo theo công trình, bản đồ, hiệu ứng số chạy, form cũ).
- Bài mới: `doi-chieu-cp.js` (chi phí TĐ1–3: máy chủ = thẻ tổng = báo cáo mục IV) 109/109 khớp kể cả dự án có dự trù chung / phát sinh / CP khác / gói nhiều HĐ;
  `do-toan-bo.js` (mọi tab × TĐ, các hộp, xuất 3 loại file, máy tính + iPhone): 0 lỗi trang, không NaN / undefined, không tràn.
- tester 4518, kiem-tra-goi 246, td23 26, luong 17, chi-tiet-khoan 16, td2-socuoi 17, du-tru-chung 9, cp-khac 13, nhom-ps 13 ĐẠT.

## V07.27.11.26 – Dự trù chung không cộng dồn với khoản chi tiết
- Người dùng báo: TĐ1 "DT-CP · Lương" 50 (chưa xác định) -> TĐ2 nhập "Lương tháng 10" 50 thì ra 100 (cộng dồn sai).
- Nay dòng dự trù chung của 1 hạng mục (dòng bảng DT-CP) chỉ giữ PHẦN CÒN LẠI sau các khoản / gói chi tiết cùng hạng mục: TĐk = MAX(chung, tổng chi tiết), ở cả TĐ1, TĐ2 (TĐ3 gián tiếp vẫn theo đã chi / số chốt). CP khác luôn cộng thêm.
  Máy chủ `duTruNhom` (CON_TACH / CON_DOAN / conOf); giao diện `dtrRem` (+ `dtrHd`) dùng chung cho bảng, thẻ tổng, hộp HĐ đầu vào, hộp "Gói / dự trù theo nhóm" (`dtrTd` bỏ cách tính cũ riêng), danh sách khoản (`ptKhoan`).
- Kiểm tra `scripts/kiem-tra-them/du-tru-chung.js` 9 ĐẠT (50 -> T10 50 = 50; + T11 45 = 95; TĐ1 chung 50 + chi tiết 20 = 50; thẻ tổng khớp); tester 4518, kiem-tra-goi 246, luong 17, chi-tiet-khoan 16, td2-socuoi 17, td23 26, cp-khac 13, nhom-ps 13, tdk 31, dcA 22, duyet 28 ĐẠT.

## V06.27.11.26 – Bảng DT-CP: nút "Chi tiết ›" ở dòng gián tiếp / tài chính (Lương, Thưởng tết-lễ, Thưởng đợt, Lãi vay…) -> hộp danh sách khoản của hạng mục theo TĐ1 · TĐ2 · TĐ3 · Đã chi + thêm khoản ngay tại TĐ đang xem (TĐ1 dự trù · TĐ2 phát sinh, TĐ1 = 0 · TĐ3 phát sinh, số chốt tuỳ chọn), gợi ý tên tháng kế tiếp; bấm tên khoản mở hộp khoản (điều chỉnh, chốt, ghi chi, xoá). Kiểm tra `chi-tiet-khoan.js` 16 ĐẠT (máy tính + iPhone); tester, luong, td2-socuoi ĐẠT.

## V05.27.11.26 – Bảng DT-CP tách Lương / Thưởng tết-lễ / Thưởng đợt (cả 3 TĐ) + sửa 2 lỗi
- `DTCP_TACH.gt_luong = ['luong','thuong_le','thuong_dot']`; bảng tách N hạng mục (dòng đầu = tổng − các dòng sau, `dtcpCon`); gián tiếp / tài chính TĐ3 theo số chốt, chưa chốt = đã chi.
  Thêm khoản (TĐ1 / khoản mới TĐ2 / TĐ3) có ô "Hạng mục" (tự chọn theo tên: "thưởng tết/lễ…" / "thưởng đợt…" / còn lại Lương); máy chủ lưu `nhom_con` cho mọi khoản.
  Khoản cũ chưa có hạng mục: đoán theo tên (`DTCP_DOAN`).
- Sửa lỗi tiền: tiền đã chi gắn khoản phát sinh TĐ2 / TĐ3 bị cộng lùi vào TĐ1 / TĐ2 (VD trả lương T12 phát sinh TĐ3) -> nay chỉ tính từ TĐ của khoản
  (`projectReport0` gán td_ps hiệu lực cho dòng chi gắn khoản; `cp_td_nhom` lọc chi phí theo TĐ; thẻ tổng giao diện tương tự).
- Sửa lỗi có thể làm hỏng trang: bước làm rối mã (`lib/bao-ve-ma.js`) đặt tên nội bộ ngẫu nhiên, 2 tệp có thể trùng -> lỗi trang (đã gặp khi thử). Nay mỗi tệp có tiền tố riêng (`identifiersPrefix`).
- Kiểm tra: luong.js 17 ĐẠT (TĐ1 Lương 50 / Thưởng đợt 25 · TĐ2 95 / 25 · TĐ3 140 / 30; nhóm 75 / 120 / 170); tester 4518, kiem-tra-goi 246, td2-socuoi 17, td23 26, cp-khac 13, nhom-ps 13, tdk 31 ĐẠT.

## V04.27.11.26 – Lương phát sinh liên tục + Lịch sử trên bảng DT-CP + Gộp "Điều chỉnh cả nhóm" vào gói
- Khoản gián tiếp / tài chính: TĐ3 có "＋ Khoản mới (phát sinh TĐ3)" (`du_tru ky`, so_tien 0, `td_ps = 3`, số chốt tuỳ chọn; trống = TĐ3 theo tiền đã chi gắn khoản).
  Thêm khoản (TĐ1 / TĐ2 / TĐ3) tự gợi ý tên tháng kế tiếp theo khoản cùng nhóm ("Lương tháng 11" -> "Lương tháng 12"), vẫn sửa được.
- Quy tắc lương (người dùng xác nhận, khớp cách tính sẵn có): TĐ1 dự trù T10 + thưởng · TĐ2 + T11 (khoản mới) · TĐ3 = tổng lương đã trả + thưởng đã chốt.
- Bảng DT-CP: cột Nguồn có "Lịch sử (n) ›" -> hộp gói / khoản / đợt điều chỉnh / chốt của nhóm (openDtr).
- Hộp chi tiết HĐ đầu vào: dòng "Điều chỉnh cả nhóm" (đợt không gắn gói – gồm đợt gõ ± ở bảng TĐ2 trước V02.27) có nút "Gộp vào gói": chuyển đợt bảng DT-CP vào gói cùng hạng mục, tổng nhóm không đổi.
- Kiểm tra `scripts/kiem-tra-them/luong.js` 13 ĐẠT (TĐ1 75 · TĐ2 120 · TĐ3 170 như file Giả định 2; gợi ý T11 / T12; Lịch sử; Gộp: Vật tư TĐ2 giữ 45, gói phụ 49,5 sau VAT);
  tester 4518, kiem-tra-goi 246, td2-socuoi 17, td23 26, cp-khac 13 ĐẠT.

## V03.27.11.26 – Bảng DT-CP (cả 3 TĐ): bỏ cột "Cách điền" (trùng cột Nguồn; TĐ3 trống); gõ % / công thức thì hiện chú thích nhỏ dưới ô (VD "= 8% doanh thu"). TĐ3 ẩn cột nhập trống. Số gợi ý trong ô TĐ2 nhạt hơn. Kiểm tra: số cột khớp mọi dòng ở 3 TĐ, không tràn (1366, iPhone 13); td2-socuoi 17, td23 26, tester 0 lỗi.

## V02.27.11.26 – Sửa TĐ2 rắc rối / sai số (người dùng duyệt 3 điểm)
- ① Gói còn mở: TĐ2 / TĐ3 = MAX(gói ± điều chỉnh, HĐ đã gắn + mua lẻ đã gắn) – trước đây gắn HĐ đầu tiên là cả gói bị thay bằng HĐ (Thầu phụ 165 -> 15).
  "Đóng gói" -> chỉ còn HĐ + mua lẻ thật. Máy chủ `duTruNhom(rows, hdOf, …)` + `goiV`; giao diện `dtrRem` (dùng chung ô tổng, hộp chi tiết, bảng DT-CP).
- ② Bảng DT-CP TĐ2: ô nhập = SỐ CUỐI TĐ2 của dòng (placeholder = số hiện tại); Vật tư chính / phụ tính đúng từng dòng (`dtcpCon`: gói + HĐ + mua lẻ của hạng mục), có cột TĐ1 cho dòng con.
- ③ Lưu: chênh lệch ghi vào đợt điều chỉnh của GÓI của dòng (`goi_ref`, sửa lại thì cập nhật đợt đó); dòng chưa có gói: tăng -> khoản phát sinh TĐ2, giảm -> báo; không cho thấp hơn HĐ + đã mua.
  Hộp chi tiết: đợt gắn gói nằm trong gói; dòng "Điều chỉnh cả nhóm" chỉ còn đợt không gắn gói (số cũ giữ nguyên).
- Kiểm tra `scripts/kiem-tra-them/td2-socuoi.js` 17 ĐẠT (tình huống người dùng: Thầu phụ 165 + HĐ 15 -> TĐ2 165; gõ 150 -> 150; Vật tư phụ 50 -> 45 -> 48 (1 đợt); Thầu phụ 10 < HĐ -> chặn; MMTB phát sinh 20);
  td23 cập nhật theo "số cuối" 26 ĐẠT; tester 4518, kiem-tra-goi 246, nhom-ps 13, cp-khac 13, tdk 31, dcA 22 ĐẠT.
- Lưu ý dữ liệu thật: dự án có gói đã gắn HĐ nhưng chưa "Đóng gói" sẽ tăng TĐ2/TĐ3 (thêm phần gói chưa ký) – người dùng đóng gói nếu đã ký đủ.

## V01.27.11.26 – Hộp chi tiết nhóm HĐ đầu vào gọn, hết cuộn ngang: hộp rộng tới 1440px, chữ / ô gọn, cột Đối tác cắt ngắn, nút nhỏ xuống dòng; điện thoại chỉ giữ Hạng mục · TĐ đang xem · Còn lại · nút (đối tác hiện dưới số HĐ). Đo: 1290px, 1366px, iPhone 13 đều không cuộn.

## V12.26.11.26 – "CP khác" đủ quy tắc phát sinh: Chi tiết · điều chỉnh TĐ2 · quyết toán / chốt TĐ3 · ghi chi · xoá
- Dòng CP khác trong hộp nhóm có nút **Chi tiết** -> hộp `#cpk-dlg`: thẻ TĐ1 / TĐ2 / TĐ3 / Đã chi; sửa giá trị (ở tab TĐ phát sinh), đợt ± TĐ2 (dự trù `dc` gắn khoản – goi_ref),
  quyết toán / chốt TĐ3 (`gt_chot`, trống = TĐ2), Ghi chi cho khoản (mua lẻ gắn khoản), Xoá khoản. Cột Đã thanh toán / Còn lại của dòng = đã chi / giá trị TĐ − đã chi.
- Công thức (máy chủ `duTruNhom` + `goiV`, giao diện `cpkSv`): CP khác có số chốt -> TĐ3 khoản = số chốt (thay giá trị + điều chỉnh); máy chủ cho chốt số với khoản CP khác (trước chỉ gián tiếp / tài chính).
  CP khác không xuất hiện trong ô chọn gói khi tạo HĐ; không có "+ HĐ" / "Đóng gói".
- Kiểm tra `scripts/kiem-tra-them/cp-khac.js` 13 ĐẠT: A TĐ1 100 -> ±TĐ2 +20 (100/120/120) -> chốt 115 (100/120/115) -> bỏ chốt (TĐ3 120); B phát sinh TĐ2 30 −5 (TĐ1 giữ 100, TĐ2 145);
  C phát sinh TĐ3 8 (TĐ3 153); xoá B (TĐ2 120 · TĐ3 128). nhom-ps 13, tester 4518, kiem-tra-goi 246, td23 26 ĐẠT.

## V11.26.11.26 – Hộp HĐ đầu vào: dòng PL đang khoá (có số quyết toán) có nút **Xóa** – nhập Passcode 1 lần, tự bỏ số quyết toán rồi xoá (trước phải 🔓 Mở khoá rồi mới Xóa). Dòng HĐ gốc không xoá riêng. Kiểm tra: PL phát sinh TĐ3 có QT 7,8 tr xoá được; tester, kiem-tra-goi 0 lỗi.

## V10.26.11.26 – Hộp chi tiết nhóm HĐ đầu vào: "+ HĐ" (nhiều nhà thầu) và "+ CP khác" phát sinh theo TĐ
- Cuối hộp chi tiết nhóm (Thầu phụ / Vật tư / MMTB / Nhân công…, theo từng HĐ CĐT): **+ HĐ** -> hộp "Ghi khoản đã chi" điền sẵn nhóm, HĐ CĐT, cách nhập HĐ;
  ở TĐ2 HĐ ghi phát sinh (`phat_sinh`, TĐ1 = 0), ở TĐ3 dòng HĐ gốc `td_ps = 3` (TĐ1 = TĐ2 = 0). **+ CP khác** -> khoản dự trù `ky` của nhóm gắn HĐ CĐT,
  `la_cp`, `td_ps` = TĐ đang xem (không thuộc HĐ thầu phụ nào). Bỏ "+ Chi phí khác" trong hộp HĐ thầu phụ (dòng cũ vẫn giữ, người dùng tự xoá).
- Gói đã có HĐ vẫn có "+ HĐ" (1 gói nhiều nhà thầu; HĐ thay giá trị tạm tính của gói).
- Kho dữ liệu (chỉ thêm): `du_tru.td_ps`, `du_tru.la_cp`; dòng HĐ gốc của HĐ đầu vào mới lưu `td_ps`. Công thức: khoản `ky` có `td_ps` > k -> TĐk = 0
  (`lib/report.js` duTruNhom / goiV, giao diện goiSv / nhomSv / nhomSvB). Khoá: khoản phát sinh TĐ2 / TĐ3 khoá theo TĐ đó (không theo TĐ1).
- Sửa lỗi có sẵn: lệnh thêm cột `du_tru` (dtcp, nhom_con…) đứng trước lệnh tạo bảng -> kho dữ liệu MỚI không khởi động được (kho đang chạy không ảnh hưởng). Đã chuyển xuống sau.
- Kiểm tra: `scripts/kiem-tra-them/nhom-ps.js` 13 ĐẠT (CP khác TĐ2 +10tr: TĐ1 giữ, TĐ2 / TĐ3 +10tr; HĐ TĐ2 +20tr; CP khác / HĐ TĐ3 chỉ TĐ3 tăng), cả PostgreSQL mới;
  gói 300tr + 2 HĐ 100tr + 150tr -> TĐ1 300 / TĐ2 250; tester 4518, kiem-tra-goi 246, td23 26, tdk 31, dcA 22 ĐẠT.

## V09.26.11.26 – Nhập chi phí gọn: bỏ "③ Dự trù nhanh"; "① Chi thật" thành nút "＋ Ghi khoản đã chi" mở hộp nhỏ
- Thanh trên chỉ còn "Bảng DT-CP TĐk" (luôn hiện) + nút "＋ Ghi khoản đã chi" -> hộp `#cf-dlg` chứa form chi phí (form chuyển vào hộp khi mở, trả về khi đóng; giữ nguyên xử lý lưu).
  Sửa 1 dòng chi phí, "+ HĐ" ở gói, "Ghi chi cho khoản này", "+" ở nhóm cũng mở hộp này. Đóng hộp khi đang sửa -> form trống lại.
- Số "Dự trù nhanh" cũ (nếu dự án đã nhập) vẫn tính, hiện dòng "Dự trù nhanh (số cũ)" trong bảng DT-CP + nút "Bỏ" (TĐ1, TĐ2) để xoá, sau đó nhập ở ô từng nhóm.
- Kiểm tra: mở hộp, ghi 1 khoản lương 1,5 tr (lưu đúng), đóng hộp form về chỗ, sửa dòng mở hộp điền sẵn; tester 4518, kiem-tra-goi 246, td23 26 ĐẠT; máy tính + iPhone không tràn.

## V08.26.11.26 – Sửa "+ HĐ" ở gói (hộp chi tiết HĐ đầu vào) bị "đá ra": form thêm HĐ nằm ở ① Chi thật nhưng đang ở ② Bảng DT-CP nên bị ẩn. Nay tự chuyển sang ① rồi điền sẵn nhóm, gói, hình thức HĐ, cuộn tới form (`taoHdChoGoi`).

## V07.26.11.26 – Gộp "1. Hợp đồng đầu vào" vào bảng DT-CP + chặn trình khi chi phí = 0
- Bảng DT-CP (mọi TĐ): nút **HĐ ›** cạnh tên nhóm khối I (Thầu phụ, Vật tư, Nhân công, MMTB…) -> chi tiết gói / HĐ đầu vào của nhóm (1 HĐ CĐT mở ngay, nhiều thì chọn);
  mở được cả khi TĐ đã khoá. Dòng trên bảng: số HĐ đầu vào + còn lại phải trả. Đang xem bảng DT-CP thì ẩn bảng "1. Hợp đồng đầu vào" (① Chi thật, ③ vẫn hiện).
  Lý do: người dùng báo "khoá nhưng mục dưới HĐ đầu vào không mở ra" (dự án chưa có HĐ đầu vào -> nhóm trống). Nay bấm HĐ › ở nhóm trống thì báo cách thêm.
- Trình TĐk khi chi phí TĐk = 0 -> chặn (máy chủ + giao diện), giống quy tắc doanh thu = 0.
- Kiểm tra: tester 4518, kiem-tra-goi 246, td23 26 ĐẠT; máy tính + iPhone 13 mở HĐ › được khi TĐ1 khoá, không tràn.

## V06.26.11.26 – TĐ2, TĐ3 theo logic TĐ1: bảng DT-CP + Trình → Duyệt / Trả lại → Khoá
- Bảng DT-CP (Nhập liệu › Chi phí › ② ở tab TĐ2 / TĐ3): cột TĐ trước · ô nhập · Thành tiền TĐk · ± so TĐ trước · % DT.
  TĐ2: ô nhập = điều chỉnh ± cả nhóm (số / % doanh thu TĐ2 / công thức) -> 1 dòng dự trù `dc` có `dtcp` mỗi nhóm (hạng mục). TĐ3: chỉ xem (quyết toán HĐ, số chốt khoản, thực chi).
  Form cũ (điều chỉnh / đóng từng khoản TĐ2, chốt số khoản TĐ3) thu vào mục mở rộng dưới bảng.
- Trình / duyệt: cột mới `du_an.td2_*`, `td3_*` (chỉ thêm); `POST /api/du-an/:id/td/:k` (giữ `/td1`). TĐk chỉ trình khi TĐ(k−1) đã duyệt; mở khoá TĐk khi TĐ(k+1) chưa trình;
  Quản trị tự duyệt được (Lãnh đạo: người lập ≠ người duyệt). Trang Duyệt: bảng chung TĐ1 · TĐ2 · TĐ3.
- Khoá khi đã trình / đã duyệt (theo người dùng chọn: cả dự trù VÀ HĐ): TĐ2 – đợt điều chỉnh HĐ/PL (doanh thu, HĐ đầu vào), điều chỉnh dự trù, đóng / mở gói, % gián tiếp / tài chính TĐ2;
  TĐ3 – số quyết toán văn bản, chốt quyết toán HĐ, quyết toán nhóm, số chốt khoản (423).
- Kiểm tra: `scripts/kiem-tra-them/td23.js` 26 ĐẠT (+50tr TĐ2 -> CP nhóm +50.000.000 đúng; khoá; thứ tự; trả lại hết khoá); tester 4518 ĐẠT; kiem-tra-goi 246 ĐẠT
  (bỏ 1 kiểm tra cũ "Quản trị không tự duyệt TĐ1" vì đổi quy tắc V05.26). Máy tính + iPhone 13 không tràn.

## V05.26.11.26 – Quản trị toàn quyền: được tự duyệt / trả lại TĐ1 do chính mình trình (bỏ "người lập ≠ người duyệt" với vai Quản trị; Lãnh đạo giữ nguyên)

## V04.26.11.26 – Lãnh đạo duyệt TĐ1 ngay ở trang Duyệt
- Lãnh đạo không có trang Nhập liệu nên trước đây không thấy nút Duyệt TĐ1 → thêm khung "TĐ1 (giá cơ sở) chờ duyệt" đầu trang Duyệt:
  danh sách dự án đang trình (người trình, DT / CP / LN TĐ1), nút ✓ Duyệt & khoá / ↩ Trả lại (ghi lý do); mục "TĐ1 đã duyệt" có nút Mở khoá (cần mã xác nhận).
- Người trình không tự duyệt được. Kiểm tra: 4518 + 247 ĐẠT, điện thoại không tràn.
- Chụp bộ ảnh hướng dẫn nhập liệu 9 bước (TĐ1 → duyệt → TĐ2 → chi thật → TĐ3 → xem).

## V03.26.11.26 – Bảng DT-CP TĐ1: tách Vật tư chính / Vật tư phụ
- Dòng "Vật tư" = tổng 2 dòng con: Vật tư chính (tự động: HĐ, gói, mua lẻ vật tư chính + ô nhập) · Vật tư phụ (tự động: mua lẻ vật tư phụ + ô nhập). Kho: du_tru.nhom_con (chỉ THÊM); máy chủ chặn hạng mục không thuộc nhóm.
- kiem-tra-goi 247, tester 4565 ĐẠT; thử: chính 300tr + phụ 1% → bảng +1.471,68 tr, thẻ (sau VAT) +1.618,85 tr; không tràn.
- Ghi nhận: khoá giá trị HĐ CĐT / HĐ đầu vào khi TĐ1 đã duyệt – làm sau.

## V02.26.11.26 – ① Bảng DT-CP TĐ1 · ② Trình / duyệt / khoá TĐ1 · ③ Kiểm tra khi ghi chi (người dùng duyệt mẫu)
- Điểm khôi phục trước khi sửa: `phien-26.11.26-13h28` (V01.26.11.26, bản đang chạy).
- ① Nhập chi phí › ② Bảng DT-CP TĐ1: khung khối I/II/III → nhóm; mỗi nhóm = phần TỰ ĐỘNG (gói, HĐ, khoản, chi đã ghi) + ô NHẬP (số / % doanh thu / công thức) → lưu 1 dòng dự trù `du_tru.dtcp` (kèm `ct_nhap`). Dòng cha tự cộng, % DT, Lợi nhuận dự kiến; xem trước khi gõ, ô sai báo đỏ, không lưu.
- ② Trình (QUYEN.hd) → Duyệt / Trả lại (Quản trị, Lãnh đạo; người lập ≠ người duyệt) → khoá: chặn thêm / sửa / xoá dự trù TĐ1 (gói, khoản, bảng, dự trù nhanh TĐ1) (423); khoản phát sinh TĐ2 (TĐ1 = 0), điều chỉnh, đóng, chốt vẫn được. Mở khoá cần Passcode. Lưu giá cơ sở td1_so (DT, CP, LN). API POST /du-an/:id/td1. Kho: du_an.td1_* + du_tru.dtcp/ct_nhap (chỉ THÊM).
- ③ Form chi thật: ngày tương lai → chặn; trùng số CT + đối tác + số tiền → hỏi lại; vượt dự trù gói / khoản → báo (vẫn lưu). Hiện ngay dưới form khi gõ.
- kiem-tra-goi 233 ĐẠT (thêm bước 15 + trình / duyệt / khoá / người lập ≠ người duyệt), tester 4565 ĐẠT; không tràn. Chưa khoá: giá trị HĐ chủ đầu tư / HĐ đầu vào TĐ1 (sửa ở trang Doanh thu, HĐ đầu vào).
## V01.26.11.26 – Sửa lỗi "Xoá khoản" báo "Không tìm thấy dòng dự trù"
- Nguyên nhân: hộp chi tiết dùng chung (`dlgShell`) chỉ gắn xử lý bấm ở LẦN MỞ ĐẦU -> mở khoản thứ 2 rồi bấm Xoá / Ghi chi / Sửa lại chạy theo khoản đầu
  (đã xoá -> báo không tìm thấy; nếu khoản đầu còn -> xoá nhầm khoản đó). Nay luôn chạy theo lần mở hiện tại (`dlg._onClick`). Áp dụng cho cả 5 hộp dùng chung.
- Kiểm tra: mở khoản A, đóng, mở khoản B, Xoá -> B bị xoá, A còn; tester 0 lỗi.

## V02.23.11.26 – Dấu chìm chỉ áp dụng cho vai Chỉ xem và tài khoản khách (nhánh `bao-mat-cap-cao`, chờ duyệt)
- `public/bao-ve.js`: dấu chìm màn hình + bản in chỉ hiện với Chỉ xem / khách (cùng lớp chặn sao chép). Các vai khác không còn dấu chìm. Dòng "Xuất bởi … lúc …" trong file Excel / PowerPoint giữ nguyên.
- Kiểm tra: đăng nhập 5 vai (Quản trị, Lãnh đạo, Nhập liệu, Chỉ xem, khách) – chỉ Chỉ xem và khách có dấu chìm + chặn sao chép, không lỗi trang.

## V01.23.11.26 – Bảo mật cấp cao + chống sao chép + sao lưu (nhánh `bao-mat-cap-cao`, CHỜ DUYỆT mới gộp vào `staging`)
- Khóa mã giao diện (`lib/bao-ve-ma.js`): rút gọn + làm rối mã lúc khởi động (~12 giây), chưa đăng nhập chỉ tải được tệp trang Đăng nhập / Khởi tạo; nén brotli (app.js 322 KB -> 114 KB); HTML bỏ chú thích.
- Dấu chìm tên + tên đăng nhập + giờ phủ toàn trang và bản in (`public/bao-ve.js`); Excel / Excel mẫu trình ký / PowerPoint ghi "Xuất bởi … lúc …".
- Chỉ xem / khách: chặn chuột phải, bôi đen, sao chép, Ctrl+S/U/P, F12, che nội dung khi mở công cụ lập trình.
- Xác thực 2 lớp TOTP (`lib/totp.js`, có mã QR): tự bật ở Cá nhân; Quản trị bắt buộc theo vai (Cài đặt → Bảo mật nâng cao) + gỡ khi mất điện thoại. Cột mới `users.totp_secret`, `users.totp_on` (chỉ THÊM).
- Sao lưu: bảng mới `sao_luu`, tự động 02:00, nút Sao lưu ngay, giữ 7 bản, tải về cần Passcode + ghi nhật ký.
- Bịt lộ thông tin: `/health` chỉ trả trạng thái; `/api/meta` không trả danh mục / phân quyền khi chưa đăng nhập; trang lỗi CSDL không hiện địa chỉ CSDL; Railway bắt buộc `SETUP_TOKEN`; vá thư viện body-parser.
- Kiểm tra: tester 4.518 ĐẠT 0 LỖI; kiem-tra-goi 211 ĐẠT 0 LỖI; mọi tab chạy không lỗi với mã đã làm rối; đăng nhập 2 lớp (sai mã bị chặn); xuất Excel / PPT / Excel mẫu; máy tính 1366 + iPhone 13 không tràn ngang.

## V01.20.11.26 – Đẩy lại bản V10 (trang web bị Railway báo "Application not found" lúc lưu V10 nên vẫn chạy V09). Kiểm tra lại với PostgreSQL: tỷ giá lưu vào Cài đặt, Vietcombank lỗi thì dùng bản lưu (ghi "bản lưu gần nhất").

## V10.19.11.26 – Tiền tệ VND / USD / EUR (tỷ giá Vietcombank – giá bán, tự cập nhật) + nút đơn vị gọn (bỏ bánh răng)
- Nút góc phải: "VND · Tự động ▾" -> chọn Tiền tệ (VND / USD / EUR) + Đơn vị (Tự động / Đầy đủ / Nghìn / Triệu / Tỷ; ngoại tệ không có Tỷ). Dòng tỷ giá + ngày giờ.
- Máy chủ `lib/tygia.js`: đọc bảng tỷ giá XML Vietcombank (giá bán = Sell), giữ 1 giờ, lưu bản tốt gần nhất vào Cài đặt (`ty_gia_vcb`) để dùng khi lỗi mạng. `GET /api/ty-gia`.
- Áp dụng: trang Báo cáo + Dashboard + Trợ lý (màn hình) và file xuất: Excel, Excel mẫu trình ký (`?tien=USD`), PowerPoint, Dashboard PDF – ghi đơn vị + tỷ giá.
  Trang nhập liệu luôn VND (ô nhập bằng đồng). Số liệu gốc không đổi. Tự động ngoại tệ: báo cáo = triệu USD, HĐ đầu vào = nghìn USD.
- Kiểm tra (tỷ giá giả lập vì môi trường thử chặn trang Vietcombank): 1.899,61 tỷ ÷ 26.340 = 72,12 tr USD khớp; Excel mẫu EUR tổng = màn hình; tester 0 lỗi.

## V09.19.11.26 – Ngôn ngữ chuyển vào menu tên người dùng (Cá nhân · Liên hệ · Ngôn ngữ · Đăng xuất); nút ⚙ chỉ còn Đơn vị. Cập nhật trang Hướng dẫn: khoá số dự án, dòng Tình trạng đầu báo cáo, + Thêm PL / + Chi phí khác (thay "Phát sinh ngoài TĐ1"), vị trí nút ⚙ / ngôn ngữ / sáng-tối / ?

## V08.19.11.26 – Đầu trang gọn: nút ⚙ (Đơn vị tiền + Ngôn ngữ, cạnh nút hiện đơn vị đang chọn), nút sáng / tối biểu tượng nét mảnh, Hướng dẫn thành nút "?" tròn (bỏ khỏi thanh menu)

## V07.19.11.26 – Dashboard: bỏ khung "Bản đồ dự án" (bảng Danh mục dự án chiếm cả hàng; ô tọa độ dự án vẫn giữ số cũ)

## V06.19.11.26 – Bỏ khu "Báo cáo theo công trình" (thẻ dự án) ở cuối trang Báo cáo + dòng hướng dẫn tương ứng (hàm bPcSection giữ lại)

## V05.19.11.26 – Báo cáo: bỏ chú thích dưới mục I, II, III; tiêu đề mục I–IV to hơn 2pt (19px, điện thoại 17px), màu theo mục; "Đã khoá số" bỏ chữ (thu đủ, chi đủ)

## V04.19.11.26 – Dòng ghi chú đầu báo cáo: nhãn đổi thành "Tình trạng" (bỏ chữ Ghi chú nhanh)

## V03.19.11.26 – Ghi chú nhanh: bỏ "Đang nhập liệu" và số cảnh báo; đổi màu (nhãn xanh ngọc, chữ trắng trên nền tối)

## V02.19.11.26 – Khoá số dự án khi Còn lại = 0 + Ghi chú nhanh đầu báo cáo
- Dự án đã có doanh thu, **còn phải thu = 0 và còn phải chi = 0** (cùng số mục III, thời điểm mới nhất, sau VAT) -> tự khoá nhập
  mọi số liệu của dự án (doanh thu, tiền về, chi phí, HĐ đầu vào, thanh toán, dự trù, đợt điều chỉnh, quyết toán, TĐ…). Còn số -> không khoá.
- Biểu tượng 🔒 cạnh Tình trạng (Báo cáo mục I, Nhập liệu › Dự án); thanh vàng ở trang Doanh thu / Chi phí; bấm 🔓 Mở khoá (Passcode) -> mở tạm
  60 phút (🔓, nút Khoá lại). Máy chủ chặn ghi (mã 423) – `lib/report.js conLai`, `server.js` mục KHOÁ SỐ DỰ ÁN, `/du-an/:id/mo-khoa-so`, `/khoa-so`.
- Đầu báo cáo thêm dòng **Ghi chú nhanh**: tình trạng (% hoàn thành) / số dự án theo tình trạng, còn phải thu, còn phải chi, còn lại, khoá số, cảnh báo.
- Bài kiểm tra mới `scripts/kiem-tra-them/khoa-du-an.js`. Kết quả: tester 0 lỗi, kiem-tra-goi 211, dcA 22, tdk 31, duyet 28.

## V01.19.11.26 – Sửa lỗi: tiền thật quy đổi trước VAT bị làm tròn 0,1 tỷ (lệch tới ~50 triệu / dự án)
- Trước: xem Trước VAT, Đã nhận / Đã chi / Dòng thu / Dòng chi của dự án (mục II, III, IV, bảng tổng hợp) làm tròn 100 triệu
  (VD 429.000.000 -> 400.000.000, Còn lại sai 29 triệu) và lệch với dòng HĐ con. Nay chỉ làm tròn tới đồng (`bQ01`, `q01`, mục IV nhan / chi).
- Dữ liệu mẫu: 84 ô thay đổi, lệch lớn nhất 44,9 triệu; dòng dự án = tổng các HĐ con (± 1 đồng). Sửa chú thích "làm tròn 0,1 tỷ" + câu dịch.

## V04.18.11.26 – "+ Chi phí khác" ghi như phụ lục phát sinh (trong bảng HĐ / PL); bỏ "Phát sinh ngoài TĐ1" ở ô chọn gói
- "+ Chi phí khác": thêm 1 dòng PLxx có nhãn "Chi phí khác" (giá trị dự kiến, không phải dòng chi thực) ngay trong bảng HĐ / PL của hộp HĐ
  đầu vào – tính, điều chỉnh, quyết toán, thanh toán như phụ lục, cùng quy tắc phát sinh theo TĐ. Bỏ bảng riêng "Chi phí khác (không gắn HĐ)" (V03.18).
- Kho dữ liệu (chỉ THÊM): `tp_hd_pl.la_cp`. Ô chọn gói khi tạo HĐ ở TĐ2: bỏ "➕ Phát sinh ngoài TĐ1 (TĐ1 = 0)" – phát sinh ngoài TĐ1 nhập bằng
  "+ Thêm PL" / "+ Chi phí khác" trong HĐ đã có. HĐ đã tạo theo cách cũ (phat_sinh) vẫn tính như trước.

## V03.18.11.26 – Hộp HĐ đầu vào: 2 nút riêng "+ Thêm PL" và "+ Chi phí khác" (không gắn HĐ)
- "+ Thêm PLxx": phụ lục của HĐ (cộng vào giá trị HĐ, thanh toán theo HĐ). "+ Chi phí khác": dòng chi phí riêng cùng nhóm (không cộng vào
  giá trị HĐ, không thanh toán theo HĐ, tính vào chi phí dự án), hiện ở bảng "Chi phí khác (không gắn HĐ)" trong hộp. Cả 2 có ở 3 tab,
  cùng quy tắc phát sinh theo TĐ (thêm ở TĐ2 không tính TĐ1; TĐ3 không tính TĐ1, TĐ2).
- Kho dữ liệu (chỉ THÊM): `chi_phi.tp_ref` (nhập từ hộp HĐ nào – chỉ để hiện kèm). Nhóm Thầu phụ: dòng lẻ chỉ ghi được khi nhập từ nút này.
- Mục phát sinh TĐ2 ghi chú "không tính vào TĐ1" dưới số ký. Kiểm tra: kiem-tra-goi 211/0, tester 4598/0, cả PostgreSQL.

## V02.18.11.26 – Mục chi phí phát sinh theo TĐ (phụ lục HĐ đầu vào hoặc chi phí không gắn HĐ)
- Kho dữ liệu (chỉ THÊM): `tp_hd_pl.td_ps`, `chi_phi.td_ps` = phát sinh tại TĐ (trống = TĐ1 -> số cũ không đổi).
- Quy tắc: thêm ở TĐ1 -> tính từ TĐ1 (TĐ2 = TĐ1, TĐ3 = TĐ2) · thêm ở TĐ2 -> không tính TĐ1, tăng / giảm ở TĐ2, TĐ3 = TĐ2 ·
  thêm ở TĐ3 -> không tính TĐ1, TĐ2 (giá trị nhập = số quyết toán, khoá như quy tắc TĐ3).
- Hộp HĐ đầu vào: nút "+ Thêm PLxx" ở cả 3 tab (ghi "phát sinh TĐk"), nhãn "Phát sinh TĐk", dòng chỉ hiện từ TĐ phát sinh; mục TĐ3 nhập ở cột TĐ3.
- Chi phí không gắn HĐ (form Chi phí): dòng thêm ở tab TĐ2 / TĐ3 = phát sinh TĐ đó (có dòng nhắc ở form, nhãn ở bảng chi tiết).
- Báo cáo: `tpLine` theo td_ps; chi phí khác theo TĐ (`khac_td`, `khac_b1_td`, `cp_khac_td`) dùng ở mục I / IV, giá vốn, số TĐ1 tự tính.

## V01.18.11.26 – Giao diện vừa với màn hình rời 22–27" (24" không còn bị quá to)
- Nguyên nhân: V14.17 phóng to theo độ rộng (1920px -> 128%, 2200px -> 140%) – hợp với Mac Retina nhưng màn rời thường bị to quá.
- Nay: màn hình mật độ điểm ảnh thường (≤ 1,49 – màn rời, Windows 100–125%): không phóng chữ (≥ 2200px chỉ 112%), nới vùng nội dung
  1320 -> 1520px (≥ 1600px) / 1680px (≥ 1880px). Màn hình mật độ cao (Mac 14"/16", laptop 2K/3K) giữ nguyên như V14.17.
- Kiểm tra: 24" 1920, 27" 2560, Mac 14"/16" Retina, Windows 1536 @125%, laptop 1366, iPhone 13 – không tràn ngang, không lỗi trang.

## V23.17.11.26 – Dashboard: cân đối khối IV, đổi TĐ không xô lệch
- Khối IV: nhãn số lớn 1 dòng "Lợi nhuận TĐk · tỷ suất" (như khối I); so sánh với TĐ1 + tỷ suất TĐ1 → TĐk xuống dòng ghi chú dưới cột; tiêu đề phụ ngắn "Ký HĐ → điều chỉnh → quyết toán".
- Thẻ trên: dòng phụ cố định 2 dòng. Đo 1366 / 1512 / điện thoại: chiều cao 4 khối + 3 thẻ và vị trí nút TĐ không đổi khi bấm TĐ1 / TĐ2 / TĐ3. tester ĐẠT, không tràn.

## V22.17.11.26 – Xoá khoản / đợt điều chỉnh ghi sai (trong hộp chi tiết khoản)
- Bấm tên khoản → hộp chi tiết: nút "Xoá khoản" (xoá dự trù + các đợt điều chỉnh; các lần chi giữ lại, chuyển thành "chi chưa gắn khoản"), nút "Xoá" từng đợt điều chỉnh. Nhóm đã quyết toán: khoá, báo cách mở.
- Thử: khoản sai 100 +20 −5, chi 30 → gián tiếp 285 → xoá đợt +20: 265 → xoá khoản: 200 (chi 30 còn, không gắn khoản). tester ĐẠT.

## V21.17.11.26 – Điều chỉnh khoản TĐ2: nhập SỐ CUỐI, hệ thống tự tính phần tăng / giảm
- ② Dự trù / khoản · TĐ2 · ± Điều chỉnh: ô "Số tiền TĐ2" = số cuối của khoản; hiện "Hiện tại x → chênh ±y" khi gõ; lưu 1 đợt = chênh lệch (nội dung tự ghi "Điều chỉnh thành …"); bằng số hiện tại thì báo không đổi.
- Thử: 150 → 200 → 295 → 180 → 200, TĐ2 khoản đúng từng lần. tester, kiem-tra-goi ĐẠT.

## V20.17.11.26 – Trang Chi phí: "Bảng để xem – Form để nhập" (người dùng duyệt)
- Khung "Nhập chi phí" 1 chỗ, 3 lựa chọn: ① Chi thật (form gốc, ô "Thuộc gói / khoản") · ② Dự trù / khoản (TĐ1 thêm khoản · TĐ2 chọn khoản ± điều chỉnh / đóng / mở hoặc "Khoản mới (phát sinh TĐ2)" · TĐ3 chốt số) · ③ Dự trù nhanh (% / số / công thức). Mỗi lựa chọn 1 dòng hướng dẫn; ghi "Đang nhập cho TĐk".
- Bảng "Nhóm chi phí" chỉ để xem, mặc định gọn 3 khối I / II / III; ▸ khối → nhóm → khoản (1 dòng, nhãn nhỏ: phát sinh TĐ2 / còn dự trù / đã chốt (TĐ3) / đã đóng). Bấm tên khoản → hộp chi tiết (dự trù, đợt điều chỉnh, lần chi, số chốt) + nút "Điều chỉnh / chốt khoản này", "Ghi chi cho khoản này" (đưa lên form, điền sẵn).
- Bỏ nút trên dòng bảng và ô nhập trong bảng. Công thức không đổi. tester 4706, kiem-tra-goi 211 ĐẠT; không tràn.

## V19.17.11.26 – Khoản gián tiếp / tài chính: xem chi tiết (▸) + thêm khoản phát sinh ở TĐ2
- Bấm ▸ ở khoản (bảng Nhóm chi phí): dự trù TĐ1, từng đợt điều chỉnh TĐ2, từng lần chi (ngày, đối tác, số CT), số chốt TĐ3.
- Tab TĐ2: "+ Thêm khoản phát sinh TĐ2" (VD: lương các tháng tiếp theo) = khoản TĐ1 = 0 + đợt điều chỉnh của khoản; nhãn "Phát sinh TĐ2".
- Thử đúng tình huống: TĐ1 dự trù lương T10 150 → TĐ2 chi T10 150 + phát sinh T11 145 → TĐ3 chốt T11 140: gián tiếp 140→290 / 465 / 460 (đúng). tester 4612, kiem-tra-goi 211 ĐẠT.

## V18.17.11.26 – Bảng "Nhóm chi phí" chia 3 khối I / II / III; ô dự trù + thêm khoản chuyển vào "Thêm chi phí"
- Bảng HĐ đầu vào (Nhóm chi phí): I. CHI PHÍ TRỰC TIẾP (= thẻ; HĐ CĐT → loại, mua lẻ, dòng "Chi phí trực tiếp khác" để cộng khớp) · II. GIÁN TIẾP · III. TÀI CHÍNH (từng khoản: TĐ, ± so TĐ trước, còn lại, nút Sửa / ± Điều chỉnh / Đóng / Chốt số ngay trên dòng; chi chưa gắn khoản; dự trù số nhập). Tổng cuối = I + II + III = thẻ tổng.
- Khung ô dự trù + "+ Thêm khoản" nằm cuối khung "Thêm chi phí". Khi lọc / tìm HĐ: chỉ hiện phần HĐ như cũ.
- tester 4565, kiem-tra-goi 211 ĐẠT; không tràn.

## V17.17.11.26 – Ô dự trù: bỏ nút Theo khoản / Số nhập, bỏ chữ ví dụ; khung cân đối cố định
- Ô có số → dùng số nhập; để trống (TĐ1) + Lưu → về cộng theo khoản (xoá số cũ). Đang theo khoản thì ô hiện trống, bên cạnh ghi "= x theo khoản".
- Khung 1 hàng cố định: tiêu đề | gián tiếp | tài chính | Lưu (ô nhập 150px, không nhảy dòng); điện thoại xếp dọc. kiem-tra-goi 211, tester 4565 ĐẠT; không tràn.

## V16.17.11.26 – Ô dự trù thông minh (số / % / công thức) + chọn Theo khoản / Số nhập (hết xung đột)
- Ô gián tiếp / tài chính: gõ 150tr, 1,2 tỷ, 150.000.000, 7% (× doanh thu), 150tr+155tr, 1900tr*7%… (tự tính, xem trước khi gõ, báo lỗi nếu sai; không dùng eval). Lưu kèm công thức để hiện lại (ct_*).
- Khối có khoản: mặc định THEO KHOẢN (cộng khoản); nút "Theo khoản / Số nhập" chọn rõ (cach_gt / cach_tc); gõ số mới rồi Lưu → tự chuyển Số nhập. Khối chưa có khoản: dùng số nhập như trước.
- Kho dữ liệu: du_an thêm ct_gt1/2, ct_tc1/2, cach_gt, cach_tc (chỉ THÊM). DA-05 (7% + 3 khoản) nay mặc định theo khoản.
- kiem-tra-goi 211 ĐẠT (bước 13–13d), tester 4565 ĐẠT; không tràn.

## V15.17.11.26 – Dự trù gián tiếp / tài chính: nhập % HOẶC số tiền, không khoá khi có khoản; bảng chi tiết nối số
- Ô dự trù mỗi khối: chọn đơn vị % (× doanh thu) hoặc đ (số net). Có nhập → TĐ1, TĐ2 khối lấy số này (cả khi đã có khoản; khoản để theo dõi, có dòng "Dự trù đang dùng" + chênh). TĐ2 trống = theo TĐ1. TĐ3 = thực chi (khoản chốt = số chốt), không còn bị % đè.
- Kho dữ liệu: du_an thêm tien_gt1/2, tien_tc1/2 (chỉ THÊM). API ty-le nhận tien_* (≥ 0; có số thì bỏ %).
- Bảng chi tiết chi phí (trang Chi phí) gián tiếp / tài chính: "Tổng" = chi phí khối tại TĐ (= thẻ, báo cáo); dưới bảng có dòng các khoản dự trù, dự trù đang dùng, chi phí khối; dòng cuối đổi tên "Chi phí đã ghi (thực chi)".
- kiem-tra-goi 187 ĐẠT (sửa bước 13: % vẫn dùng khi có khoản; thêm 13b số tiền 200), tester 4565 ĐẠT; không tràn.

## V14.17.11.26 – Giao diện tự phóng to theo màn hình máy tính rộng (Mac, Win)
- style.css: --uiz theo độ rộng (≥1420: 1,05 · 1500: 1,09 · 1600: 1,14 · 1700: 1,2 · 1900: 1,28 · 2200: 1,4); phóng thanh tiêu đề + nội dung + chân trang (zoom), hộp thoại / gợi ý ngoài vùng phóng giữ nguyên; bản đồ trả về tỷ lệ gốc (bấm / kéo đúng). Dashboard: bảng danh mục + bản đồ luôn xếp dọc.
- Đo 1280×800, 1366×768, 1440×900, 1512×982 (Mac 14"), 1728×1117 (Mac 16"), 1920×1080, 2560×1440: không tràn ngang, bản đồ mở đúng điểm, hộp chọn kỳ trong màn hình. Dưới 1420px giữ nguyên. tester ĐẠT.

## V13.17.11.26 – Mục III: bỏ chữ "mới nhất" ở tiêu đề cột cho gọn
- Cột "Doanh thu" / "Chi phí" (rê chuột xem giải thích thời điểm mới nhất), ghi chú dưới bảng gọn lại. 1366px / 1280px: bảng vừa khung, không phải kéo ngang. tester 4518 ĐẠT.

## V12.17.11.26 – Mục I: bỏ mũi tên dưới số; sổ được từng văn bản HĐ gốc / PL dưới mỗi HĐ
- Bỏ ▲▼ dưới số (V11.17). Nút ▸ ở từng HĐ: sổ HĐ gốc, PL01, PL02… với doanh thu tại TĐ đang chọn (TĐ3 văn bản chưa có số QT = TĐ2); HĐ quyết toán theo hồ sơ cũ có thêm dòng "Chênh lệch quyết toán theo hồ sơ" để cộng khớp.
- Máy chủ: hds[].vb (gt / sv × 3 TĐ từng văn bản). Thụt lề nhích trái (cấp 2: 16px, cấp 3: 32px). tester 4518–4612 ĐẠT, không tràn.

## V11.17.11.26 – Mục I: mức thay đổi so TĐ trước ngay dưới số DT / CP; thẳng hàng tên khối
- TĐ2 / TĐ3: dưới số doanh thu, chi phí của dự án, khối (trực tiếp / gián tiếp / tài chính) và từng HĐ ghi ▲ +x / ▼ −x so TĐ trước (DT tăng xanh, CP tăng đỏ) → PL quyết toán lệch nhìn thấy ngay. Tên 3 khối thẳng hàng. tester 4612 ĐẠT, không tràn.

## V10.17.11.26 – Chi tiết lợi nhuận = bảng tổng LN dự án TĐ1 / TĐ2 / TĐ3
- Bỏ dòng Lãi gộp / (−) gián tiếp / (−) tài chính (số âm gây hiểu nhầm) và nút mở; mỗi dự án 1 dòng: LN TĐ1 · TĐ2 · TĐ3 · Tỷ suất TĐ1 → TĐ3 · Tăng / giảm · Thực tế. tester 4612 ĐẠT.

## V09.17.11.26 – Mục I, IV: mặc định thu gọn dòng con dưới dự án; sửa số thứ tự
- Bảng chỉ hiện dòng dự án; bấm ▸ ở dự án mở 3 khối (Trực tiếp / Gián tiếp / Tài chính), bấm ▸ ở Chi phí trực tiếp mở các HĐ (trạng thái dùng chung mục I, IV; BST.iv_hd_mo thay iv_hd_dong).
- Số thứ tự mục I: Trực tiếp x.1 · HĐ x.1.1… · Gián tiếp x.2 · Tài chính x.3. tester 4612 ĐẠT, không tràn.

## V08.17.11.26 – Chi tiết lợi nhuận gọn lại · ô tiêu đề Báo cáo nền gradient navy → teal
- Chi tiết lợi nhuận: 1 hàng tiêu đề; mỗi TĐ 1 cột LN; tỷ suất gom 1 cột "TĐ1 → TĐ3"; Tăng / giảm TĐ3 so TĐ1 chỉ ghi số (bỏ %); dòng trừ = 0 ghi "–"; ghi chú cách đọc 1 dòng.
- Ô tiêu đề Báo cáo: nền gradient như thanh tiêu đề, chữ trắng (in vẫn nền trắng). tester 4612 ĐẠT, không tràn.

## V07.17.11.26 – Mục IV › Chi tiết lợi nhuận: cùng cơ cấu mục I / IV chi phí
- Rà số DA-01..05 trên web (ảnh người dùng): cộng HĐ − gián tiếp − tài chính = LN dự án ở cả 3 TĐ, cột LN TĐ3 − TĐ1, Thực tế, tổng cộng đều khớp.
- Dưới mỗi dự án: Lãi gộp (sau chi phí trực tiếp) [▸ / ▾ sổ các HĐ + (−) trực tiếp chưa gắn HĐ] → (−) Chi phí gián tiếp → (−) Chi phí tài chính; dự án nào cũng đủ 3 dòng. tester 4612 ĐẠT, không tràn.

## V06.17.11.26 – Mục IV › Chi tiết chi phí: như mục I
- Mọi dự án đủ 3 khối (Trực tiếp · Gián tiếp · Tài chính, chưa có = 0); dòng Chi phí trực tiếp có nút ▸ / ▾ sổ / gọn các HĐ (dùng chung với mục I, mặc định gọn). tester 4612 ĐẠT, không tràn.

## V05.17.11.26 – Bảng khoản gián tiếp / tài chính có nút mở / thu gọn
- Mặc định gọn: 1 dòng tóm tắt (Gián tiếp x (n khoản) · Tài chính y) + nút "Mở ra"; nhớ theo máy; đang nhập điều chỉnh / chốt thì luôn mở. tester 4612 ĐẠT, không tràn.

## V04.17.11.26 – Chi phí gián tiếp, tài chính nhập theo KHOẢN (như HĐ thầu phụ)
- Trang Chi phí: bảng "Khoản chi phí gián tiếp, tài chính": TĐ1 thêm khoản (nhóm + tên + dự trù) · TĐ2 "± Điều chỉnh" theo khoản / "Đóng khoản" · TĐ3 "Chốt số" (trống = thực chi). Cột Đã chi = chi phí ghi có "Gắn vào gói" = khoản. Dòng "Chi chưa gắn khoản" để cộng khối = thẻ.
- Công thức (lib/report.js `duTruNhom`): TĐ2 khoản = max(đã chi, dự trù + điều chỉnh của khoản) (đóng = đã chi) · TĐ3 khối B2/B3 = thực chi, khoản có chốt = số chốt · khối đã có khoản → bỏ % (V10). Gói / khoản B2, B3 không tính vào HĐ CĐT, không hiện ở bảng HĐ đầu vào.
- Kho dữ liệu: du_tru thêm goi_ref (điều chỉnh của khoản), gt_chot (số chốt TĐ3) – chỉ THÊM. API: POST du-tru nhận goi_ref; PUT /du-tru/:id nhận gt_chot.
- DA-01..05 thật chưa có gói gián tiếp / tài chính → số không đổi. kiem-tra-goi 174 ĐẠT (thêm 7 tình huống khoản), tester 4612 ĐẠT, 0 LỖI; máy tính + điện thoại không tràn.

## V03.17.11.26 – Mục I dòng khối chỉ ghi chi phí + sổ / gọn HĐ; bỏ bảng mục II; bỏ tab Tổng quan
- Mục I: dòng "Chi phí trực tiếp" chỉ ghi chi phí (doanh thu ở dòng dự án và từng HĐ); nút ▸ / ▾ để sổ / gọn chi tiết các HĐ (mặc định gọn).
- Mục II: bỏ bảng từng dự án, giữ 3 ô Dòng thu / Dòng chi / Còn lại (bấm số xem chi tiết).
- Báo cáo theo công trình: bỏ tab Tổng quan (mở mặc định tab Doanh thu); nút "Tiền thực tế" hiện bảng tiền trên đầu tab đang mở.
- tester 4565 ĐẠT, 0 LỖI; máy tính + điện thoại không tràn.

## V02.17.11.26 – Mục I: dự án nào cũng đủ 3 khối; bỏ cột "± LN so TĐ trước"
- Mọi dự án (kể cả DA-01..04) hiện Chi phí trực tiếp / Chi phí gián tiếp / Chi phí tài chính; chưa có = 0.
- Dòng gián tiếp, tài chính chỉ ghi chi phí (bỏ doanh thu 0, lợi nhuận âm, tỷ lệ). Bỏ cột "± LN so TĐ trước" (thay đổi xem ở thẻ phía trên).
- tester 4565 ĐẠT, 0 LỖI; máy tính + điện thoại không tràn.

## V01.17.11.26 – Mục I: chia theo cơ cấu Chi phí trực tiếp / Gián tiếp / Tài chính (cả 3 TĐ)
- Dưới mỗi dự án: dòng **Chi phí trực tiếp** (cộng các HĐ: DT | CP trực tiếp | lãi gộp) → các HĐ (thụt vào) + Trực tiếp chưa gắn HĐ / ĐC cả nhóm → **Chi phí gián tiếp** → **Chi phí tài chính**. Lãi gộp − gián tiếp − tài chính = LN dự án.
- Bỏ cách chia gián tiếp / tài chính vào HĐ (V13.16). Dòng Chi phí trực tiếp = số "Trực tiếp" trên thẻ. Dự án không có gián tiếp / tài chính: giữ như cũ (chỉ các HĐ).
- tester 4565 ĐẠT, kiem-tra-goi 85 ĐẠT, 0 LỖI; máy tính + điện thoại không tràn.

## V13.16.11.26 – Mục I TĐ1, TĐ2: chia chi phí gián tiếp + tài chính vào từng HĐ theo tỷ lệ doanh thu HĐ
- Cộng chi phí các HĐ = chi phí dự án (trước đây thiếu phần gián tiếp / tài chính). Rê chuột ô chi phí HĐ xem phần được chia. TĐ3 giữ dòng riêng (thực chi), mũi tên TĐ3 so với TĐ2 chưa chia.
- Ví dụ DA-05 (7% + 3% = 190): HĐ 1012 nhận 50 → 300; HĐ 1011 nhận 140 → 1.040; cộng 1.340. tester 4612 ĐẠT, 0 LỖI.

## V12.16.11.26 – Mục I: TĐ1, TĐ2 gộp gián tiếp / tài chính vào chi phí, tách trên thẻ
- Thẻ "Chi phí" mục I (TĐ1, TĐ2): thêm dòng Trực tiếp · Gián tiếp · Tài chính (cộng = tổng thẻ).
- Bảng mục I: TĐ1, TĐ2 không hiện dòng con "Chi phí gián tiếp / tài chính" (đã gộp trong chi phí dự án, rê chuột ô chi phí dự án để xem); TĐ3 hiện riêng như cũ.
- Mục IV (3 TĐ chung 1 bảng) giữ nguyên. tester 4612 ĐẠT, 0 LỖI; máy tính + điện thoại không tràn.

## V11.16.11.26 – Khung "Dự trù theo % doanh thu" làm lại cho đẹp
- 2 ô Chi phí gián tiếp / Chi phí tài chính có vạch màu trùng thẻ phía trên (xanh ngọc / tím), ô % gọn (không lặp "%"), số tiền tương ứng cùng màu, ghi chú 1 dòng. Điện thoại: mỗi ô 1 hàng, không tràn.

## V10.16.11.26 – Chi phí gián tiếp, tài chính: TĐ1, TĐ2 theo % doanh thu (nhập tay); TĐ3 = thực chi
- Trang Chi phí (tab TĐ1 / TĐ2): ô "Dự trù theo % doanh thu" – gián tiếp %, tài chính % → = % × doanh thu cùng TĐ (trước VAT). TĐ2 trống = theo % TĐ1. Trống TĐ1 = tính như cũ (DA-01..04 không đổi tới khi nhập).
- TĐ3 (quyết toán): gián tiếp, tài chính = thực chi (chi phí đã ghi). Tiền chi thật luôn vào thực chi mục II (không đổi).
- Kho dữ liệu: du_an thêm pt_gt1, pt_gt2, pt_tc1, pt_tc2 (chỉ THÊM). API PUT /du-an/:id/ty-le (qua luồng Duyệt, quyền HĐ). Máy chủ: chi phí theo nhóm / khối (`cp_td_nhom`, `dtru`) đã gồm dự trù % → mục I–IV, Dashboard, trang Chi phí cùng số.
- kiem-tra-goi: 10% / 5% → CP 945 / 970 / 760, TĐ2 12% → 1.002, xóa % → 760 / 770 / 760, thực chi không đổi, chặn > 100%: 85 ĐẠT, 0 LỖI. tester 4612 ĐẠT. Các bảng con vẫn cộng khớp dòng dự án.

## V09.16.11.26 – Chi tiết lợi nhuận gọn chữ
- Cột "Chênh lệch TĐ3 − TĐ1" → "LN TĐ3 − TĐ1" (rê chuột giải thích); không đổi để trống (bỏ "● Không đổi"); có đổi ghi ▲ +x (+y%) / ▼ −x (−y%). Bỏ "—" ở cột tỷ suất các dòng trừ. Ghi chú cuối bảng rút còn 1 dòng ngắn.

## V08.16.11.26 – Mục IV › Chi tiết lợi nhuận: bỏ dòng "Chi phí chung", trừ dần theo khối
- Dưới các HĐ (lãi gộp HĐ = DT HĐ − chi phí trực tiếp HĐ): (−) Trực tiếp chưa gắn HĐ · (−) Chi phí gián tiếp · (−) Chi phí tài chính = lợi nhuận dự án. Cột Thực tế chia theo tiền thật từng khối. Cùng tên, cùng số mục I, II, IV chi phí. Phân bổ theo tỷ lệ chỉ ở phần rê chuột (tham khảo), không đưa vào số chính.
- Kiểm tra: dòng con = dòng dự án (LN TĐ1/2/3 + Thực tế), trước & sau VAT, mọi dự án mẫu. tester 4565 · kiem-tra-goi 47 ĐẠT, 0 LỖI.

## V07.16.11.26 – Tổng quan công trình: thu gọn Việc cần xử lý, Mốc thời gian · "Tiền về x khoản"
- 2 phần mặc định thu gọn, bấm tiêu đề để mở. Mốc thời gian: "Tiền về 2 lần" → "Tiền về 2 khoản" (đếm số lần nhận tiền trong tháng, không phải đợt số 2); điều chỉnh ghi "x đợt".

## V06.16.11.26 – Báo cáo theo công trình › Tổng quan làm lại (không lặp mục I–IV)
- Bỏ: bảng Chi phí TĐ1, biểu đồ DT–CP–LN (sai, thiếu cột CP), vòng tròn cơ cấu chi phí (1.440 không khớp số nào), khung công nợ theo kỳ.
- Mới: (1) Sức khỏe dự án – % thời gian đã qua · % giá trị hoàn thành · tiền về / GTHT · đã chi / CP TĐ3 + câu kết luận tự động (chậm tiến độ / chậm thu / chi nhanh / ứng vốn / cân đối);
  (2) Việc cần xử lý – HĐ đầu vào chưa nhập số QT, chi phí trực tiếp chưa gắn HĐ CĐT, tiền về chưa gắn HĐ, HĐ đã nghiệm thu chưa thu tiền + cảnh báo hệ thống; bấm mở đúng chỗ;
  (3) Dòng tiền lũy kế theo tháng (tiền về, đã chi, còn lại); (4) Mốc thời gian – mỗi tháng 1 dòng (ký HĐ/PL, điều chỉnh, nghiệm thu, tiền về, quyết toán).
- Đầu thẻ: "Tiến độ x%" (nhập tay, DA-05 đang 0%) → "Hoàn thành" = GTHT ÷ DT TĐ3 tự tính.
- tester 4565 ĐẠT (có dự án thử), 0 LỖI; bấm việc cần xử lý mở đúng tab; điện thoại không tràn.

## V05.16.11.26 – Thẻ Chi phí mục I: bỏ dòng "HĐ đầu vào · Dự trù"
- Dòng này chỉ tách 1 phần chi phí (thiếu gián tiếp, tài chính) nên cộng không ra số lớn → bỏ hẳn (người dùng chọn). Giữ: % / so với TĐ trước / cảnh báo văn bản chưa có số QT. Thẻ Doanh thu giữ dòng "HĐ · PL".
- tester 4518 ĐẠT, 0 LỖI; điện thoại không tràn.

## V04.16.11.26 – Bỏ chốt TĐ: TĐ1 = số hệ thống tự tính, không làm tròn
- Lý do dòng "Chênh lệch với số chốt TĐ1" (DA-05: 50): KHÔNG phải số chốt (DA-01..05 đều chưa chốt TĐ nào – đã kiểm tra trên web), mà do dự án chưa chốt bị làm tròn chi phí TĐ1 sau VAT tới 0,1 tỷ (1.450 → 1.500).
- Mục I / III / Dashboard / bảng chi tiết dòng tiền: TĐ1 lấy `bTd1He` = cùng công thức mục IV (doanh thu HĐ + PL ký; chi phí = HĐ đầu vào ký + gói + chi phí gián tiếp, tài chính), trước & sau VAT, không làm tròn. Bỏ chữ "đã chốt TĐ1", dấu (*), dòng chênh lệch số chốt.
- Báo cáo theo công trình: bỏ nút + Chốt / Sửa TĐ. Dữ liệu chốt cũ (bảng thoi_diem) không xóa, chỉ không dùng.
- Kiểm tra: TĐ1 mục I = mục IV ở mọi dự án (trước & sau VAT); dòng con = dòng dự án mục I, II ở TĐ1–3. tester 4518 · kiem-tra-goi 47 ĐẠT, 0 LỖI.

## V03.16.11.26 – Mục I, II: tách dòng "Chi phí chung – không gắn HĐ" thành các dòng rõ tên
- Dưới mỗi dự án (sau các HĐ CĐT): Trực tiếp chưa gắn HĐ (cần gắn HĐ) · Chi phí gián tiếp · Chi phí tài chính · Điều chỉnh / quyết toán cả nhóm (TĐ2, TĐ3) hoặc Chênh lệch với số chốt TĐ1 (TĐ1) · Doanh thu / Tiền về chưa gắn HĐ (nếu có). Rê chuột: giải thích + từng nhóm.
- Máy chủ: `cp_chung`, `tien_chung` thêm khối (B1/B2/B3). Mục II chia theo tỷ lệ tiền thật để cộng đúng dòng dự án.
- Kiểm tra: dòng con = dòng dự án ở mục I (TĐ1, 2, 3) và mục II cho mọi dự án mẫu. tester 4518 · kiem-tra-goi 47 ĐẠT, 0 LỖI; điện thoại không tràn.

## V02.16.11.26 – Mục IV: TĐ2 gộp 1 cột, bấm xem các lần tăng / giảm (doanh thu + chi phí)
- Chi tiết doanh thu và Chi tiết chi phí chỉ còn 3 cột TĐ1 · TĐ2 · TĐ3 (bỏ cột con theo văn bản ở TĐ2).
- Bấm số TĐ2 (dự án, HĐ CĐT, khối chi phí) → hộp: TĐ1 → TĐ2, số lần tăng / giảm, từng đợt (văn bản, nội dung, ngày, ±), dòng còn lại = thay gói bằng HĐ ký thật / phát sinh / đóng gói (chi phí) hoặc PL ký thêm ở TĐ2 (doanh thu). Máy chủ thêm `dt_dc`, `cp_dc` (chỉ đọc).
- Kiểm tra dự án thử: chi phí HĐ H1 0,40 → 0,36 = +0,03 (TP1) −0,07 (thay gói); doanh thu H1 1,00 → 1,10 = 1 lần tăng +0,10. tester 4518 · kiem-tra-goi 47 ĐẠT, 0 LỖI.

## V01.16.11.26 – Bỏ ma trận kế hoạch · Chi phí TĐ1 gồm gián tiếp + tài chính · Mục IV tách khối · % trên thẻ mục I
- Báo cáo theo công trình › Tổng quan: bỏ ma trận TĐ1–TĐ3 (số cũ không khớp mục I); chỉ giữ dòng gọn "Số chốt thời điểm" với nút + Chốt / Sửa (mục I TĐ1 vẫn dùng số chốt).
- Bảng "Chi phí kế hoạch" → "Chi phí thời điểm 1 – gồm dự trù gián tiếp + tài chính": theo khối / nhóm tại TĐ1, cùng số mục I TĐ1. Máy chủ thêm `cp_td_nhom` (chi phí từng nhóm × TĐ1–3, đã chi) – tổng nhóm = chi phí dự án ở mọi dự án, 3 TĐ, trước & sau VAT.
- Mục IV › Chi tiết chi phí: dưới dự án tách Chi phí trực tiếp (→ từng HĐ CĐT + "Trực tiếp chưa gắn HĐ") · Chi phí gián tiếp · Chi phí tài chính; rê chuột khối xem từng nhóm.
- Đã chi theo HĐ CĐT (mục II, IV) tính cả mua lẻ gắn gói của HĐ đó; dòng chi phí chung mục II không còn đếm phần này.
- Mục I: % hiện cạnh số lớn (chi phí / doanh thu, tỷ suất LN), gọn ghi chú (HĐ đầu vào · Dự trù 1 dòng).
- Điểm khôi phục đầu phiên: `phien-16.11.26-08h18`. tester 4518 ĐẠT · kiem-tra-goi 47 ĐẠT, 0 LỖI; điện thoại không tràn ngang.

## V29.12.11.26 – Mục II tách dòng chi phí chung · phân bổ chi phí chung cho từng HĐ (tham khảo)
- Mục II: rê chuột dòng "Chi phí chung – không gắn HĐ" thấy tách tiền thật sau VAT: chi phí đã ghi theo nhóm (lương, tài chính, lãi vay…), đã trả HĐ đầu vào chưa gắn HĐ CĐT, tiền về chưa gắn HĐ. Máy chủ trả thêm `tien_chung` (chỉ đọc).
- Mục I, II: rê chuột tên từng HĐ thấy phần chi phí chung chia cho HĐ đó (mục I theo tỷ lệ doanh thu TĐ đang chọn, mục II theo tỷ lệ dòng thu) và lợi nhuận / còn lại sau phân bổ. Chỉ tham khảo, không đổi số trên bảng.
- Đối chiếu 12 dự án mẫu: tổng các khoản tách = dòng chi phí chung mục II. tester 4518 ĐẠT · kiem-tra-goi 47 ĐẠT, 0 LỖI.

## V28.12.11.26 – Dòng "Chi phí chung – không gắn HĐ" ở Báo cáo, rê chuột thấy tách khoản
- Mục I, II: dòng con cuối dưới dự án đổi tên "Chi phí chung – không gắn HĐ" khi chỉ có chi phí (còn doanh thu / tiền về chưa gắn HĐ thì giữ "Chưa phân theo HĐ").
- Rê chuột mục I: tách theo nguồn tại TĐ đang chọn – từng nhóm chi phí đã ghi (lương, tài chính, lãi vay…), gói / HĐ đầu vào chưa gắn HĐ CĐT, điều chỉnh – quyết toán cả nhóm, TĐ1: chênh lệch với số đã chốt. Máy chủ trả thêm `cp_chung` (chỉ đọc, không đổi số).
- Kiểm tra DA-05 thật (web quanlytaichinh, tài khoản test, chỉ đọc): 300 = lương 200 + chi phí tài chính 100, dữ liệu đúng.
- Đối chiếu: phần tách cộng đúng phần không gắn HĐ ở mọi dự án mẫu (TĐ2/3, trước & sau VAT). tester 4518 ĐẠT · kiem-tra-goi 47 ĐẠT, 0 LỖI.

## V27.12.11.26 – Mua lẻ gắn vào gói chi phí (chống tính trùng)
- Dòng chi phí mua lẻ có ô **Gắn vào gói** (chỉ gói cùng nhóm, gói chưa đóng). Kho dữ liệu: thêm cột `chi_phi.goi_id` (chỉ THÊM).
- Cách tính: TĐ1 = giá trị gói (mua lẻ gắn gói không cộng thêm) · TĐ2/TĐ3 = mua lẻ thực + phần gói chưa mua hết (gói − mua lẻ, không âm); gói đóng / đã gắn HĐ: chỉ mua lẻ thực. Áp dụng đồng bộ Báo cáo (tổng, theo HĐ CĐT), thẻ và bảng trang Chi phí.
- Mua lẻ CHƯA gắn gói tính như cũ → số DA-01..DA-04 và dữ liệu mẫu không đổi (tester 4518 ĐẠT, 0 LỖI).
- `kiem-tra-goi.js` thêm tình huống mua lẻ 50 rồi 180 gắn gói vật tư 200: CP 760/740/730 → 760/770/760; chặn gắn khác nhóm, gắn gói đã đóng. 47 ĐẠT, 0 LỖI.

## V26.12.11.26 – Dashboard khối IV: số lớn chạy theo TĐ đang chọn
- Số lớn khối IV = lợi nhuận TĐ đang chọn (TĐ1: lúc ký; TĐ2/TĐ3: tăng/giảm so với TĐ1), cột TĐ đang chọn được viền đậm. Báo cáo mục IV giữ nguyên. 4518 ĐẠT, 0 LỖI.

## V25.12.11.26 – Bộ tự kiểm tra gói chi phí – HĐ đầu vào – khóa thanh toán
- Mới: `scripts/kiem-tra-goi.js` (chỉ chạy máy thử, có ghi dữ liệu): tạo 1 dự án thử, nhập 2 HĐ CĐT (điều chỉnh, quyết toán), 3 gói (1 gói đóng), 3 HĐ đầu vào (gắn gói / phát sinh / có QT), điều chỉnh nhóm, chi phí lương, thanh toán; đối chiếu CP TĐ1/2/3 = 760/740/730, DT = 1500/1600/1580, chi phí theo từng HĐ CĐT, phần không gắn HĐ, khóa / khóa sổ (thanh toán thêm bị chặn khi đã trả đủ + đã QT). 19 ĐẠT, 0 LỖI.
- Sửa bộ đối chiếu `tester.js`: quy tắc khóa theo đúng hệ thống (trả đủ = khóa), trước đây dùng quy tắc cũ "có đợt thanh toán quyết toán". Dữ liệu mẫu: 4518 ĐẠT, 0 LỖI; thêm dự án thử: 4565 ĐẠT, 0 LỖI.

## V24.12.11.26 – Sửa lỗi: bấm nút TĐ trên Dashboard không đổi số
- Lỗi do bản V23: lệnh vẽ lại bị dính vào dòng ghi chú. Đã tách lại; bấm TĐ1/TĐ2/TĐ3 trên Dashboard đổi số ngay. Kiểm tra bằng bấm chuột thật. 4518 ĐẠT, 0 LỖI.

## V23.12.11.26 – Dashboard chạy đúng theo Báo cáo, dùng chung nút TĐ
- Nút TĐ1 / TĐ2 / TĐ3 trên Dashboard = nút TĐ mục I Báo cáo (bấm bên nào bên kia đổi theo; chọn 1 dự án tự nhảy TĐ mới nhất). Tên nút giống Báo cáo: Ký HĐ · Điều chỉnh · Quyết toán.
- 3 thẻ DT – CP – LN và khối I = đúng số mục I Báo cáo (TĐ1 = số chốt TĐ1, TĐ2/3 = mục IV), so với TĐ liền trước như mục I. Khối II = mục II, khối III + bảng Kế hoạch – Thực – Còn lại = mục III (mới nhất), khối IV = mục IV. Bảng dự án và Dashboard PDF theo cùng TĐ.
- Đối chiếu: tất cả dự án và DEMO-05, cả 3 TĐ, thẻ Dashboard = thẻ Báo cáo. Kiểm tra tổng 4518 ĐẠT, 0 LỖI.

## V22.12.11.26 – Dashboard: Kế hoạch – Thực – Còn lại và mục III luôn lấy số mới nhất
- Dashboard (và Dashboard PDF): bảng Kế hoạch – Thực – Còn lại và khối III Còn phải thu – chi không đổi theo nút TĐ nữa, luôn lấy số mới nhất (giống mục III Báo cáo). 3 ô DT – CP – LN và khối IV vẫn theo nút TĐ. Thử TĐ1/TĐ2/TĐ3: bảng giữ nguyên, khớp mục III Báo cáo. Tester 4.518 ĐẠT, 0 LỖI.

## V21.12.11.26 – Cập nhật trang Hướng dẫn theo các điều chỉnh cuối
- Hướng dẫn: nhập đợt HT/QT ngay trong bảng (Enter / Esc), nút "+ HĐ" cho gói chưa có HĐ, sửa giá trị ký HĐ gắn gói ở TĐ2, lưu xong giữ nguyên chỗ, Báo cáo tự nhảy TĐ mới nhất, bảng dự án → từng HĐ (+ dòng Chưa phân theo HĐ), mục III luôn lấy thời điểm mới nhất, Báo cáo theo công trình thu gọn mặc định. Mục III dùng bản V20 của phiên song song. Tester 4.518 ĐẠT, 0 LỖI.

## V20.12.11.26 – Báo cáo mục III: luôn lấy thời điểm mới nhất (bỏ nút TĐ1/TĐ2/TĐ3 ở mục III)
- Mới nhất = TĐ3 của từng dự án (có quyết toán lấy quyết toán, chưa có = TĐ2, chưa điều chỉnh = TĐ1). Đổi TĐ ở mục I không làm đổi mục III.
- Chữ "TĐ3" ở mục III đổi thành "mới nhất". Dashboard (thanh TĐ riêng) chưa đổi.

## V19.12.11.26 – Báo cáo: cả khu "Báo cáo theo công trình" mặc định thu gọn, mở ra tự theo dự án
- Bỏ nút ẩn ma trận (V18) – ma trận hiện như cũ. Cả khu "Báo cáo theo công trình" mặc định thu gọn (1 dòng, ghi dự án sẽ mở); ▸ mở / ▾ thu gọn, nhớ lựa chọn. Mở ra: hiện đúng dự án đang chọn ở Phạm vi, hoặc dự án đang làm ở Nhập liệu (Doanh thu / Chi phí) nếu Phạm vi = Tất cả; "← Về tổng quan" → lưới tất cả công trình. Mở từ trang Dự án vẫn mở thẳng khu này. Khi thu gọn, bản in không có khu này. Tester 4.518 ĐẠT, 0 LỖI.

## V18.12.11.26 – Báo cáo theo công trình: ẩn bảng "Ma trận kế hoạch 3 thời điểm"
- Tab Tổng quan của báo cáo công trình: bảng ma trận kế hoạch TĐ1/TĐ2/TĐ3 mặc định ẩn, nút ▸ / ▾ để xem / ẩn (nhớ lựa chọn). Khi ẩn thì bản in cũng không có bảng này. Tester 4.518 ĐẠT, 0 LỖI.

## V17.12.11.26 – Báo cáo: "Xem thêm n dự án" đếm đúng theo dự án
- Từ V14 bảng mục I–III có dòng HĐ con, nút "Xem thêm" đếm cả dòng con (VD 102 thay vì 2) và cắt giữa chừng dự án. Nay đếm theo dự án, dòng HĐ con ẩn / hiện theo dự án của nó. Đã so số mục II (dòng thu / chi / còn lại, trước & sau VAT) với bản V13: giống hệt. Tester 4.518 ĐẠT, 0 LỖI.

## V16.12.11.26 – Nút "+ HĐ" chỉ hiện ở gói chưa có HĐ
- Gói đã có HĐ gắn thì ẩn nút "+ HĐ" (thêm HĐ khác cho gói vẫn làm ở form Thêm chi phí). Tester 4.518 ĐẠT, 0 LỖI.

## V15.12.11.26 – Gói chi phí: nút "+ HĐ" tạo HĐ thật ngay từ bảng chi tiết
- Bảng chi tiết HĐ đầu vào (nhấp đúp nhóm), tab TĐ2: mỗi gói chưa đóng có nút "+ HĐ" → đóng hộp, điền sẵn form Thêm chi phí (nhóm của gói, Hình thức = Hợp đồng, Gói = gói đó, HĐ CĐT của gói), con trỏ ở Số HĐ. Gói đã có HĐ vẫn thêm được HĐ khác. Thử: gói Vật tư KC → HĐ-VT-01 gắn đúng gói + HĐ CĐT. Tester 4.518 ĐẠT, 0 LỖI.

## V14.12.11.26 – Báo cáo mục I, II: dự án (tổng) + từng HĐ CĐT (con)
- Mục I (DT – CP – LN theo TĐ) và mục II (Dòng tiền thực tế): dòng dự án có nút ▾ / ▸ (dùng chung với mục IV), dưới là từng HĐ CĐT: DT / CP / LN / ± LN so TĐ trước / tỷ lệ (mục I); dòng thu (tiền về của HĐ) / dòng chi (đã trả HĐ đầu vào của HĐ) / còn lại (mục II). Phần không gắn được HĐ hiện 1 dòng "Chưa phân theo HĐ" → tổng con luôn = dòng dự án. Số dự án không đổi. Tester 4.518 ĐẠT, 0 LỖI.

## V13.12.11.26 – Lưu số liệu không còn làm trang nhảy lên đầu; HT/QT nhập đợt ngay trong bảng
- Nguyên nhân nhảy: sau mỗi lần lưu, tín hiệu "số liệu vừa đổi" tải lại CẢ trang Doanh thu / Chi phí (ẩn phần thân trong chốc lát → trang ngắn lại → cuộn về đầu). Nay chỉ tải lại số liệu (loadRevenue / loadCost) và giữ vị trí cuộn (taiLaiGiuViTri) – áp dụng cả sau duyệt / hủy.
- Bảng 2 HT/QT: "+ Đợt" ở dòng HĐ và "+ Đợt tiếp theo / + Quyết toán" dưới bảng mở 1 dòng nhập ngay dưới HĐ (tên đợt điền sẵn, VAT theo HĐ, tự tính tiền VAT / sau VAT; Enter = Lưu, Esc = Bỏ) thay vì cuộn lên form. Đã thử 3 lần liên tiếp mỗi loại: khung bảng đứng yên. Tester 4.518 ĐẠT, 0 LỖI.

## V12.12.11.26 – Báo cáo IV: Chi phí và Lợi nhuận cũng theo dự án (tổng) + từng HĐ CĐT (con)
- Chi phí của 1 HĐ CĐT = HĐ đầu vào gắn HĐ CĐT đó (theo TĐ) + gói chi phí gắn HĐ CĐT đó (TĐ1 tạm tính; TĐ2/TĐ3 chỉ gói chưa có HĐ, chưa đóng, nhóm chưa QT); đã chi = đã trả HĐ đầu vào. Phần còn lại hiện 1 dòng "Chi phí chung – không gắn HĐ" (chi phí đã ghi, HĐ/gói chưa gắn, điều chỉnh / QT cả nhóm) = dự án − tổng các HĐ → luôn khớp. Lợi nhuận HĐ = DT HĐ − CP HĐ; dòng chung = − chi phí chung.
- Máy chủ chỉ THÊM cp_td cho từng HĐ. Thử: HĐ 1012 = gói VT 300 + HĐTP 350 = 650; HĐ 1011 = gói KC 300 → 2 HĐ 350; chung = điều chỉnh nhóm 20; tổng 950 / 1.020 khớp. Tester 4.518 ĐẠT, 0 LỖI.

## V11.12.11.26 – Báo cáo IV: chi tiết doanh thu = dự án (dòng tổng) + các HĐ CĐT (dòng con)
- Bảng "Chi tiết doanh thu với chủ đầu tư": mỗi dự án là dòng tổng (nền đậm, nút ▾ / ▸ thu gọn), dưới là từng HĐ: TĐ1, điều chỉnh theo văn bản, TĐ2, TĐ3 (mờ nếu HĐ chưa QT, "✓ QT" nếu đã QT), đã nhận, còn lại.
- Máy chủ chỉ THÊM td1 / td2 / pl cho từng HĐ (lib/report.js), không đổi số cũ. Đối chiếu: tổng các HĐ con = dòng dự án ở TĐ1/TĐ2/TĐ3, trước & sau VAT, 13 dự án – khớp hết. Tester 4.518 ĐẠT, 0 LỖI.

## V10.12.11.26 – HĐ đầu vào gắn gói / phát sinh: sửa giá trị ký ở tab TĐ2
- HĐ gắn gói hoặc phát sinh ngoài TĐ1 (ký ở TĐ2): trong bảng nhập chi tiết HĐ, tab TĐ2 cho sửa giá trị ký, ngày ký, VAT, ghi chú và thêm PL (cột đổi tên "Giá trị ký"). HĐ ký từ TĐ1 giữ như cũ (chỉ sửa ở TĐ1). TĐ1 của phần việc vẫn là giá trị gói. Đã kiểm tra: ký 350 → 330 + đợt +20 = TĐ2 350; Báo cáo TĐ1/TĐ2 400 / 450 đúng. Tester 4.518 ĐẠT, 0 LỖI.

## V09.12.11.26 – Báo cáo: vào trang / chọn dự án tự nhảy TĐ mới nhất
- Mỗi lần mở tab Báo cáo khi đang xem 1 dự án: mục I tự chuyển sang TĐ mới nhất của dự án (trước chỉ khi đổi dự án ở ô Phạm vi).
- TĐ mới nhất: TĐ3 khi đã có số quyết toán ở bất kỳ HĐ CĐT / HĐ đầu vào hoặc quyết toán nhóm chi phí; TĐ2 khi có điều chỉnh doanh thu / HĐ đầu vào / gói; còn lại TĐ1; hoặc TĐ đã chốt lớn hơn. Chỉ đổi TĐ đang xem, số liệu không đổi. Tester 4.518 ĐẠT, 0 LỖI.

## V08.12.11.26 – Tab Hướng dẫn
- Nút "Hướng dẫn" trên thanh menu (mọi vai trò). Trang tĩnh (views/index.html #tab-guide, CSS .gd-*): mục lục 5 phần + Bắt đầu nhanh 5 bước; 1. Quy tắc nhập liệu & số liệu (3 TĐ, quy tắc nhập số, cách tính chỉ tiêu, chú giải màu); 2. Nhập Doanh thu TĐ1/2/3 (+ ví dụ HĐ 1011, bảng HT/QT, tiền về); 3. Nhập Chi phí TĐ1/2/3 (gói, HĐ thật, điều chỉnh, quyết toán, thanh toán, bảng 3 lớp, ví dụ gói Kết cấu); 4. Xuất báo cáo; 5. Tính năng + bảng vai trò. Nút "Mở trang …" chuyển thẳng tới trang nhập. Chưa dịch English (ghi ở CLAUDE.md). Tester 4.518 ĐẠT, 0 LỖI.

## V07.12.11.26 – Doanh thu bảng HĐ / PL: nút Mở khoá (Passcode) ở mọi tab TĐ
- Dòng HĐ / PL đang khoá (đã có số QT hoặc HĐ đã đóng QT) hiện nút "🔓 Mở khoá" ở cả TĐ1 / TĐ2 / TĐ3 (trước chỉ TĐ3, còn lại chỉ ghi "🔒 Khoá"). Văn bản có số QT: bỏ số QT của văn bản đó (HĐ đang đóng tự mở lại) – dùng API cũ, có nhật ký. HĐ đóng mà văn bản chưa có số: mở chốt HĐ (giữ số QT). Đều cần Passcode. Tester 4.518 ĐẠT, 0 LỖI.

## V06.12.11.26 – Thu gọn thì ẩn cột trống (HT/QT, Tiền về, chi tiết chi phí) + màu thanh tiến độ doanh thu
- Bảng thu gọn hết nhóm: ẩn các cột chỉ có ở dòng chi tiết; mở 1 nhóm hiện lại đủ. HT/QT: Ngày, VAT, Người cập nhật · Tiền về: Ngày, Người cập nhật · Chi tiết chi phí (từng khối): Đối tác / Số HĐ-CT, Ngày, Ghi chú. Đã kiểm tra số ô mỗi dòng khớp tiêu đề (0 dòng lệch).
- Thanh tiến độ HT/QT (doanh thu): đang làm = xanh ngọc "còn …" · đủ / vượt = xanh lá ("vượt … ▲") · vượt >110% thêm "⚠ kiểm tra PL" · ĐÃ quyết toán mà thấp hơn HĐ = cam "QT thiếu …". Số không đổi. Tester 4.518 ĐẠT, 0 LỖI.

## V05.12.11.26 – Doanh thu bảng 2 (HT/QT): ghi chú dạng thanh tiến độ
- Dòng HĐ ở bảng Giá trị Hoàn thành / Quyết toán: thay chữ "n đợt · đạt x% giá trị HĐ" bằng thanh tiến độ + % + "còn …" / "đủ giá trị HĐ" / "vượt …"; màu xanh ngọc (đang làm), xanh lá (đủ), đỏ (vượt). Rê chuột thấy đã HT/QT ÷ giá trị HĐ + PL (sau VAT). Số không đổi. Tester 4.518 ĐẠT, 0 LỖI.

## V04.12.11.26 – Bảng chi tiết chi phí: rê chuột ô % thấy % doanh thu TĐ1 · TĐ2 · TĐ3
- Theo quyết định của anh: nút / chú thích khu vực giữ nguyên; cột "% DT TĐk" vẫn đổi theo tab; thêm rê chuột vào mọi ô % hiện đủ % so với doanh thu sau VAT của cả 3 TĐ. Số tiền không đổi. Tester 4.518 ĐẠT, 0 LỖI.

## V03.12.11.26 – "Đã QT" chỉ khi thật sự quyết toán + 4 thẻ tổng theo % doanh thu
- HĐ đầu vào trả đủ nhưng chưa quyết toán: không còn ghi "Đã QT" (lib/subcontract.js da_qt bỏ điều kiện trả đủ; thêm tra_du). Ảnh hưởng chỉ ở nhãn / số đếm: n_qt, so_tp_qt, tp_qt_thieu, trạng thái Excel ("Chưa QT (đã trả đủ)"), HĐ đó lại là tạm tính. Số tiền KHÔNG đổi (đối chiếu trước/sau: chỉ khác nhãn, đếm). Dòng tiền Dashboard theo ngày thanh toán giữ nguyên.
- 4 thẻ trên trang Chi phí: "x% doanh thu" (doanh thu sau VAT cùng TĐ); rê chuột thấy % tổng chi phí. Tester 4.518 ĐẠT, 0 LỖI.

## V02.12.11.26 – Bảng chi tiết chi phí: cột Tỷ trọng = % doanh thu TĐ đang chọn
- Cột "Tỷ trọng" đổi thành "% DT TĐk": giá trị sau VAT ÷ doanh thu sau VAT của TĐ đang chọn (cùng cách tính Báo cáo, máy chủ gửi kèm dt_td). Hiện ở mọi dòng: nhóm, hạng mục, HĐ CĐT, từng HĐ, từng dòng chi phí, dòng tổng khối. Dòng trả nợ gốc (không tính chi phí) để trống. Xem tất cả dự án: hiện “—”.
- Kiểm tra: 12 dự án mẫu × 3 TĐ (36/36) đúng % theo doanh thu Báo cáo; tester 4.518 ĐẠT, 0 LỖI.

## V01.12.11.26 – Bảng HĐ đầu vào chỉ hiện nhóm chính; nhấp đúp mở bảng chi tiết
- Bảng chính (trang Chi phí): chỉ HĐ CĐT → Loại (Thầu phụ / Vật tư…), 3 cột số: TĐ đang chọn · ± (TĐ1: tỷ trọng) · Còn lại. Nhãn "n tạm tính", "Phát sinh" ở dòng loại khi có. Dòng tổng: TỔNG CHI PHÍ TĐk (rê chuột xem tách HĐ / gói / mua lẻ).
- Nhấp đúp dòng HĐ CĐT / Loại (điện thoại: chạm 1 lần) → hộp "Chi tiết HĐ đầu vào": bảng đầy đủ V32 (gói, HĐ trong gói mở sẵn, TĐ trước, ±, đã TT, còn lại, nút ± Nhóm / Đóng gói / Chi tiết). Trong hộp bấm số HĐ → bảng nhập HĐ.
- Đang tìm / lọc QT: HĐ khớp hiện luôn dưới nhóm. Nút Mở / Thu gọn tất cả: các HĐ CĐT.
- Kiểm tra: tổng = tổng các HĐ CĐT = tổng hộp chi tiết từng loại ở 13 dự án × 3 TĐ (39/39); dự án thử 1.450 / 1.500 / 1.500 = Báo cáo; điện thoại không phải kéo ngang; tester 4.518 ĐẠT, 0 LỖI.

## V32.11.11.26 – Bảng HĐ đầu vào (trang Chi phí) thiết kế lại gọn 3 tầng
- Tầng: HĐ CĐT → Loại (Thầu phụ / Vật tư / Nhân công / MMTB / nhóm khác) → Gói hoặc HĐ ngoài gói; HĐ đã gắn gói nằm dưới gói (thu gọn mặc định, chỉ mở HĐ CĐT + Loại).
- Cột: # · Hạng mục / HĐ · Đối tác · TĐ trước (ẩn ở TĐ1) · TĐ đang chọn · ± (TĐ1: tỷ trọng) · Đã TT · Còn lại · nút. Bỏ cột Hạng mục / ghi chú (rê chuột vào số HĐ để xem), bỏ chữ lặp ("Không phụ lục", "so giá trị ký"…); "+n PL" chỉ khi có PL; HĐ trong gói cột TĐ1 ghi "ký …".
- Gói Tạm tính tô vàng nhạt. Nút ở dòng Loại: Sửa gói (TĐ1) / ± Nhóm (TĐ2) / QT nhóm (TĐ3). Ô chọn HĐ CĐT của gói chuyển vào hộp gói (lưu ngay khi chọn).
- Dòng tổng còn 1: TỔNG CHI PHÍ TĐk + diễn giải (HĐ ngoài gói · gói chi phí · mua lẻ).
- Điện thoại: ẩn cột # và Đối tác (đối tác ghi dưới tên), cột Hạng mục / HĐ ghim bên trái, các cột số cuộn ngang.
- Kiểm tra: dòng tổng = tổng các HĐ CĐT ở 13 dự án × 3 TĐ (39/39); dự án thử 1.450 / 1.500 / 1.500 = Báo cáo; 1366px không cuộn ngang; tester 4.518 ĐẠT, 0 LỖI.

## V31.11.11.26 – Doanh thu TĐ2: nhấp đúp Số HĐ / PL → chọn ở form điều chỉnh
- Tab TĐ2 trang Doanh thu: nhấp đúp số HĐ / PL trong bảng 1 → form "TĐ2 – Điều chỉnh" phía trên chọn đúng văn bản đó, cuộn tới, đặt con trỏ ở ô Số tiền, khung nháy sáng. Văn bản đã chốt QT → báo không điều chỉnh được. TĐ1 giữ như cũ (điền sẵn PL kế tiếp). Tester 4.518 ĐẠT, 0 LỖI.

## V30.11.11.26 – Căn dòng gói + bỏ ghi chú "cộng dồn"
- Dòng gói: cột nút ▸ cố định (gói không có HĐ để trống cùng độ rộng), tên gói dòng trên, nhãn Tạm tính / Đã có HĐ dòng dưới → thẳng hàng; HĐ dưới gói thụt vào ngang tên gói.
- Bỏ ghi chú "⚠ cộng dồn" (bảng Chi phí, cây chi phí, hộp gói) và "⚠ n nhóm cộng dồn nhiều nguồn" (Báo cáo). Chỉ bỏ chữ cảnh báo, cách tính không đổi. Tester 4.518 ĐẠT, 0 LỖI.

## V29.11.11.26 – HĐ đã gắn gói hiện nhãn như HĐ thường
- Dòng HĐ dưới gói: "↳" + nhãn loại (Thầu phụ / Vật tư / Nhân công / MMTB) + Số HĐ + dòng "n phụ lục / Không phụ lục" (TĐ3 thêm tình trạng QT), giống HĐ ngoài gói; nhãn không đổi loại tại chỗ (loại theo gói). Tester 4.518 ĐẠT, 0 LỖI.

## V28.11.11.26 – Gói chi phí gắn vào HĐ chủ đầu tư
- Kho dữ liệu: THÊM cột `du_tru.hd_cdt_id` (ADD COLUMN IF NOT EXISTS, không xóa / đổi gì). Đã thử trên PostgreSQL có dữ liệu cũ.
- TĐ1 tạo gói: có ô "Thuộc HĐ chủ đầu tư". Bảng: mỗi gói có ô chọn HĐ CĐT (chọn là chuyển). HĐ tạo ở TĐ2 gắn vào gói mà chưa chọn HĐ CĐT → tự theo HĐ CĐT của gói.
- Bảng HĐ đầu vào xếp: HĐ CĐT → Gói (theo nhóm) → HĐ đã gắn; rồi HĐ ngoài gói theo loại. Điều chỉnh / quyết toán cả nhóm thuộc HĐ CĐT chung của các gói trong nhóm (khác nhau → "Chưa gắn HĐ CĐT"). Dòng HĐ CĐT có gói mặc định mở.
- Số liệu: tổng các HĐ CĐT = tổng cũ = Báo cáo (thử 900 / 970 / 970). Tester 4.518 ĐẠT, 0 LỖI.

## V27.11.11.26 – Dòng tổng bảng Chi phí dùng từ như Báo cáo
- "TỔNG HĐ NGOÀI GÓI" → "TỔNG HĐ ĐẦU VÀO (không thuộc gói · n HĐ)"; TĐ1 "TỔNG DỰ TRÙ (gói chi phí – tạm tính)", TĐ2/3 "TỔNG GÓI CHI PHÍ (dự trù + HĐ đầu vào đã gắn)"; "TỔNG CỘNG TĐk" → "TỔNG CHI PHÍ TĐk (HĐ đầu vào + dự trù / gói chi phí)"; thẻ tổng "gói / dự trù" → "dự trù". Số không đổi. Tester 4.518 ĐẠT, 0 LỖI.

## V26.11.11.26 – Gói chi phí thu gọn được các HĐ, không lặp danh sách đối tác
- Mỗi gói đã gắn HĐ có nút ▸/▾ riêng; mặc định thu gọn (gọn bảng). Thu gọn: cột Đối tác ghi danh sách đối tác; mở ra: ghi "n HĐ – xem từng dòng bên dưới" (không lặp). Nút "Mở / Thu gọn tất cả" gồm cả các gói. Tester 4.518 ĐẠT, 0 LỖI.

## V25.11.11.26 – Khóa HĐ đầu vào chỉ khi ĐÃ QUYẾT TOÁN và còn lại = 0
- Trước: trả đủ (còn lại = 0) là khóa, kể cả chưa quyết toán → không thêm được đợt thanh toán. Nay khóa sửa (`khoa_so`, lib/subcontract.js) = còn lại = 0 VÀ đã quyết toán (có đợt Quyết toán, hoặc mọi HĐ/PL có số HT/QT). Áp dụng máy chủ (chặn ghi) + giao diện.
- Cờ `khoa` dùng trong công thức báo cáo / dòng tiền GIỮ NGUYÊN → số liệu không đổi.
- Khi khóa: dưới bảng thanh toán có dòng nhắc + nút Mở khóa. Tester 4.518 ĐẠT, 0 LỖI.

## V24.11.11.26 – Cân đối cột "± so TĐ1" bảng Chi phí
- Dòng gói: diễn giải tách 2 dòng ngắn "ký ±…" / "điều chỉnh ±…" khi có cả hai; chỉ một nguồn thì ghi "do giá trị ký" / "do điều chỉnh". Cột không còn bị kéo rộng khi chọn đơn vị Đồng. Tester 4.518 ĐẠT, 0 LỖI.

## V23.11.11.26 – Chi tiết HĐ đầu vào theo TĐ + tăng / giảm từng HĐ gắn gói + đồng bộ đơn vị tiền
- Khung chi tiết HĐ, bảng "Giá trị HĐ / PL" chỉ hiện cột của TĐ đang chọn: TĐ1 (giá trị ký, sau VAT) · TĐ2 (TĐ1 + TĐ2 ▲▼ so TĐ1, sau VAT) · TĐ3 (TĐ2 + TĐ3 nhập, HT/QT sau VAT ▲▼ so TĐ2).
- Bảng chính Chi phí: HĐ gắn gói có ô ± riêng (TĐ2: so giá trị ký; TĐ3: so TĐ2); dòng gói ghi diễn giải "ký ±… · điều chỉnh ±…" (gói tạm tính → HĐ ký → sau điều chỉnh).
- Đơn vị tiền: dòng "Tạm ứng · Thanh toán · Quyết toán" ở bảng tiền về Doanh thu nay theo ô Đơn vị (trước luôn ghi đồng). Rà 4 trang × 3 TĐ × đơn vị Tỷ / Đồng: không còn số lệch đơn vị (hộp chi tiết và ô xem trước cạnh ô nhập giữ đồng như thiết kế).
- Kiểm tra: tester 4.518 ĐẠT, 0 LỖI. Số liệu không đổi.

## V22.11.11.26 – Ghi rõ các đợt điều chỉnh TĐ2 trong chi tiết HĐ đầu vào
- Khung chi tiết HĐ (tab TĐ2 / TĐ3) thêm bảng **"Các đợt điều chỉnh TĐ2"**: HĐ/PL · Đợt · Ngày · Nội dung · ± (▲▼) · VAT · TĐ2 lũy kế sau từng đợt · dòng Tổng điều chỉnh; nút "Sửa / thêm" (TĐ2) mở danh sách đợt. TĐ1 không hiện. Số liệu không đổi.
- Kiểm tra: HĐTP-01 350 → +50 (400) → −20 (380), tổng +30; tester 4.518 ĐẠT, 0 LỖI; điện thoại không tràn ngang.

## V21.11.11.26 – Vật tư / Nhân công / MMTB vào gói như Thầu phụ + form điều chỉnh TĐ2 nhập nhiều lần cho HĐ đầu vào
- Lỗi: TĐ2 ép Vật tư / Nhân công / MMTB thành "dòng mua lẻ" (ẩn Hình thức) -> không tạo được HĐ gắn gói. Sửa (`fillHinhThuc`, `setCostMode`):
  TĐ1: 1 ô "Cách nhập" 3 lựa chọn (Gói · HĐ đã có nhà cung cấp · Dòng mua lẻ), ẩn ô Hình thức; TĐ2: Hình thức HĐ (ô Gói) / Dòng chi phí, nhóm còn gói tạm tính -> mặc định HĐ; TĐ3: chỉ mua lẻ.
- Trang Chi phí, tab TĐ2: form "TĐ2 – Điều chỉnh HĐ đầu vào" trên bảng 1 (`renderTpDcForm`, `saveTpDc`) – chọn văn bản HĐ / PL (theo loại, ghi gói),
  Tăng/giảm ± hoặc Chốt giá trị mới, VAT, ngày, nội dung -> POST `/api/dieu-chinh` loai `tp` (qua Duyệt, nhật ký); nút "Các đợt" mở hộp sửa / xóa đợt.
- Kiểm tra: gói VT 300 / NC 400 / TP 300 -> HĐ 320 / 380 / 350 -> điều chỉnh TP +50, −20, VT +10 -> gói 330 ▲30 · 380 ▼20 · 380 ▲80; tổng 1.090 tr = Báo cáo.
  Tester 4.518 ĐẠT, 0 LỖI. Điểm khôi phục: `phien-11.11.26-14h00`.

## V20.11.11.26 – Chi phí: bảng + 4 thẻ chạy theo TĐ, HĐ đã gắn nằm dưới gói, tách rõ nội dung từng TĐ
- HĐ gắn gói hiện NGAY DƯỚI gói (↳ HĐ …); dòng gói TĐ2 / TĐ3 = tổng HĐ đã gắn, ± so TĐ1 của chính gói (VD Kết cấu 300 -> 350 ▲50). Không lặp ở nhóm HĐ CĐT;
  dòng tổng "TỔNG HĐ NGOÀI GÓI". Nút Đóng gói ẩn khi gói đã có HĐ. Cảnh báo ⚠ cộng dồn chỉ khi còn HĐ KHÔNG gắn gói / mua lẻ (máy chủ `duTruMoc` + `dtrChiTiet`).
- 4 thẻ trên cùng (`costKpiTd`): Chi phí trực tiếp / gián tiếp / tài chính / Tổng theo TĐ đang chọn (HĐ tại TĐ + chi phí đã ghi + gói / dự trù), ▲▼ so TĐ trước.
  Đối chiếu 6 dự án mẫu × 3 TĐ: thẻ Tổng = Báo cáo (0 lệch).
- Tách nội dung theo TĐ: TĐ1 = kế hoạch (gói tạm tính + HĐ ký từ đầu; cột 2 = tỷ trọng %; ẩn HĐ gắn gói / phát sinh, nhà thầu của gói, thanh toán, tình trạng QT);
  TĐ2 = HĐ thật dưới gói, phát sinh, điều chỉnh, thanh toán; TĐ3 = thêm tình trạng + bộ lọc quyết toán. Tester 4.518 ĐẠT, 0 LỖI. Điểm khôi phục: `phien-11.11.26-13h49`.

## V19.11.11.26 – Bảng HĐ đầu vào: gói gom gọn – mỗi nhóm gói là 1 nhóm chính ở đầu bảng
- Bỏ tầng "G" lồng nhau: mỗi nhóm có gói (Thầu phụ, Vật tư, Nhân công…) = 1 dòng nhóm chính G1, G2… (như nhóm HĐ CĐT), đặt ĐẦU bảng, mở / thu riêng từng nhóm.
- Mỗi gói 1 dòng: tên + nhãn tình trạng cùng hàng, cột ghi chú chỉ "VAT x%" (rê chuột xem trước VAT). Nút Nhập ở dòng nhóm, Đóng gói / Mở lại ở dòng gói (TĐ2).
- Dòng tổng: thêm "TỔNG GÓI CHI PHÍ (dự trù – tạm tính)" và "TỔNG CỘNG TĐk (HĐ + gói + mua lẻ)". Số liệu không đổi; tester 4.518 ĐẠT, 0 LỖI.

## V18.11.11.26 – Gộp "2. Dự trù chi phí theo nhóm" vào bảng 1 (khối G – Gói chi phí); gói cho mọi nhóm
- Khung "2. Dự trù chi phí theo nhóm" ẨN (`renderDuTru` – mã cũ giữ). Mọi chức năng chuyển sang bảng "1. Hợp đồng đầu vào", khối **G – Gói chi phí – dự trù theo nhóm**:
  dòng nhóm (tổng TĐk, ± so TĐ trước, số gói / đợt, 🔒 đã QT nhóm, ⚠ cộng dồn, nút **Nhập** = hộp gói của nhóm: sửa gói TĐ1, mở sẵn dòng đợt điều chỉnh ở TĐ2 / quyết toán ở TĐ3)
  -> từng gói (tình trạng, nhà thầu đã gắn, TĐk, nút Đóng / Mở lại gói ở TĐ2) -> dòng "Điều chỉnh cả nhóm (TĐ2)". Không cộng vào Tổng HĐ đầu vào.
- Form TĐ1: ô "Cách nhập" cho MỌI nhóm – HĐ đầu vào: Gói (mặc định) / HĐ đã có nhà thầu · nhóm khác: Dòng chi phí (mặc định) / Gói dự trù.
- Kiểm tra: DEMO-05 tạo 2 gói thầu phụ + 1 gói Tổ chức thi công, đóng gói, đợt −100 tr -> khối G = Báo cáo (TĐ1 3,348 · TĐ2 2,376 tỷ sau VAT);
  iPhone 15 không tràn; tester 4.518 ĐẠT, 0 LỖI. Điểm khôi phục: `phien-11.11.26-13h36`.

## V17.11.11.26 – TĐ1 tạo GÓI chi phí ngay ở form (chưa rõ nhà thầu / HĐ) + khối Gói trong bảng HĐ đầu vào
- Form "Thêm chi phí", nhóm HĐ đầu vào (thầu phụ, vật tư, MMTB, nhân công) ở TĐ1: ô "Cách nhập" – mặc định **Gói chi phí (tạm tính)**: chỉ Tên gói, ngày, giá trị, VAT, ghi chú
  (ẩn Số HĐ, nhà thầu, HĐ CĐT, hạng mục) -> tạo dòng dự trù TĐ1 của nhóm. Chọn "HĐ đã có nhà thầu" -> form HĐ như cũ. TĐ2: tạo HĐ + chọn gói (V16).
- Bảng "1. Hợp đồng đầu vào": khối **G – Gói chi phí** (từng gói: tình trạng, nhà thầu đã gắn / "Chưa rõ nhà thầu", giá trị tại TĐ đang chọn, ± so TĐ trước, nút Xem gói);
  KHÔNG cộng vào Tổng HĐ đầu vào (đã tính ở khung Dự trù). Số liệu hệ thống không đổi; tester 4.518 ĐẠT, 0 LỖI.

## V16.11.11.26 – Gói chi phí (TĐ1 tạm tính → TĐ2 gắn HĐ thật / phát sinh → TĐ3 quyết toán) + bảng HĐ đầu vào theo TĐ
- Người dùng duyệt đề xuất (Revi). Số liệu hệ thống GIỮ NGUYÊN: chưa gắn gói thì cách tính y như cũ (đã so toàn bộ số báo cáo dữ liệu mẫu trước / sau: giống hệt).
- Gói = mỗi dòng dự trù TĐ1 (tên VD "Thầu phụ 1 – Kết cấu", nhóm, giá trị, VAT). Kho dữ liệu (chỉ THÊM): `du_tru.tinh_trang` ('' tạm tính · 'xd' · 'dong'),
  `tp_hop_dong.goi_id` (HĐ thay giá trị gói), `tp_hop_dong.phat_sinh` (HĐ ngoài TĐ1).
- Quy tắc (`lib/report.js` tpLine / duTruNhom, giống `public/app.js` tpTdSv / dtrTd): HĐ gắn gói hoặc phát sinh -> TĐ1 của HĐ = 0;
  gói đã gắn HĐ hoặc đã đóng -> chỉ tính ở TĐ1 (TĐ2 / TĐ3 lấy theo HĐ). Thử DEMO-05: gói 1 tỷ +1|+1|+1 · gắn HĐ 0,9 -> 1|0,9|0,9 · phát sinh 0,3 -> 0|0,3|0,3 · đóng gói 0,5 -> 0,5|0|0.
- Trang Chi phí: bảng "1. Hợp đồng đầu vào" chạy theo TĐ đang chọn (TĐ1: cột TĐ1 · Ký + HT/QT; TĐ2 / TĐ3: cột TĐk + ± so TĐ trước, chi phí tăng đỏ ▲);
  form tạo HĐ đầu vào cho phép ở TĐ2 khi chọn Gói chi phí hoặc "Phát sinh ngoài TĐ1" (TĐ3 vẫn chặn); nhãn "Gói: …" / "Phát sinh ngoài TĐ1" trên dòng HĐ;
  hộp dự trù nhóm: nhãn Tạm tính / Đã gắn HĐ / Đã đóng + nút Đóng gói / Mở lại gói ở TĐ2. API dùng lại đường cũ (qua Duyệt, có nhật ký).
- Kiểm tra: bộ nhớ tạm + PostgreSQL (nâng cấp từ kho cũ); tester 4.518 ĐẠT, 0 LỖI. Điểm khôi phục: `phien-11.11.26-13h26`.

## V15.11.11.26 – Nút của các form nhập thẳng hàng với ô nhập
- Trước: nút canh theo đáy hàng -> tụt ~20px khi ô bên cạnh có dòng ghi chú ("Chưa có VAT"…). Nay canh theo đỉnh ô nhập (máy tính ≥ 700px),
  áp dụng mọi form (HĐ/PL, HT/QT, điều chỉnh TĐ2, Chi phí). Điện thoại: nút vẫn ở hàng riêng.

## V14.11.11.26 – Form TĐ2 cân 5 cột + ô VAT; VAT riêng cho từng đợt điều chỉnh
- Form TĐ2: Văn bản · Cách nhập · Số tiền · VAT (%) / Điều chỉnh (sau VAT) · Ngày · Nội dung · nút. VAT tự điền theo HĐ / PL, sửa được;
  ghi chú "VAT x% (theo PL..)" hoặc "khác VAT của PL..". Hộp các đợt có thêm cột VAT %.
- Kho dữ liệu (chỉ THÊM): `dieu_chinh.vat` (trống = VAT của văn bản). Tiền VAT tại TĐ2: không đợt nào VAT riêng -> như cũ (số cũ không đổi);
  có đợt VAT riêng -> cộng tiền VAT theo từng mức (`tienVatTd2` ở lib/revenue.js; báo cáo dùng `sv2Of`). Bảng / thẻ Sau VAT TĐ2 lấy số máy chủ.

## V13.11.11.26 – Doanh thu: 3 thẻ trên cùng chạy theo TĐ đang chọn
- Thẻ HĐ/PL: "HĐ/PL sau VAT · TĐk …" = giá trị tại TĐk (khớp dòng TỔNG của bảng) + ▲▼ so TĐ trước.
- Thẻ HT/QT và Tiền về (số thực tế, không chia theo TĐ): thêm "đạt x% HĐ TĐk"; tiền về thêm "còn phải thu" = HĐ TĐk − tiền về.

## V12.11.11.26 – Tab TĐ2: form nhập điều chỉnh ngay trên bảng (thay nút ± Điều chỉnh ở từng dòng)
- Form: Văn bản (HĐ / PL chưa khoá, kèm TĐ2 hiện tại) · Cách nhập (Tăng / giảm ± | Chốt giá trị mới) · Số tiền · Ngày · Nội dung;
  xem trước "TĐ2 mới = … · ▲▼ so với hiện tại". Nút "Xem các đợt" mở hộp xem / sửa / xóa đợt đã nhập.
- Bảng: bỏ nút ± Điều chỉnh ở từng dòng (hết bị cắt chữ ở mép phải); bấm số TĐ2 của dòng -> chọn sẵn văn bản trong form + mở hộp các đợt.

## V11.11.11.26 – Bảng HĐ/PL cân đối: bỏ chữ "n đợt", mọi dòng cao bằng nhau
- Bỏ "n đợt" dưới số TĐ2 (bảng Doanh thu + hộp HĐ đầu vào) – số đợt xem ở dòng ↳ Đợt bên dưới hoặc rê chuột vào số TĐ2.
- Dòng HĐ / PL cao đều 50px, nút thao tác gọn hơn.

## V10.11.11.26 – Bảng nhập liệu chỉ hiện cột TĐ đang chọn + cột so sánh với TĐ trước
- Doanh thu mục 1 và khung Dự trù: TĐ1 -> cột "TĐ1 · Ký"; TĐ2 -> "TĐ2 · Điều chỉnh" + "± so TĐ1"; TĐ3 -> "TĐ3 · Quyết toán" + "± so TĐ2".
  Cột so sánh: mũi tên ▲▼ + số + % (bằng nhau: "="). Dòng tổng cũng vậy.
- Dòng đợt điều chỉnh chỉ hiện ở tab TĐ2 (số tiền nằm dưới cột so sánh). Cột Sau VAT theo TĐ đang chọn (ghi "tại TĐk" ở dòng tổng).

## V09.11.11.26 – Doanh thu mục 1: bỏ dòng "Cộng <Số HĐ>" (HĐ + PL) dưới mỗi hợp đồng
- Tổng chung vẫn ở dòng TỔNG HĐ/PL cuối bảng. Lưu ý văn bản chưa có số QT vẫn hiện ở ô TĐ3 của từng văn bản.

## V08.11.11.26 – Mở rộng hộp nhập liệu (điều chỉnh, quyết toán, dự trù) để không phải cuộn ngang
- Hộp rộng tối đa 1.100px (co theo màn hình): bảng vừa khung ở máy tính 1280 / 1366px. Ô Nội dung rộng tối thiểu 260px (điện thoại 160px, vuốt ngang trong khung).

## V07.11.11.26 – Hộp nhập liệu hiện số bằng đồng (khớp ô nhập); gõ "+" đầu số; sửa đợt điều chỉnh dễ thấy
- Hộp điều chỉnh, quyết toán, dự trù, chi tiết HĐ đầu vào: mọi số (thẻ, lũy kế, sau VAT, mũi tên) hiện bằng ĐỒNG đầy đủ, ghi "Đơn vị: đồng" ở đầu hộp
  (trước đây theo ô Đơn vị -> lệch với ô nhập). Bảng ngoài trang vẫn theo ô Đơn vị.
- Ô tiền: "+3500000" = số dương, tự định dạng "+3.500.000" (trước đây bị hiểu là công thức, không định dạng).
- Đợt điều chỉnh / dòng dự trù đã nhập: nút Lưu luôn hiện (đậm lên khi có thay đổi) + dòng hướng dẫn sửa trực tiếp ngày, nội dung, số tiền.

## V06.11.11.26 – Chi phí: HĐ đầu vào mới chỉ tạo ở tab TĐ1
- TĐ2 / TĐ3: nhóm Thầu phụ ẩn ô nhập + nút, hiện hướng dẫn (tạo mới ở TĐ1; điều chỉnh / quyết toán HĐ đã có: nhấp đúp Số HĐ ở bảng 1).
  Vật tư / MMTB / Nhân công: ẩn ô Hình thức, chỉ thêm dòng chi phí mua lẻ. Bấm lưu kiểu HĐ ở TĐ2/3 bị chặn ("chỉ tạo ở tab TĐ1").

## V05.11.11.26 – Form Thêm HĐ/PL: chọn văn bản đã có -> ghi điều chỉnh TĐ2, tự chuyển tab TĐ2
- Ở tab TĐ1, chọn Loại "(đã có)" của Số mã (VD PL01 đã có): báo "đã có – số nhập ghi thành điều chỉnh TĐ2", nút đổi thành "Ghi điều chỉnh → TĐ2".
  Bấm -> tạo 1 đợt điều chỉnh (+ tăng / − giảm, Ghi chú = nội dung) cho văn bản đó, tự chuyển sang tab TĐ2. Văn bản đã khoá (có số QT) -> báo khoá.

## V04.11.11.26 – Nhập liệu theo tab TĐ1 / TĐ2 / TĐ3 (Doanh thu, HĐ đầu vào, Dự trù)
- Nút TĐ1 / TĐ2 / TĐ3 ở trang Doanh thu, Chi phí = chế độ nhập (dùng chung với Báo cáo), có thanh hướng dẫn, cột TĐ đang chọn được tô màu.
  - TĐ1: thêm / sửa / xóa HĐ, PL với giá trị ký (form "Thêm HĐ/PL" chỉ hiện ở TĐ1; thêm PL HĐ đầu vào chỉ ở TĐ1).
  - TĐ2: nút ± Điều chỉnh – mỗi lần 1 đợt, chọn "Tăng / giảm (±)" hoặc "Chốt giá trị mới" (tự tính phần chênh so với TĐ2 hiện tại).
  - TĐ3: nhập số quyết toán từng văn bản (Lưu QT) -> văn bản KHOÁ cả TĐ1, TĐ2; HĐ và mọi PL có số -> HĐ ĐÓNG (không thêm PL).
    Mở khoá: nút 🔓 ở tab TĐ3, cần Passcode -> bỏ số quyết toán của văn bản (ghi nhật ký), HĐ mở lại.
- Dự trù: TĐ1 + Dự trù · TĐ2 + Điều chỉnh · TĐ3 + Quyết toán (nhập xong khoá nhóm; mở khoá = xóa số quyết toán, cần Passcode).
- Máy chủ: PUT/DELETE `/api/doanh-thu/:id/qt`, `/api/tp-hd-pl/:id/qt` (qua duyệt, nhật ký); chặn sửa văn bản / dòng / nhóm đã có số quyết toán (báo trước bước duyệt).
  Sửa dòng HĐ đầu vào ở TĐ1 giữ nguyên số quyết toán (`giu_qt`).
- Hộp Passcode: chữ trên nút theo việc (Mở khoá / Xác nhận xóa).

## V03.11.11.26 – SỬA LỖI LỚN ô nhập tiền (gõ quá 4 chữ số bị cắt số) + đơn vị hiển thị trong hộp chi tiết
- Lỗi (từ V21.10.11.26): gõ từng phím, ô đang "5.000" gõ thêm 0 thành "5.0000" -> bị đọc là số thập phân 5,0 -> còn 5. Mọi ô tiền gõ tay > 4 chữ số bị cắt
  (dán số / gõ công thức không bị). Sửa `parseMoney`: chỉ có chữ số + dấu chấm thì dấu chấm luôn là dấu nghìn.
- Gõ theo đơn vị: 1,5 tỷ · 180tr · 180 triệu · 500k · 2 tỷ + 300tr (đổi ra đồng khi rời ô). Ô có chữ / dấu phẩy giữ nguyên lúc đang gõ.
- Số > 1 triệu tỷ: viền đỏ + ghi chú ngay khi gõ (máy chủ vẫn chặn như cũ).
- Hộp chi tiết HĐ đầu vào: số (không phải ô nhập) theo đơn vị đang chọn; đổi đơn vị -> vẽ lại cả hộp đang mở (HĐ đầu vào, đợt điều chỉnh, quyết toán, dự trù).
- Khung Dự trù: tổng TĐ2 hiện mã thay vì số -> sửa. Bảng chờ duyệt trong Doanh thu / Chi phí theo đơn vị.
- Kiểm tra: gõ từng phím vào mọi ô tiền (36/36), quét 5 trang × 5 đơn vị + 3 hộp chi tiết (0 lỗi hiển thị, 0 lỗi trang).

## V02.11.11.26 – Chốt quyết toán HĐ CĐT: đủ số mới chốt, chốt rồi khoá toàn bộ HĐ
- Chốt (đánh dấu ở hộp Quyết toán): HĐ hoặc bất kỳ PL nào chưa có số quyết toán -> KHÔNG chốt, thông báo rõ văn bản thiếu (ô thiếu viền đỏ).
  Chưa chốt vẫn lưu được số quyết toán từng phần (văn bản trống tạm lấy TĐ2).
- Đã chốt -> khoá toàn bộ HĐ: chặn sửa / xóa HĐ, PL, đợt điều chỉnh, thêm PL mới (báo "đã chốt quyết toán"); bảng mục 1 hiện 🔒.
  Tiền về và hồ sơ HT/QT mục 2 vẫn nhập được. Mở khoá: nút 🔓 Mở khoá trong hộp Quyết toán, cần Passcode; số QT đã nhập giữ nguyên.
- Kiểm tra chạy TRƯỚC bước duyệt (người nhập được báo ngay; bản ghi khi duyệt cũng bị chặn như nhau).

## V01.11.11.26 – Đợt B: dự trù chi phí theo nhóm; tiêu đề cột chỉ ghi TĐ1 / TĐ2 / TĐ3
- Kho dữ liệu (chỉ THÊM): bảng `du_tru` (dự án, nhóm, loai ky = TĐ1 dự trù · dc = TĐ2 đợt điều chỉnh ± · qt = TĐ3 quyết toán, ngày, nội dung, số tiền, VAT).
- Mỗi nhóm: TĐ1 = Σ dự trù · TĐ2 = TĐ1 + Σ đợt (chưa có TĐ1 = "Ngoài dự trù") · TĐ3 = Σ quyết toán (chưa có = TĐ2). Nhóm không VAT (lương, ngoại giao, tài chính) tự VAT 0.
- Chi phí dự án tại mỗi TĐ = HĐ đầu vào + chi phí đã ghi + dự trù (cộng dồn). Nhóm có từ 2 nguồn (HĐ đầu vào / mua lẻ / dự trù) -> lưu ý "⚠ cộng dồn".
  Dự trù khối B1 trừ vào LN gộp. Áp dụng ở Báo cáo mục I, IV và số TĐ1 tự tính (dự án chưa chốt TĐ1).
- API: POST `/api/du-an/:id/du-tru`, PUT/DELETE `/api/du-tru/:id` (qua duyệt, có nhật ký); GET chi phí trả thêm `du_tru`.
- Trang Chi phí: khung "2. Dự trù chi phí theo nhóm" (TĐ1/TĐ2/TĐ3, chi tiết đã có, lưu ý) + hộp nhập theo nhóm (+ Dự trù / + Đợt / + Quyết toán).
- Tiêu đề cột bảng Doanh thu, HĐ đầu vào, Dự trù: chỉ ghi TĐ1 · TĐ2 · TĐ3; rê chuột hiện Ký / Điều chỉnh / Quyết toán.

## V25.10.11.26 — Điện thoại: giữ nguyên dạng bảng (bỏ đổi bảng thành thẻ)
- Người dùng: dạng thẻ khó đọc → `public/common.js` `mcardInit` TẮT (bật lại: `window.BANG_THE = true`). CSS thẻ cũ còn trong `style.css` nhưng không dùng (bảng không còn lớp `m-card`).
- ≤ 900px: bảng vuốt ngang trong khung bảng (trang không kéo ngang), chữ bảng 12px, ô gọn, bóng mờ mép phải báo còn cột.
- Kiểm tra: 18 thiết bị × 9 trang – 0 tràn ngang trang, 0 lỗi; iPhone 15: bảng Báo cáo mục I / II, Doanh thu, Chi phí, Tài khoản hiện đúng dạng bảng. Điểm khôi phục: `phien-10.11.26-20h07`.

## V24.10.11.26 — Giao diện khớp điện thoại & máy tính bảng (iPhone, Galaxy, Z Fold / Z Flip, iPad, Galaxy Tab)
- Rà 18 khung máy × 9 trang (Báo cáo, Dashboard, Dự án, Doanh thu, Chi phí, Duyệt, Tài khoản, Cài đặt, Cá nhân), dọc + ngang.
- Sửa: cụm nút đầu trang ≤ 600px xuống dòng gọn (ẩn nhãn vai trò, rút gọn tên, ô ngôn ngữ hẹp); ≤ 380px thu nhỏ thêm;
  khung Đánh giá hoàn thành – thu tiền không rộng quá màn hình (Z Fold mở, iPad ngang); nút TĐ1/2/3 ≤ 400px chia đều 3 ô.
- Kiểm tra: 18 thiết bị (iPhone SE / 13 Mini / 15 / 15 Pro Max, Galaxy S8 / S9+ / S24 / A55, Z Fold 7 gập + mở, Z Flip 7, iPad Mini / gen 11 / Pro 11, Galaxy Tab S9, iPhone 15 + iPad ngang)
  – 0 tràn ngang, 0 lỗi trang. Điểm khôi phục: `phien-10.11.26-19h38`.

## V23.10.11.26 – Đợt A: mỗi HĐ / PL có 3 thời điểm độc lập (Doanh thu + HĐ đầu vào)
- Quy tắc: TĐ1 = giá trị KÝ của từng văn bản (HĐ và PL đều tính, kể cả PL ký sau) · TĐ2 = TĐ1 + nhiều đợt điều chỉnh tăng / giảm · TĐ3 = giá trị quyết toán (chưa có = TĐ2).
- Kho dữ liệu (chỉ THÊM): bảng `dieu_chinh` (loai dt/tp, vb_id, ngày, nội dung, số tiền ±); `doanh_thu` thêm `gt_qt`, `qt_dong`, `ngay_qt`.
  Khi đọc: `gia_tri` = TĐ2 (đã cộng đợt), `gia_tri_ky` = TĐ1, `dot` = danh sách đợt.
- API: POST/PUT/DELETE `/api/dieu-chinh` (qua duyệt như các nhập liệu khác), PUT `/api/doanh-thu/:id/quyet-toan` (số QT từng văn bản + đóng QT cả HĐ). Có nhật ký.
- Doanh thu mục 1: cột TĐ1 Ký · TĐ2 Điều chỉnh (mũi tên ▲▼ so TĐ1, số đợt) · TĐ3 Quyết toán; các đợt hiện dưới từng văn bản; nút ± Đợt, Quyết toán. Bỏ ô "Thuộc thời điểm".
  Đóng QT: văn bản chưa có số QT tạm lấy TĐ2 + lưu ý ⚠. Dữ liệu cũ (QT nhận biết qua hồ sơ "Quyết toán" ở mục 2) giữ cách tính cũ.
- HĐ đầu vào: ô giá trị = giá trị ký (TĐ1), cột TĐ2 + nút ± Đợt; TĐ3 = ô HT/QT (trống = TĐ2). Bỏ ô "Thuộc TĐ" ở form tạo và hộp chi tiết.
- Báo cáo mục I: thẻ Doanh thu / Chi phí ghi tách HĐ · PL tại TĐ đang chọn; TĐ3 có lưu ý số văn bản chưa có số QT. Mục IV đổi chú thích TĐ.
- Ảnh hưởng dữ liệu mẫu: TĐ1 tăng (đã cộng PL ký), TĐ2 / TĐ3 không đổi.

## V22.10.11.26 – Nhập liệu Doanh thu / Chi phí: nút chọn TĐ1 / TĐ2 / TĐ3, liên kết Báo cáo
- Thanh TĐ1 Ký HĐ · TĐ2 Điều chỉnh · TĐ3 Quyết toán cạnh tiêu đề trang Doanh thu và Chi phí; dùng chung `BST.i_td` với Báo cáo (chọn ở đâu, nơi khác nhảy theo).
- Dòng HĐ / PL mới (form Doanh thu, form tạo HĐ đầu vào, phụ lục mới trong hộp HĐ thầu phụ): ô "Thuộc thời điểm" tự lấy TĐ đang chọn (thay cho gợi ý HĐ→TĐ1, PL→TĐ2); dòng đang sửa không bị đổi.

## V21.10.11.26 – Ô tiền nhận công thức / số dán từ Excel, Word; ô VAT hiện %
- `common.js`: `docSo` đọc số dán (1.234.567 · 1,234,567.89 · 1.234.567,89 · 1 234 567 đ · (1.234) = âm), `tinhCongThuc` tính + − × ÷ ( ) % không dùng eval
  (VD =1.250.000*12, 2.500.000+350.000, =1000000*10%). Đang gõ công thức: ô nền xanh nhạt; rời ô / Enter: thay bằng kết quả; sai: viền đỏ, không lưu số bừa.
  Áp dụng mọi ô tiền dùng `attachMoneyInput` (Doanh thu, Chi phí, tiền về, hộp HĐ thầu phụ, số dư đầu kỳ, chốt TĐ).
- Ô VAT (name="vat" / data-f="vat"): có giá trị thì hiện ký tự % bên phải (`attachVatInput`, tự gắn kể cả bảng vẽ lại); giá trị lưu vẫn là số.

## V20.10.11.26 – Doanh thu mục 2: tên đợt kế tiếp theo tên hồ sơ đã có
- "+ Đợt" (từng HĐ) và "+ Đợt tiếp theo" (thanh Thêm cho HĐ): tên = tên hồ sơ có số nhập sau cùng + 1 (VD "Hoàn thành đợt 2" -> "Hoàn thành đợt 3"); chưa có đợt -> "Hoàn thành đợt 1" (`tenDotKeTiep`).

## V19.10.11.26 – Mục I: tiêu đề cố định
- Bỏ chữ đổi theo TĐ (Dự kiến / Điều chỉnh / Quyết toán) ở tiêu đề mục I -> luôn "Doanh thu – Chi phí – Lợi nhuận"; dòng mô tả dưới vẫn ghi TĐ đang xem.

## V18.10.11.26 – Mục III: sắp xếp theo Tên dự án / Tình trạng
- Bấm tiêu đề "Tên dự án" hoặc "Tình trạng" (⇅): lần 1 tăng dần ▲, lần 2 giảm dần ▼, lần 3 bỏ (về thứ tự mã dự án). Tình trạng theo thứ tự Đang thi công → Chuẩn bị → Tạm dừng → Hoàn thành. Ghi nhớ lựa chọn (`BST.t3_sort`).

## V17.10.11.26 – Báo cáo xem 1 dự án: chỉ ẩn bảng mục III
- Sửa lại V12: mục I và II luôn hiện bảng; chỉ bảng mục III tự ẩn khi chọn 1 dự án (hiện lại khi chọn Tất cả).

## V16.10.11.26 – Thẻ công trình: nút Tiền thực tế ở đầu thẻ, bảng chi phí I – II – III
- Nút "💵 Tiền thực tế ▾/▴" ở góc phải đầu thẻ (thay nút "So với thực tế"): bảng tiền thực tế mặc định ẨN, bấm mở hiện giữa ma trận TĐ và bảng chi phí (bấm từ tab khác tự về Tổng quan).
- Tổng quan thêm bảng "Chi phí kế hoạch" theo khối I. Trực tiếp · II. Gián tiếp · III. Tài chính (kèm nhóm), giá trị + tỷ trọng + thanh tỷ lệ, theo nút VAT (`bPcCpKhoi`).

## V15.10.11.26 – Báo cáo theo công trình: xem 1 dự án thẻ trải full chiều ngang
- `.pc-grid.one` bỏ giới hạn 640px -> thẻ công trình rộng bằng khung; cơ cấu chi phí: biểu đồ 120px, chú giải chữ 12px, % đứng sát tên mục.

## V14.10.11.26 – HĐ đầu vào: nhóm loại mặc định thu gọn
- Nhóm Thầu phụ / Vật tư / Nhân công / MMTB luôn thu gọn khi mở trang (kể cả dự án chỉ có 1 HĐ CĐT); chỉ tự mở khi đang tìm kiếm; bấm ▸ để mở.

## V13.10.11.26 – Chi phí: HĐ đầu vào gom theo loại; đầu Báo cáo gọn
- Bảng "1. Hợp đồng đầu vào": trong mỗi HĐ CĐT thêm cấp nhóm theo loại (Thầu phụ · Vật tư · Nhân công · MMTB) có dòng cộng, bấm ▸ để mở các HĐ (số thứ tự n.m.k); "Mở / Thu gọn tất cả" gồm cả cấp loại.
- Đầu Báo cáo: ẩn nhãn Lập lúc / Người lập / phiên bản trên màn hình (vẫn in khi In / PDF), chỉ còn Phạm vi · Đơn vị – không xuống dòng.

## V12.10.11.26 – Báo cáo: xem 1 dự án thì ẩn bảng danh sách ở mục I–III
- Chọn 1 dự án ở Phạm vi: ẩn bảng dự án của mục I, II, III (3 thẻ số đã thể hiện) – class `th-mot`; chọn Tất cả dự án: hiện lại. Mục IV, Đánh giá hoàn thành giữ nguyên.

## V11.10.11.26 – Mục III: giữ tông cafe, bỏ nền đậm, phân biệt bằng màu chữ
- Đầu bảng + dòng tổng nền kem như các bảng khác (bỏ nền xám / navy của phương án 5); giữ lưới mảnh màu kem.
- Màu chữ: nhóm Thu navy (#1f3b73), nhóm Chi nâu đồng (#8a4f1c), Còn lại teal; số âm đỏ. Các bảng khác giữ tông cafe.

## V10.10.11.26 – Mục III: phương án 5 "bảng tài chính" (người dùng chọn trong 5 phương án)
- Lưới mảnh đầy đủ (#e6ebf2), đầu bảng xám xanh #eef2f7, tên nhóm THU navy (vạch #3462a3) / CHI nâu đồng (vạch #c27a3e), cột kết quả chữ đậm, dòng Tổng cộng nền navy chữ trắng (số âm hồng nhạt, dương teal nhạt). Giao diện tối giữ nguyên. In / PDF giữ màu.

## V09.10.11.26 – Mục III: phối màu bảng Thu / Chi đồng bộ các bảng khác
- Đầu bảng cùng nền kem; nhóm THU navy / CHI nâu đồng phân biệt bằng chữ + vạch mảnh dưới tên nhóm; thân bảng nền trắng (bỏ nền xanh / cam cả cột);
  chỉ cột Còn phải thu / Còn phải chi (`c-kq`) và Còn lại có nền rất nhạt; đường chia nhóm mảnh màu kem. Giao diện tối giữ nguyên.

## V08.10.11.26 – Đầu Báo cáo: thiết kế lại tông navy – teal
- Vạch dọc trái navy → teal; tên công ty dạng nhãn teal; tiêu đề navy đậm 25px, "TÀI CHÍNH DỰ ÁN" chuyển màu navy → teal; dòng thông tin tách thành nhãn (Phạm vi · Đơn vị · Lập lúc · Người lập · phiên bản).
- Khung Số dư – Thực thu – Thực chi nền trắng viền mảnh; dòng "Còn lại" nổi bật nền teal nhạt. Điện thoại: logo lên trên. Giao diện tối giữ tông xanh đêm (chỉ thêm nhãn).

## V07.10.11.26 – Kỳ báo cáo: đến HÔM NAY
- "Toàn bộ thời gian" = từ tháng đầu có số liệu đến hôm nay (trước: đến tháng cuối có số liệu, ghi ngày cuối tháng). Mọi kỳ kết thúc ở tháng hiện tại (Tháng này, 6 tháng, Lũy kế, Toàn bộ) ghi đến ngày hôm nay thay cho ngày cuối tháng.

## V06.10.11.26 – Mục I: dòng so sánh TĐ dễ hiểu
- Thẻ Doanh thu / Chi phí / Lợi nhuận: bằng TĐ trước -> chỉ ghi "= TĐx" (bỏ "so với TĐx" lặp); chênh lệch -> "▲/▼ số (±%) so với TĐx".

## V05.10.11.26 – Báo cáo: bỏ nguyên nhóm "Phân tích chi tiết" (I → V)
- Bỏ thanh "Phân tích chi tiết / Hiện chi tiết" và toàn bộ nội dung bên trong (tổng quan theo HĐ, biểu đồ, tổng hợp dự án, chi tiết từng dự án, bảng cảnh báo); bỏ nút "Xem chi tiết công trình" ở thẻ công trình.
- Các mục còn lại giữ nguyên: Bảng tổng hợp I–IV, Đánh giá hoàn thành, Báo cáo theo công trình. Xuất Excel / In không đổi.

## V04.10.11.26 – Đánh giá hoàn thành: bỏ ghi chú nguồn dưới GTHT
- Bỏ "theo TT/QT"; dự án có HĐ tạm tính chỉ ghi "tạm tính" (rê chuột xem cách tính).

## V03.10.11.26 – Tình trạng tự động tính ở máy chủ, dùng chung mọi trang; ô chọn tay chỉ còn Tạm dừng
- `lib/report.js` `tinhTrangTuDong` (lũy kế đến nay, trước VAT; cùng quy tắc GTHT theo từng HĐ) -> `trang_thai_tu_dong` trong số liệu báo cáo; API mới `GET /api/du-an-tinh-trang` (chỉ mã + tình trạng, không số tiền) cho trang Dự án.
- Báo cáo / Dashboard / Trợ lý / Nhập liệu › Dự án hiện cùng tình trạng tự động (kể cả vai nhập liệu không xem Báo cáo). Form dự án: ô Trạng thái chỉ còn "Tự động (theo số liệu)" / "Tạm dừng".
- Kiểm tra: 15 dự án – Báo cáo, trang Dự án (Quản trị) và trang Dự án (QS) trùng khớp; duyệt 28/28; tester 0 LỖI.

## V02.10.11.26 – Tình trạng dự án tự chạy theo số liệu (Báo cáo, Dashboard, Trợ lý)
- `bTinhTrangTuDong` (report.js, chạy sau khi tải số liệu báo cáo): Tạm dừng (nhập tay) giữ nguyên · mọi HĐ CĐT đã quyết toán hoặc % hoàn thành (GTHT ÷ DT TĐ3) ≥ 100% -> Hoàn thành ·
  chưa có HĐ CĐT và chưa chi -> Chuẩn bị · còn lại -> Đang thi công. Trạng thái nhập tay giữ ở `trang_thai_nhap` (rê chuột ô Tình trạng xem). Trang Nhập liệu › Dự án vẫn hiện trạng thái nhập tay.
- Kiểm tra: 15 dự án thử (DEMO-03/07/12 đã QT -> Hoàn thành; DEMO-05 nhập Chuẩn bị nhưng đã thi công 37,8% -> Đang thi công; dự án mới -> Chuẩn bị; Tạm dừng giữ); tester 0 LỖI.

## V01.10.11.26 – Mục I: cột Hoàn thành = % giá trị hoàn thành (như Đánh giá hoàn thành)
- Cột Hoàn thành mục I (mọi TĐ) = GTHT ÷ Doanh thu TĐ3: HĐ có đợt thanh toán / quyết toán -> lũy kế; HĐ chưa có đợt -> tạm tính cost to cost (thay cho Thực chi ÷ Chi phí dự kiến).
- Gộp công thức GTHT vào 1 hàm dùng chung `bGthtMap` (mục I + Đánh giá hoàn thành) – hai nơi luôn cùng số. Rê chuột ô % xem GTHT, DT TĐ3 và nguồn tính.
- Kiểm tra: 14/14 dự án khớp giữa mục I và Đánh giá hoàn thành ở cả TĐ1/2/3 (tổng 68,9%); tester 0 LỖI. Điểm khôi phục đầu phiên: `phien-10.11.26-13h43`.

## V11.09.11.26 – GTHT theo từng HĐ; "Tạm tính" = HĐ chưa quyết toán (không theo VAT)
- Đánh giá hoàn thành: GTHT tính theo TỪNG HĐ CĐT: có đợt thanh toán / quyết toán -> lũy kế các đợt; chưa có đợt mà đã QT -> giá trị TĐ3; chưa QT, chưa có đợt -> TẠM TÍNH
  cost to cost = (Thực chi ÷ CP TĐ3, tính trên số TRƯỚC VAT nên bấm Trước/Sau VAT không đổi tỷ lệ) × DT TĐ3 của HĐ. Nhãn nguồn: "theo TT/QT" / "tạm tính (cost to cost)" / "TT/QT + tạm tính".
- Nhãn "Tạm tính" toàn hệ thống = HĐ chưa quyết toán (doanh thu: `markTamTinh` – có hồ sơ "Quyết toán" ở mục 2 hoặc tiền về loại quyết toán là đã QT; HĐ đầu vào: `!da_qt`).
  Chi phí lẻ không còn "tạm tính". VAT 0% chỉ ghi "0%" / "Chưa có VAT"; cảnh báo báo cáo đổi thành "VAT 0% (chưa có VAT)". Dòng HĐ chưa QT ở Doanh thu mục 1 có nhãn "Tạm tính".
- Kiểm tra: kịch bản trộn MIX-01 (HĐ có đợt 50 + HĐ tạm tính 40% × 100 + HĐ đã QT 82 = 172 tr; sau VAT 185 tr, tỷ lệ 40% giữ nguyên); mốc TĐ dữ liệu cũ không đổi;
  duyệt 28/28; TĐ 15/15 + 12/12; tester 0 LỖI (bộ nhớ tạm + PostgreSQL).

## V10.09.11.26 – Doanh thu mục 2: thêm Đợt thanh toán / Quyết toán; GTHT theo lũy kế TT/QT, chưa có thì cost to cost
- Doanh thu mục 2 (Giá trị Hoàn thành / Quyết toán): thanh "Thêm cho HĐ [chọn HĐ] · + Đợt thanh toán · + Quyết toán" -> điền sẵn form (tên "Đợt thanh toán n" kế tiếp / "Quyết toán", Số HĐ).
- Báo cáo › Đánh giá hoàn thành: GTHT của dự án = tổng lũy kế các đợt thanh toán / quyết toán (mục 2) khi đã có; chưa có -> cost to cost (Thực chi ÷ CP TĐ3 × DT TĐ3).
  TL % HT = GTHT ÷ DT TĐ3. Ô GTHT ghi nguồn "theo TT/QT" / "cost to cost". Theo nút VAT trước / sau.
- Kiểm tra: dự án có đợt (DOT-01) theo TT/QT, thêm đợt 40 tr -> GTHT tăng đúng; dự án chưa có đợt (C2C-01) = 40% × 200 tr = 0,08 tỷ; tester 0 LỖI; không tràn, không lỗi trang.

## V09.09.11.26 – Đồng bộ dự án giữa Báo cáo và Nhập liệu
- Báo cáo chọn 1 dự án ở Phạm vi -> Nhập liệu › Doanh thu / Chi phí chuyển sang đúng dự án đó (`dongBoDuAn`); bấm vào báo cáo công trình cũng vậy.
- Nhập liệu chọn dự án (Doanh thu hoặc Chi phí) -> trang kia + Báo cáo (vai được xem) cũng theo dự án đó (`baoCaoTheoDuAn`, mục I nhảy TĐ mới nhất).
- Chọn "Tất cả dự án" (chỉ xem tổng hợp) không đổi dự án đang nhập.
- Kiểm tra: đồng bộ 2 chiều đúng, không lỗi trang; tester 0 LỖI.

## V08.09.11.26 – Nhập theo dòng thời gian: TĐ2 nhiều đợt (mỗi phụ lục 1 đợt), thay 3 ô TĐ của V07
- Người dùng: "TĐ2 điều chỉnh có nhiều đợt, sắp xếp nhập khoa học, logic". Mỗi dòng HĐ / PL (doanh thu CĐT và HĐ đầu vào) chỉ nhập: Loại · **Thuộc TĐ**
  (tự gợi ý HĐ -> TĐ1, PL -> TĐ2; sửa tay: PL ký cùng HĐ -> TĐ1, HĐ ký thêm -> TĐ2, phát sinh quyết toán -> TĐ3) · Ngày · Giá trị phát sinh (+/−) · VAT.
- Công thức: TĐk = tổng các dòng thuộc TĐ1..k; TĐ3: HĐ đã có hồ sơ quyết toán -> giá trị quyết toán (doanh thu) / HT/QT (HĐ đầu vào), chưa có -> tổng mọi dòng.
  Mục IV cột TĐ2 = từng đợt (PL01, PL02…) + "HĐ mới". Dòng nhập theo 3 ô TĐ ở V07 vẫn đọc đúng (tương thích), sửa lại thì chuyển sang cách mới.
- Kho dữ liệu: THÊM cột `td` vào `doanh_thu` (HĐ đầu vào đã có `td`). Cột `gt_td1..3` giữ lại (không dùng cho dòng mới).
- Bảng Doanh thu mục 1: trong mỗi HĐ xếp theo TĐ -> ngày -> số PL; nhãn "TĐ1 · Ký HĐ" / "TĐ2 · Đợt 1, 2…" / "TĐ2 · HĐ ký thêm" / "TĐ3 · Quyết toán";
  giá trị đợt có dấu +/− và lũy kế "→" sau mỗi đợt; dòng Cộng ghi "TĐ1 → TĐ2 → TĐ3" (TĐ3 = hồ sơ quyết toán nếu có). Hộp HĐ thầu phụ: cột Thuộc TĐ + Giá trị, TỔNG có "TĐ1 → TĐ2 → TĐ3".
- Kiểm tra: kịch bản nhiều đợt 12/12 ĐẠT; tương thích 3 ô TĐ 15/15; duyệt 28/28; tester 4.635 ĐẠT 0 LỖI (bộ nhớ tạm + PostgreSQL); dữ liệu cũ giống hệt bản gốc; máy tính + iPhone 13 không tràn.

## V07.09.11.26 – Doanh thu + HĐ đầu vào: 3 ô giá trị TĐ1 / TĐ2 / TĐ3 nhập tay (thay cho HĐ = TĐ1, PL = TĐ2)
- Mỗi dòng HĐ / PL (doanh thu với CĐT và HĐ đầu vào: thầu phụ, vật tư, nhân công, MMTB) có 3 ô (trước VAT): TĐ1 (trống = 0) · TĐ2 (trống = TĐ1) ·
  TĐ3 (trống = quyết toán: doanh thu theo hồ sơ QT của HĐ, HĐ đầu vào theo giá trị HT/QT; chưa có thì = TĐ2). Nhập tay TĐ3 được ưu tiên.
- Giá trị HĐ/PL (còn phải thu, đã thanh toán…) = TĐ mới nhất có số. Dòng cũ (chưa nhập ô nào) giữ cách tính cũ -> số cũ KHÔNG đổi
  (so sánh toàn bộ mốc TĐ của 12 dự án mẫu trước / sau: 0 chỗ khác).
- Kho dữ liệu: THÊM cột `gt_td1`, `gt_td2`, `gt_td3` vào `doanh_thu` và `tp_hd_pl`. Công thức: `lib/report.js` `tdLine`, `tpLine`, `tpTd`; mục IV cột TĐ2 = phần tăng TĐ1 -> TĐ2 theo PL ("HĐ điều chỉnh" / "HĐ mới").
- Giao diện: form Doanh thu mục 1 có 3 ô TĐ + giá trị hiện hành; bảng ghi chú "TĐ1 · TĐ2 · TĐ3" dưới số tiền; hộp HĐ thầu phụ thay ô "Thuộc TĐ" + "Giá trị" bằng 3 ô TĐ, dòng TỔNG theo 3 TĐ;
  form tạo HĐ đầu vào giữ ô "Thuộc thời điểm" (giá trị đưa vào ô TĐ đó). Nhật ký ghi trước → sau của TĐ1/2/3.
- Kiểm tra: 15 tình huống TĐ (doanh thu + chi phí, có QT, nhập tay TĐ3) 0 lỗi; 28 tình huống duyệt 0 lỗi; tester 4.590 ĐẠT 0 LỖI (bộ nhớ tạm + PostgreSQL); máy tính + iPhone 13 không tràn.

## V06.09.11.26 – Phân quyền: tab Báo cáo chỉ Quản trị, Lãnh đạo, Ban Kiểm soát (+ Chỉ xem / Khách)
- `QUYEN.bao_cao` = admin, lanh_dao, bks, viewer (người dùng chọn giữ quyền xem cho Chỉ xem / Khách). Biên tập, QS, Kế toán: không thấy tab Báo cáo (gồm Dashboard),
  không có Trợ lý số liệu, máy chủ chặn `/api/bao-cao` (403). `QUYEN.xuat` = admin, lanh_dao, bks.
- Vai nhập liệu đăng nhập vào thẳng Nhập liệu › Doanh thu; bấm mã / tên dự án ở danh sách Dự án mở Doanh thu của dự án (thay cho báo cáo công trình).
- Kiểm tra 7 vai (Quản trị, Lãnh đạo, BKS, Chỉ xem, Biên tập, QS, Kế toán): đúng nút, đúng trang mở, đúng 200 / 403, Trợ lý / Xuất đúng; 28 tình huống duyệt 0 lỗi; tester 0 LỖI.

## V05.09.11.26 – Điều hướng: dự án mới -> Doanh thu; Báo cáo chọn dự án -> TĐ mới nhất
- Nhập liệu › Dự án: thêm dự án mới xong (người có quyền HĐ) tự chuyển sang Nhập liệu › Doanh thu, chọn sẵn dự án vừa tạo, báo "✓ Đã thêm dự án … – nhập HĐ / phụ lục…" (12 giây).
- Báo cáo: chọn 1 dự án ở Phạm vi -> mục I tự nhảy sang TĐ mới nhất của dự án (`bTdMoiNhat`): lớn nhất của số TĐ đã chốt và theo hệ thống
  (đã quyết toán -> TĐ3; có phụ lục / phát sinh -> TĐ2; còn lại TĐ1). Chọn "Tất cả dự án" giữ TĐ đang chọn.
- Kiểm tra: 12 dự án mẫu nhảy đúng TĐ (3 dự án đã QT -> TĐ3, còn lại TĐ2); tester 4.545 ĐẠT 0 LỖI; máy tính + iPhone 13 không tràn, không lỗi trang.

## V03 + V04.09.11.26 – Duyệt: đồng bộ tức thì cả Báo cáo, cùng tài khoản nhiều máy
- V03: kênh báo tức thì có đệm 2 KB (đẩy qua máy chủ trung gian ngay); đo trên Railway: nhịp đến đúng từng giây (không bị giữ). Điểm thử công khai `/su-kien-thu` (3 nhịp rồi đóng, không có số liệu).
  Báo cáo đang mở tự tải lại số khi có số liệu được duyệt / ghi (giữ vị trí cuộn).
- V04: sửa lỗi máy cùng tài khoản (hoặc người duyệt tự bấm duyệt) bỏ qua việc tải lại số liệu -> nay mọi máy đang mở đều tải lại. Đo: duyệt ở máy khác -> Báo cáo cập nhật ~0,5 giây.
- Kiểm tra: 28 tình huống duyệt 0 lỗi; tester 4.545 ĐẠT 0 LỖI; máy tính + iPhone 13 không tràn, không lỗi trang.

## V02.09.11.26 – Duyệt: thông báo + đồng bộ tức thì
- Máy chủ đẩy thông báo tức thì (Server-Sent Events, `GET /api/duyet/su-kien`, hàm `dyBao`): gửi duyệt / duyệt / từ chối / hủy / người duyệt ghi số liệu -> mọi máy đang mở cập nhật ngay
  (số trên tab, thông báo nổi, mục Chờ duyệt, danh sách Duyệt; trang Doanh thu / Chi phí đang mở tự tải lại số liệu nếu không có dòng đang nhập dở). Dự phòng: kiểm tra lại mỗi 15 giây (trước 30) + khi quay lại cửa sổ.
- Đo trên máy: người nhập gửi -> máy người duyệt hiện số sau ~0,3 giây; duyệt -> máy người nhập cập nhật số liệu sau ~0,3 giây.
- Câu báo sau khi gửi (VD "Đã tạo HĐ thầu phụ…") đổi thành "⏳ Đã gửi duyệt: … – CHƯA tính vào tổng…" (khung vàng) khi nội dung đang chờ duyệt.
- Kiểm tra: 28 tình huống duyệt 0 lỗi; tester 4.545 ĐẠT 0 LỖI.

## V01.09.11.26 – Duyệt TRƯỚC khi ghi: số chờ duyệt không tính vào tổng, tự hủy khi nhập sai
- Người dùng chốt: phạm vi = Tiền (tiền về, thanh toán HĐ đầu vào, chi phí) + Giá trị HĐ (HĐ/PL/NT-QT CĐT, HĐ đầu vào + PL) + Chốt TĐ + Số dư đầu kỳ (+ DT-CP dự kiến/BH);
  người duyệt = Quản trị + Lãnh đạo (tự nhập = tự duyệt); sửa đã duyệt -> chờ duyệt, số cũ vẫn tính, lưu lịch sử.
- Máy chủ (`server.js` khối PHÊ DUYỆT, bảng `DUYET_TRUOC`): người nhập không có quyền duyệt -> kiểm tra quyền + dữ liệu + Passcode (xóa HĐ/PL, HĐ thầu phụ) NGAY lúc gửi,
  lưu yêu cầu gốc vào hồ sơ (trả 202 `cho_duyet`), KHÔNG ghi vào số liệu. Duyệt -> máy chủ tự gửi lại yêu cầu gốc tới chính nó (mã nội bộ ngẫu nhiên, chỉ từ 127.0.0.1) dưới tên người nhập;
  lỗi khi ghi -> hồ sơ vẫn chờ, ghi lý do lỗi. Từ chối / Hủy -> không ghi gì. API mới `POST /api/duyet/huy` (người nhập hoặc người duyệt; ghi nhật ký "Hủy gửi duyệt").
- Kho dữ liệu: bảng `duyet` THÊM cột `yeu_cau` (JSONB), `so_tien`, `du_an_id`, `loi`; trạng thái mới `huy`. Hồ sơ cũ (trước bản này) cùng người tự thêm rồi tự xóa khi còn chờ -> tự đóng "Đã hủy".
- Giao diện: thông báo "Đã gửi duyệt"; mục **Chờ duyệt** (khung vàng) trong Nhập liệu → Doanh thu / Chi phí theo dự án: số lượng, tổng tiền, nội dung, nút Hủy (người nhập) / Duyệt – Từ chối (người duyệt);
  tab Duyệt / Hồ sơ của tôi thêm lọc "Đã hủy", nút Hủy, hiện lỗi ghi; nhãn trên dòng: "Chờ duyệt sửa / xóa". Nhật ký: Gửi duyệt / Duyệt / Từ chối / Hủy gửi duyệt.
- Kiểm tra: 28 tình huống duyệt (bộ nhớ tạm + PostgreSQL) 0 lỗi; tester 4.545 ĐẠT 0 LỖI (cả hai kho); máy tính + iPhone 13 không tràn, không lỗi trang. Điểm khôi phục: `phien-09.11.26-08h50`.
- Lần lưu `b51b343` thiếu mã phiên bản ở dòng mô tả (lỗi lệnh lấy mã) – mã đúng là V01.09.11.26.

## V01.08.11.26 — Tab Duyệt: phê duyệt số liệu nhập (Quản trị + Lãnh đạo), thông báo, lịch sử
- Người dùng chọn: số liệu chưa duyệt VẪN tính vào báo cáo (gắn nhãn) · duyệt cả Thêm / Sửa / Xóa · từ chối = giữ dòng + lý do · Quản trị / Lãnh đạo nhập = tự duyệt.
- Kho dữ liệu: THÊM bảng `duyet` (hồ sơ: thao tác, đối tượng, dự án, nội dung trước → sau, người nhập, trạng thái cho / duyet / tu_choi, người duyệt, lúc, lý do).
- Tạo hồ sơ tự động từ nhật ký (`lib/audit.js` `onGhi`) cho: dự án, doanh thu, tiền về, chi phí, thầu phụ, HĐ/PL thầu phụ, thanh toán thầu phụ,
  số liệu TĐ (chốt / xóa – mới ghi nhật ký), DT-CP dự kiến · BH/Khác (mới ghi nhật ký). Không tạo cho tài khoản, cài đặt, ảnh, dữ liệu mẫu.
- Quyền (`QUYEN.duyet` = admin, lanh_dao; `QUYEN.nop` = admin, lanh_dao, editor, qs, ke_toan). API: `GET /api/duyet/dem`, `GET /api/duyet`, `GET /api/duyet/nhan`, `POST /api/duyet/xu-ly`.
- Giao diện: tab **Duyệt** (người duyệt) / **Hồ sơ của tôi** (người nhập) – lọc Chờ / Đã duyệt / Từ chối / Tất cả, tìm kiếm, chọn nhiều duyệt / từ chối (bắt buộc lý do), trang 50 dòng.
  Số đỏ trên tab + (N) trên tên cửa sổ + thông báo nổi khi có hồ sơ mới (kiểm tra 30 giây); dòng nhắc ở Báo cáo; nhãn "Chờ duyệt" / "Bị từ chối" (rê chuột xem lý do) trên dòng doanh thu, chi phí, HĐ thầu phụ.
  Mỗi lần duyệt / từ chối ghi Nhật ký hoạt động (hành động "Duyệt" / "Từ chối").
- Kiểm tra: bộ nhớ tạm + PostgreSQL (nâng cấp từ kho cũ): QS / KT sửa → chờ; QS không tự duyệt được (403); từ chối thiếu lý do bị chặn; duyệt / từ chối, số đếm, nhãn, nhật ký đúng;
  Chỉ xem không vào được; máy tính + iPhone 13 không tràn; tester 4.518 ĐẠT, 0 LỖI. Điểm khôi phục: `phien-08.11.26-12h27`.

## V42.07.11.26 – Chi phí: ô "Thuộc thời điểm" cho HĐ / PL đầu vào
- Kho dữ liệu: thêm cột `td` (1/2/3, trống = mặc định) vào `tp_hd_pl` (chỉ THÊM cột).
- Nhập liệu: bảng HĐ/PL trong hộp HĐ thầu phụ có cột "Thuộc TĐ"; form tạo HĐ đầu vào mới có ô "Thuộc thời điểm" (mặc định TĐ1).
- Công thức (lib/report.js `tdOf`, `sumTd`): TĐ1 = dòng thuộc TĐ1 · TĐ2 = dòng thuộc TĐ1 + TĐ2 · TĐ3 giữ nguyên (QT / chưa QT lấy giá trị HĐ). Mặc định: HĐ gốc → TĐ1, PL → TĐ2 (số cũ không đổi).
- Mục IV cột TĐ2 thêm nhóm "HĐ mới" (HĐ đầu vào ký thêm ở TĐ2). Doanh thu (HĐ CĐT) chưa áp dụng – chờ người dùng quyết.
- Kiểm tra: kịch bản 1 TP ở TĐ1 → +3 TP & PL01 ở TĐ2 → +TP & PL02 ở TĐ3 cho TĐ1 100 / TĐ2 260 / TĐ3 305 (đúng); tester 4.575 kiểm tra 0 lỗi.

## V41.07.11.26 – Báo cáo giao diện tối: bỏ nền khung lớn bao ngoài
- Sửa lại V40: bỏ nền + viền của khung lớn "Bảng tổng hợp" phía sau các mục; từng mục I–IV giữ khung riêng có nền xanh đêm.

## V40.07.11.26 – Báo cáo giao diện tối: khung mục I–IV bỏ nền
- Khung từng mục I–IV giữ viền mảnh + vạch màu, bỏ nền (trong suốt, lộ nền khung lớn).

## V39.07.11.26 – Báo cáo giao diện tối: mục I–IV thành khung riêng
- Mỗi mục I–IV có khung riêng (nền #121a37, viền mảnh ánh tím, vạch màu mục bên trái), cách nhau 26px.

## V38.07.11.26 – Báo cáo giao diện tối: tông xanh đêm theo mẫu
- Khung ngoài #0f1631, khối trong #151d3e, viền mảnh rất mờ, bóng phẳng (không phát sáng); rê chuột viền ánh tím nhẹ. Giữ vạch màu đầu 3 thẻ số.

## V37.07.11.26 – Báo cáo giao diện tối: bỏ viền ngoài từng mục
- Bỏ khung viền bao ngoài từng mục I–IV (chỉ giữ khung lớn "Bảng tổng hợp" + các khối bên trong); giãn cách giữa các mục 34px. Giao diện sáng giữ nguyên.

## V36.07.11.26 – Báo cáo giao diện tối: nền khung xanh than đậm
- Nền khung đổi từ xám khói sang xanh than đậm (#1e2a3a; khung ngoài trầm hơn), giữ viền trắng mờ.

## V35.07.11.26 – Báo cáo giao diện tối: viền khung dịu
- Viền khung đổi từ xanh neon phát sáng (chói) sang trắng mờ + bóng tối nhẹ → khung nổi khối, không chói. Giữ vạch màu trên đầu 3 thẻ số.

## V34.07.11.26 – Báo cáo giao diện tối: nền khung xám khói
- Nền các khung Báo cáo (đầu báo cáo, mục lớn, tiêu đề mục, thẻ số, bảng, khung tổng hợp) đổi từ xanh navy sang xám khói; giữ viền neon + bóng. Giao diện sáng không đổi.

## V33.07.11.26 – Đánh giá hoàn thành: bỏ khoảng trống trên tiêu đề
- Tiêu đề khung sát lề trên như các mục khác (bỏ khoảng cách 30px thừa).

## V32.07.11.26 – Đánh giá hoàn thành: tách khung tổng hợp
- Tách thành 2 khung riêng, đối xứng, cao bằng nhau: "Tổng hợp đánh giá" | "Cơ cấu đánh giá" (điện thoại: xếp dọc).

## V31.07.11.26 – Đánh giá hoàn thành: sửa cột theo đúng định nghĩa
- Cột: STT | Mã DA | Tên | DT TĐ3 | GTHT | TL % HT | Tiền về | % Tiền về | Tiêu chuẩn | Xếp loại | Giải pháp.
- TL % HT = Thực chi ÷ CP TĐ3 · GTHT = TL % HT × DT TĐ3 · % Tiền về = Tiền về ÷ GTHT · Xếp loại theo % tiền về.
- Khung tổng hợp thêm TL % hoàn thành; màn hình < 1500px chuyển xuống dưới bảng.

## V30.07.11.26 – Đánh giá hoàn thành: thông báo dự án Chưa đạt
- Bảng giữ thứ tự A–Z theo mã dự án; dự án **Chưa đạt** hiện thành khung thông báo đỏ phía trên bảng (thấp nhất trước), kèm số cần thu thêm + nút "Đi tới HĐ".
- Hơn 8 dự án → bảng thành trang cuộn (giữ tiêu đề / tổng cộng).

## V29.07.11.26 — Đánh giá hoàn thành: ưu tiên Chưa đạt, cuộn khi nhiều dự án
- Thứ tự: Chưa đạt → Đạt → Tốt → Rất tốt → chưa đủ số liệu; cùng loại thì % HT thấp đứng trước. STT đánh lại theo thứ tự này.
- > 8 dự án: bảng trái cuộn trong khung (cao 520px), dòng tiêu đề + Tổng cộng đứng yên (sticky). In / PDF: in đủ, không cuộn.

## Quyết định người dùng 07/11/2026 – Đánh giá hoàn thành
- Mốc: đúng 90% = **Tốt**, đúng 70% = **Chưa đạt** (xác nhận). "GTGT" trong yêu cầu = **GTHT** (Giá trị hoàn thành).
- **Giữ** công thức hiện tại: % hoàn thành mục I = Thực chi ÷ Chi phí dự kiến (cost to cost); khung Đánh giá hoàn thành:
  GTHT = Dòng chi ÷ CP TĐ3 × DT TĐ3, % HT = Dòng thu ÷ GTHT.

## V28.07.11.26 — Đổi tên khung thành "Đánh giá hoàn thành" (bỏ chữ "thu tiền")

## V27.07.11.26 — Thay Bản đồ bằng "Đánh giá hoàn thành – thu tiền"
- Bỏ bản đồ (khung `bMapSection` không còn gọi; `public/map.js` giữ nguyên, không dùng). Khung mới `bHtSection` (report.js):
  - **GTHT** = Dòng chi ÷ Chi phí TĐ3 × Doanh thu TĐ3 (TĐ3 theo mục I/IV; chưa QT = TĐ2). **% HT** = Dòng thu ÷ GTHT. Dòng thu/chi như mục II.
  - Xếp loại (người dùng chốt): ≥120% Rất tốt · ≥90% Tốt · >70% Đạt · ≤70% Chưa đạt (`HT_XL`).
  - Trái: STT | Mã DA | Tên | DT TĐ3 | GTHT | TL % HT | Tiêu chuẩn đánh giá | Xếp loại | Khắc phục.
    Chưa đạt: "⚠ Cần thu tiền về thêm X (để đạt 70%) từ <2 HĐ CĐT còn phải thu lớn nhất>" + nút **Đi tới HĐ ›** (mở tab Doanh thu của dự án);
    Đạt: "Theo dõi, đẩy nhanh thu tiền"; Tốt / Rất tốt: trống.
  - Phải: Giá trị hoàn thành, Tiền về, % Hoàn thành, Xếp loại (tổng) + bảng cơ cấu đánh giá kèm số dự án mỗi loại.
- Kiểm tra: DEMO-01 GTHT 72,27 = 52,20 ÷ 76,74 × 106,25; 85,8% Đạt. Giả lập 1 dự án thu thấp → Chưa đạt, cảnh báo + nút mở đúng dự án.
- Người dùng báo sẽ đổi % hoàn thành sau. Điểm khôi phục: `phien-07.11.26-13h51`.

## V26.07.11.26 — Báo cáo: cân lề, cân dòng mọi bảng
- Mọi ô tiêu đề / dữ liệu trong Báo cáo căn giữa theo chiều dọc (ô tiêu đề cao 2 tầng ở mục III, "Chỉ tiêu" mục IV không còn dồn đáy).
- Phân tích chi tiết (`.b-detail`, bảng số đồng đầy đủ 11–14 cột): chữ 11,5px, khoảng cách gọn, tiêu đề dài được xuống dòng,
  tên dự án xuống dòng → không còn phải kéo ngang. Máy kiểm tra 30 bảng (1366px): 0 lệch dọc, 0 tràn.

## V25.07.11.26 — Mục III: tách nhóm Thu / Chi
- Bảng mục III (`.th-t3`) có dòng tiêu đề nhóm: **Thu (tiền về)** = Doanh thu TĐ – Dòng thu – Còn phải thu (nền xanh nhạt),
  **Chi (tiền ra)** = Chi phí TĐ – Dòng chi – Còn phải chi (nền cam nhạt), **Còn lại (thu − chi)** riêng; vạch đậm ngăn giữa các nhóm.
- Tiêu đề 1 dòng; màu nhóm có cả giao diện sáng / tối. Số liệu không đổi.

## V24.07.11.26 — Báo cáo: mọi bảng theo dự án tự co cột
- Máy tính: mọi bảng `#b-report .th-table` (mục I, II, III…) chuyển từ chia cột cố định sang tự co theo nội dung; tiêu đề 1 dòng
  (VD "Còn lại (thu − chi)"), cột số / STT / Mã / Tình trạng gọn, Tên dự án giãn. Đã thử: 3 bảng không còn tiêu đề 2 dòng, không tràn.

## V23.07.11.26 — Mục I: cột Hoàn thành (cost to cost), thứ tự cột, bảng gọn
- Thứ tự: STT | Mã DA | Tên dự án | Tình trạng | **Hoàn thành** | Doanh thu | Chi phí | Lợi nhuận | ± LN so TĐ trước | Tỷ lệ LN.
- **Hoàn thành (tạm, người dùng chốt 07/11)** = cost to cost = Thực chi (như mục II, cùng cơ sở VAT, lũy kế đến kỳ) ÷ Chi phí dự kiến của TĐ đang chọn;
  thanh + số %, > 100% đỏ; dòng tổng = Σ thực chi ÷ Σ chi phí. (Trước đây thanh = tỷ suất LN so với 30%.) Người dùng báo sẽ đổi cách tính sau.
- Bảng `.th-t1` tự co cột theo nội dung (bỏ chia cột cố định ở màn hình lớn), Tên dự án hiện đủ, cột Hoàn thành 190px. Điểm khôi phục: `phien-07.11.26-13h16`.

## V22.07.11.26 — Mục III: tên ô gọn
- "Dòng thu còn lại phải thu" → **Còn lại phải thu**; "Dòng chi còn lại phải chi" → **Còn lại phải chi** (bỏ lặp chữ).

## V21.07.11.26 — Khung tóm tắt: Thực thu / Thực chi không dẫn số
- Bỏ liên kết (bấm mở bảng chi tiết) ở Thực thu, Thực chi trong khung tóm tắt cạnh tiêu đề báo cáo; chỉ Số dư đầu kỳ bấm được để nhập.
  Bảng chi tiết vẫn mở được từ mục II Dòng tiền thực tế.

## V20.07.11.26 — Bảng nhập Số dư: ô nhập chuẩn
- Ô nhập cỡ chữ 14px như phần Nhập liệu (trước đó bị kế thừa chữ to → số bị cắt), cột 240px, hiện đủ 1.000.000.000.000.
- Cửa sổ rộng tới 720px (điện thoại: gần hết màn hình), tiêu đề màu xanh hệ thống (không dùng màu đỏ của hộp passcode).

## V19.07.11.26 — Bảng nhập Số dư đầu kỳ; khung tóm tắt gọn
- Bấm Số dư đầu kỳ → bảng nhập riêng (`bSddkDlg`): dòng Số dư chung (công ty) + từng dự án trong phạm vi đang xem (xem 1 dự án → chỉ dự án đó + chung);
  ô nhập tự thêm dấu chấm, được âm; dòng Tổng cộng cập nhật khi gõ; Lưu chỉ gửi dòng thay đổi. Thay hộp nhập mặc định của trình duyệt.
- Khung tóm tắt: bỏ chú thích cách tính, chỉ còn "đơn vị · trước/sau VAT"; bỏ đường kẻ dưới dòng Số dư cho gọn như ban đầu.

## V18.07.11.26 — Báo cáo: Số dư đầu kỳ
- Khung tóm tắt cạnh tiêu đề báo cáo: **Số dư đầu kỳ** (nhập tay) → **Thực thu**, **Thực chi** (bấm mở bảng chi tiết như mục II)
  → **Còn lại = (Thực thu − Thực chi) + Số dư đầu kỳ**.
- 2 loại số dư (người dùng chốt): **chung (công ty)** + **từng dự án**. Xem 1 dự án = số dư dự án đó; xem nhiều / tất cả = chung + tổng số dư các dự án.
  Bấm số dư: phạm vi tất cả → nhập số chung; phạm vi 1 dự án → nhập số của dự án. Đơn vị nhập: đồng, được âm, trống = 0.
- Lưu ở Cài đặt, khóa `so_du_dau_ky` = JSON {chung, du_an: {id: số}} (KHÔNG đổi cấu trúc kho dữ liệu). API `PUT /api/so-du-dau-ky`
  (Quản trị + Kế toán; Chỉ xem bị chặn), ghi nhật ký trước → sau; `/api/bao-cao` trả `so_du_dau_ky`.
- Số dư là tiền thật, không quy đổi VAT. Dashboard chưa có số dư (chỉ khung tiêu đề báo cáo). Điểm khôi phục: `phien-07.11.26-10h44`.

## V17.07.11.26 — Danh sách dự án: cân đối cột
- Máy tính (>900px): cột Mã, Trạng thái, Tiến độ (ngày, căn giữa), Thời gian, Cập nhật, nút co vừa nội dung (width 1%, không xuống dòng);
  Tên dự án 34%, Chủ đầu tư 26%. Bỏ dòng chú thích loại công trình · địa điểm dưới tên.
- Sửa lỗi: ô nút Sửa / Xóa dùng `display: grid` nên tách khỏi cột, đè lên cột Cập nhật → trả về `table-cell`. Điện thoại giữ dạng thẻ.

## V16.07.11.26 — Danh sách dự án: cột mới
- Cột: Mã dự án | Tên dự án | Chủ đầu tư | Trạng thái | Tiến độ (ngày) | Thời gian | Cập nhật | Sửa / Xóa.
- Bỏ cột Doanh thu, Chi phí, Lợi nhuận, Tiến độ %; bỏ nút "Doanh thu", "Chi phí" trên từng dòng. Bấm mã / tên dự án → báo cáo công trình.
- Tiến độ (ngày) = ngày kết thúc − ngày bắt đầu (trống 1 trong 2 ngày → "—"). Xuất CSV giữ nguyên các cột cũ.

## V15.07.11.26 — Biểu mẫu Thêm dự án: 9 ô, Tiến độ (ngày)
- Thứ tự ô: Mã dự án · Tên dự án · Chủ đầu tư · Loại công trình · Địa điểm · Trạng thái · **Tiến độ (ngày)** · Ngày bắt đầu · Ngày kết thúc.
- Tiến độ (ngày) = ngày kết thúc − ngày bắt đầu, tự tính khi nhập (`pDays` trong `public/app.js`), chỉ hiện, không lưu; âm thì đỏ.
- Ẩn khỏi biểu mẫu nhưng GIỮ giá trị khi sửa (ô ẩn vẫn gửi đi): Khu vực, Vị trí (tọa độ), Tiến độ (%) – vẫn dùng cho bản đồ, doanh thu theo khu vực,
  tiến độ bình quân. Đã thử: sửa DEMO-01 → tọa độ 11.0632, 106.7952 / khu vực / tiến độ 58% giữ nguyên.
- Lưu ý: dự án mới không nhập được tọa độ / tiến độ % → không hiện trên bản đồ, tiến độ % = 0. Điểm khôi phục: `phien-07.11.26-10h30`.

## V14.07.11.26 — Cửa sổ chi tiết: thống nhất đơn vị
- Mọi bảng trong cửa sổ Thực thu / Dòng chi (bảng tóm tắt, các lần tiền về, HĐ đầu vào, khối → nhóm, CP kế hoạch) dùng cùng 1 đơn vị
  theo ô "Đơn vị" (`mtr` – mặc định triệu đồng như tab Chi phí; rê chuột xem số đồng). Ghi chú đầu cửa sổ ghi tên đơn vị đang dùng.

## V13.07.11.26 — Cửa sổ Thực thu: Doanh thu – Thực thu – Còn lại; tiền về gộp theo HĐ, có tổng
- Bảng trên (cửa sổ "thu"): **Doanh thu dự kiến (TĐ1 – ban đầu)** | Thực thu | **Còn lại phải thu** = DT − thực thu.
  DT TĐ1 như mục I: đã chốt lấy số chốt, chưa chốt `bSysMoc(d,1)`; Sau VAT quy đổi theo VAT HĐ gốc, làm tròn 0,1 tỷ. DEMO-01: 103,233 / 113,60 tỷ = mục I.
- Bảng "Các lần tiền về": gộp theo công trình + hợp đồng, mặc định thu gọn (▸ / Mở tất cả), mỗi HĐ có tổng; dòng **Tổng cộng (n lần)**.
  Bảng vay / trả nợ gốc cũng có dòng Tổng cộng.
- Lưu ý: xem Trước VAT, Thực thu bảng trên làm tròn 0,1 tỷ (như mục II), tổng bảng dưới là số quy đổi chưa làm tròn → chênh vài chục triệu.

## V12.07.11.26 — Cửa sổ Dòng chi: luôn thu gọn nhóm
- Bảng HĐ đầu vào luôn thu gọn theo nhóm HĐ CĐT, kể cả khi chỉ có 1 nhóm (trước đây 1 nhóm thì tự mở dòng con 1.1).

## V11.07.11.26 — Cửa sổ Dòng chi: Chi phí dự kiến – Thực chi – Còn lại phải chi
- Bảng tóm tắt theo công trình (cửa sổ "chi") đổi 3 cột: **Chi phí dự kiến (TĐ1 – ban đầu)** | Thực chi | **Còn lại phải chi** = dự kiến − thực chi.
- Chi phí dự kiến = chi phí TĐ1 như mục I: đã chốt TĐ1 lấy số chốt, chưa chốt `bSysMoc(d, 1)`; Trước VAT giữ nguyên,
  Sau VAT quy đổi tỷ lệ CP sau/trước VAT, làm tròn 0,1 tỷ (như mục I). Kiểm tra DEMO-01: 61,415 tỷ / 67,00 tỷ = mục I.

## V10.07.11.26 — Cửa sổ Dòng chi: tự gộp nhóm, thu gọn, tổng luôn hiện
- Bảng HĐ đầu vào: tự gộp theo HĐ CĐT + Mua lẻ, mặc định thu gọn (chỉ 1 nhóm thì mở sẵn); nút ▸/▾ từng nhóm + "Mở tất cả".
- Bảng khối → nhóm: chỉ hiện dòng khối (kèm số nhóm), bấm ▸ mở nhóm + hạng mục; "Mở tất cả".
- Bỏ giới hạn chiều cao bảng trong cửa sổ → TỔNG HĐ ĐẦU VÀO / TỔNG GỒM MUA LẺ / Tổng chi phí luôn thấy.

## V09.07.11.26 — Cửa sổ Dòng chi dùng đúng bảng tab Nhập liệu → Chi phí
- Bấm Dòng chi (mục II, thẻ công trình…) → `bCostLive` lấy dữ liệu đúng nguồn tab Chi phí (`/api/du-an/:id/chi-phi` hoặc `/api/chi-phi-tong`)
  và hiện 2 bảng chỉ xem: 1. Hợp đồng đầu vào (gộp theo HĐ CĐT, Mua lẻ, TỔNG HĐ ĐẦU VÀO / TỔNG GỒM MUA LẺ) · 2. Chi phí theo khối → nhóm → hạng mục.
- Hai bảng này: sau VAT, lũy kế đến hiện tại (như tab Chi phí). Bảng tóm tắt theo công trình phía trên vẫn theo nút Trước / Sau VAT và kỳ báo cáo.
- Kiểm tra: DEMO-01 47 HĐ, tổng CP sau VAT 83.703.146.260 = tab Chi phí. Điểm khôi phục: `phien-07.11.26-08h51`.

## V08.07.11.26 — Giảm sáng khối tóm tắt
- Người dùng: sáng quá, chói → dịu màu số (#8fb0e8 / #e3ab76 / #6fd6c4), ánh sáng quanh chữ giảm còn ~0,2, Còn lại 21px.

## V07.07.11.26 — Báo cáo tối: tóm tắt Dòng thu / Thực chi / Còn lại nổi bật
- Khối `.b-cash` (bên phải tiêu đề báo cáo), chỉ giao diện tối: khung kính viền neon; số to hơn, sáng theo màu dòng
  (Dòng thu xanh dương, Thực chi cam, Còn lại xanh ngọc 23px) có ánh sáng nhẹ; số âm đỏ. Phải gắn `#b-report` vì quy tắc gốc có `#b-report`.

## V06.07.11.26 — Báo cáo tối: cùng kiểu Dashboard
- Vùng bao ngoài (`#b-report .card.b-sec`, `.th-sec`): nền trong suốt + viền xanh ngọc ánh neon nhẹ.
- Khối bên trong (`.b-head`, `.th-head`, `.f-card`, `.tt-k`, `.table-wrap`, `.pc-tile`): nền kính, nổi 3px, viền + bóng neon theo màu khối.
- Chỉ giao diện tối; giao diện sáng và in / PDF không đổi.

## V05.07.11.26 — Dashboard tối: viền vùng có ánh neon
- Viền ngoài `.db-flow`, `.db-kg`: xanh ngọc mảnh + ánh neon nhẹ (ngoài + trong), đồng bộ với các khối; nền vùng vẫn trong suốt.

## V04.07.11.26 — Dashboard tối: giữ viền ngoài từng vùng
- Người dùng yêu cầu giữ outline ngoài của từng vùng: `.db-flow`, `.db-kg` có lại viền mảnh `rgba(255,255,255,.12)`, nền vẫn trong suốt; khối bên trong giữ neon.

## V03.07.11.26 — Dashboard tối: nền khung trong suốt, khối nổi neon
- Chỉ giao diện tối: khung `.db-flow` (4 khối I–IV) và `.db-kg` (2 cụm trên cùng) nền trong suốt 100%, bỏ viền/bóng.
- Các khối `.db-blk`, `.db-kpi`, `.db-card`, bảng Kế hoạch – Thực – Còn lại: nền kính, nổi lên 3px, viền + bóng neon nhẹ theo màu khối
  (rê chuột nổi thêm); khối II đổi màu nhấn sang xanh dương sáng cho rõ trên nền tối. Giao diện sáng, in / PDF không đổi.
- Điểm khôi phục trước khi sửa: `phien-07.11.26-08h09`.

## V02.07.11.26 — Bảng chi tiết mục II theo nút Trước / Sau VAT
- Mở từ mục II (`data-tts="1"`): cùng kỳ "lũy kế đến" với mục II (kể cả bấm 1 dự án) và cùng cơ sở VAT.
- Trước VAT: Dòng thu × tỷ lệ DT trước/sau VAT, Dòng chi × tỷ lệ CP trước/sau VAT của từng dự án (`bVatR`), số tổng mỗi dự án làm tròn 0,1 tỷ (`bQ01`)
  như ô mục II; từng dòng tiền về / chi phí / HĐ đầu vào quy đổi cùng tỷ lệ. Mở từ thẻ công trình: giữ như cũ (sau VAT, đến hiện tại).
- Kiểm tra: 12/12 trường hợp (thu, chi, còn lại × tổng / 1 dự án × trước / sau VAT) số bảng chi tiết khớp số trên ô.

## V01.07.11.26 — Mục II Dòng tiền thực tế: bấm số xem bảng chi tiết
- Ô lớn Dòng thu / Dòng chi / Còn lại và từng ô trong bảng dự án (cả dòng Tổng cộng) bấm được → mở bảng chi tiết sẵn có (`bThucDrill`):
  Dòng thu = từng lần tiền về; Dòng chi = chi phí theo nhóm + đã trả từng HĐ đầu vào; Còn lại = thu − chi theo công trình.
  Bấm ô của 1 dự án → chỉ dự án đó. Nút "Mở" trong bảng chi tiết tới tab nhập liệu của công trình.
- Lưu ý: bảng chi tiết hiện số đồng, sau VAT (mục II có thể đang xem trước VAT). Có câu hướng dẫn dưới bảng; thêm câu dịch English.
- Điểm khôi phục trước khi sửa: `phien-07.11.26-08h01` (V30.06.11.26).

## V30.06.11.26 — Dashboard PDF cân đối: căn giữa, kín bề ngang, Danh mục + Bản đồ cạnh nhau
- `dpPrint()`: bố cục in cố định (không theo màn hình): 2 nhóm chỉ số / hàng, 4 khối I–IV một hàng, biểu đồ 3 cột, Danh mục (3 phần) + Bản đồ (1 phần) cạnh nhau,
  bản đồ cao bằng bảng; bỏ giới hạn bề rộng, căn giữa; thử bề rộng 1300 / 1450 / 1600 / 1800px × A4 dọc / ngang, chọn cách chữ to nhất mà vừa 1 trang.
- Kiểm tra: 12 dự án và 1 dự án → 1 trang A4 dọc, đủ cột bảng, không lệch trái. Điểm khôi phục: `phien-06.11.26-16h44`.

## V29.06.11.26 — Dashboard PDF = in nguyên cụm Dashboard như màn hình, vừa 1 trang A4
- `public/dash-pdf.js` `dpPrint()`: đang ở Báo cáo thì tạm chuyển sang Dashboard (in xong trả lại); chụp kiểu dáng đang thấy của từng phần tử
  (lưới, cột, cỡ chữ, chiều cao biểu đồ / bản đồ) gắn tạm lên phần tử để khổ giấy hẹp không đổi sang kiểu xếp điện thoại;
  tự chọn A4 dọc / ngang theo tỷ lệ, thu nhỏ (zoom) vừa đúng 1 trang, lề 7mm; in xong trả lại nguyên trạng.
- Bản 1 trang dựng riêng cũ `dpHtml()` giữ lại trong tệp, không dùng.
- Kiểm tra: 12 dự án và 1 dự án → đúng 1 trang A4, bố cục như màn hình; sau in quay lại chế độ Báo cáo. Điểm khôi phục: `phien-06.11.26-16h41`.

## V28.06.11.26 — In / PDF: phân trang gọn, tránh ngắt
- Khối `@media print` cuối `style.css`: tiêu đề mục (I, II, III…) + ô số liệu luôn đi cùng nhau (không để tiêu đề trơ trọi cuối trang);
  ô số liệu, bảng nhỏ (ma trận TĐ mục IV, bảng Kế hoạch – Thực – Còn lại), biểu đồ không bị cắt; dòng bảng không bị cắt ngang;
  bảng dài sang trang mới lặp lại dòng tiêu đề cột, dòng tổng chỉ in 1 lần ở cuối; biểu đồ chi tiết 2 cái / hàng, cao ≤ 80mm.
- Kiểm tra: xuất PDF dữ liệu mẫu 12 dự án – 34 → 30 trang; trang 1 = đầu báo cáo + mục I, trang 2 = mục II + III, không còn tiêu đề lẻ.
  Điểm khôi phục: `phien-06.11.26-16h36`.

## V27.06.11.26 — In / PDF: khung Dòng thu / Thực chi / Còn lại nằm bên phải tiêu đề như màn hình
- Lỗi: khổ in hẹp (≤ 760px) dính quy tắc điện thoại `.b-cash { width:100% }` → khung số rớt xuống dưới, kéo hết bề ngang.
- Sửa: `@media print` giữ `.b-head` 1 hàng (`nowrap`), `.b-cash` rộng tự nhiên. Kiểm tra: xuất PDF A4 – đúng bố cục.

## V26.06.11.26 — Giao diện tối: nền bề mặt còn 35% độ phủ
- Khối ghi đè cuối `style.css`: 114 biến `--bg-*` của giao diện tối = 35% độ phủ gốc (trước 45%).

## V25.06.11.26 — Giao diện tối trong suốt hơn
- Nền thẻ `--card` .035 → .015; toàn bộ 114 biến nền bề mặt `--bg-*` của giao diện tối giảm còn ~45% độ phủ (khối ghi đè cuối `style.css`).
  Chữ, số giữ nguyên màu. Menu / hộp thoại vẫn nền đặc.

## V24.06.11.26 — Giao diện tối (bản trước nentoi1): thẻ trong suốt, bỏ làm mờ phía sau
- Giữ giao diện tối V21 (nền xanh đen + cực quang). Thẻ: bỏ `backdrop-filter: blur` → trong suốt hẳn; nền thẻ `--card` .055 → .035.
  Menu / hộp thoại vẫn nền đặc để dễ đọc. Điểm khôi phục: `phien-06.11.26-16h14`.

## V23.06.11.26 — Quay lại giao diện tối kính trong suốt (bản V21); lưu bản HUD thành nhánh `nentoi1`
- Người dùng: lưu tạm bản V22 (vi mạch + HUD) thành **`nentoi1`**, quay lại bản cũ – nền / thẻ kính trong suốt.
- Làm: `git checkout 1714bf6 -- public/style.css` (chỉ mã giao diện; sổ ghi chép giữ nguyên) + tăng phiên bản. Điểm khôi phục bản HUD: `phien-06.11.26-16h13` = `nentoi1`.
- Muốn dùng lại nền HUD: "quay về bản nentoi1".

## V22.06.11.26 — Giao diện tối: nền vi mạch + phong cách HUD hologram
- Chỉ đổi `public/style.css` (cuối tệp), chỉ áp khi giao diện tối. Giao diện sáng, In / PDF, Excel không đổi.
- Nền: đen sâu #010308 + mạch in xanh lơ rất mờ trôi chậm (120 giây / vòng, mờ dần ra rìa) + cực quang xanh lơ / xanh dương thở 40 giây.
  Chỉ chuyển động bằng transform / opacity; thẻ bỏ làm mờ kính (nhẹ máy). Máy bật "giảm chuyển động" → đứng yên.
- HUD: thanh đầu trang đen + vạch sáng neon chạy; thẻ kính đen viền xanh lơ, vạch sáng mép trên, rê chuột nổi + quầng; số liệu trắng xanh phát sáng;
  tiêu đề bảng ánh xanh lơ; nút đang chọn xanh lơ → xanh dương. Màu số liệu DT / CP / LN giữ nguyên.
- Người dùng chọn kiểu B (HUD) sau 2 vòng xem trước (Revi). Điểm khôi phục: `phien-06.11.26-16h04`.

## V21.06.11.26 — Bỏ tên riêng TMN / Tân Minh Nhân khỏi hệ thống – lấy theo Cài đặt
- Tên đơn vị lấy từ **Quản trị → Cài đặt → Tên công ty** (sếp đặt, VD "MYMONEY"): đầu trang, báo cáo, Excel, PowerPoint, dòng cuối trang.
- Excel mẫu trình ký (`lib/export-dtcp.js` `congTy(ten)`): khung đầu trang + cột ký hiệu = Tên công ty; bỏ địa chỉ / điện thoại / web TMN.
- Dòng cuối trang: "Produced by the Supervisory Board of <Tên công ty>" (`applyFoot` – common.js). Nút "Excel mẫu TMN" → "Excel mẫu trình ký",
  tên file `BaoCao_DTCP_yyyymmdd.xlsx`. Ảnh logo Excel đổi tên `logo-bao-cao.png`. Liên hệ mặc định: "Ban Kiểm soát".
- Kiểm tra: tên công ty MYMONEY → cuối trang, trang đăng nhập, 2 file Excel đúng tên, 0 chữ TMN, có logo. Điểm khôi phục: `phien-06.11.26-15h51`.

## V20.06.11.26 — Logo MyMoney thay toàn bộ logo cũ
- Tạo từ ảnh người dùng gửi (nền bỏ trong suốt): `public/img/logo-icon.png` (biểu tượng M, 256px), `favicon.png` (64px),
  `logo-full.png` (M + chữ MyMoney – trang Đăng nhập / Khởi tạo), `tmn-logo.png` + `lib/assets/tmn-logo.png` (Excel mẫu TMN, Excel báo cáo).
- Hiện lại logo ở thanh đầu trang (trước để trống). Thêm `?v=mm1` sau đường dẫn ảnh để trình duyệt không dùng ảnh cũ đã lưu.
- Giao diện tối: ô logo giữ nền trắng (chữ M xanh đậm không bị chìm).
- Kiểm tra: đầu trang, báo cáo, Dashboard, giao diện tối, trang Khởi tạo; Excel mẫu TMN nhúng đúng logo mới. Điểm khôi phục: `phien-06.11.26-15h47`.

## V19.06.11.26 — Tài khoản khách: chỉ trên 1 thiết bị, đăng nhập không giới hạn số lần trong 30 phút
- Lần đăng nhập đầu gắn thiết bị (cookie `tb` ngẫu nhiên, lưu 2 ngày; kho lưu bản băm ở cột MỚI `users.thiet_bi`). Thiết bị khác → từ chối + ghi nhật ký "Đăng nhập từ thiết bị khác".
- Cùng thiết bị: đăng nhập / đăng xuất bao nhiêu lần cũng được trong 30 phút (tính từ lần đăng nhập đầu). Mốc tự xóa khi 24 giờ chưa đăng nhập: người dùng đồng ý.
- Lưu ý: khách xóa cookie / đổi trình duyệt = coi như thiết bị khác → cần tạo tài khoản khách mới.
- Kiểm tra (bộ nhớ tạm + PostgreSQL): máy A đăng nhập 3 lần OK, máy B bị từ chối, nhật ký đủ; tester 4.518 ĐẠT, 0 LỖI.

## V18.06.11.26 — Tài khoản khách dùng 1 lần (Chỉ xem, 30 phút từ lần đăng nhập đầu, tự xóa, có nhật ký)
- Quản trị / IT: Tài khoản → "Tài khoản khách (dùng 1 lần)" → nhập ghi chú → tạo. Tên `khach-xxxxxx` + mật khẩu tự sinh (chỉ hiện 1 lần, nút sao chép gửi khách).
- Khách = vai Chỉ xem + không đổi mật khẩu, không có mục Cá nhân; thanh đếm ngược trên đầu trang, hết giờ tự về trang đăng nhập.
- Máy chủ (`server.js`): lần đăng nhập đầu đặt `het_han` = +30 phút; hết hạn → chặn mọi yêu cầu, chặn đăng nhập; mỗi phút `donKhach()` tự xóa khách hết hạn
  và khách tạo quá 24 giờ chưa đăng nhập. Tài khoản khách không sửa được (chỉ xóa). Biến môi trường `KHACH_PHUT` (mặc định 30) chỉ để chạy thử.
- Kho dữ liệu: `users` THÊM cột `khach`, `het_han` (`ADD COLUMN IF NOT EXISTS`) – không đụng dữ liệu cũ.
- Nhật ký (đối tượng "Tài khoản khách"): Thêm (người tạo) · Đăng nhập lần đầu – hạn lúc … · Xóa (Hệ thống tự xóa, lý do) · đăng nhập sau hạn.
- Kiểm tra: bộ nhớ tạm + PostgreSQL 16 (nâng cấp từ cấu trúc cũ) với hạn 1 phút: tạo → đăng nhập → hết hạn bị đăng xuất, API 401 → tự xóa → đăng nhập lại bị từ chối; nhật ký đủ 4 bước; tester 4.518 ĐẠT, 0 LỖI. Điểm khôi phục: `phien-06.11.26-15h24`.

## V17.06.11.26 — Chỉ xem: ẩn Phân tích chi tiết, không có đường sang trang nhập liệu
- `public/report.js`: vai viewer không dựng khối "Phân tích chi tiết" (I → V, cảnh báo, liên kết Mở Doanh thu / Chi phí).
- `public/app.js` `showTab`: viewer chỉ mở được trang có trên menu của mình (Báo cáo, Cá nhân, Liên hệ) – mọi liên kết khác bị bỏ qua.
- `style.css` `body.chi-xem`: ẩn nút "Mở" (`data-tgo`) / liên kết `data-bgo`, tắt bấm cảnh báo.
- Kiểm tra: viewer – không có chữ "Phân tích chi tiết", 0 liên kết, gọi mở Dự án / Doanh thu / Chi phí vẫn ở Báo cáo; Quản trị vẫn đủ; tester 4.518 ĐẠT, 0 LỖI. Điểm khôi phục: `phien-06.11.26-15h16`.

## V16.06.11.26 — Quay lại bản phien-06.11.26-15h01 (mã của V14.06.11.26)
- Người dùng yêu cầu "quay về bản phien-06.11.26-15h01" → lấy lại mã V11 → V14 (mục III theo TĐ, nút TĐ mục III, Dashboard / Dashboard PDF bảng Kế hoạch – Thực – Còn lại).
- Điểm khôi phục trước khi quay: `phien-06.11.26-15h09` (= V15, mã V10). Dữ liệu đã nhập không đổi.

## V15.06.11.26 — Quay về bản quanlytaichinh06112026 (mã của V10.06.11.26)
- Người dùng yêu cầu "quay về bản quanlytaichinh06112026". Bỏ phần mã V11 → V14 (mục III Còn phải thu/chi theo TĐ, nút TĐ mục III,
  Dashboard / Dashboard PDF bảng Kế hoạch – Thực – Còn lại). Ghi chép (docs, CLAUDE.md) giữ bản mới nhất.
- Điểm khôi phục trước khi quay về: `phien-06.11.26-15h01` (= V14.06.11.26) – muốn lấy lại V14 thì "quay về bản phien-06.11.26-15h01".
- Dữ liệu đã nhập không đổi (chỉ đổi mã).

## V14.06.11.26 — Dashboard PDF: đầu trang như Dashboard
- `public/dash-pdf.js`: bỏ 6 chỉ số cũ → 3 chỉ số DT – CP – LN theo TĐ đang chọn trên Dashboard (`BST.db_td`) + bảng Kế hoạch (mục I) – Thực (mục II) – Còn lại (mục III) (`bMuc3Data`).
  Phần dưới (biểu đồ 3 TĐ, cơ cấu, dự án, bảng dự án, điểm nhấn) giữ nguyên theo TĐ3. Vẫn 1 trang A4 ngang.
- Kiểm tra: TĐ3, TĐ2 – 9 ô bảng + 3 chỉ số PDF khớp Dashboard; xuất thử PDF 1 trang. Điểm khôi phục: `phien-06.11.26-14h49`.

## V13.06.11.26 — Dashboard: bảng Kế hoạch – Thực – Còn lại (thay nhóm "Dòng tiền thực tế")
- Bảng 3×3 (`public/dash-tong.js`, `.db-mx`): hàng Doanh thu / Chi phí / Lợi nhuận × cột Kế hoạch (mục I, TĐ đang chọn) · Thực (mục II: dòng thu, dòng chi, thu − chi) · Còn lại (mục III = Kế hoạch − Thực).
  Số lấy đúng hàm `bMuc3Data` của mục III nên khớp báo cáo. Đổi TĐ ở nhóm bên trái thì bảng đổi theo.
- Kiểm tra: TĐ3 và TĐ1 – 9 ô khớp dòng tổng mục I, II, III; sáng / tối, điện thoại không tràn. Điểm khôi phục: `phien-06.11.26-14h45`.

## V12.06.11.26 — Mục III có nút chọn TĐ1 / TĐ2 / TĐ3 (đồng bộ mục I)
- Thêm nút chọn TĐ ngay trong mục III (`data-itd3`), dùng chung lựa chọn `BST.i_td` với mục I: đổi ở mục nào thì cả hai cùng đổi.
- Nút chọn TĐ (mục I, III) gọn lại trên điện thoại ≤ 480px – hết tràn ngang ở dòng nút này.
- Kiểm tra: bấm TĐ2 ở mục III → mục I cùng TĐ2, số mục III đổi đúng; bấm TĐ3 ở mục I → mục III theo TĐ3.

## V11.06.11.26 — Mục III: Dòng tiền còn lại phải thu – chi (công thức mới)
- **Còn phải thu** = Doanh thu TĐk (mục I) − Dòng thu (mục II) · **Còn phải chi** = Chi phí TĐk (mục I) − Dòng chi (mục II) · **Còn lại** = phải thu − phải chi.
  TĐk = thời điểm đang chọn ở mục I (TĐ1 / TĐ2 / TĐ3) – đổi TĐ thì mục III tự lấy theo. Dòng thu, dòng chi: lũy kế đến kỳ đang chọn, theo nút VAT.
- Hàm mới `bMuc3Data` (`public/report.js`); bảng mục III hiện đủ thành phần: DT TĐk, dòng thu, còn phải thu, CP TĐk, dòng chi, còn phải chi, còn lại.
- Dashboard khối III + chỉ số "Còn phải thu" dùng cùng công thức theo TĐ đang chọn của dashboard. Thêm câu dịch English.
- Kiểm tra: đối chiếu dòng tổng mục III với mục I, II ở cả TĐ1/2/3 – khớp; tester 4.518 ĐẠT, 0 LỖI. Điểm khôi phục: `phien-06.11.26-14h36`.

## V10.06.11.26 — Thu = Tiền về = Collections
- Người dùng chốt: gộp "Thu" và "Tiền về" cùng dịch **Collections** (bỏ Receipts). 31 câu đổi theo:
  Thực thu = Actual collections; Còn lại thực = Net actual cash (collections − expenditure); Kế hoạch thu = Planned collections.

## V09.06.11.26 — Thuật ngữ tài chính Thu / Chi
- Người dùng chốt: Thu = dòng tiền về (Receipts), Chi = chi phí mình chi ra (Expenditure) – không dùng In / Out, Cash in / Cash out.
- Đổi 51 câu: Thực thu / Thực chi = Actual receipts / Actual expenditure; Dòng thu / chi = Receipts / Expenditure;
  Còn lại thực = Net actual cash; Kế hoạch thu / chi = Planned receipts / expenditure; THU (tiền về) = RECEIPTS (collections).

## V08.06.11.26 — Sửa dịch chữ không dấu
- Lỗi: "Doanh thu" (chữ Việt không dấu) không được dịch vì bộ dịch chỉ xét chữ có dấu → nay tra cả chữ không dấu (nguyên câu) + câu chứa "Doanh thu".
- Tên hệ thống "Quản trị tài chính" (dữ liệu Quản trị đặt) → thêm vào từ điển: Financial Management. Đổi tên hệ thống thì phải thêm câu dịch mới.
- Thêm "Thu" → In, "Chi" → Out, "Xem" → View. Chống lặp: mọi chữ đã dịch đều ghi nhớ, không dịch lại.

## V07.06.11.26 — Chuyển ngôn ngữ Việt Nam / English
- Ô chọn 🇻🇳 Việt Nam / 🇬🇧 English trên thanh đầu trang (trang Đăng nhập / Khởi tạo: góc phải). Ghi nhớ trên máy (`bks-lang`).
- English: `public/i18n.js` dịch chữ hiển thị (cả phần hiện ra sau, hộp thông báo/xác nhận, tiêu đề tab); về Việt Nam = tải lại trang.
  Từ điển `public/i18n-en.js`: ~1.180 câu + ~280 mẫu có số liệu; đơn vị trong số liệu tự đổi (tỷ → bn, triệu → mn, đồng → VND).
- Revi rà soát thuật ngữ (máy so với bảng thuật ngữ chuẩn): sửa "HĐ đầu vào" → Procurement contracts; "Đợt / Hồ sơ HT/QT" →
  Instalment / Certified–Final account doc.; chặn dịch ghép dở (mẫu ngắn chỉ áp dụng khi phần thay vào là số liệu).
- Kiểm tra: 9 trang ở English, ngoài dữ liệu (tên dự án, đối tác, địa danh, số HĐ) chỉ còn 4 câu dài ghép nhiều mảnh; 0 lỗi trang;
  Việt Nam giữ nguyên; máy tính + iPhone 13 không tràn ngang. Lỗi gặp và đã sửa: lặp vô hạn khi tiêu đề tab chứa tên riêng.
- Chưa dịch (đợt sau nếu cần): Trợ lý 40 câu, nhật ký hoạt động, file Excel / PowerPoint / Excel mẫu TMN, dữ liệu mẫu. Số giữ kiểu VN (1.234,5).
- Điểm khôi phục trước khi sửa: `phien-06.11.26-11h32`.

## V06.06.11.26 — Giao diện tối kiểu kính trong suốt
- Người dùng phản hồi: tối quá, chữ khó thấy → đổi sang kiểu kính mờ: nền xanh đêm có quầng sáng (teal / chàm), thẻ trong suốt
  `rgba(255,255,255,.055)` + làm mờ nền sau, viền sáng mảnh; nền kem/be không còn bị nâu đục; chữ sáng hơn.
- Menu xổ, hộp thoại, trợ lý, nhãn bản đồ, cột cố định bảng: nền đặc `#131f33` để không lẫn chữ.
- Bộ chuyển màu: `scratchpad` không lưu – quy tắc nằm trong phần cuối `public/style.css` (khối `:root[data-theme="dark"]`).
- Kiểm tra: quét tương phản 9 trang → chỉ còn số "III" (thiết kế gốc); 1366px + iPhone 13 không tràn ngang. Giao diện sáng không đổi.
- Điểm khôi phục trước khi sửa: `phien-06.11.26-11h20` (V05.06.11.26).

## V02.06.11.26 — Giao diện Sáng / Tối
- Nút ☀️/🌙 trên thanh đầu trang (cạnh tên người dùng); trang Đăng nhập / Khởi tạo có nút nổi góc phải.
- Lần đầu theo cài đặt của máy (Windows / điện thoại để tối thì hiện tối); bấm nút thì ghi nhớ trên máy đó (`localStorage bks-theme`).
- **In / PDF / Dashboard PDF luôn dùng giao diện sáng** (tự chuyển khi in, in xong trả lại). Excel / PowerPoint không ảnh hưởng.
- Cách làm (`public/style.css`): mọi mã màu cố định → biến theo ngữ cảnh `--bg-xxxxxx` (nền), `--fg-xxxxxx` (chữ), `--bd-xxxxxx` (viền),
  `--mx-xxxxxx` (vừa nền vừa chữ). Giao diện sáng: biến = đúng màu gốc (đã so từng điểm ảnh: không đổi, trừ nút mới).
  Giao diện tối: màu tự tính (nền sáng → xanh đậm, chữ tối → chữ sáng), cuối tệp có phần chỉnh tay. Màu biểu đồ / thương hiệu giữ nguyên.
  Bản đồ: lớp nền bản đồ đảo màu tối. Tệp mới `public/theme.js` (nạp trong `<head>` của 3 trang).
- **Lưu ý khi sửa giao diện:** thêm màu mới thì dùng biến (`var(--card)`, `var(--text)`, `var(--muted)`, `var(--border)`) để tự đổi theo giao diện.
- Kiểm tra: máy quét độ tương phản chữ/nền 9 trang ở giao diện tối → chỉ còn 1 chỗ giống thiết kế gốc (số "III" trắng trên cam);
  máy tính 1366px + iPhone 13 không tràn ngang, không lỗi trang; nút đổi + nhớ sau khi tải lại hoạt động.

## Phiên 06/11/2026 — Thay hệ thống: Quản lý tài chính → BKS (V01.06.11.26)
- Người dùng chọn **thay** web Quản lý tài chính bằng hệ thống BKS từ gói `BKS-staging-V30.04.11.26.zip` (bản staging, commit gốc `e3b1199`).
- Kho mã: `ducptclaude/Quanlytaichinh`, nhánh `staging` → Railway dự án `lavish-essence`, địa chỉ https://quanlytaichinh.up.railway.app
- **Mã cũ** (Quản lý tài chính V3.06.11.2026) lưu ở nhánh `backup-qltc-V3.06.11.2026` – quay lại được.
- **Dữ liệu cũ GIỮ NGUYÊN** ở ngăn `public` của kho dữ liệu Railway. BKS dùng ngăn riêng `bks` (thêm biến `DB_SCHEMA`, `lib/db.js`)
  vì 2 hệ thống trùng tên bảng `users`, `sessions`, `settings`.
- Thay đổi so với gói gốc: chỉ `lib/db.js` (ngăn riêng + kiểm tra cột theo đúng ngăn), thêm `CLAUDE.md`, tóm tắt này, phiên bản.
- Kiểm tra trước khi đưa lên: chạy bộ nhớ tạm + PostgreSQL dùng chung có sẵn dữ liệu cũ → tester **4.518 ĐẠT / 0 LỖI**;
  dữ liệu cũ trước/sau giống hệt (đối chiếu mã kiểm tra); máy tính 1366px + iPhone 13 không tràn ngang.
- Sau khi đưa lên: BKS mới chưa có tài khoản → người dùng vào `/setup` tạo Quản trị (cần SETUP_TOKEN nếu Railway có đặt).
  Nên đặt `APP_ENV=staging` trên Railway để hiện nhãn thử nghiệm.

---

# Tóm tắt phiên làm việc – PROJECT PROFIT (Ban Kiểm soát TMN)

Cập nhật: 22/10/2026. Đọc file này đầu phiên mới; chi tiết kỹ thuật xem code và `git log`.

## 1. Hệ thống
| | Repo / nhánh | Địa chỉ |
|---|---|---|
| Bản chính | `TuLee116/Project-Profit-BKS-TMN` · `main` | https://bks.up.railway.app |
| Thử nghiệm | cùng repo · `staging` | https://bks-staging.up.railway.app (APP_ENV=staging, Postgres riêng) |
| Hệ thống khác | `TuLee116/Bao-Cao-DT-CP-BKS-TMN` (T&T Helio, điện mặt trời, đơn vị triệu đồng) | https://bks-tmn-report.up.railway.app |

- Stack: Node/Express + PostgreSQL (`lib/db.js`), giao diện JS thuần (`public/app.js`, `public/report.js`, `public/common.js`, `public/style.css`, `views/index.html`).
- Quy trình: sửa trên `staging` → người dùng nói **"chuyển qua chính" / "sync staging → main"** thì fast-forward `main`. Giữ 2 nhánh đồng bộ.
- Phiên bản: `node scripts/bump-version.js` trước mỗi lần phát hành (dạng `Vlần.dd.mm.yy`, giờ VN).
- Kiểm thử: `node scripts/tester.js <url> <user> <pass>` (~4.500 kiểm tra).
- Commit kết thúc bằng dòng `Co-Authored-By` theo hướng dẫn phiên.

## 2. Người dùng & cách làm việc
- PMP / QS / Ban Kiểm soát, không lập trình. Trả lời **tiếng Việt, ngắn, đúng số liệu**.
- **Tiết kiệm credit**: không rà soát/chụp màn hình thừa, không theo dõi chạy nền, báo kết quả ngắn. Chỉ chạy khi người dùng bảo.
- **Không tự lấy ảnh từ Internet** (đã có sự cố ảnh không phù hợp – người dùng cấm).
- Tài khoản dùng để thao tác: `claude` (quyền Nhập liệu) và `test1` – mật khẩu người dùng cung cấp trong chat, **không ghi vào file**. Đã khuyên khóa/đổi sau khi dùng.

## 3. Tính năng đã có (tóm tắt)
- Bảo mật: header CSP/HSTS, giới hạn tần suất **600 yêu cầu/phút, 120 lệnh ghi/phút → chặn IP 10 phút**, khóa đăng nhập sai, kiểm tra Origin (`lib/security.js`).
- Trực tuyến theo phiên, tự đăng xuất khi không thao tác 60 phút.
- Nhật ký hoạt động cho quản trị (trước → sau), nén Brotli nhật ký > 7 ngày (`lib/audit.js`).
- Doanh thu / Chi phí: nhóm **"Vay và trả nợ ngân hàng"** có *Nhận tiền vay – giải ngân* (tiền vào), *Trả nợ gốc* (không tính CP), *Lãi vay*. Nhóm lương, ngoại giao, phí tài chính, phạt: không chịu VAT.
- Báo cáo: lưới ô công trình kèm ảnh; khung tổng quan nhanh 6 tab. Tab DT/CP/LN chỉ 2 lớp **Kế hoạch (theo HĐ)** và **Thực (tiền thật, sau VAT)**; số "thực hiện" ẩn sau nút *Thực hiện đến hiện tại*.
- Mục **Thực thu – Thực chi – Còn lại thực**: Còn lại thực = thực thu − thực chi (không gồm vay / trả gốc); bấm số xem chi tiết.
- **TĐ1–TĐ3** (ban đầu / có phát sinh / quyết toán): số kế hoạch nhập tay, đối chiếu HT (DT theo HĐ gốc / HĐ+PL / QT; CP = thầu phụ cùng mốc + chi phí khác có ngày ≤ ngày chốt). Nút *So với thực tế* hiện tiền thật đến ngày chốt.
- Ngày bắt đầu / kết thúc công trình: trống = tự lấy ngày ký HĐ đầu tiên / ngày quyết toán (công trình Hoàn thành mà còn HĐ chưa QT → "nghiệm thu cuối"); 1 nút **✎ Sửa ngày** (`PUT /api/du-an/:id/ngay`).
- Xuất: **Excel** (11 trang, định dạng mẫu TMN qua ExcelJS phía trình duyệt), **Excel mẫu TMN** (bảng DT–CP trình ký, `lib/export-dtcp.js`, `GET /api/bao-cao/dtcp.xlsx`), PowerPoint, In/PDF.
- Dữ liệu mẫu 12 dự án DEMO (`lib/demo.js`, seed mặc định 22): 0 cảnh báo, 12/12 có lãi, VAT 10% (nhân công 8%), ảnh minh họa tự vẽ `lib/assets/demo/`.
- **Giao diện điện thoại** (commit `3401ea3`, V01.22.10.26): bảng → thẻ (≤ 900px), menu lưới 4×2, danh sách trước form; máy tính và bản in giữ nguyên.

## 4. Trạng thái hiện tại (23/10/2026)
- GitHub: `staging` = `main` (V01.23.10.26, có giao diện điện thoại) – đã sync 23/10/2026.
- Railway: sự cố đã cho build lại mọi gói. Việc người dùng tự làm trên Railway: đổi mật khẩu Postgres (production + staging), xóa `SETUP_TOKEN`, kiểm tra kết nối GitHub (Settings → Source), Redeploy nếu site không tự lên bản mới.
  - Tài khoản Railway là **Trial** → cần nâng gói Hobby trước khi chạy số liệu thật.
- **Nhập liệu thật trên bản chính (tài khoản `claude`) – ĐÃ XONG 3 dự án** (23/10/2026):
  - DA-2026-01 (id 27) đủ. Lỗi còn lại: tạm ứng TP-02…TP-05 ngày 20/03/2025 trước ngày ký HĐTP (HĐ đã quyết toán, bị khóa).
  - DA-2026-02 (id 28): nhập bổ sung (không xóa) điện nước T8–13, lương T9–13, vay BIDV; sửa ngày tạm ứng TP-07/08/09.
  - DA-2026-03 (id 29): nhập mới đủ theo mục 5 (tên đối tác/ngày do Claude đặt – chờ người dùng xác nhận).
  - Quy tắc: số tròn, mỗi HĐ thầu phụ ≤ 5 tỷ, mỗi dự án ≤ 30 tỷ; ghi chậm (~0,8 s/lệnh, < 120 lệnh/phút). API cần header `X-Requested-With: fetch` + `Origin`.

## 5. Số liệu 3 dự án (để nhập lại nếu cần), đơn vị triệu đồng
- **DA-2026-02** – CĐT Ban QLDA ĐTXD quận Cẩm Lệ, HĐ `05/2025/HĐTC-TMN` 18.000 (05/09/2025), PL01 +1.500 (10/02/2026); NT đợt 1–3 mỗi đợt 4.000 (20/12/2025, 20/04/2026, 20/08/2026); tiền về TƯ 2.000, đợt 1 3.500, đợt 2 3.500, đợt 3 3.000. Thầu phụ: Phần thô 4.000 (XD Hòa Khánh), Cửa – nhôm kính 3.000 (Nhôm kính Đà Thành), Điện nước 2.500 (ME Miền Trung), Sân trường 1.500 (Cảnh quan Xanh); trả TƯ 10% + 1 đợt 40% (sau VAT). Chi phí vật tư (Hợp Nhân 900…), nhân công, máy, lán trại, bảo lãnh 40; lương BCH 50/tháng; vay 2.000, trả gốc 1.000 + lãi 20.
- **DA-2026-03** – CĐT Cty CP Đầu tư Biển Mỹ Khê, HĐ `03/2026/HĐTC-TMN` 28.000 (10/05/2026); NT đợt 1 3.000 (25/08/2026); tiền về TƯ 4.000, đợt 1 2.500. Thầu phụ: Cọc – móng 5.000, BTCT thân 5.000, MEP 3.500, Mặt dựng kính 2.500; trả TƯ 10% (+ đợt 20% cho 2 HĐ đầu). Chi phí vật tư (Hợp Nhân 600), thí nghiệm cọc 60, cẩu tháp 250, lán trại 200, bảo lãnh 60; lương BCH 70/tháng; vay 3.000.
- VAT: HĐ và thầu phụ 10%, vật tư 10%, nhân công 8%; TĐ nhập theo số HT tại ngày chốt.
