// ProfileController (CLS-05): hồ sơ cá nhân, đổi mật khẩu của nhân viên đang đăng nhập (UC13, màn hình A19).
// edit(), changePassword() theo sơ đồ lớp (PATCH); editPage() là trang (GET).
// Luôn dùng req.account (lấy từ cookie đăng nhập), không nhận id trên URL: không sửa được hồ sơ người khác.
// Ảnh đại diện (Cloudinary) làm cùng UploadService ở GĐ3.
const accountService = require("../../services/account.service");

// GET /admin/profile/edit
module.exports.editPage = (req, res) => {
  const me = req.account;
  res.render("admin/pages/profile", {
    pageTitle: "Thông tin cá nhân",
    activeMenu: "profile",
    profile: { fullName: me.fullName, email: me.email, phone: me.phone, status: me.status, avatar: me.avatar },
    roleName: req.role.name
  });
};

// PATCH /admin/profile/edit: body đã qua Joi (validates/profile.validate.js).
module.exports.edit = async (req, res) => {
  await accountService.updateProfile(req.account._id, req.body);
  res.json({ code: "success", message: "Đã lưu hồ sơ" });
};

// PATCH /admin/profile/change-password
module.exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  await accountService.changePassword(req.account._id, currentPassword, newPassword);
  res.json({ code: "success", message: "Đã đổi mật khẩu" });
};
