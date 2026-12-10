// Tạo và cấu hình ứng dụng Express, KHÔNG mở cổng ở đây (xem index.js).
const path = require("path");
const express = require("express");
const routes = require("./routes/index.route");
const websiteDefault = require("./config/website");
const { notFound, errorHandler } = require("./middlewares/error.middleware");

const app = express();

// Giao diện render ở server bằng Pug: views/client (trang khách), views/admin (quản trị).
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "pug");

// File tĩnh (CSS, ảnh, JS trình duyệt) chép từ FE-preview/assets: /assets/... → public/assets/...
app.use(express.static(path.join(__dirname, "public")));

// Biến dùng chung cho mọi view. Sau này middleware nạp bản ghi setting-website-info
// vào res.locals.settingWebsiteInfo (res.locals được ưu tiên hơn app.locals).
app.locals.settingWebsiteInfo = websiteDefault;

// Cho phép đọc dữ liệu JSON gửi lên trong body của request.
app.use(express.json());

// Gắn các đường dẫn của website.
app.use("/", routes);

// Hai middleware này phải đứng SAU mọi route:
// không route nào khớp thì báo 404; mọi lỗi đều về errorHandler.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
