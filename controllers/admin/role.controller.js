// RoleController (CLS-05): quản lý nhóm quyền (UC25, màn hình A16).
// list/create/update theo sơ đồ lớp; createPage/editPage là trang form (GET).
const accountService = require("../../services/account.service");
const { PERMISSION_GROUPS } = require("../../config/permission");

const LIST_URL = "/admin/setting/role/list";

// GET /admin/setting/role/list?keyword=
module.exports.list = async (req, res) => {
  const keyword = typeof req.query.keyword === "string" ? req.query.keyword : "";
  const rows = await accountService.listRoles(keyword);

  res.render("admin/pages/role-list", {
    pageTitle: "Nhóm quyền",
    activeMenu: "setting",
    keyword,
    rows,
    myRoleId: String(req.role._id)
  });
};

// GET /admin/setting/role/create
module.exports.createPage = (req, res) => {
  res.render("admin/pages/role-form", {
    pageTitle: "Thêm nhóm quyền",
    activeMenu: "setting",
    permissionGroups: PERMISSION_GROUPS,
    roleData: { name: "", description: "", permissions: [] },
    formAction: "/admin/setting/role/create",
    formMethod: "POST"
  });
};

// POST /admin/setting/role/create (body đã qua Joi)
module.exports.create = async (req, res) => {
  const role = await accountService.saveRole(req.body, req.account);
  res.json({ code: "success", message: `Đã tạo nhóm quyền ${role.name}.`, redirect: LIST_URL });
};

// GET /admin/setting/role/edit/:id
module.exports.editPage = async (req, res) => {
  const role = await accountService.getRole(req.params.id);
  res.render("admin/pages/role-form", {
    pageTitle: "Sửa nhóm quyền",
    activeMenu: "setting",
    permissionGroups: PERMISSION_GROUPS,
    roleData: role,
    isMyRole: String(role._id) === String(req.role._id),
    formAction: `/admin/setting/role/edit/${role._id}`,
    formMethod: "PATCH"
  });
};

// PATCH /admin/setting/role/edit/:id (body đã qua Joi)
module.exports.update = async (req, res) => {
  const role = await accountService.saveRole(req.body, req.account, req.params.id);
  res.json({
    code: "success",
    message: `Đã lưu nhóm quyền ${role.name}. Tài khoản trong nhóm nhận quyền mới từ lần thao tác tiếp theo.`,
    redirect: LIST_URL
  });
};
