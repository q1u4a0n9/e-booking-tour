// Tạo và cấu hình ứng dụng Express, KHÔNG mở cổng ở đây (xem index.js).
const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");
const routes = require("./routes/index.route");
const websiteDefault = require("./config/website");
const { cancelPolicyRows } = require("./helpers/booking.helper");
const { notFound, errorHandler } = require("./middlewares/error.middleware");
const settingMiddleware = require("./middlewares/setting.middleware");
const categoryMiddleware = require("./middlewares/category.middleware");

const app = express();

// Giao diện render ở server bằng Pug: views/client (trang khách), views/admin (quản trị).
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "pug");

// File tĩnh (CSS, ảnh, JS trình duyệt) chép từ FE-preview/assets: /assets/... → public/assets/...
app.use(express.static(path.join(__dirname, "public")));

// Biến dùng chung cho mọi view: thông tin website mặc định. middlewares/setting.middleware.js nạp bản ghi
// setting-website-info vào res.locals.settingWebsiteInfo (res.locals được ưu tiên hơn app.locals).
app.locals.settingWebsiteInfo = websiteDefault;

// Hàm định dạng ngày giờ (giờ Việt Nam), tiền VND cho mọi view: fmt.date(d), fmt.money(n)...
app.locals.fmt = require("./helpers/format.helper");

// Bảng phí hủy tour R17 (popup "Chính sách hủy tour" ở footer, trang chi tiết tour).
app.locals.cancelPolicy = cancelPolicyRows();

// Render (và mọi máy chủ có proxy HTTPS phía trước) chuyển request tới app bằng HTTP,
// kèm header X-Forwarded-Proto. Tin proxy đầu tiên để req.secure biết request gốc là HTTPS
// (cookie đăng nhập dùng thuộc tính secure theo req.secure).
app.set("trust proxy", 1);

// Cho phép đọc dữ liệu JSON gửi lên trong body của request (giới hạn 100kb mặc định).
app.use(express.json());

// Đọc cookie của request vào req.cookies (cookie "token" chứa JWT đăng nhập quản trị).
app.use(cookieParser());

// Thông tin website (tên, liên hệ, logo, tài khoản ngân hàng) do quản trị sửa ở UC26:
// nạp vào res.locals.settingWebsiteInfo cho mọi trang (có bộ nhớ tạm 60 giây).
app.use(settingMiddleware.websiteInfo);

// Cây danh mục đang hoạt động cho menu, footer trang khách: res.locals.categoryTree (bộ nhớ tạm 60 giây).
app.use(categoryMiddleware.categoryTree);

// Gắn các đường dẫn của website.
app.use("/", routes);

// Hai middleware này phải đứng SAU mọi route:
// không route nào khớp thì báo 404; mọi lỗi đều về errorHandler.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
