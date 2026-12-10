// Đường dẫn /admin/setting/... (bản Thiết kế mục 4.2; GET trang form theo đề xuất số 5).
// Mỗi route khai báo quyền ngay sau đường dẫn, trước Joi.
const router = require("express").Router();
const settingController = require("../../controllers/admin/setting.controller");
const roleController = require("../../controllers/admin/role.controller");
const accountController = require("../../controllers/admin/account.controller");
const comingSoonController = require("../../controllers/admin/coming-soon.controller");
const roleValidate = require("../../validates/role.validate");
const accountValidate = require("../../validates/account.validate");
const { validate } = require("../../middlewares/validate.middleware");
const { requirePermission } = require("../../middlewares/permission.middleware");
const { asyncHandler } = require("../../helpers/async-handler.helper");

// Cài đặt chung: ai có một trong ba quyền đều mở được, trang chỉ hiện thẻ đúng quyền.
router.get("/list", requirePermission("setting-view", "account-manage", "role-manage"), settingController.list);

// Thông tin website (UC26): làm ở GĐ3.
router.get("/website-info", requirePermission("setting-view"),
  comingSoonController.show({ key: "setting", label: "Thông tin website", stage: "GĐ3" }));

// Nhóm quyền (UC25): chỉ role-manage, kể cả gọi thẳng API (luồng *a).
const roleManage = requirePermission("role-manage");
router.get("/role/list", roleManage, asyncHandler(roleController.list));
router.get("/role/create", roleManage, roleController.createPage);
router.post("/role/create", roleManage, validate(roleValidate.save), asyncHandler(roleController.create));
router.get("/role/edit/:id", roleManage, asyncHandler(roleController.editPage));
router.patch("/role/edit/:id", roleManage, validate(roleValidate.save), asyncHandler(roleController.update));

// Tài khoản nhân viên (UC24): chỉ account-manage, kể cả gọi thẳng API (luồng *a).
const accountManage = requirePermission("account-manage");
router.get("/account-admin/list", accountManage, asyncHandler(accountController.list));
router.get("/account-admin/create", accountManage, asyncHandler(accountController.createPage));
router.post("/account-admin/create", accountManage, validate(accountValidate.create), asyncHandler(accountController.create));
router.get("/account-admin/edit/:id", accountManage, asyncHandler(accountController.editPage));
router.patch("/account-admin/edit/:id", accountManage, validate(accountValidate.update), asyncHandler(accountController.update));

module.exports = router;
