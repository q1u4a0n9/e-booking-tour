// Đường dẫn /admin/account/...: đăng nhập (công khai), đăng xuất (bản Thiết kế mục 4.2).
// Không có /register: nhân viên không tự đăng ký (R03).
const router = require("express").Router();
const authController = require("../../controllers/admin/auth.controller");
const authValidate = require("../../validates/auth.validate");
const { validate } = require("../../middlewares/validate.middleware");
const { verifyToken } = require("../../middlewares/auth.middleware");
const { allowAnyStaff } = require("../../middlewares/permission.middleware");
const { asyncHandler } = require("../../helpers/async-handler.helper");

router.get("/login", asyncHandler(authController.loginPage));
router.post("/login", validate(authValidate.login), asyncHandler(authController.login));
router.post("/logout", verifyToken, allowAnyStaff, authController.logout);

module.exports = router;
