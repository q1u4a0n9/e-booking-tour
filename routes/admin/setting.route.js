// Đường dẫn /admin/setting/... (bản Thiết kế mục 4.2; GET trang form theo đề xuất số 5).
// Mỗi route khai báo quyền ngay sau đường dẫn, trước Joi.
const router = require("express").Router();
const settingController = require("../../controllers/admin/setting.controller");
const roleController = require("../../controllers/admin/role.controller");
const comingSoonController = require("../../controllers/admin/coming-soon.controller");
const roleValidate = require("../../validates/role.validate");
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

module.exports = router;
