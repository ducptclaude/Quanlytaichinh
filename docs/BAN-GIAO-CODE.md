# BÀN GIAO MÃ NGUỒN – Hệ thống BKS ("Quản trị tài chính – MYMONEY")

> Lập 01/12/2026 trên nhánh `ban-giao-01.12.26` (tách từ `staging`). Dành cho **lập trình viên nhận bàn giao**.
> Đọc theo thứ tự: tài liệu này → `README.md` (chức năng, công thức doanh thu) → `docs/SO-DO-CAU-TRUC-CODE.md` (bản đồ hàm, API, số dòng) → `scripts/README.md` (kiểm thử).
> Tài liệu cũ vẫn còn giá trị tra cứu: `docs/TOM-TAT-PHIEN.md` (nhật ký từng phiên bản, mới nhất trên cùng), `docs/PHIEN-BAN-LUU.md` (điểm khôi phục),
> `docs/BAN-GIAO-CLAUDE-19112026.md` (bàn giao cho trợ lý AI, ngày 19/11 – một số mục về GitHub/Railway đã cũ), `docs/ban-giao/` (hướng dẫn dựng lại hệ thống từ đầu).

---

## 1. Hệ thống làm gì (1 đoạn)

Web nội bộ cho Ban Kiểm soát / Ban Giám đốc công ty xây dựng theo dõi **hiệu quả tài chính từng dự án**: nhập doanh thu (HĐ / phụ lục / nghiệm thu / quyết toán / tiền về),
chi phí (HĐ đầu vào: thầu phụ, vật tư, máy, nhân công; gói chi phí; chi phí gián tiếp, tài chính), rồi xem báo cáo theo **3 thời điểm TĐ1 / TĐ2 / TĐ3**
(dự toán → điều chỉnh → thực hiện), dòng tiền, bản đồ, xuất Excel / PowerPoint / PDF. Có phân quyền 8 vai, duyệt số liệu, khoá số, nhật ký, tiếng Việt / English.
Người dùng nghiệp vụ **không biết lập trình**; mọi báo cáo cho họ bằng tiếng Việt, không thuật ngữ IT.

## 2. Kiến trúc

```
Trình duyệt (HTML/JS thuần, 1 trang)        Máy chủ Node + Express 4              Lưu trữ
views/index.html  +  public/*.js   --/api-->  server.js (API + chuỗi kiểm tra) --> lib/db.js --> PostgreSQL (ngăn `bks`)
                                                 |-- lib/validate.js (kiểm tra nhập, QUYỀN)        hoặc bộ nhớ tạm (không DATABASE_URL)
                                                 |-- lib/report.js (CÔNG THỨC báo cáo)
                                                 '-- lib/cost, revenue, subcontract, phan-viec, dashboard, export-dtcp...
```

- Không framework giao diện, không bundler, không TypeScript, không lint. Thư viện bên thứ ba ở giao diện nằm sẵn trong `public/vendor/` (ExcelJS, PptxGenJS, Leaflet, qrcode-generator), không phụ thuộc CDN.
- Máy chủ phụ thuộc: `express`, `pg`, `exceljs`, `esbuild`, `javascript-obfuscator` (hai gói cuối để thu gọn / làm rối mã giao diện lúc khởi động). `playwright` (chạy bài kiểm thử giao diện) **không** nằm trong `package.json`.
- **Mã giao diện được thu gọn + làm rối khi máy chủ khởi động** (`lib/bao-ve-ma.js`, ~15 giây): sửa `public/*.js|css` phải khởi động lại máy chủ; tắt làm rối để gỡ lỗi bằng `BAO_VE_MA=0`. Mã trong repo là bản gốc đọc được.
- Triển khai: Railway, theo dõi nhánh `staging`, `npm start`, kiểm tra `GET /health`. Phiên bản đang chạy: `GET /api/meta` → `phien_ban.ma`.

### Luồng một lệnh ghi (`server.js`, theo thứ tự)
giới hạn tần suất (120 lệnh ghi / phút / IP) → nạp người dùng + chống CSRF (`Origin`, header `X-Requested-With: fetch`) → bắt buộc đăng nhập → chặn vai IT / Chỉ xem
→ **khoá** (quyết toán HĐ / văn bản → TĐ đã trình / duyệt, trả 423 kèm `mo_td` → khoá số dự án, 423 kèm `mo_khoa_da`) → hàng chờ duyệt (`DUYET_TRUOC`) → `lib/validate.js` → ghi `lib/db.js` → nhật ký (`lib/audit.js`).
Giao diện `public/common.js › api()` bắt mã 423, hỏi Passcode rồi làm tiếp. Chi tiết sơ đồ: `docs/SO-DO-CAU-TRUC-CODE.md` mục 2.

### Luồng đọc số liệu
Trang gọi `/api/bao-cao`, `/api/dashboard`, `/api/du-an/:id/...` → máy chủ gom dữ liệu thô từ `lib/db.js` → `lib/report.js` tính theo TĐ → JSON. Một phần tính **lặp lại ở giao diện** để hiện ngay khi gõ (xem mục 5).

## 3. Cách chạy

```bash
npm i
PORT=3002 node server.js          # không có DATABASE_URL = bộ nhớ tạm, mất khi tắt; chờ log "kết nối CSDL"
# Có PostgreSQL: đặt DATABASE_URL (dùng ngăn `bks`; biến DB_SCHEMA đổi được). Xem .env.example
```

Biến môi trường (`.env.example`): `PORT`, `DATABASE_URL`, `SETUP_TOKEN` (bảo vệ trang khởi tạo), `TOTP_KEY` (mã hoá khoá 2 lớp – đặt 1 lần, không đổi), `BAO_VE_MA`, `APP_ENV=staging` (hiện nhãn bản thử), `DB_SCHEMA`.
Lần đầu chưa có tài khoản: vào `/setup` tạo Quản trị. Dữ liệu mẫu: Quản trị → Cài đặt → "Tạo dữ liệu mẫu" (12 dự án DEMO-01…12, `lib/demo.js`).

**An toàn dữ liệu:** kho PostgreSQL trên Railway dùng chung với hệ thống cũ (ngăn `public`: users, projects, revenues, costs… – KHÔNG đụng). BKS chỉ ghi ngăn `bks`.
Thay đổi cấu trúc chỉ THÊM (`CREATE ... IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`), không DROP / đổi tên cột đang dùng. Không lưu mật khẩu / khoá bí mật vào tệp.

## 4. Kiểm thử

Chi tiết từng bài: **`scripts/README.md`**. Tóm tắt:

| Bài | Phạm vi | Chuẩn đạt |
|---|---|---|
| `node scripts/tester.js <url> admin <mk>` | tự tính lại độc lập số liệu từ API, đối chiếu Dashboard / Doanh thu / Chi phí / Báo cáo (chỉ đọc) | 4.518 điểm, 0 LỖI |
| `node scripts/kiem-tra-goi.js <url> admin <mk>` | gói, HĐ đầu vào, khoá, trình duyệt TĐ1 (ghi dữ liệu → chỉ máy thử) | 246, 0 LỖI |
| `scripts/kiem-tra-them/*.js` | 30+ bài theo chức năng (API và Playwright) | in `n ĐẠT, m LỖI` |

Quy tắc: máy thử riêng cổng khác (vd 3006), `BKS_URL` đổi địa chỉ, **khởi động lại máy chủ + seed lại giữa các bài** (giới hạn 120 lệnh ghi / phút), không chạy song song trên 1 máy chủ.
Sau mỗi thay đổi về tiền: `tester.js` + `kiem-tra-goi.js` + `kiem-tra-them/doi-chieu-cp.js`.

## 5. Quy tắc nghiệp vụ quan trọng (đọc kỹ trước khi sửa công thức)

1. **TĐ1 / TĐ2 / TĐ3 là trục của mọi số liệu.** Cột `td_ps` (khoản / dòng HĐ / lần chi) = phát sinh từ TĐ nào (TĐ trước = 0). Lần chi tính từ TĐ ghi chi, không sớm hơn TĐ của khoản; phần đã chi trừ vào dự trù khoản cũng theo TĐ.
2. **Công thức chi phí có 2 bản phải luôn khớp nhau** – sửa 1 bên phải sửa bên kia, kiểm bằng `kiem-tra-them/doi-chieu-cp.js` (máy chủ = thẻ tổng = Báo cáo mục IV):
   - máy chủ: `lib/report.js` → `duTruNhom`, `goiLeOf`, `projectReport0`
   - giao diện: `public/app.js` → `dtrRem`, `leGoi`, `ptKhoan`, `dtcpCon`, `dtrTd`, thẻ tổng `costKpiTd`
3. Bảng `du_tru`: `loai` ky (gói / khoản) · dc (điều chỉnh; `goi_ref` = gói) · qt (quyết toán cả nhóm). Cờ: `dtcp` (dòng nhập ở bảng DT-CP = dự trù chung), `la_cp` (CP khác), `nhom_con` (hạng mục: Vật tư chính / phụ, Lương / Thưởng…), `gt_chot` (số chốt TĐ3), `tinh_trang='dong'` (gói đóng). Tiền đã chi = `chi_phi.goi_id` gắn khoản.
4. Gói mở TĐ2 / TĐ3 = MAX(gói ± điều chỉnh, HĐ + mua lẻ). Dự trù chung chỉ giữ phần chưa chia cho khoản chi tiết cùng hạng mục. Gián tiếp / tài chính TĐ3 = số chốt → đã có chi thì thực chi → chưa chi = TĐ2.
5. **Tiền:** số nguyên đồng (VNĐ), tính bằng số nguyên, làm tròn nhất quán giữa các bảng; VAT = làm tròn(giá trị × VAT% ÷ 100); VAT 0% hoặc trống = "Tạm tính". Công thức tiền (khối lượng × đơn giá, VAT, giữ lại bảo hành, tạm ứng, khấu trừ) – xem `README.md`, `lib/revenue.js`, `lib/subcontract.js`.
6. **Khoá:** thứ tự ở mục 2. Mở khoá dự án lưu ở cài đặt `mo_khoa_du_an`. Passcode 8 chữ số, sai 5 lần / 15 phút bị khoá 15 phút.
7. **Phân quyền** (`lib/validate.js` → `ROLES`, `QUYEN`, dùng chung máy chủ và giao diện): admin · it · lanh_dao · bks · qs · ke_toan · editor · viewer. Vai IT không xem số liệu tài chính; Chỉ xem không ghi được gì.
8. **Phần việc của gói** (`lib/phan-viec.js`, `public/phan-viec.js`): tổng phần việc vượt gói → máy chủ tự tăng gói (TĐ1 còn mở: sửa số gói; TĐ1 đã khoá: thêm đợt điều chỉnh TĐ2) + thông báo Quản trị / Lãnh đạo / BKS; phần việc giảm thì gói bớt phần đã tự tăng (không thấp hơn số gói gốc). Công tắc bật / tắt theo dự án.
9. **Thuật ngữ tiếng Anh** (bắt buộc khi thêm chữ giao diện → thêm câu dịch vào `public/i18n-en.js`): Chủ đầu tư = Employer, Thầu phụ = Subcontractor, HĐ đầu vào = Procurement contract, Thu = Tiền về = Collections, Chi = Expenditure; KHÔNG dùng In / Out, Cash in / out, Receipts. Dữ liệu người dùng nhập không dịch.
10. Chạy bài kiểm thử cần đúng quy tắc ghi API: header `X-Requested-With: fetch` + `Origin`.

## 6. Danh sách module và trách nhiệm

**Máy chủ**

| Tệp | Trách nhiệm |
|---|---|
| `server.js` (~2.100 dòng) | Toàn bộ API, chuỗi kiểm tra trước khi ghi (khoá, duyệt), gom số cho trang, đường tải Excel mẫu DT-CP |
| `lib/db.js` (~1.770) | Lưu trữ: PostgreSQL (ngăn `bks`) hoặc bộ nhớ tạm; tạo bảng + thêm cột (chỉ thêm); mọi truy vấn |
| `lib/report.js` | **Công thức báo cáo** doanh thu / chi phí / lợi nhuận theo TĐ, dòng tiền, tình trạng, còn lại |
| `lib/validate.js` | Kiểm tra dữ liệu nhập + bảng vai trò / QUYỀN |
| `lib/cost.js`, `lib/revenue.js`, `lib/subcontract.js` | Nhóm chi phí, dòng doanh thu (VAT, HT/QT, tiền về), HĐ đầu vào (thầu phụ…) |
| `lib/phan-viec.js` | Phần việc của gói, tự tăng / giảm gói, Thông báo |
| `lib/dashboard.js`, `lib/export-dtcp.js`, `lib/tygia.js` | Số cho Dashboard · xuất Excel mẫu DT-CP · tỷ giá VND/USD/EUR |
| `lib/auth.js`, `lib/totp.js`, `lib/security.js`, `lib/audit.js` | Mật khẩu scrypt + phiên · xác thực 2 lớp · CSP + giới hạn tần suất · nhật ký hoạt động |
| `lib/bao-ve-ma.js`, `lib/version.js`, `lib/demo.js` | Thu gọn / làm rối mã giao diện + chặn tệp khi chưa đăng nhập · phiên bản · dữ liệu mẫu DEMO-01…12 (ảnh ở `lib/assets/demo`) |

**Giao diện** (`views/index.html` là khung; các tệp nạp theo thứ tự trong thẻ `script` cuối trang)

| Tệp | Trách nhiệm |
|---|---|
| `public/common.js` | Dùng chung: `api()`, `$`/`$$`, đơn vị tiền, tiền tệ, ô tiền (`parseMoney`), hộp Passcode |
| `public/app.js` (~5.100) | Trang Nhập liệu (Dự án, Doanh thu, Chi phí) + Duyệt + Quản trị |
| `public/report.js` (~2.900) | Trang Báo cáo mục I–IV + xuất Excel / PowerPoint |
| `public/phan-viec.js` | Phần việc (bấm trong hộp HĐ ›), Thông báo |
| `public/dash-tong.js`, `dash-pdf.js`, `map.js` | Dashboard, Dashboard PDF, bản đồ phân bổ dự án |
| `public/assistant.js` | Trợ lý trả lời từ số liệu hệ thống (không gọi AI ngoài) |
| `public/bao-ve.js` | Chặn xem mã / công cụ lập trình (mọi vai trừ Quản trị), mã QR 2 lớp |
| `public/i18n.js`, `i18n-en.js` | Dịch chữ trên trang khi chọn English |
| `public/theme.js`, `login.js`, `setup.js`, `style.css` | Giao diện sáng / tối, trang đăng nhập / khởi tạo, toàn bộ CSS |

Hai tệp đặt tên có điểm nối quan trọng: `dlgShell` (app.js) dùng lại hộp theo id; ghi chú hướng dẫn không hiện sẵn dùng `hintI(...)` hoặc class `to-hint`.

## 7. Quy trình làm việc đang dùng

- Chỉ làm trên `staging` (Railway tự cập nhật); `main` chỉ khi chủ dự án nói "chuyển qua chính". Không xoá các nhánh `phien-*`, `chot-*`, `backup-*`, `quanlytaichinh*`, `qltc-*`, `nentoi1`.
- Mỗi lần lưu: `node scripts/bump-version.js` (mã `Vlần.dd.mm.yy`, giờ Việt Nam, ghi `version.json`) → chạy kiểm thử → lưu → cập nhật `docs/TOM-TAT-PHIEN.md`. Đầu phiên đẩy nhánh khôi phục `phien-dd.mm.yy-HHhMM`; cuối ngày `chot-dd.mm.yy`. Quy ước đầy đủ: `CLAUDE.md`.
- Quay về bản cũ = 1 lần lưu MỚI (`git checkout <bản> -- .`), không `reset --hard`, không `push -f` lên `staging`. Quay về chỉ đổi mã; dữ liệu đã nhập không quay lại.
- Có thể có nhiều phiên làm việc song song trên `staging` → luôn `git fetch` và gộp, không đẩy đè.

## 8. Đã dọn trong đợt bàn giao này

- Xoá `public/motion.js` (hiệu ứng báo cáo; không trang nào nạp, không hàm nào gọi).
- Xoá `public/vendor/xlsx-0.18.5.full.min.js` + giấy phép (SheetJS ~900 KB; không ai tham chiếu, xuất Excel dùng ExcelJS).
- Xoá 3 hằng chỉ khai báo, không dùng: `LOP`, `TP_TAG` (`app.js`), `NHOM_NGAN` (`report.js`).
- Gom `ban-giao/` → `docs/ban-giao/` (cập nhật tham chiếu trong `CLAUDE.md`, `docs/BAN-GIAO-CLAUDE-19112026.md`).
- Thêm `scripts/README.md` (liệt kê từng bài kiểm thử) và biến `BKS_URL` cho mọi bài (trước đây nhiều bài ghi cứng cổng 3002).
- Cập nhật `docs/SO-DO-CAU-TRUC-CODE.md` và `README.md` cho khớp.

Kiểm thử sau dọn (máy thử cổng 3006): `tester.js` 4.518 ĐẠT / 0 LỖI · `kiem-tra-goi.js` 246 / 0 · `pv-noi-hd` 26 / 0 · `phan-viec` 37 / 0 · `pv-giam` 12 / 0 · `doi-chieu-cp` 73 khớp / 0 lệch · `do-toan-bo` (máy tính + điện thoại) 0 lỗi trang, không tràn ngang, xuất Excel / PowerPoint chạy.

## 9. CHƯA dọn – và vì sao (nợ kỹ thuật)

| Mục | Vì sao chưa làm | Đề xuất |
|---|---|---|
| **Khu "Gói & Thầu phụ" cũ** (`#tab-goitp` trong `views/index.html`; `pvTai`, `pvVe` trong `public/phan-viec.js`; loader `goitp`) | Menu đã bỏ từ V07, nhưng nút **"Xem gói"** ở trang Thông báo (`data-tbgo`) vẫn gọi `showTab('goitp')`, và `pvVe` còn được gọi khi bấm nhóm ở chế độ ngoài hộp HĐ. Xoá sẽ làm hỏng nút này | Đổi nút "Xem gói" mở Chi phí › HĐ đầu vào của dự án đó (cần chủ dự án quyết cách hiển thị), sau đó xoá section + `pvTai`/`pvVe`/`pvTT` + CSS `pv-*` liên quan, sửa bài `phan-viec.js` / `pv-noi-hd.js` |
| **Lớp CSS có thể thừa** | Quét tĩnh thấy ~215 tên lớp trong `style.css` không xuất hiện ở chỗ khác, nhưng nhiều lớp ghép tên bằng chuỗi (vd `role-<vai>`, `th-sec-<I..IV>`, `tp-k-<nhóm>`, `c-gc<n>`) nên không kết luận được | Dọn bằng công cụ đo độ phủ CSS trên trình duyệt thật (DevTools Coverage) qua `do-toan-bo.js`, không xoá theo grep |
| **Tệp quá lớn** (`app.js` 5.100, `report.js` 2.900, `server.js` 2.100, `db.js` 1.770 dòng) | Chia nhỏ phải đổi thứ tự nạp tệp, các tệp gọi nhau bằng tên hàm toàn cục (không có module), làm rối mã nên không thể chia an toàn khi chưa có kiểm thử giao diện tự động đầy đủ | Chia `server.js` thành router theo nhóm (dự án / doanh thu / chi phí / báo cáo / quản trị) trước; giao diện tách theo trang |
| **Công thức chi phí 2 bản** (máy chủ ↔ giao diện) | Là thiết kế có chủ đích (hiện ngay khi gõ) nhưng dễ lệch | Giữ nguyên + luôn chạy `doi-chieu-cp.js`; về dài hạn để máy chủ trả sẵn số, giao diện chỉ hiển thị |
| **Không có `npm test` / lint / CI** | Kiểm thử là script tay, cần máy chủ chạy + seed lại giữa các bài; `playwright` không nằm trong `package.json`; không có `.github/` (workflow, mẫu PR) | Thêm 1 script chạy tuần tự (khởi động lại + seed + bài) và CI chạy `tester.js` |
| **Bài kiểm thử cũ ghi cứng dữ liệu** | `uiTD.js` cần DA-TD của `tdk.js`; `sweep.js`, `goall.js` cần DA-A của `dcA.js`; vài bài chung 1 mã dự án → chạy lại trên máy chưa dọn sẽ trùng mã | Giữ (còn được dùng, xem `scripts/README.md`); về sau cho mỗi bài tự dựng dữ liệu của nó |
| **Tài liệu trùng / cũ** | `docs/BAN-GIAO-CLAUDE-19112026.md` (đóng ở V01.19.11.26), `docs/ban-giao/*` (đóng ở V30.04.11.26), `README.md` còn nói "ngoài express và pg không dùng thư viện nào khác" (đã không đúng); `docs/TOM-TAT-PHIEN.md` 1.460 dòng | Tài liệu này là bản chính từ 01/12/2026; các tệp cũ giữ làm lịch sử, nên chú thích "đã cũ" ở đầu tệp hoặc chuyển vào `docs/lich-su/` khi chủ dự án đồng ý |
| **`docs/lo-trinh-prompt/`** (docx, pdf, build.js) | Tài liệu lộ trình dùng AI, không liên quan chạy hệ thống; không rõ còn dùng | Hỏi chủ dự án; nếu không dùng thì xoá |
| **Logo trùng**: `lib/assets/logo-bao-cao.png` = `public/img/logo-bao-cao.png` (giống hệt từng byte) | Máy chủ đọc bản lib (export-dtcp.js), trình duyệt tải bản public | Có thể dùng 1 bản; ít rủi ro nhưng cần kiểm tra xuất Excel / PPT |
| **Tên gói** `qlda-web` (package.json) | Tên cũ của dự án | Đổi cùng lúc với đổi tên kho nếu cần |

## 10. Việc cần chủ dự án quyết trước khi bàn giao

1. Cho phép đổi nút "Xem gói" ở Thông báo để xoá hẳn khu Gói & Thầu phụ cũ (mục 9, dòng 1)?
2. Giữ hay xoá `docs/lo-trinh-prompt/`? Chú thích / chuyển các tài liệu cũ vào `docs/lich-su/`?
3. Có muốn thêm CI (GitHub Actions) chạy `tester.js` + `kiem-tra-goi.js` trên mỗi PR?
4. Các nhánh `phien-*`, `chot-*`, `backup-*`… rất nhiều – bàn giao nguyên (đang bắt buộc không xoá) hay chốt danh sách giữ lại?
