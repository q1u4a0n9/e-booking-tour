// Plugin Mongoose hiện thực hai lớp cha trừu tượng trong sơ đồ lớp CLS-01, CLS-02
// (bản Thiết kế mục 2.6):
//   BaseEntity      : id, createdAt, updatedAt  (Mongoose tự sinh khi bật timestamps)
//   AuditableEntity : createdBy, updatedBy, deleted, deletedBy, deletedAt,
//                     softDelete(by), restore()
// Model kế thừa AuditableEntity (Category, Tour, Departure, Order, AccountAdmin,
// Role, Contact) chỉ cần: schema.plugin(auditPlugin).
// Model chỉ kế thừa BaseEntity (Passenger, Payment, CancelRequest, Refund)
// không dùng plugin này, chỉ khai báo { timestamps: true }.
//
// Code mẫu khai báo lại createdBy, updatedBy... kiểu String trong từng model;
// ở đây gom một chỗ và dùng ObjectId tham chiếu tài khoản nhân viên (AccountAdmin).
const mongoose = require("mongoose");

const accountRef = { type: mongoose.Schema.Types.ObjectId, ref: "AccountAdmin" };

module.exports = function auditPlugin(schema) {
  // BaseEntity: tự thêm và tự cập nhật createdAt, updatedAt.
  schema.set("timestamps", true);

  // AuditableEntity: ai tạo, ai sửa, xóa mềm.
  schema.add({
    createdBy: accountRef,
    updatedBy: accountRef,
    deleted: { type: Boolean, default: false },
    deletedBy: accountRef,
    deletedAt: Date
  });

  // Xóa mềm: chỉ đánh dấu, dữ liệu vẫn còn để khôi phục và đối soát (R20).
  // by: _id của nhân viên thực hiện.
  schema.methods.softDelete = function (by) {
    this.deleted = true;
    this.deletedBy = by;
    this.deletedAt = new Date();
    return this.save();
  };

  // Khôi phục từ thùng rác.
  schema.methods.restore = function () {
    this.deleted = false;
    this.deletedBy = undefined;
    this.deletedAt = undefined;
    return this.save();
  };
};
