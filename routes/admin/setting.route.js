// Đường dẫn /admin/setting/... (bản Thiết kế mục 4.2; GET trang form theo đề xuất số 5).
// Mỗi route khai báo quyền ngay sau đường dẫn, trước Joi.
const router = require("express").Router();
const settingController = require("../../controllers/admin/setting.controller");
const roleController = require("../../controllers/admin/role.controller");
const accountController = require("../../controllers/admin/account.controller");
const roleValidate = require("../../validates/role.validate");
const accountValidate = require("../../validates/account.validate");
const settingValidate = require("../../validates/setting.validate");
const { uploadFields, uploadSingle } = require("../../middlewares/upload.middleware");
const { validate } = require("../../middlewares/validate.middleware");
const { requirePermission } = require("../../middlewares/permission.middleware");
const { asyncHandler } = require("../../helpers/async-handler.helper");

// Cài đặt chung: ai có một trong ba quyền đều mở được, trang chỉ hiện thẻ đúng quyền.
router.get("/list", requirePermission("setting-view", "account-manage", "role-manage"), settingController.list);

// Thông tin website (UC26): xem cần setting-view, sửa cần setting-edit (kể cả gọi thẳng API).
// Quyền đứng trước multer (logo, favicon) và Joi.
router.get("/website-info", requirePermission("setting-view"), asyncHandler(settingController.websiteInfo));
router.patch("/website-info", requirePermission("setting-edit"),
  uploadFields([{ name: "logo", maxCount: 1 }, { name: "favicon", maxCount: 1 }]),
  validate(settingValidate.websiteInfo), asyncHandler(settingController.update));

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
router.post("/account-admin/create", accountManage, uploadSingle("avatar"), validate(accountValidate.create), asyncHandler(accountController.create));
router.get("/account-admin/edit/:id", accountManage, asyncHandler(accountController.editPage));
router.patch("/account-admin/edit/:id", accountManage, uploadSingle("avatar"), validate(accountValidate.update), asyncHandler(accountController.update));

module.exports = router;
