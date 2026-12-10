// Tạo và cấu hình ứng dụng Express, KHÔNG mở cổng ở đây (xem index.js).
const express = require("express");
const routes = require("./routes/index.route");
const { notFound, errorHandler } = require("./middlewares/error.middleware");

const app = express();

// Cho phép đọc dữ liệu JSON gửi lên trong body của request.
app.use(express.json());

// Gắn các đường dẫn của website.
app.use("/", routes);

// Hai middleware này phải đứng SAU mọi route:
// không route nào khớp thì báo 404; mọi lỗi đều về errorHandler.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
