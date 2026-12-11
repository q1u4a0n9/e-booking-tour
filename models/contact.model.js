// Email đăng ký nhận tin (lớp Contact trong CLS-02, collection contacts). Khách để lại ở footer (UC08),
// quản trị xem, xóa ở UC27 (GĐ7). Kế thừa AuditableEntity: xóa mềm, lưu người xóa (quyền contact-delete).
// createdAt (BaseEntity) là thời điểm đăng ký; đăng ký lại email đã bị xóa thì khôi phục và ghi thời điểm mới.
const mongoose = require("mongoose");
const auditPlugin = require("./plugins/audit.plugin");

const schema = new mongoose.Schema({
  // unique tính cả email đã xóa mềm: đăng ký lại thì khôi phục bản ghi cũ, không tạo bản thứ hai (UC08 luồng 3b).
  email: { type: String, required: true, trim: true, lowercase: true, unique: true }
});

schema.plugin(auditPlugin);

module.exports = mongoose.model("Contact", schema, "contacts");
