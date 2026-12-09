// Tạo và cấu hình ứng dụng Express, KHÔNG mở cổng ở đây (xem index.js).
const express = require("express");
const routes = require("./routes/index.route");

const app = express();

// Cho phép đọc dữ liệu JSON gửi lên trong body của request.
app.use(express.json());

// Gắn các đường dẫn của website.
app.use("/", routes);

module.exports = app;
