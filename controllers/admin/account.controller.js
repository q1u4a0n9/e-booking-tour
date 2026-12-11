// AccountController (CLS-05): quản lý tài khoản nhân viên (UC24, màn hình A15).
// list/create/update theo sơ đồ lớp; createPage/editPage là trang form (GET).
// req.file là ảnh đại diện mới (nếu có), AccountService tải lên Cloudinary sau khi kiểm tra xong.
const accountService = require("../../services/account.service");

const LIST_URL = "/admin/setting/account-admin/list";
const str = (value) => (typeof value === "string" ? value : "");

// GET /admin/setting/account-admin/list?keyword=&role=&status=
module.exports.list = async (req, res) => {
  const filter = { keyword: str(req.query.keyword), role: str(req.query.role), status: str(req.query.status) };
  const [accounts, roles] = await Promise.all([
    accountService.listAccounts(filter),
    accountService.listRoleOptions()
  ]);

  res.render("admin/pages/account-list", {
    pageTitle: "Tài khoản nhân viên",
    activeMenu: "setting",
    accounts,
    roles,
    filter,
    myId: String(req.account._id)
  });
};

const renderForm = async (res, title, accountData, formAction, formMethod, isSelf) => {
  res.render("admin/pages/account-form", {
    pageTitle: title,
    activeMenu: "setting",
    roles: await accountService.listRoleOptions(),
    accountData,
    formAction,
    formMethod,
    isSelf
  });
};

// GET /admin/setting/account-admin/create
module.exports.createPage = (req, res) => renderForm(
  res, "Thêm tài khoản",
  { fullName: "", email: "", phone: "", role: "", status: "active", avatar: "" },
  "/admin/setting/account-admin/create", "POST", false
);

// POST /admin/setting/account-admin/create (body đã qua Joi)
module.exports.create = async (req, res) => {
  const account = await accountService.saveAccount(req.body, req.account, null, req.file);
  res.json({ code: "success", message: `Đã tạo tài khoản ${account.email}.`, redirect: LIST_URL });
};

// GET /admin/setting/account-admin/edit/:id
module.exports.editPage = async (req, res) => {
  const account = await accountService.getAccount(req.params.id);
  const isSelf = String(account._id) === String(req.account._id);
  await renderForm(res, "Sửa tài khoản", account, `/admin/setting/account-admin/edit/${account._id}`, "PATCH", isSelf);
};

// PATCH /admin/setting/account-admin/edit/:id: sửa thông tin, hoặc chỉ gửi status để khóa/mở khóa.
module.exports.update = async (req, res) => {
  const account = await accountService.saveAccount(req.body, req.account, req.params.id, req.file);
  const onlyStatus = Object.keys(req.body).length === 1 && req.body.status;
  const message = onlyStatus
    ? (account.status === "active" ? `Đã mở khóa tài khoản ${account.email}.` : `Đã khóa tài khoản ${account.email}.`)
    : "Đã lưu tài khoản.";
  res.json({ code: "success", message, redirect: LIST_URL });
};
