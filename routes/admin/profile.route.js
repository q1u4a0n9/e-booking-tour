// Đường dẫn /admin/profile/...: hồ sơ cá nhân, đổi mật khẩu (UC13, bản Thiết kế mục 4.2).
// Mọi nhân viên đã đăng nhập đều dùng được (allowAnyStaff), chỉ sửa được tài khoản của chính mình.
const router = require("express").Router();
const profileController = require("../../controllers/admin/profile.controller");
const profileValidate = require("../../validates/profile.validate");
const { validate } = require("../../middlewares/validate.middleware");
const { allowAnyStaff } = require("../../middlewares/permission.middleware");
const { uploadSingle } = require("../../middlewares/upload.middleware");
const { asyncHandler } = require("../../helpers/async-handler.helper");

router.get("/edit", allowAnyStaff, profileController.editPage);
// Ảnh đại diện (ô "avatar"): multer đứng sau allowAnyStaff, trước Joi.
router.patch("/edit", allowAnyStaff, uploadSingle("avatar"), validate(profileValidate.edit), asyncHandler(profileController.edit));
router.patch("/change-password", allowAnyStaff, validate(profileValidate.changePassword), asyncHandler(profileController.changePassword));

module.exports = router;
