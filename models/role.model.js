// Nhóm quyền (lớp Role trong CLS-02): tên, mô tả và danh sách mã quyền.
// Kế thừa AuditableEntity (plugin audit). Mỗi tài khoản nhân viên thuộc đúng một nhóm (UC25).
const mongoose = require("mongoose");
const auditPlugin = require("./plugins/audit.plugin");
const { PERMISSION_CODES } = require("../config/permission");

const schema = new mongoose.Schema({
  // unique: tên nhóm không trùng (UC25 luồng 2a); seed cũng dựa vào tên để không tạo trùng.
  name: { type: String, required: true, trim: true, unique: true },
  description: { type: String, trim: true, default: "" },
  // enum: chỉ nhận mã có trong config/permission.js, gửi mã tự bịa thì Mongoose báo lỗi.
  permissions: { type: [{ type: String, enum: PERMISSION_CODES }], default: [] }
});

schema.plugin(auditPlugin);

// Nhóm có mã quyền p không (CLS-02: Role.hasPermission(p)).
schema.methods.hasPermission = function (p) {
  return this.permissions.includes(p);
};

module.exports = mongoose.model("Role", schema, "roles");
