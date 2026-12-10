// HomeController (sơ đồ lớp CLS-04): index() hiển thị trang chủ.
// Thêm health() cho Docker, Render, CD kiểm tra app còn sống (không có trong sơ đồ vì là phần vận hành).
const database = require("../config/database");

// GET / : trang chủ, render views/client/pages/home.pug qua layout trang khách.
// GĐ4 sẽ gọi TourService để lấy tour, thành phố đổ vào trang.
module.exports.index = (req, res) => {
  res.render("client/pages/home", {
    pageTitle: "Trang chủ",
    activeMenu: "home"
  });
};

// GET /health : trả JSON, mã 200 nếu CSDL đã kết nối, 503 nếu chưa.
// version: mã commit của image đang chạy (Dockerfile ghi vào biến GIT_SHA),
// chạy ngoài Docker thì là "dev". CD dựa vào đây để biết bản mới đã lên chưa.
module.exports.health = (req, res) => {
  const connected = database.isConnected();

  res.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "error",
    db: connected ? "connected" : "disconnected",
    version: process.env.GIT_SHA || "dev"
  });
};
