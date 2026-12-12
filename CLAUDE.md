# CLAUDE.md – E-Booking Tour

Đồ án Chuyên đề tổng hợp (HUCE, 68PM4, SV Thái Anh Quân, GV TS. Phạm Hữu Tùng). Website đặt tour: một tour nhiều lịch khởi hành (`Departure`), số chỗ chung cho người lớn + trẻ em (em bé không chiếm chỗ), giữ chỗ nguyên tử bằng transaction (15 phút online, 24 giờ chuyển khoản/tiền mặt), cọc 70%, VNPay/ZaloPay sandbox, hủy và hoàn tiền theo R17, khách không cần tài khoản, trang quản trị RBAC 24 mã quyền.
Node 22, Express 4, Pug, Mongoose 8 (MongoDB replica set), Jest, ESLint, Docker, GitHub Actions, Render (https://e-booking-tour.onrender.com).
Thầy chấm buổi cuối (14–18/12/2026) theo **quy trình** hơn độ hoàn thiện: CI/CD, unit test, RBAC. Làm đúng, có test, có PR rõ ràng trước khi làm nhiều.

## Lệnh

```powershell
docker compose up --build          # app + mongo replica set: http://localhost:3000, /health
docker compose up -d mongo; yarn dev   # chạy app trên máy (DATABASE xem .env.example)
yarn lint
yarn test                          # hoặc yarn test:coverage (tests/unit, tests/api)
yarn seed [--demo]                 # thành phố, 5 nhóm quyền, quản trị đầu (SEED_ADMIN_*); --demo: tài khoản mẫu mỗi nhóm; chạy lại không trùng. Docker: docker compose exec app node scripts/seed.js
yarn seed:tours                    # danh mục, tour, lịch khởi hành MẪU (9 tour, từ FE-preview); không tạo tài khoản, chạy lại không trùng, chạy được trên Atlas. Docker: docker compose exec app node scripts/seed-tours.js
yarn email:test <email>            # gửi thư thử qua Gmail API (cần 4 biến GMAIL_*), xem docs/email-gmail-api.md
```

## Quy trình làm việc

- Nhánh `feature/<ten>` tách từ `main` → commit nhỏ, message tiếng Việt → `yarn lint` + `yarn test` xanh → push nhánh → Pull Request → CI "Lint + Unit test" xanh → **Quân bấm merge**.
- `main` có branch protection. Claude **không** push `main`, **không** merge, **không** đổi cài đặt GitHub/Render.
- Quân tự gõ `git push` (chọn ngày 10/12/2026). Claude commit sẵn rồi đưa lệnh push và link mở PR `https://github.com/q1u4a0n9/e-booking-tour/compare/main...<nhánh>?expand=1` (máy không có `gh`).
- Mô tả PR tiếng Việt, ngắn: làm gì, vì sao, file chính, cách kiểm tra.
- Merge vào `main` → CD đẩy image lên Docker Hub → deploy Render → kiểm `/health` trả đúng mã commit (`docs/ci-cd.md`).
- Quân phải tự trình bày được code: giải thích ngắn các đoạn quan trọng, comment tiếng Việt nói "vì sao".
- Mô tả PR có mục "Cách kiểm tra" (lệnh lấy nhánh, `docker compose up --build`, `yarn seed` nếu cần, các bước bấm thử trên trình duyệt/Postman) để Quân tự test tay trước khi merge.
- File theo dõi `..\Theo-doi-tien-do.xlsx` (ngoài repo, không commit; sửa bằng openpyxl, giữ định dạng, công thức, data validation; file đang mở trong Excel thì nhờ Quân đóng). Mở PR: sheet "Tiến độ" điền Trạng thái "Đang làm", Nhánh, Link PR (hyperlink), Unit test (file); cột B ghi đúng tên giai đoạn (ví dụ "GĐ2 Xác thực + RBAC") để sheet "Tổng quan" đếm đúng; sheet "Test tay" thêm test case cho PR (để trống Kết quả thực tế, Đạt/Lỗi cho Quân). Sau khi Quân merge: "Xong", Commit merge (mã ngắn + hyperlink), Ngày merge, CI "Xanh", Image `ngph0809/e-booking-tour:<mã commit merge đầy đủ>`.

## Nguồn sự thật (ưu tiên từ trên xuống)

Thư mục báo cáo: `D:\dowload COCCOC\Chuyen de tong hop-20261014T164234Z-1-001\Chuyen de tong hop\` (repo nằm trong đó, ký hiệu `..\`).

1. Bản Phân tích https://claude.ai/code/artifact/2cee697e-ad70-4025-8e7e-0a7a527fc0e7 và bản Thiết kế https://claude.ai/code/artifact/3e5c62fc-6bfd-412a-a1ca-dfae1fc0993e (Claude Docs, đọc bằng công cụ docs). Bản chụp Markdown ngày 10/12/2026: `docs/phan-tich-he-thong.md`, `docs/thiet-ke-he-thong.md`. Quy tắc nghiệp vụ R01–R20 ở mục 1 bản Phân tích: đã chốt, không tự đổi.
2. UML gốc `..\UML\` (bản chụp `docs/uml/`): class CLS-00..06 + CLS-PL, sequence SEQ-01..08, database DB-01, architecture ARC-01..03.
3. Giao diện đã duyệt `..\FE-preview\` (đọc README trong đó; mỗi HTML ghi mã màn hình và lớp Boundary, JS ghi use case).
4. Đánh giá code mẫu `docs/danh-gia-code-mau.md` (mục 6 bảng giữ/sửa/bỏ, 6.10 thứ tự làm).
5. Code mẫu cũ, chỉ đọc, chép có chọn lọc: `D:\VIsual Studio Code\28TECHFULLSTACK\project5-mau\project-5-fs-10-24`.

## Quy ước UML (thầy yêu cầu)

- Tên lớp, phương thức trong code bám đúng sơ đồ lớp: Entity CLS-01/02 (model Mongoose, phương thức gắn vào `schema.methods`, ví dụ `Order.calcTotal()`, `Departure.reserve()`), Controller/Service CLS-04 (khách) và CLS-05 (quản trị), Boundary CLS-03 (trang Pug + JS trình duyệt), Enum CLS-06 (`enum` trong schema).
- Sequence gọi phương thức nào thì code có phương thức đó, cùng tên, cùng chiều gọi (ví dụ SEQ-01: `OrderController.create` → `BookingService.createOrder` → `DepartureService.reserve(item, session)`).
- File: `controllers/<phan-he>/<ten>.controller.js`, `services/<ten>.service.js`, `models/<ten>.model.js`, `jobs/<ten>.job.js`; mỗi file `module.exports` các phương thức đúng tên trong sơ đồ.
- Khi bản Thiết kế và sơ đồ lớp lệch nhau về tên: code theo sơ đồ lớp, ghi lại vào `docs/de-xuat-sua-thiet-ke.md`.

## Kiến trúc (ARC-01)

`routes` → `middlewares` (xác thực JWT cookie, `requirePermission`, kiểm tra Joi, multer) → `controllers` (nhận request, gọi service, trả view hoặc JSON; không chứa nghiệp vụ) → `services` (nghiệp vụ, transaction, cổng thanh toán, email) → `models` (schema, index, plugin audit). `jobs`: node-cron chạy trong cùng tiến trình (ExpireHoldJob mỗi phút, DailyOrderJob 00:30).
`app.js` tạo app Express, không listen (Supertest gọi thẳng); `index.js` nạp env, kết nối DB rồi listen.
Thư mục: `config/`, `routes/`, `middlewares/`, `controllers/`, `services/`, `models/` (+ `plugins/`), `helpers/`, `validates/`, `jobs/`, `views/{client,admin}/{layouts,partials,mixins,pages}`, `public/assets/`, `scripts/`, `tests/{unit,api}`.

## Quy ước code

- GET trả trang Pug; POST/PUT/PATCH trả JSON `{ code: "success" | "error", message }` (bản Thiết kế mục 4).
- Handler async bọc bằng `asyncHandler` (`helpers/async-handler.helper.js`); lỗi đi về `errorHandler` cuối `app.js` (`middlewares/error.middleware.js`). Lỗi nghiệp vụ: `throw new AppError("Lịch đã hết chỗ", 409)` (`helpers/app-error.helper.js`), chỉ câu của AppError được hiện cho người dùng, lỗi khác báo chung 500. Không try/catch chỉ để log.
- Route `/admin` mới: ngay sau đường dẫn khai báo `requirePermission(...mã)` (có một mã là qua) hoặc `allowAnyStaff` (`middlewares/permission.middleware.js`), đặt trước multer và Joi; `tests/api/rbac.api.test.js` duyệt mọi route và đỏ nếu thiếu. Mã quyền chỉ lấy trong `config/permission.js`; kiểm quyền trong code dùng `req.account.can(mã)`. Xem `docs/phan-quyen-rbac.md`.
- Dữ liệu vào: kiểm tra bằng Joi (`validate(schema)` trong `middlewares/validate.middleware.js`, schema trong `validates/`), chỉ lấy trường cho phép bằng `pick` (`helpers/object.helper.js`), không `new Model(req.body)`. Ép kiểu chuỗi cho `req.query`/`req.body` trước khi đưa vào filter Mongo (chống NoSQL injection, Y4).
- Tiền là số nguyên VND. Công thức tiền và chỗ nằm ở `helpers/booking.helper.js` (hàm thuần, đã có test): model và service gọi lại, không viết lại.
- Model kế thừa AuditableEntity: `schema.plugin(auditPlugin)`; chỉ kế thừa BaseEntity: `{ timestamps: true }` (bản Thiết kế mục 2.6).
- Test Jest mẫu AAA, tên `tenHam_DieuKien_KetQua`, mock model/module ngoài; mỗi service mới có unit test; test API bằng Supertest gọi `app.js`.
- View: trang khách `extends ../layouts/default.pug` (`views/client`), trang quản trị dùng `views/admin/layouts/default.pug` với biến `account`, `role`, `adminMenu = visibleMenu(permissions)` (`helpers/admin-menu.helper.js`), `activeMenu`, `menuCounts`. Chuyển HTML từ FE-preview sang Pug, JS trình duyệt viết lại theo từng trang trong `public/assets/js/` (không chép `data.js`, `store.js` dữ liệu giả).
- Form quản trị kiểm tra ở trình duyệt bằng **JustValidate** như code mẫu (bản 4.3.0 có `integrity`, nạp trong `views/admin/layouts/`): `new JustValidate("#form").addField("#o", [...]).onSuccess(...)`. Lỗi server thuộc một ô: `validation.showErrors({ "#o": message })`; lỗi chung: `AdminUI.toast(message, "error")`. Câu lỗi đặt tuyệt đối dưới ô nên form không bị dài ra. Form có mật khẩu để `method="post"` (JS lỗi thì mật khẩu không lên URL).
- Form có TinyMCE: trước khi đọc `FormKit.html` để lưu phải `await FormKit.imagesReady()`; không đợi thì ảnh còn là chuỗi base64 trong nội dung và server báo "Nội dung quá dài" (Quân gặp 11/12 khi test tour).
- Hai bẫy của JustValidate (gặp ở GĐ3): `showErrors({ "#o": ... })` chỉ hiện được khi ô đó đã `addField` (không thì lỗi bị nuốt, người dùng không thấy gì); `addRequiredGroup` nhớ các ô tích ngay lúc gọi, nên nhóm do JS vẽ lại phải `removeGroup` rồi `addRequiredGroup` lại sau khi vẽ (xem `departure-list.js`). Test server không thấy các lỗi này: form mới phải bấm thử phần trình duyệt.
- Form có ảnh (GĐ3): route xếp `requirePermission` → `uploadSingle`/`uploadFields` (`middlewares/upload.middleware.js`) → `validate(schema)` → controller. Trình duyệt gửi `AdminUI.sendForm(method, url, body, appendFiles)`: FormData gồm file và ô `payload` là JSON các trường còn lại; ô ảnh dùng `FormKit.image` (giữ ảnh cũ bằng đường dẫn, ảnh mới là file). Service kiểm tra nghiệp vụ xong mới gọi `UploadService` (không để ảnh rác trên Cloudinary). HTML của TinyMCE làm sạch bằng `cleanHtml` (`helpers/html.helper.js`) trước khi lưu.
- Tên, hotline, tài khoản ngân hàng của công ty: view dùng `settingWebsiteInfo`; service, email dùng `await SettingWebsiteInfo.current()` (bộ nhớ tạm 60 giây, không ném lỗi) rồi truyền `website` vào `renderEmail`. Không đọc thẳng `config/website.js` (chỉ là giá trị mặc định).
- Ngày từ `<input type="date">` đổi bằng `helpers/date.helper.js` (giờ Việt Nam UTC+7, server Render chạy UTC); hiển thị trong Pug bằng `fmt.date`, `fmt.dateTime`, `fmt.money` (`app.locals.fmt`).
- Comment tiếng Việt, ngắn. ESLint: `eqeqeq`, `prefer-const`, `no-var`.

## Bảo mật và môi trường

- Không đọc, in, commit `.env`. Biến mới thêm vào `.env.example` và nhắc Quân nhập trên Render.
- Không để bí mật trong log, view, JS ở `public/`.
- Render Free chặn cổng ra 465/587 nên Gmail SMTP (nodemailer như code mẫu) không chạy trên server. Email (OTP, xác nhận, nhắc) gửi qua **Gmail API** bằng HTTPS (Quân chọn 10/12): OAuth2 refresh token, quyền `gmail.send`, biến `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER`. Màn hình đồng ý OAuth để chế độ Testing thì refresh token hết hạn sau 7 ngày: chuyển In production, hoặc lấy token mới trước buổi chấm.
- MongoDB phải là replica set (Docker `rs0` hoặc Atlas) mới dùng được transaction.
- Ảnh lưu trên Cloudinary qua `UploadService`: biến `CLOUDINARY_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (Quân nhập `.env` và Render); thiếu biến thì trang vẫn chạy, chỉ báo 503 "Chưa cấu hình Cloudinary" khi tải ảnh.

## Phối hợp giữa các phiên

- Thấy thiết kế thiếu, sai hoặc mâu thuẫn: dừng, hỏi Quân, ghi vào `docs/de-xuat-sua-thiet-ke.md`. **Không** tự sửa Claude Docs hay UML (một phiên khác đang sửa tài liệu).
- Kết thúc phiên: cập nhật mục "Trạng thái" bên dưới (xong gì, PR nào, phiên sau bắt đầu từ đâu).

## Kế hoạch giai đoạn (mỗi giai đoạn một phiên)

1. **GĐ1 nền**: CLAUDE.md, docs; `asyncHandler`, `notFound`, `errorHandler`; plugin audit; model `City` + seed; layout Pug khách/quản trị từ FE-preview; unit test.
2. **GĐ2 xác thực + RBAC**: `Role`, `AccountAdmin`, đăng nhập JWT cookie, `requirePermission` + 24 mã quyền (Thiết kế 4.3), quên mật khẩu OTP (vá Y6), seed 5 nhóm quyền + tài khoản quản trị đầu; test RBAC.
3. **GĐ3 danh mục, tour, lịch khởi hành** (quản trị): `Category`, `Tour`, `Departure`, upload Cloudinary.
4. **GĐ4 website khách**: trang chủ, danh sách, chi tiết tour + lịch theo tháng, giỏ hàng.
5. **GĐ5 đặt tour**: `Order`, `BookingService.createOrder` giữ chỗ trong transaction (Thiết kế 2.5, SEQ-01) + test tranh chỗ cuối (SEQ-02).
6. **GĐ6 thanh toán**: `PaymentService`, VNPay (IPN, `Payment.transactionCode` unique) rồi ZaloPay (SEQ-03).
7. **GĐ7 đơn hàng quản trị**: xác nhận, hành khách, hủy, hoàn tiền, đổi lịch, ExpireHoldJob, DailyOrderJob, email (SEQ-04..08).

### Thứ tự bước nhỏ theo bài giảng 28Tech (`..\thamkhao.txt`)

Bài trong `thamkhao.txt` chỉ dùng làm **thứ tự bước nhỏ** (mỗi bước ≈ một commit hoặc một PR nhỏ). **Nội dung** mỗi bước vẫn theo thiết kế. Không làm lại bước đã xong.

| GĐ | Thứ tự bước theo thamkhao.txt | Khác 28Tech theo thiết kế |
|---|---|---|
| 1 nền (xong) | Khởi tạo → (Nodemon) → Pug → file tĩnh → kết nối DB → tách Model, Controller, Route, cấu hình DB → Header → Footer → Trang chủ → mixin → layout admin | `node --watch` thay Nodemon; Docker + CI/CD có từ đầu; giao diện lấy từ FE-preview, bỏ Box Contact; thêm `asyncHandler`, `errorHandler`, plugin audit, seed `City`; đường dẫn admin cố định `/admin`, không dùng `global.pathAdmin` |
| 2 xác thực + RBAC | Trang đăng nhập → BcryptJS, Joi → đăng nhập cơ bản → JWT → đăng xuất → đường dẫn bảo mật → nhớ mật khẩu → quên mật khẩu → OTP → đổi mật khẩu → tài khoản trên header → nhóm quyền (tạo, danh sách, sửa) → tài khoản quản trị (tạo, danh sách, sửa) → thông tin cá nhân, đổi mật khẩu → phân quyền | **Bỏ trang Đăng ký** (R03); **RBAC 24 mã quyền làm ngay ở GĐ2** (28Tech để cuối): `requirePermission` cho mọi route `/admin`, menu theo quyền, trang 403, seed 5 nhóm quyền + tài khoản quản trị đầu; OTP vá Y6 (`crypto.randomInt`, `attempts`, xóa mã sau khi dùng, phiên đặt lại ngắn hạn); email qua Gmail API bằng HTTPS thay cho nodemailer SMTP (đề xuất #2); đổi mật khẩu phải nhập mật khẩu cũ; không tự đổi nhóm quyền của mình |
| 3 danh mục, tour, lịch khởi hành | Danh mục: tạo cơ bản → Cloudinary → slug → danh mục cha → validate → thông báo → danh sách → sửa → xóa → lọc (trạng thái, người tạo, ngày tạo, xóa lọc) → đổi trạng thái → tìm kiếm → phân trang. Tour: tạo → danh sách → sửa → xóa → thùng rác, khôi phục, xóa vĩnh viễn → upload ảnh TinyMCE. Thông tin website | Tour bỏ giá, số chỗ, ngày đi; **thêm `Departure`** sau tour (tạo nhiều ngày, sửa giá/chỗ, chốt đoàn, danh sách đoàn); xóa vĩnh viễn từ chối nếu tour đã có đơn (R08); `parent` không được là chính nó; `requirePermission` đặt trước multer, multer có `limits`/`fileFilter`; TinyMCE tự host; thông tin website thêm `bankName`, `bankAccount`, `bankOwner` |
| 4 website khách | Data Top Header, Header, Section 2, Section 4 → đăng ký nhận tin → breadcrumb, danh sách tour, bộ lọc → tìm kiếm, trang kết quả → chi tiết tour (breadcrumb, ảnh, chuyến đi, thông tin, lịch trình) → thêm vào giỏ → mini cart → giỏ hàng (cập nhật số lượng, xóa, chỉ tính dòng đã chọn) | Giá "từ" và số chỗ lấy từ `Departure` (R04); chi tiết tour có lịch theo tháng, "Đặt ngay"; giỏ theo `departureId`, kiểm hạn đặt (R07), số khách (R11); lọc theo ngày, giá ở `Departure`; escape regex, ép kiểu query (Y1, Y4); đăng ký lại email đã xóa thì khôi phục |
| 5 đặt tour | Đặt hàng (giao diện tĩnh → tính năng) → trang đặt thành công | Thay bằng `BookingService.createOrder`: **giữ chỗ nguyên tử trong transaction** (SEQ-01) + test tranh chỗ cuối (SEQ-02); Joi + `pick`; cọc 70%; hạn giữ 15 phút / 24 giờ; **hành khách** hoặc "nhân viên liên hệ lấy thông tin"; mã đơn duy nhất; tra cứu đơn (UC06) không để SĐT trong URL, ép kiểu (Y4, Y20) |
| 6 thanh toán | ZaloPay: tạo đơn → thanh toán thử → xử lý kết quả. VNPay: tạo đơn → xử lý kết quả | Làm VNPay trước; **thêm IPN và lưu `Payment`** (`transactionCode` unique); so số tiền với `Order.amountDue()`; cập nhật có điều kiện; tiền về khi đơn hết hạn: còn chỗ giữ lại, hết chỗ tạo hoàn tiền (R16) (SEQ-03) |
| 7 quản trị đơn | Quản lý đơn hàng → chỉnh sửa đơn hàng (admin) → thống kê (thông số tổng quan, biểu đồ doanh thu) | Không có "sửa trạng thái tự do": xác nhận đơn, nhập hành khách, ghi nhận tiền offline, thu phần còn lại, duyệt hủy, hoàn tiền, đổi lịch, bớt khách (SEQ-04..08); `ExpireHoldJob`, `DailyOrderJob`; tổng quan dùng `aggregate`, chỉ cộng tiền đã thu (R20) |

## Trạng thái

- **GĐ1 xong (10/12/2026)**, 3 PR xếp chồng, merge theo thứ tự: `feature/gd1-tai-lieu` (CLAUDE.md, `docs/`) → `feature/gd1-nen-xu-ly-loi` (asyncHandler, AppError, notFound/errorHandler, audit plugin, City + `yarn seed`, Supertest) → `feature/gd1-layout-pug` (layout Pug khách/quản trị, `public/assets`, trang chủ, trang lỗi, menu theo quyền). 70 test xanh (11 bộ). Seed thử với Mongo Docker: lần 1 thêm 8 thành phố, lần 2 thêm 0.
- `helpers/booking.helper.js` đã đối chiếu: quy tắc khớp R15, R17; bảng ánh xạ sang phương thức Entity ở đầu file (GĐ5 nối vào model, thêm `amountDue`, tính `daysLeft`).
- Đề xuất sửa thiết kế `docs/de-xuat-sua-thiet-ke.md` #1–#5: Quân đồng ý tất cả (10/12), code làm theo đề xuất; Claude Docs/UML chờ phiên sửa tài liệu cập nhật. #2: email qua Gmail API (Quân chọn 10/12).
- **GĐ2 xong phần chính (10/12/2026)**, 5 PR xếp chồng, merge theo thứ tự: `feature/gd2-role-account` (24 mã quyền `config/permission.js`, `Role`, `AccountAdmin`, seed 5 nhóm + quản trị đầu, `--demo`) → `feature/gd2-dang-nhap` (`AuthService.login`, cookie JWT, `verifyToken`, `validate(schema)`, trang đăng nhập, trang tạm cho menu chưa làm) → `feature/gd2-phan-quyen` (`requirePermission`, `allowAnyStaff`, trang 403, `docs/phan-quyen-rbac.md`) → `feature/gd2-nhom-quyen` (Cài đặt chung, nhóm quyền UC25, `AdminUI` trong `layout.js`) → `feature/gd2-tai-khoan` (tài khoản UC24, `config/enum.js`). 273 test xanh (28 bộ); mỗi PR đã chạy thử đầu-cuối với Mongo Docker.
- Biến môi trường mới: `JWT_SECRET` (bắt buộc, cả Render); `SEED_ADMIN_EMAIL`, `SEED_ADMIN_NAME`, `SEED_ADMIN_PASSWORD`, `SEED_DEMO_PASSWORD` (tùy chọn). Atlas chưa có tài khoản: chạy `yarn seed` từ máy với `DATABASE` của Atlas (không `--demo`).
- Đề xuất #6 (`docs/de-xuat-sua-thiet-ke.md`): `AuthService.login` trả `{ token, account }`, `saveRole`/`saveAccount` nhận thêm `actor`, `id`. Quân đồng ý (10/12).
- **GĐ2 phần còn lại (10/12/2026)**, 3 PR xếp chồng: `feature/gd2-email` (`EmailService.send` qua Gmail API, `views/emails/`, `yarn email:test`, `docs/email-gmail-api.md`) → `feature/gd2-quen-mat-khau` (UC12: `ForgotPassword` TTL, OTP `crypto.randomInt` lưu băm, sai 5 lần hủy, gửi lại chờ 60 giây, phiên tạm `resetToken` 10 phút dùng một lần, vá Y6; AppError 5xx hiện đúng câu) → `feature/gd2-ho-so` (UC13: `ProfileController`, `AccountService.updateProfile`, `changePassword`). 378 test xanh (36 bộ); PR7, PR8 chạy thử đầu-cuối với Mongo Docker (thư OTP được bắt trong script, chưa gửi thật).
- Biến `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER`: Quân tự nhập `.env` và Render; thử bằng `yarn email:test <email>`. Đề xuất #7 (phiên đặt lại mật khẩu), #8 (`AccountService.changePassword`): Quân đồng ý (10/12). Claude Docs/UML cho #6–#8 chờ phiên sửa tài liệu cập nhật.
- `feature/gd2-bao-loi-form` (xếp sau `feature/gd2-ho-so`): mọi form quản trị (đăng nhập, quên mật khẩu 3 form, hồ sơ, nhóm quyền, tài khoản) chuyển sang JustValidate như code mẫu, bỏ hộp lỗi làm form dài ra và `AdminUI.fieldError`. 379 test xanh; thử bấm từng form bằng jsdom với JustValidate 4.3.0 thật (42 bước đạt).
- **GĐ2 đã merge hết (10/12/2026)**: PR #7–#15, CI và CD xanh, Render `/health` trả `dcf59a1`. Quân đồng ý đề xuất #6–#8.
- Giới hạn đã biết: đổi hoặc đặt lại mật khẩu không đăng xuất các phiên đang mở ở máy khác (JWT không có phiên bản mật khẩu).
- **GĐ3 xong, đã merge (11/12/2026)**: PR #16–#23 (9 nhánh dưới đây, PR #23 gồm hai nhánh cuối) và PR bổ sung #24 `feature/gd3-bo-sung-tai-khoan-email` (12/12). 733 test xanh (63 bộ); mỗi PR đã chạy thử đầu-cuối với Mongo Docker (CSDL riêng `claude_gd3_test`), gồm 20 lượt giữ chỗ cùng lúc trên lịch còn 5 chỗ → đúng 5 thành công. JS các form đã bấm thử bằng jsdom với JustValidate 4.3.0 và FilePond 4.32.7 thật (52 bước đạt, sửa được 2 lỗi chỉ thấy ở trình duyệt). TinyMCE (chèn ảnh) và kéo thả lịch trình đã thử trên trình duyệt thật; Quân test tay từng PR. Claude chưa tải ảnh thật lên Cloudinary (Claude không đọc `.env`, Quân thử khi có `CLOUDINARY_*`).
  - `feature/gd3-upload`: `UploadService` (CLS-05) đưa ảnh lên Cloudinary; `middlewares/upload.middleware.js` một cấu hình multer dùng chung (giữ file trong bộ nhớ, 5 MB/ảnh, chỉ ảnh), FormData gửi ô `payload` JSON + file; ảnh đại diện ở trang hồ sơ; `public/assets/js/admin/form-kit.js` (FilePond), `views/admin/mixins/form-kit.pug`. Biến `CLOUDINARY_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (Quân nhập `.env` và Render). Đề xuất #9.
  - `feature/gd3-danh-muc` (UC14): `Category` (CLS-01, `parentId`, partial index `slug`), `CatalogService` (`saveCategory`, `softDeleteCategory`, `categoryOptions`), `helpers/category.helper.js` (cây, con cháu), `helpers/html.helper.js` (`cleanHtml` bằng thư viện `xss`), `helpers/format.helper.js` (`app.locals.fmt`: ngày giờ Việt Nam, tiền), TinyMCE trong `form-kit.js`. Đề xuất #10.
  - `feature/gd3-danh-muc-loc` (UC14 tiếp): lọc trạng thái, người tạo, ngày tạo (giờ Việt Nam, `helpers/date.helper.js`), xóa lọc, tìm kiếm `escapeRegex`, phân trang (`helpers/pagination.helper.js` + mixin `pager`), `PATCH /admin/category/change-multi` (đổi trạng thái cần `category-edit`, xóa cần `category-delete`, Joi `changeMulti` trong `validates/common.validate.js`).
  - `feature/gd3-tour` (UC15): `Tour` + `ScheduleDay` (CLS-01, không còn giá, số chỗ, ngày đi; thêm `categoryId`, `locations`, `destination`, `domestic`), `CatalogService` (`listTours`, `saveTour`, `softDelete`, `changeMultiTour`), `TourAdminController` (`controllers/admin/tour.controller.js`), album ảnh FilePond kéo thả, lịch trình kéo thả (SortableJS + TinyMCE từng ngày), danh mục hiện số tour. Đề xuất #11.
  - `feature/gd3-lich-khoi-hanh` (UC15.1, làm TRƯỚC thùng rác vì `Tour.hasOrders()` và xóa vĩnh viễn cần `Departure`): `Departure` + `TransportLeg` (CLS-01, mục 2.3), `isBookable(now)`, `reserve(qty, session)` (lệnh trừ có điều kiện nguyên tử, GĐ5 dùng trong transaction), `release(qty, session)`; `DepartureService` (`create`, `createBulk` lặp mỗi tuần, `update` đổi số chỗ bằng `$inc` có điều kiện, `list` theo tháng, `templateFor`, `summaryByTours`); trang lịch theo tour và trang "Lịch khởi hành" (mọi tour) với hộp thoại thêm/sửa; tạo tour xong chuyển sang thêm lịch. Đề xuất #12.
  - `feature/gd3-tour-thung-rac` (UC15 bước 7): thùng rác, khôi phục (kèm "dừng hoạt động"), xóa vĩnh viễn cùng các lịch; `Tour.hasOrders()` TẠM = có lịch `stock < seats` (**GĐ5 thay bằng truy vấn `Order`**, đề xuất #13); `POST /admin/upload/image` (`UploadController.image`, `allowAnyStaff`) cho ảnh trong TinyMCE (`images_upload_handler` trong `form-kit.js`).
  - `feature/gd3-chot-doan` (UC15.1 bước 6, UC20 phần lịch): `DepartureService.close` (lệnh có điều kiện, chỉ lịch Mở bán/Hết chỗ), `PATCH /admin/departure/:id/close` (`departure-edit`), cảnh báo R07 "chưa đủ 10 khách" từ ngày đi −10; **khung** trang Danh sách đoàn `GET /admin/departure/:id/group-list` (`departure-view`, `OrderAdminController.exportGroupList` → `OrderService.exportGroupList` trả rỗng) – **GĐ7 nối `Order`/`Passenger` và tải Excel** (đề xuất #14). Thêm **Xóa lịch** tạo nhầm: `PATCH /admin/departure/:id/delete` (`departure-edit`), `DepartureService.softDelete` chỉ khi `stock = seats`; index unique của `departures` chỉ tính lịch chưa xóa, `database.syncIndexes` tự đổi index lúc khởi động; **GĐ5 kiểm thêm `Order`** (đề xuất #16).
  - `feature/gd3-thong-tin-website` (UC26): `SettingWebsiteInfo` (CLS-02 + `officeHours`, `updatedBy`), `bankName` chọn trong `config/banks.js` (mã BIN cho VietQR), `bankAccount`, `bankOwner`; logo, favicon qua `UploadService`; `SettingController.websiteInfo`/`update` (`setting-view` chỉ xem, `setting-edit` sửa); `middlewares/setting.middleware.js` nạp vào `res.locals.settingWebsiteInfo`. Đề xuất #15.
  - `feature/gd3-thung-rac-danh-muc-lich` (Quân yêu cầu thêm, PR thứ 9): thùng rác danh mục (`/admin/category/trash`, quyền `category-delete`) và lịch khởi hành (`/admin/departure/trash`, quyền `departure-edit`), khôi phục, xóa vĩnh viễn; trang dùng chung `public/assets/js/admin/trash-list.js` (nút `data-patch`, `data-confirm`). Đề xuất #17.
  - `feature/gd3-bo-sung-tai-khoan-email` (12/12, soát lại theo đặc tả): ảnh đại diện ở form tài khoản nhân viên (UC24 bước 2, `AccountService.saveAccount(data, actor, id, file)`); email ghi tên, hotline quản trị đã sửa (UC26 bước 4). Đề xuất #18: Quân đồng ý (12/12).
- Đề xuất #9–#17 (GĐ3): Quân đồng ý tất cả (11/12); Claude Docs/UML chờ phiên sửa tài liệu cập nhật. Việc để lại cho giai đoạn sau: GĐ5 thay `Tour.hasOrders()` tạm (lịch có `stock < seats`) bằng truy vấn `Order`; GĐ5 dùng `Departure.reserve(qty, session)` trong transaction của `BookingService.createOrder`; GĐ7 nối dữ liệu trang Danh sách đoàn (`OrderService.exportGroupList`, tải Excel). Chưa xóa ảnh cũ trên Cloudinary khi thay hoặc xóa vĩnh viễn (như code mẫu).
- Menu còn trang tạm (`STAGE` trong `routes/admin/index.route.js`): Tổng quan, Đơn hàng, Thu phần còn lại, Thanh toán offline, Yêu cầu hủy, Hoàn tiền, Đăng ký nhận tin (GĐ7).
- **GĐ4 (website khách, bắt đầu 12/12/2026)**, 5 PR xếp chồng, merge theo thứ tự:
  - `feature/gd4-trang-chu` (UC01, R04): `middlewares/category.middleware.js` nạp cây danh mục `active` vào `res.locals.categoryTree` cho header, footer (`Category.activeTree()`, bộ nhớ tạm 60 giây, hook của schema tự xóa khi danh mục đổi); `routes/client/index.route.js` gom mọi đường dẫn phía khách; `TourService.home` (`services/tour.service.js`), `DepartureService.openByTours`, `Departure.bookableFilter(now)` (bản lọc Mongo của `isBookable`); `priceOf(departure, "Adult")` trong `booking.helper.js` (giá bán + giá gốc); thẻ tour `helpers/tour-card.helper.js` + mixin `views/client/mixins/product-item.pug`; trang tạm `controllers/client/coming-soon.controller.js` cho đường dẫn chưa làm; `yarn seed:tours` nạp tour mẫu. Đề xuất #19.
  - `feature/gd4-danh-sach-tour` (UC01, R04–R07, R11): `TourController` (`controllers/client/tour.controller.js`: `listByCategory`, `search`), `TourService.search(query)`, `helpers/tour-filter.helper.js` (`parseTourFilter` ép kiểu query Y4, `destinationFilter` dùng `escapeRegex` Y1, gõ không dấu vẫn tìm được), lọc ngày, số khách, điểm khởi hành, giá ở `DepartureService.openByTours(tourIds, now, criteria)`, `pathTo` (breadcrumb), trang `views/client/pages/tour-list.pug`; form GET có `data-skip-empty` không gửi ô trống (`layout.js`). 795 test (68 bộ).
  - `feature/gd4-chi-tiet-tour` (UC02, R07, R08, R17): `TourController.detail`, `TourService.getDetail(slug)`, `DepartureService.listOpen(tourId)` (từ hôm nay, gồm lịch chỉ xem, không gồm lịch đã hủy), `helpers/departure-row.helper.js` (giá 3 loại khách, nhãn số chỗ), dòng lịch `views/client/mixins/departure.pug` do server render kèm `data-*`, `public/assets/js/client/tour-detail.js` (`selectDeparture`, "Đặt ngay" → `/checkout?departureId=&from=&adult=&children=&baby=`), `quantity.js` (`window.Quantity`: giới hạn số khách, dùng chung với giỏ hàng); bảng phí hủy `cancelPolicyRows()` sinh từ bảng R17 đang dùng để tính phí, popup `data-policy` ở footer; `window.ClientUI.modal` trong `layout.js`. 821 test (71 bộ). Đề xuất #21.
  - `feature/gd4-gio-hang` (UC03, R07, R10, R11): giỏ ở localStorage theo `departureId` (`public/assets/js/client/cart-store.js`, `window.CartStore`, mini cart `data-mini-cart` ở mọi trang), "Thêm vào giỏ" trong dòng lịch; `CartController.view` (`GET /cart`), `detail` (`POST /cart/detail`, Joi `validates/cart.validate.js` chỉ nhận mã lịch, điểm đón, số khách) → `DepartureService.cartDetail(items)`: giá, chỗ, trạng thái lấy từ CSDL, bỏ lịch không đặt được (`unavailableReason`, cả tour ngừng bán), giảm số khách vượt chỗ (`fitQuantity` trong `booking.helper.js`), kèm `notices`; `cart.js` (CartPage: sửa số khách, xóa, chỉ tính dòng đã chọn, kiểm 10 khách). 845 test (73 bộ). Đề xuất #22.
- **GĐ4 còn lại**: PR 5 đăng ký nhận tin (UC08). GĐ5 trang `/checkout` đọc các dòng `checked` trong `CartStore` (hoặc `?departureId=&from=&adult=&children=&baby=` khi "Đặt ngay") và gọi lại `unavailableReason`, `fitQuantity` khi tạo đơn.
- Đề xuất #19, #20: Quân đồng ý (12/12).
- Mixin Pug dùng trong `block main` phải `include` ngay ở trang đó: footer (nơi cũng include) render sau nên chưa có mixin.
