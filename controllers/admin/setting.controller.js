// SettingController (CLS-05). Trang "Cài đặt chung" (A17): các thẻ dẫn tới Thông tin website,
// Tài khoản nhân viên, Nhóm quyền, chỉ hiện thẻ nhân viên có quyền.
// websiteInfo(), update(): Thông tin website (UC26), logo/favicon đưa lên Cloudinary qua UploadService.
const SettingWebsiteInfo = require("../../models/setting-website-info.model");
const uploadService = require("../../services/upload.service");
const settingMiddleware = require("../../middlewares/setting.middleware");
const { BANKS } = require("../../config/banks");

// GET /admin/setting/list
module.exports.list = (req, res) => {
  const can = (code) => req.account.can(code);
  const cards = [
    can("setting-view") && { href: "/admin/setting/website-info", icon: "fa-globe", title: "Thông tin website", desc: "Tên, liên hệ, logo, thông tin chuyển khoản hiện ở trang khách" },
    can("account-manage") && { href: "/admin/setting/account-admin/list", icon: "fa-users", title: "Tài khoản nhân viên", desc: "Tạo, sửa, khóa tài khoản; gán nhóm quyền" },
    can("role-manage") && { href: "/admin/setting/role/list", icon: "fa-user-shield", title: "Nhóm quyền", desc: "Phân quyền theo mã quyền" }
  ].filter(Boolean);

  res.render("admin/pages/setting-list", { pageTitle: "Cài đặt chung", activeMenu: "setting", cards });
};

// GET /admin/setting/website-info (setting-view). Chỉ có setting-view thì form ở chế độ chỉ xem (UC26 luồng 1a).
module.exports.websiteInfo = async (req, res) => {
  res.render("admin/pages/setting-website", {
    pageTitle: "Thông tin website",
    activeMenu: "setting",
    info: await settingMiddleware.load(),
    banks: BANKS,
    readOnly: !req.account.can("setting-edit")
  });
};

// PATCH /admin/setting/website-info (setting-edit): body đã qua Joi; req.files: logo, favicon.
// Chỉ có một bản ghi: chưa có thì tạo (upsert). Lưu xong xóa bộ nhớ tạm để trang khách,
// email dùng thông tin mới ngay (UC26 bước 4).
module.exports.update = async (req, res) => {
  const current = (await SettingWebsiteInfo.findOne()) || {};
  const files = req.files || {};
  const logo = await uploadService.resolveImage((files.logo || [])[0], req.body.logo, current.logo || "", "website");
  const favicon = await uploadService.resolveImage((files.favicon || [])[0], req.body.favicon, current.favicon || "", "website");
  const { websiteName, phone, email, address, officeHours, bankName, bankAccount, bankOwner } = req.body;

  await SettingWebsiteInfo.findOneAndUpdate(
    {},
    { $set: { websiteName, phone, email, address, officeHours, bankName, bankAccount, bankOwner, logo, favicon, updatedBy: req.account._id } },
    { upsert: true, new: true, runValidators: true }
  );
  settingMiddleware.clearCache();
  res.json({ code: "success", message: "Đã lưu thông tin website." });
};
