// ProfileController (CLS-05): hồ sơ cá nhân, đổi mật khẩu của nhân viên đang đăng nhập (UC13, màn hình A19).
// edit(), changePassword() theo sơ đồ lớp (PATCH); editPage() là trang (GET).
// Luôn dùng req.account (lấy từ cookie đăng nhập), không nhận id trên URL: không sửa được hồ sơ người khác.
const accountService = require("../../services/account.service");
const uploadService = require("../../services/upload.service");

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

// PATCH /admin/profile/edit: body đã qua Joi (validates/profile.validate.js); req.file là ảnh
// đại diện mới (nếu có), chỉ tải lên Cloudinary sau khi dữ liệu đã hợp lệ.
module.exports.edit = async (req, res) => {
  const avatar = await uploadService.resolveImage(req.file, req.body.avatar, req.account.avatar, "avatars");
  await accountService.updateProfile(req.account._id, { ...req.body, avatar });
  res.json({ code: "success", message: "Đã lưu hồ sơ" });
};

// PATCH /admin/profile/change-password
module.exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  await accountService.changePassword(req.account._id, currentPassword, newPassword);
  res.json({ code: "success", message: "Đã đổi mật khẩu" });
};
