const database = require("../config/database");

// GET / : trang chào, cho biết app đã chạy và CSDL đã kết nối chưa.
module.exports.index = (req, res) => {
  const dbText = database.isConnected() ? "đã kết nối" : "chưa kết nối";

  res.send(`<!DOCTYPE html>
<html lang="vi">
  <head>
    <meta charset="utf-8">
    <title>E-Booking Tour</title>
  </head>
  <body>
    <h1>E-Booking Tour</h1>
    <p>Khung dự án đang chạy. Cơ sở dữ liệu: <b>${dbText}</b>.</p>
  </body>
</html>`);
};

// GET /health : trả JSON, mã 200 nếu CSDL đã kết nối, 503 nếu chưa.
module.exports.health = (req, res) => {
  const connected = database.isConnected();

  res.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "error",
    db: connected ? "connected" : "disconnected"
  });
};
