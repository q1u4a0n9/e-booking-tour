// SettingController (CLS-05). GĐ2 có trang "Cài đặt chung" (A17): các thẻ dẫn tới
// Thông tin website, Tài khoản nhân viên, Nhóm quyền, chỉ hiện thẻ nhân viên có quyền.
// websiteInfo(), update() (UC26) làm ở GĐ3.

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
