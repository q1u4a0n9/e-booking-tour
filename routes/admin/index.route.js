// Mọi đường dẫn /admin/... (bản Thiết kế mục 4.2).
// Thứ tự quan trọng: /account (đăng nhập) đứng TRƯỚC verifyToken nên ai cũng mở được;
// mọi route khai báo SAU router.use(verifyToken) đều bắt buộc đăng nhập ("đường dẫn bảo mật").
// Mỗi route sau đó PHẢI khai báo requirePermission(...mã) hoặc allowAnyStaff:
// tests/api/rbac.api.test.js duyệt toàn bộ route và báo đỏ nếu có route quên khai báo.
const router = require("express").Router();
const accountRoutes = require("./account.route");
const settingRoutes = require("./setting.route");
const profileRoutes = require("./profile.route");
const categoryRoutes = require("./category.route");
const tourRoutes = require("./tour.route");
const departureRoutes = require("./departure.route");
const uploadRoutes = require("./upload.route");
const authController = require("../../controllers/admin/auth.controller");
const comingSoonController = require("../../controllers/admin/coming-soon.controller");
const { verifyToken } = require("../../middlewares/auth.middleware");
const { requirePermission, allowAnyStaff } = require("../../middlewares/permission.middleware");
const { MAIN_MENU, SUB_MENU } = require("../../helpers/admin-menu.helper");

router.use("/account", accountRoutes);

router.use(verifyToken);

router.get("/", allowAnyStaff, authController.home);

// Chức năng đã làm.
router.use("/setting", settingRoutes);
router.use("/profile", profileRoutes);
router.use("/category", categoryRoutes);
router.use("/tour", tourRoutes);
router.use("/departure", departureRoutes);
router.use("/upload", uploadRoutes);

// Trang tạm cho mục menu chưa làm, ghi giai đoạn sẽ làm (CLAUDE.md, kế hoạch giai đoạn).
// Làm xong mục nào thì xóa mục đó khỏi STAGE.
const STAGE = {
  dashboard: "GĐ7", order: "GĐ7",
  receivable: "GĐ7", payment: "GĐ7", cancel: "GĐ7", refund: "GĐ7", contact: "GĐ7"
};
const registered = new Set();
[...MAIN_MENU, ...SUB_MENU].forEach((item) => {
  const path = item.href.replace("/admin", "").split("?")[0];
  if (!STAGE[item.key] || registered.has(path)) {
    return; // "Thu phần còn lại" dùng chung /order/list với "Đơn hàng"
  }
  registered.add(path);
  // Cùng mã quyền với mục menu: ẩn trên menu thì gõ thẳng đường dẫn cũng bị 403.
  const guard = item.permissions.length ? requirePermission(...item.permissions) : allowAnyStaff;
  router.get(path, guard, comingSoonController.show({ ...item, stage: STAGE[item.key] }));
});

module.exports = router;
