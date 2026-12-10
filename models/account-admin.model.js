// Tài khoản nhân viên (lớp AccountAdmin trong CLS-02). Kế thừa AuditableEntity (plugin audit).
// Không bao giờ xóa tài khoản để giữ dấu người đã thao tác (UC24): chỉ khóa (status inactive).
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const auditPlugin = require("./plugins/audit.plugin");
// Nạp model Role để populate("role") luôn tìm thấy model được tham chiếu.
require("./role.model");

const ACCOUNT_STATUS = ["active", "inactive"]; // enum AccountStatus (CLS-06)

const schema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true },
  // unique: index đăng nhập (bản Thiết kế mục 2.4); lowercase để "A@x.vn" và "a@x.vn" là một.
  email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  phone: { type: String, trim: true, default: "" },
  // Chỉ lưu chuỗi đã băm bằng bcrypt (helpers/password.helper.js), không bao giờ lưu mật khẩu thật.
  password: { type: String, required: true },
  avatar: { type: String, default: "" },
  positionCompany: { type: String, trim: true, default: "" },
  // Code mẫu lưu role là chuỗi; ở đây là ObjectId tham chiếu Role để populate được (DB-01).
  role: { type: mongoose.Schema.Types.ObjectId, ref: "Role", required: true },
  status: { type: String, enum: ACCOUNT_STATUS, default: "active" }
});

schema.plugin(auditPlugin);

// So mật khẩu người dùng gõ với chuỗi băm đã lưu (CLS-02: checkPassword(raw)).
// bcrypt.compare tự lấy salt nằm trong chuỗi băm nên không cần lưu salt riêng.
schema.methods.checkPassword = function (raw) {
  if (typeof raw !== "string" || !this.password) {
    return Promise.resolve(false);
  }
  return bcrypt.compare(raw, this.password);
};

// Điểm kiểm tra quyền duy nhất phía server (CLS-02: can(permission), bản Thiết kế mục 1.3).
// Cần role đã populate (middleware xác thực nạp sẵn). Tài khoản bị khóa thì không làm được gì.
schema.methods.can = function (permission) {
  if (this.status !== "active") {
    return false;
  }
  const role = this.role;
  if (!role || typeof role.hasPermission !== "function") {
    return false;
  }
  return role.hasPermission(permission);
};

module.exports = mongoose.model("AccountAdmin", schema, "accounts-admin");
module.exports.ACCOUNT_STATUS = ACCOUNT_STATUS;
