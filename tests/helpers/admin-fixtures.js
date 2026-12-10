// Dữ liệu giả dùng chung cho test phần quản trị: tài khoản thật của Mongoose (có checkPassword,
// can) với nhóm quyền đã "populate", không cần MongoDB.
// Dùng jest.requireActual vì file test thường jest.mock model AccountAdmin.
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const AccountAdmin = jest.requireActual("../../models/account-admin.model");
const Role = jest.requireActual("../../models/role.model");
const { DEFAULT_ROLES } = require("../../config/permission");

const TEST_SECRET = "khoa-bi-mat-chi-de-test";
const PASSWORD = "Matkhau123";
// Băm 4 vòng cho test chạy nhanh (thật dùng 10 vòng).
const PASSWORD_HASH = bcrypt.hashSync(PASSWORD, 4);

// Tài khoản thuộc một trong 5 nhóm mặc định, ví dụ makeAccount("Bán hàng").
const makeAccount = (roleName = "Quản trị", overrides = {}) => {
  const preset = DEFAULT_ROLES.find((r) => r.name === roleName) || { name: roleName, permissions: [] };
  const role = new Role({ name: preset.name, permissions: overrides.permissions || preset.permissions });
  return new AccountAdmin({
    fullName: `Nhân viên ${roleName}`,
    email: `${roleName.normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase()}@travelxhunter.test`,
    password: PASSWORD_HASH,
    role: role,
    status: overrides.status || "active"
  });
};

// Thay AccountAdmin.findOne(...).populate(...) của model đã jest.mock bằng kết quả cho trước.
const mockFindOne = (model, result) => {
  model.findOne.mockReturnValue({ populate: jest.fn().mockResolvedValue(result) });
};

// Cookie đăng nhập hợp lệ của một tài khoản (giống cookie server đặt khi đăng nhập).
const tokenCookie = (account, secret = TEST_SECRET, options = { expiresIn: "1d" }) => {
  return `token=${jwt.sign({ id: account.id, email: account.email }, secret, options)}`;
};

module.exports = { TEST_SECRET, PASSWORD, makeAccount, mockFindOne, tokenCookie };
