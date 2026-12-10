# Báo cáo đọc hiểu và đánh giá code mẫu `project-5-fs-10-24`

- **Người viết:** phiên A (đọc và đánh giá code mẫu). **Ngày:** 09/12/2026.
- **Code được đọc:** `D:\VIsual Studio Code\28TECHFULLSTACK\project5-mau\project-5-fs-10-24` (gọi tắt là **code mẫu**). Chỉ đọc, không sửa.
- **Dùng để:** (1) phiên B (xây project mới) biết phần nào giữ, sửa, bỏ; (2) sinh viên ôn cho buổi báo cáo "khả năng đọc hiểu code, phân tích, đánh giá code".
- **Cách dẫn chứng:** `đường-dẫn-file:dòng`, tính từ thư mục gốc code mẫu. Ví dụ `index.js:47` là dòng 47 của file `index.js`.
- **Thiết kế dùng để đối chiếu:** sơ đồ lớp CLS-01…CLS-06 và CLS-PL, sequence SEQ-01…SEQ-08, bản Phân tích (quy tắc R01–R20, use case UC01–UC29) và bản Thiết kế (CSDL, kiến trúc, API, mã quyền mục 4.3, mục 5 "So sánh với code hiện tại").

---

## Đọc nhanh (5 phút)

1. **Code mẫu là gì.** Website bán tour của khóa 28Tech: Node 22, Express 4, Pug, Mongoose 8. Khoảng 3.400 dòng code server, 49 file giao diện Pug, 2.800 dòng JavaScript trình duyệt. Kiến trúc MVC (Model – View – Controller). **Không có lớp Service, không có test, không có xử lý lỗi toàn cục.**
2. **Giữ được gần nguyên vẹn:** kết nối DB, helper Cloudinary, helper mail, plugin slug, helper cây danh mục, helper ký VNPay, luồng đăng nhập JWT + bcrypt, luồng quên mật khẩu bằng OTP, khung `routes → middleware → controller`, mẫu phản hồi JSON `{ code, message }`, Joi làm middleware kiểm tra dữ liệu.
3. **Phải viết lại theo thiết kế:** mọi thứ gắn với giá, số chỗ, ngày đi nằm trong `Tour` (phải tách `Departure`); `Order` (hiện chỉ có 8 trường, 3 trạng thái); các model mới `Departure`, `Passenger`, `Payment`, `CancelRequest`, `Refund`; lớp Service; giữ chỗ bằng transaction; RBAC theo 24 mã quyền mới; hai job chạy nền.
4. **Sáu lỗi mức Cao nên nhớ** (chi tiết ở mục 5): (Y1) lỗi trong hàm `async` làm **sập cả server** — ví dụ truy cập `/category/abc` hoặc `/search?locationTo=(`; (Y2) đặt tour **không chống tranh chấp chỗ**, tồn kho có thể âm; (Y3) đặt tour **không kiểm tra dữ liệu**, số lượng âm làm giảm tổng tiền; (Y4) NoSQL injection qua query string ở trang `/order/success`; (Y5) thanh toán thiếu IPN, không lưu giao dịch, nhánh lỗi VNPay làm request treo; (Y6) OTP quên mật khẩu không giới hạn số lần thử và OTP đúng là được đăng nhập luôn.
5. **Phân quyền** đã khá hơn bản gốc 28Tech: sau commit ngày 07/11/2026, hầu hết route đã có `checkPermission`. Còn 6 route chỉ kiểm tra bên trong controller, và còn thiếu 8 mã quyền so với thiết kế (mục 4).
6. **Phát hiện phụ về tài liệu:** bản Thiết kế mục 5 dòng 6 viết "nhiều route cài đặt, nhóm quyền, đơn hàng chưa kiểm tra quyền; hồ sơ cho sửa cả nhóm quyền". Điều này **đã cũ** so với code hiện tại (xem mục 5.4, đề nghị sửa tài liệu).

---

## Phạm vi và giới hạn của báo cáo

- **Đã đọc hết:** `index.js`, `config/`, `routes/`, `middlewares/`, `controllers/`, `models/`, `helpers/`, `validates/`, `scripts/`, layout/partial/mixin của `views/`, các view chính (đăng nhập, giỏ hàng, chi tiết tour, đơn thành công, tour-detail, menu admin) và JS trình duyệt phần đăng nhập/OTP, giỏ hàng, đặt tour, upload, form tour.
- **Không đọc `.env`.** Tên biến môi trường lấy từ `.env.example`, không ghi giá trị nào.
- **Không chạy ứng dụng với CSDL thật** (không có chuỗi kết nối). Mọi nhận định về hành vi lúc chạy được suy ra từ code. Chỉ có **hai thí nghiệm nhỏ** chạy trong thư mục tạm, ngoài code mẫu: (a) Express 4 + Node 22.13, hàm `async` ném lỗi → tiến trình thoát với mã 1; (b) `slugify("(")` trả về `"("`, nên `new RegExp("(")` ném `SyntaxError`. Chỗ nào chưa chạy thử, báo cáo ghi rõ "suy ra từ code".
- **Không sửa, không tạo, không xóa** file nào trong thư mục code mẫu. Chỉ chạy lệnh đọc của git (`git log`, `git status`). `Dockerfile`, `.dockerignore`, `docker-compose.yml` không thấy trong thư mục lúc đọc; nếu có thì bỏ qua theo yêu cầu.
- **Bản Thiết kế** đọc trực tiếp qua công cụ Docs: mục 1.6, 1.7, 2.1–2.3 (phần departures và đầu orders), 2.5–2.6, 3, 4, 5, phụ lục. Mục 1.1–1.5 đối chiếu bằng file `.puml` ở `UML/class/`. **Bản Phân tích**: đọc trực tiếp R01–R20, danh sách tác nhân, danh sách UC; phần đặc tả từng UC (mục 5 của bản Phân tích) không đọc từng dòng.
- **Lịch sử git** cho thấy code mẫu gồm hai lớp: các commit bài giảng 28Tech (03–04/2025: "Tính năng Phân quyền", "Tính năng Đặt hàng", "Tạo đơn hàng trên ZaloPay/VNPay"…) và các commit chỉnh sau (09–11/2026: hiệu ứng sakura, thêm `checkPermission`, whitelist trường, chặn NoSQL injection ở OTP, keep-alive cho Render). Vì vậy một số lỗi bảo mật kinh điển của bản gốc đã được vá một phần.

---

## 1. Tổng quan

### 1.1. Công nghệ

| Thành phần | Công nghệ (phiên bản trong `package.json`) | Dùng ở đâu |
|---|---|---|
| Runtime | Node.js 22.x (`package.json:6-8`) | toàn bộ server |
| Web framework | Express ^4.21 | `index.js`, `routes/` |
| View engine | Pug ^3.0 (render phía server) | `views/` |
| Cơ sở dữ liệu | MongoDB, Mongoose ^8.11 | `models/`, `config/database.js` |
| Xác thực | `jsonwebtoken` (JWT), `bcryptjs` (băm mật khẩu), `cookie-parser` | `controllers/admin/account.controller.js`, `middlewares/admin/auth.middleware.js` |
| Thông báo một lần | `express-session` + `express-flash` | `index.js:38-44`, `req.flash(...)` trong controller |
| Kiểm tra dữ liệu | Joi ^17 | `validates/admin/*.js` (chỉ 3 file) |
| Upload ảnh | `multer` ^1.4.5-lts.1 + `multer-storage-cloudinary` + `cloudinary` | `helpers/cloudinary.helper.js` |
| Email | `nodemailer` qua Gmail SMTP | `helpers/mail.helper.js` |
| Thanh toán | ZaloPay (gọi API bằng `axios`, ký HMAC-SHA256), VNPay (tự dựng URL, ký HMAC-SHA512) | `controllers/client/order.controller.js` |
| Slug | `mongoose-slug-updater`, `slugify` | `models/tour.model.js`, `models/category.model.js` |
| Ngày giờ | `moment` | controller |
| Gói | `yarn` (`yarn.lock`) | – |
| Trình duyệt (khách) | JS thuần, JustValidate, Swiper, AOS, Viewer.js (CDN) | `public/assets/js/script.js` |
| Trình duyệt (admin) | JS thuần, JustValidate, FilePond, TinyMCE, SortableJS, Chart.js (CDN) | `public/admin/assets/js/*.js`, `views/admin/layouts/default.pug:7-41` |
| **Không có** | test, lint, TypeScript, lớp Service, xử lý lỗi toàn cục, job chạy nền | – |

Ghi chú: `nodemon` đang nằm trong `dependencies` (`package.json:30`), đúng ra thuộc `devDependencies`. Thư viện `qs` được `require` trực tiếp (`controllers/client/order.controller.js:271,295`) nhưng **không khai báo** trong `package.json`; nó chỉ chạy được nhờ là thư viện con của Express (`yarn.lock:1195`).

### 1.2. Cấu trúc thư mục

```
project-5-fs-10-24/
├── index.js                  điểm vào, khởi động app (64 dòng)
├── package.json, yarn.lock   thư viện, Node 22.x, script "start" và "dev"
├── .env.example              mẫu biến môi trường (.env thật bị .gitignore loại)
├── config/                   database.js, variable.js (tiền tố admin), permission.js (20 mã quyền)
├── routes/
│   ├── admin/                11 file: index.route.js gom, mỗi chức năng một file
│   └── client/               8 file, cùng kiểu
├── middlewares/
│   ├── admin/                auth.middleware.js (JWT), permission.middleware.js (quyền)
│   └── client/               setting.middleware.js, category.middleware.js
├── controllers/
│   ├── admin/                10 file
│   └── client/               7 file (cả hai phân hệ: 2.450 dòng)
├── models/                   9 model Mongoose (220 dòng)
├── validates/admin/          3 file Joi (account, category, tour)
├── helpers/                  6 file: cloudinary, mail, generate, object (pick), category, sort
├── scripts/                  grant-permissions.js (chạy tay một lần, cấp quyền cho nhóm quyền)
├── views/                    49 file Pug: admin/{layouts,partials,mixins,pages}, client/{...}
└── public/                   file tĩnh: assets/ (khách), admin/assets/ (quản trị): CSS, JS, ảnh
```

Quy ước đặt tên: `<chức năng>.route.js`, `<chức năng>.controller.js`, `<chức năng>.model.js`, `<chức năng>.validate.js`. Mỗi chức năng đi qua cùng một "đường ống" nên rất dễ tìm file.

Kích thước: routes 19 file (316 dòng), controllers 17 file (2.450), models 9 (220), helpers 6 (96), middlewares 4 (105), validates 3 (166), config 3 (90). Phần dài nhất là `controllers/admin/tour.controller.js` (462 dòng), `controllers/client/order.controller.js` (316), `controllers/admin/category.controller.js` (301), `controllers/admin/setting.controller.js` (298).

### 1.3. Ứng dụng khởi động thế nào (`index.js`)

`node index.js` (script `start`, `package.json:10`) chạy các bước theo thứ tự sau:

| Bước | Dòng | Làm gì |
|---|---|---|
| 1 | `index.js:1-10` | nạp thư viện; `require('dotenv').config()` ở dòng 3 đọc file `.env` vào `process.env` |
| 2 | `index.js:16` | `database.connect()` kết nối MongoDB (`config/database.js:3-10`) |
| 3 | `index.js:19-20` | khai báo thư mục `views` và đặt `pug` làm view engine |
| 4 | `index.js:23` | `express.static("public")`: phục vụ CSS, JS, ảnh. Đặt **trước** các route nên file tĩnh không đi qua middleware nào |
| 5 | `index.js:26, 29` | biến toàn cục `pathAdmin = "admin"` cho Pug (`app.locals`) và cho JS server (`global.pathAdmin`) |
| 6 | `index.js:32` | `express.json()`: đọc body JSON |
| 7 | `index.js:35` | `cookieParser(COOKIE_SECRET)`: đọc cookie (cookie `token` chứa JWT) |
| 8 | `index.js:38-44` | `express-session` (60 giây) + `express-flash`: để hiện thông báo "Tạo tour thành công!" ở trang sau |
| 9 | `index.js:47-48` | gắn router quản trị ở `/admin`, router khách ở `/` |
| 10 | `index.js:50-52` | `app.listen(PORT || 3000)` |
| 11 | `index.js:56-64` | chỉ khi có biến `RENDER_EXTERNAL_URL`: cứ 10 phút tự gọi chính website để Render không cho "ngủ" |

Điều **không có** trong `index.js`: middleware bắt lỗi (4 tham số), trang 404 cho phân hệ khách, `helmet`, giới hạn tần suất (rate limit), tắt server êm khi lỗi.

### 1.4. Cấu hình và biến môi trường

Tên biến trong `.env.example` (không ghi giá trị) và nơi dùng:

| Biến | Dùng cho | Nơi dùng |
|---|---|---|
| `DATABASE` | chuỗi kết nối MongoDB | `config/database.js:5`, `scripts/grant-permissions.js:28` |
| `JWT_SECRET` | ký và kiểm tra JWT | `controllers/admin/account.controller.js:57,228`, `middlewares/admin/auth.middleware.js:14` |
| `COOKIE_SECRET` | ký cookie, khóa session | `index.js:35,39` |
| `EMAIL_USER`, `EMAIL_PASS` | tài khoản Gmail gửi mail | `helpers/mail.helper.js:9-10,17` |
| `CLOUDINARY_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | tài khoản Cloudinary | `helpers/cloudinary.helper.js:5-7` |
| `ZALOPAY_APPID`, `ZALOPAY_KEY1`, `ZALOPAY_KEY2`, `ZALOPAY_DOMAIN` | ZaloPay (key1 ký lúc tạo đơn, key2 kiểm callback) | `controllers/client/order.controller.js:151-153,183` |
| `VNPAY_TMN_CODE`, `VNPAY_SECRET`, `VNPAY_URL` | VNPay | `controllers/client/order.controller.js:242-244,293` |
| `DOMAIN_WEBSITE` | tên miền để dựng URL quay về, URL callback | `controllers/client/order.controller.js:164,170,245,312` |

Hai biến **có dùng trong code nhưng không có** trong `.env.example`: `PORT` (`index.js:13`) và `RENDER_EXTERNAL_URL` (`index.js:56`).

Cấu hình trong code (không phải biến môi trường):
- `config/variable.js:1`: `pathAdmin = "admin"`, tiền tố đường dẫn trang quản trị.
- `config/permission.js:1-82`: danh sách 20 mã quyền dạng `{ label, value }`, dùng để vẽ ô tích ở trang nhóm quyền và để lọc quyền hợp lệ (`controllers/admin/setting.controller.js:13-22`).

Project mới cần thêm biến cho Docker, hạn giữ chỗ, node-cron… (xem mục 6).

---

## 2. Luồng chạy một request

### 2.1. Bức tranh chung

```
Trình duyệt
   │ HTTP
   ▼
index.js
   ├─ express.static("public") ─▶ trả file CSS/JS/ảnh, dừng ở đây          index.js:23
   ├─ express.json → cookieParser → session → flash                         index.js:32-44
   │
   ├─ /admin/*  ──▶ routes/admin/index.route.js
   │       ├─ /account/*  (công khai: đăng nhập, quên mật khẩu)             routes/admin/index.route.js:15
   │       └─ /dashboard, /category, /tour, /order, /user, /contact,
   │          /setting, /profile, /upload
   │            ▶ verifyToken ▶ [checkPermission|checkPagePermission]
   │            ▶ [multer → Cloudinary] ▶ [Joi validate] ▶ controller
   │            ▶ model (Mongoose) ▶ res.render(view Pug) hoặc res.json
   │
   └─ /*  ──────▶ routes/client/index.route.js
           ▶ settingMiddleware ▶ categoryMiddleware        (2 truy vấn DB mỗi request)
           ▶ route ▶ controller ▶ model ▶ res.render(view Pug) hoặc res.json
```

Hai kiểu trả lời:
- **GET** trả trang HTML bằng `res.render("admin/pages/...", {...})`.
- **POST / PATCH** trả JSON `{ code: "success" | "error", message }`. JavaScript trong trang gọi bằng `fetch`, rồi tự `window.location.href = ...` hoặc `reload()`. Thông báo xanh "thành công" lấy từ `req.flash("success", ...)` rồi hiện ở layout (`views/admin/layouts/default.pug:19-21`).

| Bước | Phân hệ khách | Phân hệ quản trị |
|---|---|---|
| Route | `routes/client/*.route.js` (8 file; `routes/client/index.route.js:16-22` gắn 7 nhóm) | `routes/admin/*.route.js` (11 file; `routes/admin/index.route.js:15-24` gắn 10 nhóm) |
| Middleware chung | `settingMiddleware.websiteInfo`, `categoryMiddleware.list` (`routes/client/index.route.js:13-14`) gắn `res.locals.settingWebsiteInfo` và `res.locals.categoryList` | `verifyToken` (`routes/admin/index.route.js:16-24`) gắn `req.account`, `req.role`, `res.locals.account` |
| Phân quyền | không có (công khai) | `checkPagePermission` (trang), `checkPermission` (JSON) |
| Upload | không có | `multer` + Cloudinary |
| Kiểm tra dữ liệu | **không có** | Joi ở 3 nhóm: account, category, tour |
| Controller | 7 file `controllers/client/` | 10 file `controllers/admin/` |
| Model dùng | Tour, Category, City, Order, Contact, SettingWebsiteInfo | thêm AccountAdmin, Role, ForgotPassword |
| View | `views/client/` (layout `default.pug`, partials, mixins) | `views/admin/` (layout `default.pug` cho trang trong, `account.pug` cho trang đăng nhập) |
| JS trình duyệt | `public/assets/js/script.js` (827 dòng, một file cho mọi trang) | `public/admin/assets/js/script.js` (1.617 dòng), `account.js`, `tinymce-config.js` |
| 404 | **không có** (Express trả chữ mặc định) | `routes/admin/index.route.js:26-30` (sau `verifyToken`) |

### 2.2. Luồng A: đăng nhập admin và quên mật khẩu bằng OTP

**A1. Đăng nhập**

1. Mở `GET /admin/account/login` → `routes/admin/account.route.js:8` → `accountController.login` (`controllers/admin/account.controller.js:10-14`) → render `admin/pages/login` với layout `account.pug`. Đường `/account/*` được gắn **không qua** `verifyToken` (`routes/admin/index.route.js:15`).
2. Trình duyệt: `public/admin/assets/js/account.js:2-55`. JustValidate kiểm email và mật khẩu không rỗng, rồi `fetch` POST JSON `{ email, password, rememberPassword }` (`account.js:34`).
3. `POST /admin/account/login` → `account.route.js:10`: chạy `accountValidate.loginPost` trước (`validates/admin/account.validate.js:64-94`, Joi: email đúng định dạng, mật khẩu bắt buộc). Sai thì trả `{ code: "error", message }` ngay (dòng 83-91).
4. `loginPost` (`account.controller.js:16-73`):
   - tìm tài khoản theo email (`:20-22`); không có → báo "Email không tồn tại" (`:24-30`);
   - `bcrypt.compare` (`:33`); sai → "Mật khẩu không đúng" (`:34-40`);
   - kiểm `status == "active"` (`:43-49`);
   - `jwt.sign({ id, email }, JWT_SECRET, { expiresIn })`, 30 ngày nếu tích "Nhớ mật khẩu", 1 ngày nếu không (`:52-61`);
   - `res.cookie("token", ...)` với `httpOnly: true` (JavaScript trình duyệt không đọc được cookie) và `sameSite: "strict"` (trình duyệt không gửi cookie khi request đến từ trang web khác) (`:63-67`);
   - trả `{ code: "success" }`.
5. `account.js:48` chuyển sang `/admin/dashboard`.
6. `GET /admin/dashboard` → `routes/admin/index.route.js:16` chạy `verifyToken` (`middlewares/admin/auth.middleware.js:5-53`):
   - đọc cookie `token` (`:7`), không có thì chuyển về trang đăng nhập (`:9-12`);
   - `jwt.verify` (`:14`);
   - nạp tài khoản theo `id`, `email` và `status: "active"` (`:17-21`);
   - nạp nhóm quyền theo `existAccount.role` (`:29-31`);
   - gắn `req.account`, `req.role`, `res.locals.account` (`{ fullName, avatar, roleName, permissions }`, dùng trong Pug) (`:39-46`);
   - lỗi bất kỳ → xóa cookie, về trang đăng nhập (`:49-52`).
7. `routes/admin/dashboard.route.js:5` chạy `checkPagePermission("dashboard-view")` rồi mới tới controller.

**A2. Quên mật khẩu bằng OTP** (OTP = mã dùng một lần, ở đây 6 chữ số)

1. `GET /admin/account/forgot-password` (`account.route.js:18`). Trang gọi `fetch` POST (`account.js:179`).
2. `forgotPasswordPost` (`account.controller.js:126-184`):
   - kiểm `email` là chuỗi (`:129-135`);
   - tìm tài khoản (`:138-148`);
   - nếu đã có bản ghi OTP của email này thì báo "gửi lại sau 5 phút" (`:151-161`);
   - sinh OTP 6 số (`:164` → `helpers/generate.helper.js:1-8`);
   - lưu `ForgotPassword { email, otp, expireAt = bây giờ + 5 phút }` (`:167-172`);
   - **TTL index** trên `expireAt` (`models/forgot-password.model.js:6-9`, `expires: 0`): MongoDB tự xóa bản ghi khi đến giờ;
   - gửi email, **không chờ kết quả** (`:178` → `helpers/mail.helper.js:3-31`).
3. Trang nhập OTP: `account.js:202-245` gửi `POST /admin/account/otp-password` (`account.js:224`).
4. `otpPasswordPost` (`account.controller.js:192-244`):
   - bắt `email` và `otp` phải là chuỗi (`:197-203`). Lý do ghi ngay trong comment `:195-196`: body JSON có thể chứa `{ "$ne": "" }`, MongoDB coi đó là toán tử và mọi OTP đều khớp. Đây là **NoSQL injection**;
   - tìm bản ghi khớp email + otp (`:205-216`);
   - tìm tài khoản (`:218-220`);
   - **cấp luôn JWT 1 ngày** và đặt cookie (`:223-238`). Từ lúc này người dùng đã đăng nhập.
5. `GET /admin/account/reset-password` chỉ là trang (`account.route.js:26`). `POST` cần `verifyToken` và quyền `profile-edit` (`account.route.js:28`) → `resetPasswordPost` (`account.controller.js:252-269`): `bcrypt.hash` rồi `updateOne` theo `req.account.id`.

Điều cần nhớ khi trả lời thầy: (a) OTP đúng là được **đăng nhập đầy đủ**, không bắt buộc đổi mật khẩu; (b) OTP **không bị xóa sau khi dùng**, chỉ biến mất khi hết 5 phút; (c) **không giới hạn số lần thử**; (d) tài khoản không có quyền `profile-edit` thì không đặt lại được mật khẩu ở bước 5 (hành vi lạ, xem Y7).

### 2.3. Luồng B: khách xem tour

Mọi request của khách đi qua hai middleware trước khi tới route (`routes/client/index.route.js:13-14`):

- `settingMiddleware.websiteInfo` (`middlewares/client/setting.middleware.js:3-9`): lấy 1 bản ghi `SettingWebsiteInfo` (logo, favicon, hiệu ứng) → `res.locals.settingWebsiteInfo`.
- `categoryMiddleware.list` (`middlewares/client/category.middleware.js:5-15`): lấy mọi danh mục `active`, dựng cây bằng `helpers/category.helper.js:1-20` → `res.locals.categoryList` (menu ở header).

Hệ quả: **2 truy vấn DB cho mỗi request** của khách, kể cả các API JSON như `/cart/detail` hay `/order/create`.

**Trang chủ** `GET /` (`controllers/client/home.controller.js:11-46`):
- khối 2: 6 tour có giá mới > 0 (`:13-22`). Dòng 20 viết sai chính tả `positon`, nên **sắp xếp không có tác dụng**;
- khối 4 và 6: tour theo danh mục cha có **tên viết cứng** "Tour Trong nước", "Tour nước ngoài" (`:30`, `:34`; hàm `:68-107` gom id danh mục cha + con, lấy 8 tour);
- link banner dùng **id tour viết cứng** (`:5-9`, `:49-65`).

**Danh mục** `GET /category/:slug` (`controllers/client/category.controller.js:6-101`):
- tìm danh mục theo slug (`:11-15`); dựng breadcrumb (`:18-54`);
- gom đệ quy mọi danh mục con (`:59-73`);
- lấy tour có `category` thuộc tập đó (`:75-83`); lấy danh sách `City` cho bộ lọc (`:91`); render `tour-list.pug`;
- **lỗi:** nếu slug không tồn tại thì `category` là `null`, nhưng dòng 73 vẫn gọi `category.id` → ném lỗi (Y1).

**Tìm kiếm** `GET /search` (`controllers/client/search.controller.js:5-81`): dựng object `find` từ query: điểm đi (`:12-14`), điểm đến (`:18-24`: `slugify` rồi `new RegExp` đưa vào `slug`), ngày đi (`:28-31`), số khách còn chỗ (`:36-54`), khoảng giá `"min-max"` (`:58-64`). Không kiểm tra gì, nên `?locationTo=(` làm `new RegExp("(")` ném lỗi, `?price[]=1` làm `.split` ném lỗi.

**Chi tiết tour** `GET /tour/detail/:slug` (`controllers/client/tour.controller.js:6-84`):
- tìm theo slug, `active`, chưa xóa (`:9-13`); không thấy thì chuyển về `/` (`:83`);
- breadcrumb (`:17-66`); format ngày đi (`:69`); danh sách thành phố theo `tour.locations` (`:71-73`);
- render `views/client/pages/tour-detail.pug`: ảnh Swiper, thông tin (`!{tourDetail.information}` ở `:38` **không escape**, vì là HTML do TinyMCE sinh), lịch trình (`:46-47`), khung "Chuyến đi của bạn" (chọn điểm khởi hành, 3 ô số lượng với `max = số chỗ còn`, nút thêm giỏ).

### 2.4. Luồng C: giỏ hàng, đặt tour, thanh toán

Đây là luồng quan trọng nhất và cũng **khác thiết kế nhiều nhất**.

**C1. Thêm vào giỏ.** Nút `.inner-button-add-cart` (`public/assets/js/script.js:588-616`): tạo `cartItem { tourId, quantityAdult, quantityChildren, quantityBaby, locationFrom, checked: true }` (`:597-604`), ghi vào `localStorage["cart"]` (`:606-614`), rồi chuyển sang `/cart`. **Giỏ nằm hoàn toàn ở trình duyệt**; server không biết giỏ cho đến khi bị hỏi (`:622-626` khởi tạo mảng rỗng).

**C2. Trang giỏ.** `GET /cart` (`routes/client/cart.route.js:4`) chỉ render khung `cart.pug`. Hàm `drawCart` (`public/assets/js/script.js:636-822`) gửi cả giỏ lên `POST /cart/detail` (`:640-646`).

**C3. Server làm giàu giỏ.** `cartController.detailPost` (`controllers/client/cart.controller.js:11-63`): với mỗi dòng:
- tìm tour `active`, chưa xóa (`:15-19`);
- gắn ảnh, tên, slug, ngày đi (`:22-25`), tên điểm khởi hành (`:27-30`), số chỗ còn (`:32-34`);
- kẹp số lượng không vượt tồn kho (`:36-46`);
- lấy **giá hiện hành từ DB** (`:48-50`);
- tour không còn thì xóa khỏi giỏ (`:51-55`, nhưng `splice` trong vòng `for…of` làm bỏ sót phần tử kế tiếp).

Rồi JS vẽ HTML (`public/assets/js/script.js:651-745`), ghi lại `localStorage` (`:753`), tính tổng (`:757-765`), gắn sự kiện đổi số lượng, xóa dòng, tích chọn (`:780-818`).

**C4. Form khách hàng.** `views/client/pages/cart.pug:45-111`: họ tên, SĐT, ghi chú, 5 phương thức (tiền mặt, MoMo, ZaloPay, VNPay, chuyển khoản). Thông tin chuyển khoản **viết cứng** ở `cart.pug:107-109`. `public/assets/js/script.js:341-444`:
- JustValidate: họ tên 5–50 ký tự, SĐT theo regex (`:343-370`);
- lọc dòng đã tích và số lượng > 0 (`:379-385`), chỉ giữ `tourId`, 3 số lượng, `locationFrom` (`:387-394`);
- `POST /order/create` JSON (`:406-412`).

**C5. Tạo đơn.** `orderController.createPost` (`controllers/client/order.controller.js:10-63`):

| Dòng | Việc | Nhận xét |
|---|---|---|
| `:12` | mã đơn `"OD" + 10 chữ số ngẫu nhiên` | không kiểm trùng, không unique index |
| `:15-18` | với mỗi dòng: `Tour.findOne({ _id })` | không lọc `active`/`deleted`; tour không có thì `infoTour` là `null` → dòng 21 ném lỗi |
| `:21-23` | gắn giá hiện hành từ DB | **tốt**: không tin giá từ trình duyệt |
| `:26` | gắn `departureDate` của tour | giá và ngày được chốt vào dòng đơn |
| `:29-35` | `updateOne` đặt `stock = stock cũ - số lượng` | **đọc rồi ghi**: không nguyên tử, có thể âm (Y2) |
| `:40-45` | `subTotal`, `total` = giá × số lượng client gửi | số lượng chưa kiểm tra, có thể âm (Y3) |
| `:48`, `:52` | `paymentStatus = "unpaid"`, `status = "initial"` | chỉ 2 + 3 giá trị chuỗi |
| `:55-56` | `new Order(req.body).save()` | truyền thẳng cả body (Y3) |

**C6. Chuyển hướng theo phương thức** (`public/assets/js/script.js:421-440`): xóa các dòng đã đặt khỏi giỏ (`:421-423`), rồi `money`/`bank` → `/order/success?orderCode=…&phone=…` (`:429`), `zalopay` → `/order/payment-zalopay?orderCode=…` (`:433`), `vnpay` → `/order/payment-vnpay?orderCode=…` (`:437`). Phương thức `momo` **không có nhánh nào**: chọn MoMo thì đơn vẫn được tạo nhưng trang đứng yên.

**C7. Trang đặt thành công = tra cứu đơn thô sơ.** `orderController.success` (`controllers/client/order.controller.js:65-139`): tìm đơn theo `code` + `phone` lấy từ query (`:66-71`), đặt nhãn tiếng Việt cho phương thức, trạng thái (`:73-111`), bổ sung tên và ảnh tour (`:115-130`), render `order-success.pug`. Ý tưởng "mã đơn + SĐT" **trùng với UC06 và `/order/lookup` của thiết kế**; chỉ cần viết lại cho an toàn (Y4).

**C8. ZaloPay.**
- Tạo đơn `paymentZalopay` (`controllers/client/order.controller.js:141-180`): tìm đơn `unpaid` (`:144-148`), dựng payload (`:157-171`), ký MAC HMAC-SHA256 bằng key1 (`:173-175`), `axios.post` sang ZaloPay (`:177`), `redirect` tới `order_url` (`:178`). Không có nhánh `else`: đơn không thấy thì request treo.
- Callback `paymentZalopayResultPost` (`:182-222`): tính lại MAC bằng key2 (`:191`); khớp thì đặt `paymentStatus = "paid"` (`:204-210`); trả `{ return_code }` để ZaloPay biết (`:221`). Lỗi trong `try` → `return_code: 0` để ZaloPay gọi lại tối đa 3 lần (`:215-218`).

**C9. VNPay.**
- Tạo URL `paymentVNpay` (`:224-281`): gom tham số `vnp_*` (`:252-267`), sắp xếp (`:269` → `helpers/sort.helper.js`), ký HMAC-SHA512 (`:272-276`), `redirect` (`:279`).
- Return URL `paymentVNpayResult` (`:283-317`): bỏ `vnp_SecureHash`, sắp xếp, ký lại, so sánh (`:286-301`); mã `"00"` thì `paid` (`:302-310`) rồi chuyển về trang thành công (`:312`).
- **Chỉ có Return URL**, không có IPN (máy chủ VNPay gọi máy chủ mình). Khách trả tiền xong mà đóng trình duyệt thì đơn vẫn "chưa thanh toán".

### 2.5. Luồng D: upload ảnh lên Cloudinary

1. **Cấu hình.** `helpers/cloudinary.helper.js:4-8` đọc 3 biến `CLOUDINARY_*`; `:10-12` tạo `CloudinaryStorage`. Gắn vào `multer` làm `storage` thì multer **không ghi file xuống ổ đĩa mà đẩy thẳng lên Cloudinary** trong lúc đọc request.
2. **Mỗi file route tự tạo một `multer`:** `routes/admin/category.route.js:10`, `routes/admin/tour.route.js:9`, `profile.route.js:8`, `setting.route.js:8`, `upload.route.js:8` (5 bản giống nhau).
3. **Chọn ảnh ở trình duyệt:** `public/admin/assets/js/script.js:76-107` (FilePond một ảnh) và `:109-139` (nhiều ảnh), lưu trong `filePond` và `filePondMulti`.
4. **Gửi form tạo tour:** `public/admin/assets/js/script.js:343-453`: gom giá trị, tạo `FormData` (`:406`), `append("avatar", file)`, `append("images", file)` cho từng ảnh (`:431`), và `locations`, `schedules` dạng chuỗi JSON; `fetch` POST (`:436`).
5. **Route:** `routes/admin/tour.route.js:15-24`: `checkPermission("tour-create")` → `upload.fields([avatar×1, images×10])` → `tourValidate.createPost` → `tourController.createPost`. Khi multer chạy xong, `req.files.avatar[0].path` là **URL https** của ảnh trên Cloudinary.
6. **Controller:** `controllers/admin/tour.controller.js:176-180` lấy URL avatar, `:194-198` lấy mảng URL ảnh, `:200-201` lưu. Model chỉ lưu chuỗi URL (`models/tour.model.js:11-12`).
7. **Ảnh trong trình soạn thảo TinyMCE:** `public/admin/assets/js/tinymce-config.js:6` đặt `images_upload_url: /admin/upload/image` → `routes/admin/upload.route.js:10` (`checkPermission("upload")`, `upload.single('file')`) → `controllers/admin/upload.controller.js:1-5` trả `{ location: req.file.path }` (đúng định dạng TinyMCE cần).
8. **Điểm yếu:** Joi chạy **sau** multer nên form sai vẫn để lại ảnh mồ côi; không có đoạn nào xóa ảnh cũ trên Cloudinary; multer không đặt `limits` hay `fileFilter` (Y11).

---

## 3. Mô hình dữ liệu hiện có

### 3.1. Từng model

Tất cả dùng `timestamps: true` (tự có `createdAt`, `updatedAt`). Cột "Collection" là tên bảng trong MongoDB.

| Model và dòng | Collection | Trường chính | Ghi chú |
|---|---|---|---|
| `Tour` (`models/tour.model.js:5-45`) | `tours` | `name`, `category` (id danh mục), `position`, `status`, `avatar`, `images[]`, **`priceAdult/Children/Baby`** (giá gốc), **`priceNewAdult/Children/Baby`** (giá bán), **`stockAdult/Children/Baby`** (số chỗ còn), `locations[]` (id thành phố đi), `time` (chuỗi, ví dụ "3 ngày 2 đêm"), `vehicle`, **`departureDate`** (một ngày), `information` (HTML), `schedules[]` (`{title, description}`), `slug` (tự sinh từ `name`, unique, `:30-34`) | **Giá, số chỗ và ngày đi nằm ngay trong tour**: một tour chỉ có một lịch khởi hành. Đây là chênh lệch lớn nhất với thiết kế |
| `Category` (`models/category.model.js:5-27`) | `categories` | `name`, `parent` (id cha, `""` là gốc), `position`, `avatar`, `description`, `status`, `slug` unique | cây danh mục nhiều cấp |
| `City` (`models/city.model.js:3-7`) | `cities` | `name` | **không có màn hình quản lý**: dữ liệu phải chèn tay vào DB |
| `Order` (`models/order.model.js:3-22`) | `orders` | `code`, `fullName`, `phone`, `note`, `items[]` (mảng tự do: `tourId`, `quantityAdult/Children/Baby`, `locationFrom`, `priceNew*`, `departureDate`), `subTotal`, `total`, `paymentMethod` (`money`, `momo`, `zalopay`, `vnpay`, `bank`), `paymentStatus` (`unpaid`, `paid`), `status` (`initial`, `done`, `cancel`), `updatedBy` | không có email, địa chỉ, tiền cọc, hạn giữ chỗ, lịch sử trạng thái |
| `AccountAdmin` (`models/account-admin.model.js:3-21`) | `accounts-admin` | `fullName`, `email`, `phone`, **`role`** (chuỗi id của Role), `positionCompany`, `status` (`initial`, `active`, `inactive`), `password` (băm bcrypt), `avatar` | `status: "initial"` là tài khoản vừa tự đăng ký, chưa được kích hoạt |
| `Role` (`models/role.model.js:3-16`) | `roles` | `name`, `description`, **`permissions`** (mảng chuỗi mã quyền) | không có route xóa nhóm quyền |
| `ForgotPassword` (`models/forgot-password.model.js:3-10`) | `forgot-password` | `email`, `otp`, `expireAt` (**TTL index**, `expires: 0`) | không có trường đếm số lần thử |
| `SettingWebsiteInfo` (`models/setting-website-info.model.js:3-17`) | `setting-website-info` | `websiteName`, `phone`, `email`, `address`, `logo`, `favicon`, `youtubeVideo`, `sakuraEffect` | chỉ một bản ghi; không có thông tin ngân hàng |
| `Contact` (`models/contact.model.js:3-16`) | `contacts` | `email` | email đăng ký nhận tin |

Các trường kiểm soát lặp lại ở 6 model (`Tour`, `Category`, `AccountAdmin`, `Role` có đủ; `Order` chỉ có `updatedBy` và phần xóa mềm; `Contact` chỉ có phần xóa mềm): `createdBy`, `updatedBy`, `deleted` (mặc định `false`), `deletedBy`, `deletedAt`. Kiểu của `createdBy`, `updatedBy`, `deletedBy` là **chuỗi** chứ không phải `ObjectId`.

### 3.2. Quan hệ

Code mẫu **không dùng `ObjectId` tham chiếu (`ref`) và không dùng `populate`**. Mọi quan hệ là một chuỗi id, nối tay bằng `findOne` trong controller.

```
Category ──(parent: chuỗi id)──▶ Category               cây danh mục
Tour ──(category: chuỗi id)───▶ Category                  mỗi tour thuộc 1 danh mục
Tour ──(locations[]: id)──────▶ City                      các điểm khởi hành
Order.items[] ──(tourId)──────▶ Tour                      đơn nhúng sẵn các dòng
Order.items[] ──(locationFrom)▶ City
AccountAdmin ──(role: chuỗi id)▶ Role                     tài khoản thuộc 1 nhóm quyền
Tour, Category, Role, Order ──(createdBy/updatedBy/deletedBy)▶ AccountAdmin
ForgotPassword ──(email)──────▶ AccountAdmin              nối bằng email, không bằng id
SettingWebsiteInfo, Contact                                không quan hệ với bảng khác
```

### 3.3. Nhận xét về mô hình

- **Tour gộp ba thứ làm một:** nội dung tour, lịch khởi hành, kho chỗ. Vì vậy không thể có "một tour nhiều lịch khởi hành, số chỗ chung" (R04, R06).
- **`items`, `images`, `locations`, `schedules` khai báo là `Array`** nên Mongoose không kiểm tra gì bên trong (`models/tour.model.js:12,22,27`, `models/order.model.js:9`).
- **Trạng thái là `String` tự do**, không có `enum`, không có `required`: gõ sai `"cancle"` vẫn lưu được (`models/order.model.js:13-14`).
- **Chỉ có một index ngoài `_id`:** `slug` unique (và TTL của OTP). Mã đơn, email tài khoản không unique ở mức DB.
- **`mongoose.plugin(slug)` được gọi hai lần**, ở `models/tour.model.js:3` và `models/category.model.js:3`. Plugin toàn cục nên nên gom về một chỗ (ví dụ `config/`). Ở đây chưa chạy thử xem hai lần đăng ký có gây hiệu ứng phụ không.
- **Điểm tốt:** `slug` sinh tự động và unique (`models/tour.model.js:30-34`); OTP tự xóa nhờ TTL; dòng đơn nhúng và có sao chép giá lúc đặt, cùng ý với R09.

### 3.4. Đối chiếu với thiết kế (CLS-01, CLS-02)

| Code mẫu | Thiết kế | Chênh lệch |
|---|---|---|
| `Tour` | `Tour` + `ScheduleDay` + `Departure` + `TransportLeg` (CLS-01) | **Tách `Departure`** (giá, số chỗ `seats` và `stock`, ngày đi/về, hạn đặt, phương tiện, điểm tập trung). `Tour` chỉ còn nội dung, thêm `code` |
| `Order` | `Order` + `OrderItem` + `StatusHistory` | Thêm `email`, `address`, `paymentType`, `depositAmount`, `paidAmount`, `holdExpiresAt`, `remainingDueDate`, `remindEmailAt`, `agreedTerms`, `passengerInfoLater`; 6 trạng thái đơn (`pending_payment` … `cancelled`) và 4 trạng thái thanh toán (`unpaid`, `deposit`, `paid`, `refunded`) |
| (chưa có) | `Passenger`, `Payment`, `CancelRequest`, `Refund` | 4 collection mới |
| `AccountAdmin`, `Role` | CLS-02 | gần như khớp; `role` đổi sang `ObjectId`; `status` thành enum |
| `ForgotPassword` | CLS-02 | thêm `attempts` |
| `SettingWebsiteInfo` | CLS-02 | thêm `bankName`, `bankAccount`, `bankOwner` |
| `Category`, `City`, `Contact` | CLS-01, CLS-02 | khớp; cần seed dữ liệu `City` |
| Các trường kiểm soát lặp trong 6 model | `BaseEntity`, `AuditableEntity` | gom vào một plugin dùng chung (bản Thiết kế mục 2.6, mục 5 dòng 10) |

---

## 4. Phân quyền hiện có

### 4.1. Các thành phần

| Thành phần | Nơi nằm | Vai trò |
|---|---|---|
| Danh sách mã quyền | `config/permission.js:1-82` | 20 mã `{ label, value }`; nguồn để vẽ ô tích và lọc quyền hợp lệ |
| Nhóm quyền (`Role`) | `models/role.model.js:7` | `permissions`: mảng chuỗi mã quyền |
| Gắn tài khoản với nhóm | `models/account-admin.model.js:8` | `role`: chuỗi id của `Role` |
| Đăng nhập, nạp quyền | `middlewares/admin/auth.middleware.js:5-53` | `verifyToken` |
| Kiểm quyền cho API | `middlewares/admin/permission.middleware.js:3-15` | `checkPermission(code)`: thiếu quyền thì trả JSON 403 |
| Kiểm quyền cho trang | `middlewares/admin/permission.middleware.js:18-29` | `checkPagePermission(code)`: thiếu quyền thì hiện trang `error-403.pug` |
| Ẩn menu, nút | `views/admin/partials/sider.pug:4-36`, các view có `canEdit`, `canDelete` (ví dụ `views/admin/pages/tour-list.pug:6-7`, `order-edit.pug:4`) | chỉ để giao diện gọn; **không phải bảo vệ thật** |
| Quản lý nhóm quyền | `controllers/admin/setting.controller.js:227-299` | tạo, sửa nhóm; `getRoleData` (`:14-22`) chỉ giữ mã có trong `config/permission.js` |
| Cấp quyền hàng loạt | `scripts/grant-permissions.js:1-55` | chạy tay một lần, `$addToSet` thêm 13 mã vào một nhóm |

### 4.2. Chạy thế nào

1. Đăng nhập thành công thì server đặt cookie `token` (JWT chứa `id` và `email`, **không chứa quyền**) (`account.controller.js:52-67`).
2. Mọi module quản trị (trừ `/account`) được gắn `verifyToken` ngay tại `routes/admin/index.route.js:16-24`.
3. `verifyToken` **mỗi request** nạp lại tài khoản (phải `active`) và nhóm quyền từ DB (`auth.middleware.js:17-31`), rồi gắn `req.account`, `req.role` và `res.locals.account.permissions` (`:39-46`). Nhờ vậy khóa tài khoản hay đổi quyền có hiệu lực ngay, không phải chờ JWT hết hạn. Đổi lại: 2 truy vấn DB cho mỗi request admin.
4. Ở route, `checkPagePermission("tour-view")` (trang) hoặc `checkPermission("tour-create")` (API) so `req.role.permissions.includes(code)`. Chỉ nhận **một mã**.
5. Trên route có upload, `checkPermission` đặt **trước** multer (`routes/admin/tour.route.js:15-18`), nếu không ảnh đã lên Cloudinary rồi mới bị từ chối (ghi chú ở `permission.middleware.js:1-2`).
6. Ở nhiều controller còn **kiểm lại lần hai** bằng `req.role.permissions.includes(...)`: `controllers/admin/tour.controller.js:166,275,335,366,400,412,440`, `controllers/admin/category.controller.js:124,179,223,260,275`.

### 4.3. Mã quyền hiện có và mã trong thiết kế (bản Thiết kế mục 4.3)

Code có 20 mã, thiết kế có 24 mã.

| Nhóm | Code mẫu | Thiết kế | Việc cần làm |
|---|---|---|---|
| Tổng quan | `dashboard-view` | `dashboard-view` | giữ |
| Danh mục | `category-view`, `-create`, `-edit`, `-delete` | như cũ | giữ |
| Tour | `tour-view`, `-create`, `-edit`, `-delete`, `-trash` | như cũ | giữ |
| Lịch khởi hành | – | `departure-view`, `departure-edit` | **mới** |
| Đơn hàng | `order-view`, `order-edit` | `order-view`, `order-create`, `order-confirm`, `order-cancel` | giữ `order-view`; **bỏ `order-edit`**; thêm 3 mã mới |
| Tiền | – | `payment-record`, `refund-process` | **mới** |
| Tài khoản | `account-admin-manage` | `account-manage` | **đổi tên** |
| Nhóm quyền | `role-manage` | `role-manage` | giữ |
| Cài đặt | `setting-view`, `setting-edit` | như cũ | giữ (code đã có `setting-edit`) |
| Đăng ký nhận tin | `contact-view` | `contact-view`, `contact-delete` | thêm `contact-delete` |
| Người dùng | `user-view` | – | **bỏ** cùng trang người dùng (R02: khách không có tài khoản) |
| Upload ảnh | `upload` | – (chỉ cần "Nhân viên") | **bỏ mã**, chỉ cần đăng nhập |
| Hồ sơ cá nhân | `profile-edit` | – (chỉ cần "Nhân viên") | **bỏ mã**, chỉ cần đăng nhập |

Tính lại: 15 mã giữ nguyên + 1 đổi tên + 4 bỏ = 20 mã cũ; 15 + 1 + 8 mã mới = 24 mã thiết kế.

Năm vai trò trong thiết kế và mã thường gán (bản Thiết kế mục 4.3): **Điều hành** (`category-*`, `tour-*`, `departure-*`), **Bán hàng** (`order-view`, `order-create`, `order-confirm`, `order-cancel`, `departure-view`), **Kế toán** (`dashboard-view`, `order-view`, `payment-record`, `refund-process`), **Quản trị** (`account-manage`, `role-manage`, `setting-*`, `contact-*`), **Giám đốc** (chỉ `dashboard-view` và `order-view`).

### 4.4. Còn thiếu gì so với RBAC trong thiết kế

1. **Chưa phủ hết route.** 6 route chỉ kiểm quyền trong controller, không có middleware ở route: `routes/admin/category.route.js:22` (xóa), `:24` (đổi nhiều); `routes/admin/tour.route.js:41` (xóa), `:43` (khôi phục), `:45` (xóa vĩnh viễn), `:47` (đổi nhiều). Hiện còn an toàn vì controller có kiểm, nhưng dễ quên khi thêm route mới. Thiết kế mong "mỗi route admin đi qua `requirePermission`".
2. **Chỉ nhận một mã.** Thiết kế cần "một trong hai": trang "Cần thu phần còn lại" cần `order-confirm` **hoặc** `payment-record` (bản Thiết kế mục 4.3, đoạn cuối). Cần `requireAnyPermission(...codes)`.
3. **Hai hàm gần giống nhau** (`checkPermission` trả JSON, `checkPagePermission` trả trang). Nên gộp thành một `requirePermission` tự chọn kiểu trả lời theo `req.accepts("html")` hoặc theo tiền tố đường dẫn.
4. **Chưa có seed.** Không có script tạo nhóm quyền mẫu và **tài khoản quản trị đầu tiên**. `register` chỉ tạo tài khoản `initial` không có nhóm quyền (`account.controller.js:100-105`), nên admin đầu tiên chắc chắn phải chèn tay vào DB. Thiết kế cần seed 5 vai trò (Điều hành, Bán hàng, Kế toán, Quản trị, Giám đốc) và bỏ `scripts/grant-permissions.js`.
5. **Gán quyền chưa có chốt chặn.** Người có `account-manage` sửa được `role` của **bất kỳ ai, kể cả chính mình** (`setting.controller.js:11`, `:200`). Cần chặn tự đổi nhóm của mình và chặn khóa hoặc hạ quyền quản trị cuối cùng.
6. **`role` là chuỗi id, không phải `ObjectId` có `ref`** (`models/account-admin.model.js:8`). Thiết kế đề nghị `ObjectId`.
7. **Mã quyền không đủ cho nghiệp vụ mới:** `departure-*`, `order-confirm`, `order-cancel`, `payment-record`, `refund-process`, `contact-delete` chưa có.
8. **Hành khách chứa CCCD, hộ chiếu** (bản Thiết kế mục 2.2): thiết kế muốn phân quyền xem riêng; code mẫu chưa có khái niệm này.
9. **OTP và quyền:** `POST /account/reset-password` đòi thêm quyền `profile-edit` (`account.route.js:28`), trong khi thiết kế ghi "Nhân viên (phiên sau OTP)", tức chỉ cần đăng nhập.
10. **Không có xóa nhóm quyền, xóa tài khoản** và không có route khóa tài khoản riêng (chỉ sửa `status` trong form).

### 4.5. Điểm đã làm tốt (nên giữ)

- Quyền **nằm ở DB và tra lại mỗi request**, không nhét vào JWT.
- Tài khoản không `active` bị đá ra ngay (`auth.middleware.js:17-27`).
- `getRoleData` **lọc mã quyền theo danh sách cấu hình** (`setting.controller.js:13-22`): không nhận mã tự bịa.
- `checkPermission` đứng trước `multer` để không upload rác.
- Trang 403 riêng (`views/admin/pages/error-403.pug`) và giao diện chuyển sang chỉ đọc khi không có quyền sửa (commit `68e5e2d`).
- Hồ sơ cá nhân dùng `pick` nên **không tự nâng quyền được** (`profile.controller.js:30`).

---

## 5. Đánh giá có dẫn chứng

Mức độ: **Cao** = sai nghiệp vụ, mất dữ liệu, lộ dữ liệu hoặc sập server; **Trung bình** = gây lỗi hoặc khó bảo trì khi dự án lớn lên; **Thấp** = nên sửa, ít rủi ro. Mã `Đ1…` là điểm tốt, `Y1…` là điểm yếu (để phần 6 và 7 trỏ lại).

### 5.1. Điểm tốt

| Mã | Điểm tốt | Dẫn chứng |
|---|---|---|
| Đ1 | **Cấu trúc thư mục rõ**, tách admin và client, mỗi chức năng đi cùng một đường ống `route → controller → model → view`, đặt tên nhất quán | mục 1.2 |
| Đ2 | **Đăng nhập đúng hướng:** `bcrypt` băm mật khẩu; JWT trong cookie `httpOnly` + `sameSite: "strict"`; hạn 1 ngày hoặc 30 ngày | `controllers/admin/account.controller.js:33,52-67` |
| Đ3 | **Quyền tra lại ở DB mỗi request** (không nhét quyền vào JWT); tài khoản bị khóa bị chặn ngay | `middlewares/admin/auth.middleware.js:17-46` |
| Đ4 | **`checkPermission` đặt trước `multer`** để không upload rác lên Cloudinary | `middlewares/admin/permission.middleware.js:1-2`, `routes/admin/tour.route.js:15-18` |
| Đ5 | **Chống mass assignment (gán thừa trường) bằng whitelist** `pick(...)`; mã quyền lọc theo danh sách cấu hình | `helpers/object.helper.js:3-13`, `controllers/admin/order.controller.js:123`, `profile.controller.js:30`, `setting.controller.js:11,13-22` |
| Đ6 | **Chặn NoSQL injection ở bước OTP** bằng kiểm `typeof` và có comment giải thích lý do | `controllers/admin/account.controller.js:195-203` |
| Đ7 | **Giá lấy từ DB, không tin giá từ trình duyệt** | `controllers/client/order.controller.js:21-23`, `cart.controller.js:48-50` (đúng tinh thần R09) |
| Đ8 | **Kiểm tra chữ ký cổng thanh toán:** ZaloPay MAC bằng key2, VNPay HMAC-SHA512 | `controllers/client/order.controller.js:191-197`, `:298-301` |
| Đ9 | **OTP tự xóa nhờ TTL index** và chặn gửi OTP dồn dập khi mã cũ còn hiệu lực | `models/forgot-password.model.js:6-9`, `account.controller.js:151-161` |
| Đ10 | **Xóa mềm + thùng rác + khôi phục** cho tour, lưu người xóa, giờ xóa: đúng tinh thần R20 | `controllers/admin/tour.controller.js:333-391`, `models/tour.model.js:35-40` |
| Đ11 | **Một kiểu phản hồi JSON `{ code, message }`** và Joi viết thành middleware gọn: thiết kế dùng lại đúng kiểu này | `validates/admin/*.js`, bản Thiết kế mục 4 |
| Đ12 | **Helper nhỏ, dùng lại được:** cây danh mục, storage Cloudinary, gửi mail, sinh số ngẫu nhiên, sort tham số VNPay | `helpers/*.js` |
| Đ13 | **Bí mật nằm ngoài code:** đọc từ `.env`, `.env.example` liệt kê tên biến, `.gitignore` loại `.env` | `.gitignore:1-5`, mục 1.4 |
| Đ14 | **Lịch sử git có nhiều commit nhỏ, tên rõ** (cả bài giảng lẫn các bản vá): bằng chứng quy trình tốt cho thầy chấm quy trình | `git log` |

### 5.2. Điểm yếu

#### Mức Cao

**Y1. Không có xử lý lỗi toàn cục: một request lỗi làm sập cả server.**
- *Chuyện gì xảy ra.* Express 4 **không bắt lỗi** của hàm `async`. Từ Node 15 trở đi, lỗi `async` không ai bắt (unhandled rejection) làm tiến trình **thoát**. Đã chạy thử trong thư mục tạm với Express 4 + Node 22.13: một route `async` ném lỗi thì tiến trình thoát mã 1.
- *Dẫn chứng.* `index.js:46-48` chỉ gắn route, không có middleware lỗi (4 tham số). 11 trong 17 file controller không có `try/catch` nào. Những request **công khai** làm sập được server: `GET /category/abc` (`controllers/client/category.controller.js:73`, `category` là `null`); `GET /search?locationTo=(` (`search.controller.js:22`, `new RegExp("(")` ném lỗi; đã chạy thử `slugify`); `GET /search?price[]=1` (`:59`); `POST /cart/detail` với `tourId` sai dạng hoặc thành phố không tồn tại (`cart.controller.js:15-19`, `:30`); `POST /order/create` với tour không tồn tại (`controllers/client/order.controller.js:21`); VNPay trả về đơn không tồn tại (`:312`). Phía admin: `controllers/admin/tour.controller.js:113,120` (người tạo đã bị xóa), `:190` (`JSON.parse` sai), `account.controller.js:222-228` (tài khoản `null`), `profile.controller.js:16`.
- *Hậu quả.* Một người lạ gửi một request là server chết; Render hoặc Docker khởi động lại nhưng mọi request đang chạy bị mất.
- *Cách làm ở project mới.* (1) bọc handler bằng `asyncHandler` (hoặc gói `express-async-errors`); (2) middleware lỗi 4 tham số đặt cuối `index.js`, trả trang lỗi hoặc JSON `{ code: "error" }`; (3) middleware 404 cho phân hệ khách; (4) `process.on("unhandledRejection")` ghi log. Khớp bản Thiết kế mục 5 dòng 7.

**Y2. Đặt tour không chống tranh chấp chỗ; tồn kho có thể âm; không trả chỗ.**
- *Dẫn chứng.* `controllers/client/order.controller.js:15-36`. Mỗi dòng đơn **đọc** tour (`:16-18`) rồi **ghi** `stock = stock đọc được − số lượng` (`:29-35`). Hai bước tách rời.
- *Ví dụ.* Còn 5 chỗ. Khách A đặt 3, khách B đặt 4 cùng lúc. Cả hai cùng đọc 5. A ghi 2, B ghi 1. Cuối cùng còn 1 chỗ dù đã bán 7. Đây là **lost update** (mất cập nhật). Không có đoạn nào kiểm `stock >= số lượng`, nên số chỗ cũng có thể xuống âm.
- *Thêm.* Trừ chỗ **trước** khi lưu đơn (`:29-35` rồi `:55-56`): nếu lưu lỗi thì chỗ đã mất mà không có đơn. Không có đoạn nào trả chỗ: admin chuyển đơn sang `cancel` chỉ đổi chuỗi trạng thái (`controllers/admin/order.controller.js:118-138`); không có job hết hạn giữ chỗ.
- *Cách làm ở project mới.* `Departure.findOneAndUpdate({ _id, stock: { $gte: qty } }, { $inc: { stock: -qty } })` (một thao tác nguyên tử), đơn nhiều dòng chạy trong **transaction** (R13, R14, bản Thiết kế mục 2.5, SEQ-01, SEQ-02). Cần MongoDB replica set (Atlas có sẵn). Trả chỗ khi hết hạn bằng `ExpireHoldJob` (UC09).

**Y3. Đặt tour không kiểm tra dữ liệu; số lượng âm làm giảm tiền.**
- *Dẫn chứng.* `routes/client/order.route.js:4` không có middleware Joi. `createPost` dùng `req.body.items` thẳng (`controllers/client/order.controller.js:15`) và tính `subTotal` từ số lượng do trình duyệt gửi (`:40-42`).
- *Ví dụ.* Gửi thẳng API với `quantityAdult: 1, quantityChildren: -3` thì tổng tiền giảm, tồn kho trẻ em **tăng**. Số lượng là chuỗi `"abc"` thì phép tính ra `NaN`, Mongoose báo lỗi ép kiểu (ở `:29` hoặc `:56`), có thể **sau khi** các dòng trước đã trừ chỗ.
- *Thêm.* Họ tên và SĐT chỉ được JustValidate kiểm ở trình duyệt (`public/assets/js/script.js:343-370`), gọi API trực tiếp là bỏ qua. Tour đã tắt hoặc đã xóa vẫn đặt được vì `findOne` không lọc `status`, `deleted` (`:16-18`). `new Order(req.body)` (`:55`) lưu cả các trường lạ; `pick` có sẵn nhưng không dùng ở đây.
- *Cách làm ở project mới.* Joi hoặc `BookingService.validate` (CLS-04) kiểm: số khách mỗi dòng ≥ 1 người lớn, tổng ≤ 10 (R11), số lượng là số nguyên ≥ 0, email bắt buộc và đồng ý điều khoản (R12). Chỉ `pick` các trường cho phép.

**Y4. NoSQL injection qua query string ở trang đặt thành công và hai trang thanh toán.** *(suy ra từ code, chưa chạy thử với DB thật)*
- *Dẫn chứng.* `controllers/client/order.controller.js:66-71`: `const { orderCode, phone } = req.query` rồi `Order.findOne({ code: orderCode, phone })`. Express đọc `?orderCode[$ne]=x&phone[$ne]=y` thành object `{ $ne: "x" }`; Mongoose 8 mặc định không lọc toán tử, nên truy vấn khớp **đơn đầu tiên bất kỳ**. Trang trả về họ tên, SĐT, tour và số tiền của khách khác. Tương tự ở `paymentZalopay` (`:142-148`) và `paymentVNpay` (`:225-231`).
- *Ghi chú.* Commit `9fdb932` chỉ vá chỗ OTP (`account.controller.js:197-203`), chưa vá ba chỗ này.
- *Cách làm ở project mới.* Ép kiểu chuỗi (`typeof x === "string"` hoặc Joi cho query); bật `mongoose.set("sanitizeFilter", true)`; ưu tiên chuyển tra cứu sang POST (xem Y20). Trang `/order/lookup` của thiết kế (UC06) dùng chính cặp mã đơn + SĐT nên **phải làm đúng chỗ này**.

**Y5. Thanh toán: thiếu IPN, thiếu kiểm tra số tiền và trạng thái, không lưu giao dịch, nhánh lỗi làm request treo.**
- *Không có IPN.* `routes/client/order.route.js:12-14` chỉ có Return URL của VNPay. Khách trả xong mà đóng trình duyệt thì VNPay không báo được cho server; đơn mãi là `unpaid`.
- *Không đối chiếu.* Không so `vnp_Amount` (hoặc `amount` ZaloPay) với `order.total`; không kiểm đơn còn `unpaid` (`:204-210`, `:305-310`): đơn đã hủy cũng bị đánh dấu `paid`. Rủi ro thực tế thấp vì chữ ký ràng buộc mã giao dịch, nhưng đây là bước cổng thanh toán yêu cầu.
- *Không lưu giao dịch.* Không có model `Payment`; chỉ một trường `paymentStatus`. Không đối soát được, không có chỗ gắn hoàn tiền.
- *Nhánh lỗi sai.* `paymentVNpayResult`: chữ ký đúng nhưng mã khác `"00"` thì **không trả lời gì** (`:302` không có `else`), request treo. Chữ ký sai thì `res.render('success', ...)` (`:315`) nhưng **không có view `success`**. `order` không tìm thấy thì `order.phone` ném lỗi (`:312`). `paymentZalopay` và `paymentVNpay` không có nhánh `else` khi không thấy đơn (`:150-180`, `:233-281`).
- *Lỗi nhỏ.* `JSON.parse(dataStr, key2)` (`:202`): tham số thứ hai phải là hàm, truyền chuỗi là vô nghĩa. `app_trans_id` ZaloPay dùng `Math.random()` (`:155`), có thể trùng trong ngày. `new Buffer` bị khai tử (`:275`, `:299`). `ipAddr` lấy từ header do người gửi tự điền (`:237`). `require('qs')` trong hàm (`:271`, `:295`) và `qs` không khai báo trong `package.json`.
- *Cách làm ở project mới.* `PaymentService.handleResult` + interface `PaymentGateway` với `VNPayGateway`, `ZaloPayGateway` (CLS-04); collection `Payment` với `transactionCode` unique (bản Thiết kế mục 2.2); endpoint `/order/payment-vnpay-ipn` (bản Thiết kế mục 4.1); cập nhật có điều kiện `{ code, paymentStatus: "unpaid" }`; hỗ trợ cọc, phần còn lại, thanh toán trễ (R15, R16, SEQ-03). **Chép phần tạo URL và ký chữ ký** (đã đúng) vào hai lớp Gateway.

**Y6. Quên mật khẩu bằng OTP yếu: dò được mã, mã đúng là được đăng nhập luôn.**
- *Dẫn chứng.* OTP 6 chữ số (1.000.000 khả năng), sinh bằng `Math.random()` (`helpers/generate.helper.js:5`, không an toàn mật mã). `otpPasswordPost` không giới hạn số lần thử, không có trường đếm (`models/forgot-password.model.js:3-10`), không xóa mã sau khi dùng (`account.controller.js:205-240`), và **cấp luôn JWT đăng nhập** (`:223-238`). MongoDB xóa bản ghi TTL bằng tiến trình nền khoảng 60 giây một lần, nên mã còn sống thêm tới ~1 phút sau hạn.
- *Kịch bản.* Kẻ biết email quản trị gọi `forgot-password` rồi bắn hàng nghìn request `otp-password` trong 5 phút. Mỗi đợt 5 phút có xác suất trúng đáng kể; trúng là **chiếm được tài khoản quản trị**.
- *Cách làm ở project mới.* `crypto.randomInt` sinh mã; trường `attempts` (CLS-02 đã có), khóa sau 5 lần sai; xóa bản ghi sau khi xác thực; chỉ cấp "phiên đặt lại mật khẩu" ngắn hạn thay vì JWT thường; giới hạn tần suất theo IP và email.

#### Mức Trung bình

**Y7. Phân quyền còn khe hở.** 6 route không có middleware quyền, chỉ kiểm trong controller (`routes/admin/category.route.js:22,24`, `routes/admin/tour.route.js:41,43,45,47`); quyền lặp ở route và controller; người có `account-admin-manage` gán được nhóm cho chính mình (`setting.controller.js:11,200`); `reset-password` đòi thêm quyền `profile-edit` (`account.route.js:28`); xóa vĩnh viễn tour **không kiểm tour đã có đơn** (`controllers/admin/tour.controller.js:443-445`, trái R08). Chi tiết ở mục 4.4.

**Y8. Thiếu kiểm tra dữ liệu ở nhiều chỗ.**
- Đăng ký nhận tin của khách: `new Contact(req.body)` (`controllers/client/contact.controller.js:19`), không kiểm email, nhận cả trường lạ như `deleted`.
- Tạo tài khoản admin, tạo và sửa nhóm quyền: không Joi, không `try/catch` (`setting.controller.js:142-172`, `:245-258`). Thiếu `password` thì `bcrypt.hash(undefined)` ném lỗi, sập server (Y1).
- Độ mạnh mật khẩu chỉ kiểm ở đăng ký (`validates/admin/account.validate.js:21-46`). Đổi mật khẩu và đặt lại mật khẩu không kiểm gì, đổi mật khẩu cũng **không hỏi mật khẩu cũ** (`profile.controller.js:60-87`, `account.controller.js:252-269`).
- `validates/admin/tour.validate.js:14-22`: mọi trường giá và số chỗ là `Joi.string()`, nên `"abc"` qua được, `parseInt` ra `NaN` (`controllers/admin/tour.controller.js:181-189`).
- Thông tin website nhận cả `req.body` (`setting.controller.js:59,64`).
- `parent` của danh mục không kiểm (`validates/admin/category.validate.js:10`). Đặt cha là chính nó (hoặc vòng A↔B) làm hàm đệ quy `getCategoryChilden` **lặp vô hạn** ở `/category/:slug` (`controllers/client/category.controller.js:59-71`).

**Y9. Mô hình dữ liệu lỏng.** `Array` không schema, trạng thái `String` không `enum`, không `required`, audit là chuỗi, chỉ một index `slug` (xem 3.3). Hậu quả: dữ liệu rác lọt vào, truy vấn chậm khi lớn, không có ràng buộc unique cho mã đơn.

**Y10. Thiếu lớp Service, controller phình to.** Nghiệp vụ nằm ngay trong controller: `controllers/client/order.controller.js:10-63` vừa tính tiền, vừa trừ kho, vừa lưu; `dashboard.controller.js:39-80` tự cộng doanh thu bằng vòng lặp. Nhãn tiếng Việt của trạng thái viết **hai lần** (`controllers/client/order.controller.js:73-111`, `controllers/admin/order.controller.js:30-70`). Hậu quả: không dùng lại được (job nền cần cùng logic hủy đơn), khó viết unit test. Thiết kế: Controller gọi Service, Service gọi Model (CLS-04, CLS-05).

**Y11. Upload ảnh thiếu giới hạn, để lại ảnh mồ côi.** `multer({ storage })` không có `limits` hay `fileFilter` (`helpers/cloudinary.helper.js:10-12`, các file route): mọi loại, kích thước file đều lên Cloudinary. Joi chạy **sau** multer (`routes/admin/tour.route.js:15-24`), nên form sai vẫn tạo ảnh rác. Không có chỗ nào gọi `cloudinary.uploader.destroy`, nên ảnh cũ không bao giờ bị xóa. `multer` ở dòng 1.x (`package.json:27`): chạy `yarn audit` để kiểm lỗ hổng đã công bố (phiên A chưa chạy nên chưa xác nhận).

**Y12. Hiệu năng.** Truy vấn N+1 (hỏi DB trong vòng lặp): `controllers/admin/tour.controller.js:108-125`, `controllers/admin/category.controller.js:77-94`, `controllers/admin/order.controller.js:18-28`. Danh sách đơn admin **không phân trang** (`controllers/admin/order.controller.js:12-16`). Dashboard nạp **mọi đơn** vào bộ nhớ rồi cộng bằng JS (`dashboard.controller.js:21-26`, `:39-80`) thay vì `aggregate`; và doanh thu cộng cả đơn chưa trả, đơn đã hủy (`:26`, `:66`), **trái R20** ("doanh thu chỉ tính tiền đã thu"). Hai middleware khách chạy DB mỗi request (xem 2.3).

**Y13. Không có test, lint, CI.** `package.json:9-12` chỉ có `start` và `dev`; không có thư mục test, không ESLint. Vì thế các lỗi Y1–Y5 không ai phát hiện sớm. Bản Thiết kế mục 3.3 có CI nhưng code chưa có gì. Trong thư mục đồ án có `huong_dan_unit_test.pdf` và `huong_dan_kiem_thu_api.pdf` (phiên A chưa đọc được nội dung các file PDF này).

**Y14. Đăng nhập và cookie.** Thông báo khác nhau cho "Email không tồn tại" và "Mật khẩu không đúng" (`account.controller.js:24-40`): cho phép dò email có trong hệ thống. Không giới hạn số lần thử mật khẩu. Cookie thiếu `secure: true` khi chạy HTTPS (`:63-67`, `:234-238`). Không có `helmet`. Đăng xuất chỉ xóa cookie (`:271-277`); JWT đã bị lấy vẫn dùng được đến hết hạn (tối đa 30 ngày) vì `verifyToken` chỉ kiểm tài khoản còn `active`.

**Y15. Trùng lặp mã.** `controllers/admin/tour.controller.js:165-213` và `:273-331` lặp 15 dòng `parseInt` giống hệt; admin `public/admin/assets/js/script.js:343-453` (tạo tour) và `:455-570` (sửa tour) gần như một bản; `category` tạo/sửa tương tự; 5 bản `multer({ storage })` (xem 2.5); hai hàm `checkPermission`/`checkPagePermission`; `list` của tour và danh mục dựng bộ lọc giống nhau; client JS gói 827 dòng trong một file (`public/assets/js/script.js`).

#### Mức Thấp

**Y16. Helper gửi mail.** `helpers/mail.helper.js:3-31`: tạo `transporter` mới mỗi lần gửi (`:5-13`), dùng callback không trả `Promise` (`:24-30`), lỗi chỉ `console.log`. `account.controller.js:178` không chờ kết quả, nên người dùng thấy "Đã gửi mã OTP" kể cả khi gửi lỗi. Thiết kế có `EmailService.send(to, subject, html)` (CLS-04, CLS-05).

**Y17. Kết nối DB và session.** Kết nối DB lỗi chỉ in log rồi **app vẫn chạy** (`config/database.js:7-9`). `express-session` dùng `MemoryStore` mặc định (`index.js:38-43`): thông báo flash mất khi restart và không dùng được khi chạy nhiều container.

**Y18. Dữ liệu cứng và lỗi nhỏ.** `home.controller.js:5-9` (id tour banner), `:30`, `:34` (tên danh mục); `home.controller.js:20` viết sai `positon`; `views/client/pages/tour-detail.pug:66,71` ("500 lượt đánh giá", mã tour `28T00001`); số tài khoản ngân hàng viết cứng ở `views/client/pages/cart.pug:107-109` (thiết kế: lấy từ `SettingWebsiteInfo`); ô mã giảm giá chỉ `console.log` (`public/assets/js/script.js:335`).

**Y19. Giao diện và JS trình duyệt.** HTML do người dùng nhập in không escape (`!{...}` ở `tour-detail.pug:38,47`, `views/client/pages/tour-list.pug:81`) và JS dựng HTML bằng template string rồi gán `innerHTML` (`public/assets/js/script.js:651-745`): nếu một tài khoản admin bị chiếm thì thành lỗ XSS (chèn mã script vào trang khách). CDN không ghim phiên bản (`sortablejs@latest`, `chart.js`, `views/admin/layouts/default.pug:36,40`). **Khóa API của TinyMCE (tiny.cloud) viết cứng trong view** (`views/admin/layouts/default.pug:11`): nên chuyển ra biến môi trường hoặc tự host như bản FE-preview. Regex SĐT không neo đầu cuối, `abc0912345678` vẫn qua (`public/assets/js/script.js:368`).

**Y20. Mã đơn và dữ liệu cá nhân trong URL.** Mã đơn `"OD" + 10 số ngẫu nhiên` (`controllers/client/order.controller.js:12`) không đảm bảo duy nhất. SĐT nằm trong URL `/order/success?orderCode=…&phone=…` (`public/assets/js/script.js:429`, `controllers/client/order.controller.js:164,312`), dễ lọt vào log và lịch sử trình duyệt. Mã đơn trong FE-preview có dạng `OD2611250012` (ngày + số thứ tự).

**Y21. Đoạn mã riêng cho nền tảng và biến toàn cục.** Keep-alive cho Render (`index.js:54-64`) là mẹo của gói miễn phí; thiết kế dùng Docker. `global.pathAdmin` và `app.locals.pathAdmin` (`index.js:26,29`) là biến toàn cục ngầm.

**Y22. Lỗi vặt ở giỏ hàng và thanh toán MoMo.** `cart.controller.js:52-54` gọi `splice` trong vòng `for…of`, làm bỏ sót dòng kế tiếp. Chọn MoMo thì `switch` không có nhánh (`public/assets/js/script.js:427-440`), trang đứng yên dù đơn đã tạo. Thiết kế bỏ MoMo (bản FE-preview mục 3 trong "Quyết định đã duyệt").

### 5.3. Tổng kết đánh giá

| Tiêu chí | Đánh giá | Ghi chú |
|---|---|---|
| Cấu trúc, đặt tên | **Khá** | dễ đọc, dễ tìm |
| Xác thực, phân quyền | **Khá** (sau các bản vá 11/2026) | còn Y6, Y7, Y14 |
| Bảo mật nhập liệu | **Yếu** | Y3, Y4, Y8 |
| Xử lý lỗi | **Rất yếu** | Y1 |
| Nghiệp vụ tiền, tồn kho | **Chưa đạt** | Y2, Y5 |
| Dữ liệu (schema) | **Yếu** | Y9 |
| Bảo trì, tái sử dụng | **Trung bình** | Y10, Y15 |
| Test, tự động hóa | **Không có** | Y13 |

Kết luận: tốt cho mục đích học MVC và làm nền cho đăng nhập, phân quyền, danh mục, upload. **Chưa đủ tin cậy** cho phần đặt chỗ và tiền, đúng là phần đồ án muốn làm khác đi (bản Thiết kế mục 5: "phần đặt tour và đơn hàng phải làm lại theo thiết kế").

### 5.4. Đề nghị chỉnh bản Thiết kế (phát hiện phụ, chưa sửa gì)

Khi đối chiếu, phiên A thấy vài chỗ trong bản Thiết kế cũ so với code hiện tại:

1. **Mục 5, dòng 6 (Phân quyền)** viết "nhiều route cài đặt, nhóm quyền, đơn hàng chưa kiểm tra quyền; trang hồ sơ cho sửa cả nhóm quyền". Code hiện tại đã có `checkPermission`/`checkPagePermission` (commit `ba5e1df`, `4131c05` ngày 07/11/2026) và hồ sơ đã dùng `pick` (`27d83f1`). Còn lại: 6 route chỉ kiểm trong controller, thiếu 8 mã quyền mới. Nên viết lại cho khớp.
2. **Mục 4.3, dòng `setting-view, setting-edit`** ghi "Sửa (thêm setting-edit)". Code hiện tại **đã có** `setting-edit` (`config/permission.js:62-65`) nên ghi "Có sẵn".
3. **Mục 4.2, `/account/reset-password`** ghi "Có sẵn" nhưng code đòi thêm quyền `profile-edit` (`routes/admin/account.route.js:28`): nên ghi "Sửa".
4. **Mục 4.3** chưa nói đến hai mã `upload` và `profile-edit` có trong code; nên ghi "bỏ" giống `user-view`.
5. **Mục 4.1, `/order/success`** ghi "Có sẵn", nhưng cần sửa lỗi NoSQL injection (Y4): nên ghi "Sửa".

---

## 6. Bảng giữ / sửa / bỏ

Quy ước cột **Quyết định**:
- **Chép nguyên:** chép sang project mới, sửa tối đa vài dòng.
- **Chép + sửa:** giữ khung và cách làm, sửa một số chỗ đã nêu ở mục 5.
- **Viết lại:** chỉ đọc để hiểu, viết mới theo thiết kế.
- **Bỏ:** không đem sang.
- **Mới:** chưa có trong code mẫu.

Cột **Lớp thiết kế** trỏ tới sơ đồ lớp `UML/class/` (CLS-01 và CLS-02 là thực thể, CLS-03 là Boundary + Controller, CLS-04 và CLS-05 là Controller–Service, CLS-06 là Enum). Phiên C đang dựng khung rỗng + Docker + CI/CD: bảng này chỉ nói về **nội dung code** đem sang.

### 6.1. Gốc, cấu hình, thư viện

| File hoặc nhóm | Quyết định | Lý do và việc cần làm | Lớp thiết kế |
|---|---|---|---|
| `index.js` | **Chép + sửa** | Giữ thứ tự khởi động (mục 1.3). Thêm: middleware 404 và middleware lỗi (Y1), khởi chạy job nền, thoát tiến trình nếu không nối được DB. **Bỏ** keep-alive Render (`:54-64`) và `global.pathAdmin` (`:29`). Cân nhắc thêm `helmet`, `trust proxy` khi chạy sau Render hoặc Docker | – (kiến trúc ARC-01) |
| `package.json`, `yarn.lock` | **Chép + sửa** | Đưa `nodemon` sang `devDependencies`; thêm `node-cron`, thư viện test (Jest, Supertest, MongoDB memory server), `express-async-errors` hoặc tự viết `asyncHandler`; thêm script `test`, `lint`; xem `yarn audit` cho `multer` | – |
| `.env.example` | **Chép + sửa** | Giữ nguyên các tên biến (mục 1.4); thêm `PORT`, `NODE_ENV`, múi giờ `TZ`, hạn giữ chỗ nếu muốn cấu hình được | – |
| `.gitignore` | **Chép nguyên** | đã loại `node_modules/`, `.env` | – |
| `README.md` | **Viết lại** | file gốc chỉ có một dòng | – |
| `.claude/` | **Bỏ** | cấu hình công cụ, đã nằm trong `.gitignore` | – |
| `config/database.js` | **Chép nguyên** (+1 dòng) | Chỉ thêm `process.exit(1)` khi lỗi (Y17). Transaction cần replica set (bản Thiết kế mục 5, giả định đầu tiên) | – |
| `config/variable.js` | **Chép nguyên** | `pathAdmin = "admin"` | – |
| `config/permission.js` | **Viết lại nội dung** | Giữ khuôn `{ label, value }`; thay bằng 24 mã ở mục 4.3 | CLS-02 `Role.permissions` |

### 6.2. Helper

| File | Quyết định | Lý do và việc cần làm | Lớp thiết kế |
|---|---|---|---|
| `helpers/cloudinary.helper.js` | **Chép + sửa** | Giữ cấu hình và `CloudinaryStorage`. Thêm `limits` (dung lượng), `fileFilter` (chỉ ảnh); tạo **một** instance `upload` dùng chung thay cho 5 bản (Y11). Bọc thành `UploadService.upload` | CLS-05 `UploadService` |
| `helpers/mail.helper.js` | **Chép + sửa** | Giữ cấu hình Gmail SMTP. Tạo `transporter` một lần, trả `Promise`, bắt lỗi (Y16). Đặt tên `EmailService`, tách template email (xác nhận, OTP, nhắc lịch, nhắc trả phần còn lại) | CLS-04, CLS-05 `EmailService` |
| `helpers/generate.helper.js` | **Chép + sửa** | Đổi `Math.random` sang `crypto.randomInt` (Y6); thêm hàm sinh mã đơn dạng `OD` + yymmdd + số thứ tự (như FE-preview), mã lịch `mã tour + ngày đi` | CLS-01 `Order.code`, `Departure.code` |
| `helpers/object.helper.js` (`pick`) | **Chép nguyên** | Dùng cho mọi chỗ nhận dữ liệu (Đ5), kể cả `/order/create` | – |
| `helpers/category.helper.js` | **Chép nguyên** | `buildCategoryTree` đúng và dùng lại được | CLS-01 `Category.getChildren` |
| `helpers/sort.helper.js` | **Chép nguyên** | hàm sắp xếp tham số VNPay; đưa vào `VNPayGateway` | CLS-04 `VNPayGateway` |
| (mới) plugin audit | **Mới** | Plugin Mongoose gắn `createdBy`, `updatedBy`, `deleted`, `deletedBy`, `deletedAt`, `softDelete()`, `restore()` cho mọi model (bản Thiết kế mục 2.6) | CLS-01 `BaseEntity`, `AuditableEntity` |

### 6.3. Middleware

| File | Quyết định | Lý do và việc cần làm | Lớp thiết kế |
|---|---|---|---|
| `middlewares/admin/auth.middleware.js` | **Chép + sửa** | Giữ nguyên ý (đọc cookie, nạp tài khoản và quyền mỗi request). Đổi `role` sang `ObjectId`; nên gắn sẵn `req.permissions`. Đặt lại luồng "phiên đặt lại mật khẩu" (Y6) | CLS-05 `AuthService` |
| `middlewares/admin/permission.middleware.js` | **Chép + sửa** | Hợp nhất `checkPermission` và `checkPagePermission` thành `requirePermission(...codes)` có kiểu "một trong"; gắn cho **mọi** route admin, không để route nào chỉ kiểm trong controller (mục 4.4) | CLS-02 `Role.hasPermission`, `AccountAdmin.can` |
| `middlewares/client/setting.middleware.js`, `category.middleware.js` | **Chép + sửa** | Chỉ chạy cho route trả HTML; cache vài phút để khỏi hỏi DB mỗi request (Y12) | – |
| (mới) kiểm tra dữ liệu, 404, lỗi | **Mới** | `asyncHandler`, `notFound`, `errorHandler` (Y1) | – |

### 6.4. Model

| File | Quyết định | Lý do và việc cần làm | Lớp thiết kế |
|---|---|---|---|
| `models/account-admin.model.js` | **Chép + sửa** | `role` thành `ObjectId` có `ref`; `status` thành enum (`initial` bỏ, thiết kế chỉ có `active`, `inactive`); `email` unique; thêm plugin audit | CLS-02 `AccountAdmin` |
| `models/role.model.js` | **Chép + sửa** | `permissions: [String]` có `enum` lấy từ `config/permission.js`; plugin audit | CLS-02 `Role` |
| `models/forgot-password.model.js` | **Chép + sửa** | **Giữ TTL index**; thêm `attempts: Number` | CLS-02 `ForgotPassword` |
| `models/setting-website-info.model.js` | **Chép + sửa** | Thêm `bankName`, `bankAccount`, `bankOwner` (dùng cho tra cứu đơn, email nhắc, VietQR) | CLS-02 `SettingWebsiteInfo` |
| `models/contact.model.js` | **Chép + sửa** | Thêm plugin audit (cần `contact-delete`, UC27) | CLS-02 `Contact` |
| `models/category.model.js` | **Chép + sửa** | `parent` thành `ObjectId`, `status` enum, plugin audit; **kiểm `parent` không được là chính nó** (Y8) | CLS-01 `Category` |
| `models/city.model.js` | **Chép nguyên** | **Cần script seed dữ liệu thành phố** vì không có màn hình quản lý | CLS-01 `City` |
| `models/tour.model.js` | **Viết lại** | Bỏ `price*`, `stock*`, `departureDate`, `vehicle` theo lịch; thêm `code`, `schedules` có schema (`ScheduleDay`), `status` enum. Giữ `slug` plugin, `images`, `information` | CLS-01 `Tour`, `ScheduleDay` |
| `models/order.model.js` | **Viết lại hoàn toàn** | `Order` + `OrderItem` (`departureId`, giá chốt R09) + `StatusHistory`; 6 trạng thái đơn, 4 trạng thái thanh toán, cọc, hạn giữ chỗ… | CLS-01 `Order`, `OrderItem`, `StatusHistory` |
| (mới) `departure`, `passenger`, `payment`, `cancel-request`, `refund` | **Mới** | `Departure` có `seats`, `stock`, `bookingDeadline`, `outbound/inbound`, `meetingPoint`, `meetingTime`; `Payment` có `transactionCode` unique; xem bản Thiết kế mục 2.3, 2.4 | CLS-01 `Departure`, `Passenger`, `Payment`, `CancelRequest`, `Refund` |

### 6.5. Validate và route

| File | Quyết định | Lý do và việc cần làm | Lớp thiết kế |
|---|---|---|---|
| `validates/admin/account.validate.js` | **Chép + sửa** | Giữ `loginPost`. **Bỏ `registerPost`** (R03: nhân viên không tự đăng ký). Thêm kiểm cho OTP, đặt lại mật khẩu, tạo tài khoản | CLS-05 `AuthController` |
| `validates/admin/category.validate.js`, `tour.validate.js` | **Chép + sửa** | Giữ khuôn Joi. Tour: bỏ giá, số chỗ, ngày. Số phải là `Joi.number()`; kiểm `parent` (Y8) | CLS-05 `CatalogService` |
| (mới) validate cho đơn, lịch khởi hành, thanh toán, hủy, tài khoản, nhóm quyền | **Mới** | Y3, Y8 | CLS-04, CLS-05 |
| `routes/admin/index.route.js` | **Chép + sửa** | Giữ cách gom module và `verifyToken` ở chỗ gắn. Thêm route mới theo bản Thiết kế mục 4.2 | – |
| `routes/admin/account.route.js` | **Chép + sửa** | **Bỏ `register`, `register-initial`** (bản Thiết kế mục 4.2, cuối). `reset-password` chỉ cần đăng nhập | CLS-05 `AuthController` |
| `routes/admin/` các file `category`, `tour`, `setting`, `profile`, `upload` | **Chép + sửa** | Gắn `requirePermission` cho **cả 6 route còn thiếu** (mục 4.4); dùng `upload` chung | CLS-05 |
| `routes/admin/order.route.js`, `dashboard.route.js`, `contact.route.js` | **Viết lại** (order), **Chép + sửa** (còn lại) | Order: thay `PATCH /edit` bằng `confirm`, `passengers`, `remind`, `change-departure`, `reduce-guests`, `payments`… | CLS-05 `OrderAdminController` |
| `routes/admin/user.route.js` | **Bỏ** | bản Thiết kế mục 4.2: bỏ trang người dùng | – |
| (mới) route departure, cancel-request, refund | **Mới** | bản Thiết kế mục 4.2 | CLS-05 `DepartureController`, `CancelRequestController`, `FinanceController` |
| `routes/client/*.route.js` | **Chép + sửa**; **Viết lại** cho `order` | Thêm `/checkout`, `/order/lookup`, `/order/:code/cancel`, `/order/payment-vnpay-ipn` (bản Thiết kế mục 4.1) | CLS-04 |

### 6.6. Controller (phải tách lớp Service)

| File | Quyết định | Lý do và việc cần làm | Lớp thiết kế |
|---|---|---|---|
| `controllers/admin/account.controller.js` | **Chép + sửa** | **Đăng nhập (`loginPost`) giữ gần nguyên**, kể cả cookie JWT. OTP: giữ luồng, thêm `attempts`, xóa mã sau dùng, `crypto`, "phiên đặt lại mật khẩu" ngắn hạn (Y6). **Bỏ** `register`, `registerInitial`. Nghiệp vụ chuyển vào `AuthService` | CLS-05 `AuthController`, `AuthService` |
| `controllers/admin/profile.controller.js` | **Chép + sửa** | Giữ `pick`. Đổi mật khẩu phải hỏi mật khẩu cũ (bản Thiết kế mục 4.2), thêm Joi | CLS-05 `ProfileController`, `AccountService` |
| `controllers/admin/setting.controller.js` | **Chép + sửa, tách làm 3** | Tách `AccountController`, `RoleController`, `SettingController`. **Giữ `getRoleData` (lọc quyền theo config)** và `ACCOUNT_ADMIN_FIELDS`. Thêm Joi, chốt chặn tự đổi quyền (mục 4.4) | CLS-05 `AccountController`, `RoleController`, `SettingController`, `AccountService` |
| `controllers/admin/category.controller.js` | **Chép + sửa** | Giữ phần lọc, phân trang, soft delete; chuyển lưu/xóa vào `CatalogService`; bỏ kiểm quyền lặp trong controller; sửa Y8 (`parent`) | CLS-05 `CategoryController`, `CatalogService` |
| `controllers/admin/tour.controller.js` | **Chép + sửa mạnh** | Giữ bộ lọc, phân trang, thùng rác, upload ảnh, lịch trình. **Bỏ** `price*`, `stock*`, `departureDate`. Xóa vĩnh viễn phải từ chối nếu tour có đơn (R08, Y7). Đưa 15 dòng `parseInt` lặp vào một hàm | CLS-05 `TourAdminController`, `CatalogService` |
| `controllers/admin/order.controller.js` | **Viết lại** | Không dùng lại logic; `PATCH` đổi trạng thái tự do là sai thiết kế | CLS-05 `OrderAdminController`, `OrderService` |
| `controllers/admin/dashboard.controller.js` | **Viết lại** | Dùng `aggregate`, chỉ cộng tiền đã thu (R20, Y12) | CLS-05 `DashboardController`, `ReportService` |
| `controllers/admin/contact.controller.js` | **Chép + sửa** | Thêm xóa mềm (`contact-delete`) | CLS-05 (nhóm Quản trị) |
| `controllers/admin/upload.controller.js` | **Chép nguyên** | 5 dòng, đúng chuẩn TinyMCE | CLS-05 `UploadService` |
| `controllers/admin/user.controller.js` | **Bỏ** | trang người dùng bị bỏ | – |
| `controllers/client/home.controller.js` | **Chép + sửa** | Bỏ id tour và tên danh mục viết cứng (Y18); sửa `positon`; hiển thị giá "từ" theo lịch gần nhất | CLS-04 `HomeController`, `TourService` |
| `controllers/client/category.controller.js` | **Chép + sửa** | **Kiểm `category` null** (Y1, Y8); giữ phần breadcrumb và gom danh mục con | CLS-04 `TourController.listByCategory` |
| `controllers/client/search.controller.js` | **Chép + sửa** | Lọc theo **lịch khởi hành** (ngày, giá, chỗ nằm ở `Departure`); escape regex, ép kiểu query (Y1, Y4) | CLS-04 `TourController.search`, `TourService.search` |
| `controllers/client/tour.controller.js` | **Chép + sửa** | Giữ breadcrumb; thêm danh sách lịch khởi hành theo tháng (`DepartureService.listOpen`) | CLS-04 `TourController.detail` |
| `controllers/client/cart.controller.js` | **Viết lại phần xử lý** | Giữ ý tưởng "giỏ ở localStorage, server làm giàu" (bản Thiết kế mục 3.1) nhưng dòng giỏ theo `departureId`; sửa `splice` (Y22) | CLS-04 `CartController`, `DepartureService` |
| `controllers/client/order.controller.js` | **Viết lại, tách làm 2** | `OrderController` (`checkout`, `create`, `success`, `lookup`, `requestCancel`) + `PaymentController` (`createVNPay`, `vnpayReturn`, `vnpayIpn`, `createZaloPay`, `zaloPayCallback`). **Chép phần ký chữ ký VNPay và ZaloPay** vào `VNPayGateway`, `ZaloPayGateway` (Đ8). Mọi lỗi ở Y2–Y5 phải được sửa | CLS-04 `OrderController`, `PaymentController`, `BookingService`, `PaymentService`, `PaymentGateway` |
| `controllers/client/contact.controller.js` | **Chép + sửa** | Thêm kiểm email, `pick`; email đã xóa mềm mà đăng ký lại thì khôi phục (bản FE-preview) | CLS-04 `ContactController`, `ContactService` |
| `scripts/grant-permissions.js` | **Bỏ** | Thay bằng script seed: 5 nhóm quyền, tài khoản quản trị đầu tiên, danh sách `City`, bản ghi `SettingWebsiteInfo` (mục 4.4) | – |

### 6.7. Phần mới hoàn toàn

| Việc | Ghi chú | Lớp thiết kế |
|---|---|---|
| **Giữ chỗ nguyên tử trong transaction** | `findOneAndUpdate` có điều kiện `stock >= qty`, đơn nhiều dòng trong một transaction (Y2) | CLS-04 `BookingService.createOrder`, `DepartureService.reserve/release`; SEQ-01, SEQ-02 |
| **Job chạy nền** | `ExpireHoldJob` mỗi phút (UC09); `DailyOrderJob` mỗi ngày 00:30 (email nhắc ngày đi −13 và −2, tự chuyển đơn sang "Hoàn thành" UC28). Dùng `node-cron`. Chạy một container | CLS-04 `ExpireHoldJob`, CLS-05 `DailyOrderJob`; SEQ-04 |
| **Thanh toán đầy đủ** | cọc 70%, phần còn lại, IPN, `Payment`, thanh toán trễ (R15, R16) | CLS-04 `PaymentService`; SEQ-03 |
| **Hủy đơn, hoàn tiền** | `CancelRequest`, `Refund`, phí R17 | CLS-04, CLS-05 `CancelService`, `RefundService`; SEQ-06, 07, 08 |
| **Xác nhận đơn, hành khách, đổi lịch, bớt khách** | `OrderService.confirm/savePassengers/changeDeparture/reduceGuests` | CLS-05 `OrderService`; SEQ-05 |
| **RBAC theo 24 mã quyền** | mục 4.3, 4.4 | CLS-02, CLS-05 |
| **Test** | unit test `BookingService`, test tranh chấp chỗ, test API (Y13) | – |

### 6.8. Giao diện

| Nhóm | Quyết định | Ghi chú |
|---|---|---|
| `views/` (49 file Pug) | **Bỏ**, dựng lại từ `Chuyen de tong hop/FE-preview/` | FE-preview có 10 trang khách và 25 trang admin (đếm file `.html` ở thư mục gốc và `admin/`), mỗi file ghi mã màn hình và lớp Boundary (CLS-03). **Có thể chép ý tưởng, không cần chép file:** layout `extends`, mixin cây danh mục `views/admin/mixins/options.pug`, trang 403, menu ẩn theo quyền (`views/admin/partials/sider.pug:4-36`) |
| `public/assets/js/script.js`, `public/admin/assets/js/*.js` | **Bỏ**, dùng JS của FE-preview (`assets/js/client/*.js`, `assets/js/admin/*.js`) | Chỉ tham khảo cách làm: giỏ ở `localStorage`, `FormData` + FilePond, JustValidate, `fetch` và `{ code, message }` |
| `public/*/css`, ảnh | **Bỏ**, dùng `FE-preview/assets/css`, `assets/images` | FE-preview đã chép CSS gốc rồi nối phần mới |
| FilePond, TinyMCE, SortableJS | **Giữ thư viện** | Ghi nhớ của sinh viên: giữ như code mẫu nhưng giữ bố cục dựng lần đầu. Ghim phiên bản CDN (Y19); TinyMCE tự host (GPL) như FE-preview, không dùng khóa tiny.cloud viết cứng |

### 6.9. Danh sách rút gọn

**Chép sang gần như nguyên vẹn** (sửa tối đa vài dòng):
- `config/database.js`, `config/variable.js`
- `helpers/cloudinary.helper.js`, `helpers/mail.helper.js` (bọc thành `EmailService`), `helpers/object.helper.js`, `helpers/category.helper.js`, `helpers/sort.helper.js`, `helpers/generate.helper.js` (đổi nguồn ngẫu nhiên)
- plugin slug (`mongoose-slug-updater`, đăng ký **một** lần)
- `models/city.model.js`, `models/forgot-password.model.js` (TTL), `models/contact.model.js`
- đăng nhập `loginPost` + `verifyToken` + cookie JWT; luồng quên mật khẩu bằng OTP (sau khi vá Y6) — **khớp UC11, UC12**
- `controllers/admin/upload.controller.js` và route `/upload/image`
- khuôn `routes → middleware → controller`, mẫu JSON `{ code, message }`, middleware Joi

**Phải viết lại theo thiết kế:**
- model `Tour` (bỏ giá, chỗ, ngày), `Order`; model mới `Departure`, `Passenger`, `Payment`, `CancelRequest`, `Refund`
- toàn bộ lớp Service (`BookingService`, `DepartureService`, `PaymentService`, `CancelService`, `RefundService`, `OrderService`, `ReportService`, `CatalogService`, `AccountService`, `AuthService`, `EmailService`, `UploadService`, `ContactService`, `TourService`)
- giữ chỗ bằng transaction; hai job `ExpireHoldJob`, `DailyOrderJob`
- RBAC theo mã quyền mới, `requirePermission`, seed vai trò
- `controllers/client/order.controller.js`, `controllers/client/cart.controller.js` (phần xử lý), `controllers/admin/order.controller.js`, `controllers/admin/dashboard.controller.js`
- thanh toán: IPN, lưu giao dịch, so khớp số tiền

### 6.10. Thứ tự làm gợi ý cho phiên B

Theo bản Thiết kế mục 5 ("thứ tự trong bảng là thứ tự nên làm"), thêm những việc nền mà báo cáo này tìm ra:

1. Khung: kết nối DB, `asyncHandler`, `errorHandler`, `notFound`, plugin audit, seed (`City`, vai trò, tài khoản quản trị đầu, `SettingWebsiteInfo`).
2. Đăng nhập + OTP (chép, vá Y6) và `requirePermission` + 24 mã quyền.
3. `Category`, `Tour`, `Departure` (admin) và trang khách xem tour, lịch khởi hành.
4. `Order` + `BookingService` + giữ chỗ transaction + **test tranh chấp chỗ** (SEQ-02).
5. `PaymentService` (VNPay trước, IPN, `Payment`), ZaloPay.
6. `ExpireHoldJob`, `DailyOrderJob`, email.
7. Hành khách, xác nhận đơn, hủy, hoàn tiền, đổi lịch, danh sách đoàn.
8. Dashboard, tra cứu đơn khách, dựng Pug từ FE-preview song song từ bước 3.

---

## 7. Câu hỏi tự kiểm tra

Cách trả lời nên theo ba bước: **(1) mô tả điều code làm, (2) chỉ file và dòng, (3) nêu điểm yếu và cách sửa**. Gợi ý bên dưới chỉ là ý chính, cần tự nói lại bằng lời của mình.

**1. Hãy mô tả đường đi của `GET /tour/detail/:slug` từ lúc vào server đến lúc trả HTML.**
*Gợi ý:* `index.js:23` thử file tĩnh, không có → `index.js:48` vào router khách → hai middleware (`routes/client/index.route.js:13-14`) gắn cài đặt website và cây danh mục → `routes/client/tour.route.js:4` → `tourController.detail` (`controllers/client/tour.controller.js:6-84`) tìm tour theo slug, dựng breadcrumb, lấy thành phố → `res.render("client/pages/tour-detail")`. Không thấy tour thì chuyển về `/`.

**2. Vì sao `verifyToken` vẫn truy vấn DB dù JWT đã chứa `id` và `email`?**
*Gợi ý:* JWT chỉ chứa `id`, `email`; **quyền và trạng thái tài khoản nằm ở DB** (`auth.middleware.js:17-31`). Nhờ vậy đổi quyền hay khóa tài khoản có hiệu lực ngay. Đổi lại tốn 2 truy vấn mỗi request; có thể cache ngắn hạn.

**3. `checkPermission` khác `checkPagePermission` ở đâu? Vì sao phải đặt trước `multer`?**
*Gợi ý:* cùng kiểm `req.role.permissions.includes(code)`; khác ở cách trả lời: JSON 403 cho API, trang `error-403` cho trang (`permission.middleware.js:3-29`). Đặt trước `multer` vì multer đẩy file lên Cloudinary ngay khi đọc request, nếu kiểm quyền sau thì ảnh đã lên rồi mới bị từ chối (comment `permission.middleware.js:1-2`).

**4. Token đăng nhập admin lưu ở đâu? `httpOnly` và `sameSite: "strict"` để làm gì? Còn thiếu gì?**
*Gợi ý:* cookie `token` (`account.controller.js:63-67`). `httpOnly`: JavaScript trong trang không đọc được, giảm rủi ro bị đánh cắp qua XSS. `sameSite: "strict"`: trình duyệt không gửi cookie khi request đến từ trang khác, giảm CSRF. Thiếu `secure: true` khi chạy HTTPS, không thu hồi token khi đăng xuất, không giới hạn số lần thử (Y14).

**5. Trình bày luồng quên mật khẩu bằng OTP. TTL index hoạt động thế nào? Điểm yếu?**
*Gợi ý:* `forgotPasswordPost` sinh OTP 6 số, lưu `ForgotPassword` với `expireAt` +5 phút, gửi mail (`:126-184`); `expireAt` có `expires: 0` nên MongoDB tự xóa khi đến giờ (`forgot-password.model.js:6-9`). `otpPasswordPost` khớp OTP rồi cấp JWT luôn (`:192-244`). Yếu: không giới hạn lần thử, không xóa sau khi dùng, `Math.random`, cấp phiên đầy đủ (Y6).

**6. Hai khách cùng đặt chỗ cuối của một tour thì chuyện gì xảy ra trong code mẫu? Thiết kế sửa thế nào?**
*Gợi ý:* `controllers/client/order.controller.js:15-36` đọc `stock` rồi ghi `stock − số lượng` (hai bước), nên cả hai cùng đọc, ghi đè nhau (lost update) và còn có thể âm (Y2). Thiết kế: `findOneAndUpdate({ _id, stock: { $gte: qty } }, { $inc: { stock: -qty } })` nguyên tử, đơn nhiều dòng trong transaction (R13, R14, SEQ-02).

**7. Giỏ hàng lưu ở đâu? Server dùng `/cart/detail` làm gì? Tại sao vẫn nói giá không bị khách sửa được nhưng tổng tiền vẫn sai được?**
*Gợi ý:* giỏ trong `localStorage` (`public/assets/js/script.js:606-614`). `/cart/detail` gắn giá hiện hành, tên, ảnh và kẹp số lượng theo tồn kho (`cart.controller.js:11-63`). Khi đặt, **giá lấy từ DB** (`controllers/client/order.controller.js:21-23`) nên không sửa được giá; nhưng **số lượng** lấy từ client và không kiểm (số âm), nên tổng tiền vẫn bị bóp méo (Y3).

**8. Vì sao `GET /category/abc` có thể làm sập cả server? Cách sửa?**
*Gợi ý:* `category` là `null` nhưng `category.id` vẫn được gọi (`controllers/client/category.controller.js:73`). Express 4 không bắt lỗi của hàm `async`; Node 22 kết thúc tiến trình khi có promise bị reject không ai bắt (đã thử). Sửa: kiểm `null`, bọc `asyncHandler`, middleware lỗi cuối `index.js`, 404 cho khách (Y1).

**9. NoSQL injection là gì? Cho ví dụ trong code mẫu và cho biết chỗ nào đã vá, chỗ nào chưa.**
*Gợi ý:* người dùng gửi object như `{ "$ne": "" }` thay vì chuỗi, MongoDB hiểu là toán tử so sánh nên mọi giá trị đều khớp. Đã vá ở OTP bằng `typeof` (`account.controller.js:195-203`). **Chưa vá** ở `/order/success`, `/order/payment-zalopay`, `/order/payment-vnpay` (query string, `controllers/client/order.controller.js:66-71,142-148,225-231`) và nhiều chỗ khác (Y4).

**10. Mass assignment là gì? Dòng nào của code mẫu đã phòng, dòng nào còn hở?**
*Gợi ý:* nhận cả `req.body` rồi ghi vào DB nên người dùng tự thêm được trường như `role`, `deleted`. Đã phòng bằng `pick` ở `order edit`, `profile`, `account admin` (`controllers/admin/order.controller.js:123`, `profile.controller.js:30`, `setting.controller.js:143`), và nhờ Joi từ chối trường lạ ở tour, danh mục. Còn hở: `new Order(req.body)` (`client/order.controller.js:55`), `new Contact(req.body)` (`client/contact.controller.js:19`), thông tin website (`setting.controller.js:59,64`).

**11. Xóa mềm (soft delete) và các trường kiểm soát là gì? R20 yêu cầu gì?**
*Gợi ý:* thay vì xóa hẳn, đặt `deleted: true`, ghi `deletedBy`, `deletedAt` (`controllers/admin/tour.controller.js:333-362`). R20: đơn không bao giờ bị xóa chỉ hủy, lưu người tạo, sửa, xóa và lịch sử đổi trạng thái. Thiết kế gom vào `AuditableEntity` (plugin audit), kiểu `ObjectId`.

**12. Luồng upload ảnh từ trình duyệt đến lúc lưu DB đi qua những file nào? Điều gì xảy ra với ảnh nếu Joi từ chối form?**
*Gợi ý:* FilePond (`admin public/admin/assets/js/script.js:76-139`) → `FormData` (`:406-431`) → `POST /admin/tour/create` → `checkPermission` → `upload.fields` (multer + `CloudinaryStorage`, `helpers/cloudinary.helper.js`) → Joi → controller lấy `req.files.avatar[0].path` (`controllers/admin/tour.controller.js:176-198`) → lưu URL. Joi chạy **sau** multer nên ảnh đã nằm trên Cloudinary: thành ảnh mồ côi (Y11).

**13. Vì sao cần lớp Service? Chỉ ra một chỗ trong code mẫu cho thấy thiếu Service.**
*Gợi ý:* Controller chỉ nhận request và trả kết quả; nghiệp vụ nằm ở Service để dùng lại (job nền, nhiều controller) và kiểm thử. Ví dụ `controllers/client/order.controller.js:10-63`: một hàm vừa kiểm đơn, tính tiền, trừ kho, lưu đơn. Nhãn trạng thái viết hai lần (`:73-111` và `controllers/admin/order.controller.js:30-70`). Thiết kế: CLS-04, CLS-05.

**14. Return URL và IPN của VNPay khác nhau thế nào? Vì sao thiết kế thêm IPN? Kiểm tra chữ ký làm gì?**
*Gợi ý:* Return URL là **trình duyệt của khách** được chuyển về; IPN là **máy chủ VNPay gọi máy chủ mình**, chắc chắn đến kể cả khi khách đóng tab (`routes/client/order.route.js:12-14` chỉ có Return URL). Chữ ký HMAC-SHA512 chứng minh dữ liệu do VNPay gửi và không bị sửa (`controllers/client/order.controller.js:298-301`). Thiết kế thêm IPN, lưu `Payment`, kiểm số tiền và trạng thái đơn (SEQ-03).

**15. So với bản Thiết kế, phân quyền của code mẫu còn thiếu gì? Vì sao nhóm Giám đốc chỉ cần `dashboard-view` và `order-view`?**
*Gợi ý:* thiếu 8 mã quyền (`departure-view`, `departure-edit`, `order-create`, `order-confirm`, `order-cancel`, `payment-record`, `refund-process`, `contact-delete`); đổi tên `account-admin-manage` thành `account-manage`; bỏ `order-edit`, `user-view`, `upload`, `profile-edit`; middleware chưa hỗ trợ "một trong hai quyền"; 6 route chưa có middleware; chưa có seed (mục 4.3, 4.4). Giám đốc chỉ xem tổng quan, doanh thu, đơn hàng; duyệt lệnh hoàn tiền thực hiện ngoài hệ thống (R03, bản Phân tích mục 2).

---

## Phụ lục. Thuật ngữ và nguồn

| Thuật ngữ | Giải thích ngắn |
|---|---|
| **MVC** (Model – View – Controller) | Tách dữ liệu (Model), giao diện (View) và xử lý request (Controller) |
| **Middleware** | Hàm chạy giữa lúc nhận request và lúc controller xử lý (kiểm đăng nhập, kiểm quyền, kiểm dữ liệu) |
| **JWT** (JSON Web Token) | Chuỗi đã ký chứa `id`, `email`, hạn dùng; server kiểm chữ ký để biết ai đang gọi |
| **OTP** (One-Time Password) | Mã dùng một lần, ở đây 6 chữ số gửi qua email |
| **TTL index** | Chỉ mục để MongoDB tự xóa bản ghi khi đến thời điểm trong trường `expireAt` |
| **Soft delete** (xóa mềm) | Chỉ đánh dấu `deleted: true`, dữ liệu vẫn còn |
| **Mass assignment** | Nhận cả `req.body` rồi ghi vào DB nên người gửi tự thêm trường nhạy cảm |
| **NoSQL injection** | Gửi object toán tử (`{ "$ne": "" }`) thay vì chuỗi để đánh lừa truy vấn MongoDB |
| **Race condition / lost update** | Hai thao tác đồng thời đọc cùng giá trị rồi ghi đè nhau |
| **Transaction** | Nhóm thao tác ghi hoặc cùng thành công, hoặc cùng bị hủy; MongoDB cần replica set |
| **IPN** (Instant Payment Notification) | Máy chủ cổng thanh toán gọi máy chủ mình để báo kết quả |
| **N+1 query** | Hỏi DB một lần lấy danh sách rồi hỏi thêm một lần cho từng phần tử |
| **Service** | Lớp chứa nghiệp vụ, Controller gọi Service, Service gọi Model |
| **RBAC** (Role-Based Access Control) | Phân quyền theo nhóm quyền: người dùng thuộc nhóm, nhóm có danh sách mã quyền |

**Nguồn đối chiếu:** `UML/class/CLS-01…CLS-06`, `CLS-PL-day-du.puml`; `UML/sequence/SEQ-01…SEQ-08`; Claude Docs "Phân tích hệ thống – E-Booking Tour" (R01–R20, UC01–UC29) và "Thiết kế hệ thống – E-Booking Tour" (mục 2.x, 4.1, 4.2, 4.3, 5); `FE-preview/README.md`; `git log` của code mẫu.
