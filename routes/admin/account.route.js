// Đường dẫn /admin/account/...: đăng nhập, quên mật khẩu (công khai), đăng xuất (bản Thiết kế mục 4.2).
// Không có /register: nhân viên không tự đăng ký (R03).
const router = require("express").Router();
const authController = require("../../controllers/admin/auth.controller");
const authValidate = require("../../validates/auth.validate");
const { validate } = require("../../middlewares/validate.middleware");
const { verifyToken, verifyResetToken } = require("../../middlewares/auth.middleware");
const { allowAnyStaff } = require("../../middlewares/permission.middleware");
const { asyncHandler } = require("../../helpers/async-handler.helper");

router.get("/login", asyncHandler(authController.loginPage));
router.post("/login", validate(authValidate.login), asyncHandler(authController.login));
router.post("/logout", verifyToken, allowAnyStaff, authController.logout);

// Quên mật khẩu bằng OTP (UC12): 3 bước trên một trang.
router.get("/forgot-password", asyncHandler(authController.forgotPasswordPage));
router.post("/forgot-password", validate(authValidate.forgotPassword), asyncHandler(authController.forgotPassword));
router.post("/otp-password", validate(authValidate.otpPassword), asyncHandler(authController.verifyOtp));
// Chỉ qua khi có phiên tạm sau OTP (cookie resetToken), không cần đăng nhập.
router.post("/reset-password", verifyResetToken, validate(authValidate.resetPassword), asyncHandler(authController.resetPassword));

module.exports = router;
