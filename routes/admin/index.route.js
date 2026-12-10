// Mọi đường dẫn /admin/... (bản Thiết kế mục 4.2).
// Thứ tự quan trọng: /account (đăng nhập) đứng TRƯỚC verifyToken nên ai cũng mở được;
// mọi route khai báo SAU router.use(verifyToken) đều bắt buộc đăng nhập ("đường dẫn bảo mật").
const router = require("express").Router();
const accountRoutes = require("./account.route");
const authController = require("../../controllers/admin/auth.controller");
const comingSoonController = require("../../controllers/admin/coming-soon.controller");
const { verifyToken } = require("../../middlewares/auth.middleware");
const { MAIN_MENU, SUB_MENU } = require("../../helpers/admin-menu.helper");

router.use("/account", accountRoutes);

router.use(verifyToken);

router.get("/", authController.home);

// Trang tạm cho mục menu chưa làm, ghi giai đoạn sẽ làm (CLAUDE.md, kế hoạch giai đoạn).
const STAGE = {
  dashboard: "GĐ7", category: "GĐ3", tour: "GĐ3", departure: "GĐ3", order: "GĐ7",
  receivable: "GĐ7", payment: "GĐ7", cancel: "GĐ7", refund: "GĐ7", contact: "GĐ7",
  setting: "GĐ2", profile: "GĐ2"
};
const registered = new Set();
[...MAIN_MENU, ...SUB_MENU].forEach((item) => {
  const path = item.href.replace("/admin", "").split("?")[0];
  if (registered.has(path)) {
    return; // "Thu phần còn lại" dùng chung /order/list với "Đơn hàng"
  }
  registered.add(path);
  router.get(path, comingSoonController.show({ ...item, stage: STAGE[item.key] }));
});

module.exports = router;
