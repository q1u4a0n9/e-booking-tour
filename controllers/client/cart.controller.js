// CartController (CLS-04): giỏ hàng (UC03). Giỏ lưu ở localStorage của trình duyệt (khách không có tài
// khoản, R02), server chỉ trả trang và thông tin mới nhất của các lịch trong giỏ.
const departureService = require("../../services/departure.service");
const fmt = require("../../helpers/format.helper");

// GET /cart – khung trang; danh sách do public/assets/js/client/cart.js vẽ từ localStorage.
module.exports.view = (req, res) => {
  res.render("client/pages/cart", { pageTitle: "Giỏ hàng", activeMenu: "cart" });
};

// POST /cart/detail – giá, số chỗ, trạng thái mới nhất (detail(cart) trong CLS-04).
module.exports.detail = async (req, res) => {
  const now = new Date();
  const result = await departureService.cartDetail(req.body.items, now);
  res.json({ code: "success", ...result, checkedAt: fmt.dateTime(now) });
};
