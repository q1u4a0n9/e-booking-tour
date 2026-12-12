// "Đơn vừa đặt trên trình duyệt này" – để trang Đặt tour thành công mở được đơn mà KHÔNG để số điện thoại trên
// đường dẫn (Y20: URL lọt vào log máy chủ, lịch sử trình duyệt). Đặt xong, server ghi mã đơn + SĐT vào một cookie
// httpOnly (JavaScript của trang không đọc được) đã ký bằng JWT_SECRET (sửa tay thì chữ ký sai, bị bỏ qua).
// GET /order/success?code= lấy SĐT của đúng mã đơn đó trong cookie rồi tra như UC06 (mã đơn + SĐT).
const jwt = require("jsonwebtoken");

const COOKIE = "recentOrders";
const KEEP = 5;      // nhớ 5 đơn gần nhất
const DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

// Danh sách [{ code, phone }] trong cookie; cookie hỏng, hết hạn, sai chữ ký hay thiếu JWT_SECRET thì danh sách rỗng.
const read = (req) => {
  const token = req.cookies && req.cookies[COOKIE];
  if (!token || !process.env.JWT_SECRET) {
    return [];
  }
  try {
    const data = jwt.verify(token, process.env.JWT_SECRET);
    return Array.isArray(data.orders) ? data.orders : [];
  } catch {
    return [];
  }
};

// Ghi thêm đơn vừa đặt. Không ghi được (thiếu JWT_SECRET) thì thôi: đơn đã tạo, khách vẫn tra cứu bằng mã đơn + SĐT.
module.exports.remember = (req, res, order) => {
  if (!process.env.JWT_SECRET) {
    console.error("Thiếu JWT_SECRET: không nhớ được đơn vừa đặt cho trang Đặt tour thành công");
    return;
  }
  const orders = [{ code: order.code, phone: order.phone }, ...read(req).filter((item) => item.code !== order.code)].slice(0, KEEP);
  const token = jwt.sign({ orders }, process.env.JWT_SECRET, { expiresIn: `${DAYS}d` });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: req.secure, path: "/order", maxAge: DAYS * DAY_MS });
};

// SĐT đã dùng khi đặt đơn `code` trên trình duyệt này, hoặc null.
module.exports.phoneOf = (req, code) => {
  const found = read(req).find((item) => item.code === code);
  return found ? found.phone : null;
};

module.exports.COOKIE = COOKIE;
