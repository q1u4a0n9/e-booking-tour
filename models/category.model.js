// Danh mục tour (lớp Category trong CLS-01), cây cha – con (ví dụ Tour trong nước → Tour miền Bắc).
// Kế thừa AuditableEntity (plugin audit): người tạo, sửa, xóa mềm.
// So với code mẫu: parent (chuỗi) đổi thành parentId (ObjectId, tên theo CLS-01, đề xuất #4),
// status có enum, slug do CatalogService sinh và kiểm tra trùng (không dùng plugin slug).
const mongoose = require("mongoose");
const auditPlugin = require("./plugins/audit.plugin");
const { RECORD_STATUS } = require("../config/enum"); // enum RecordStatus (CLS-06)

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  // null: danh mục gốc. Không được là chính nó hoặc con cháu của nó (CatalogService kiểm tra).
  parentId: { type: mongoose.Schema.Types.ObjectId, ref: "Category", default: null },
  position: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: RECORD_STATUS, default: "active" },
  avatar: { type: String, default: "" },
  description: { type: String, default: "" },
  slug: { type: String, required: true }
});

schema.plugin(auditPlugin);

// slug không trùng giữa các danh mục CHƯA xóa (bản Thiết kế mục 2.4). Dùng partial index
// để danh mục đã xóa mềm không giữ chỗ đường dẫn mãi mãi: tạo lại tên đó vẫn được.
schema.index({ slug: 1 }, { unique: true, partialFilterExpression: { deleted: false } });

// Danh mục con trực tiếp, xếp theo vị trí (CLS-01: Category.getChildren()).
schema.methods.getChildren = function () {
  return this.constructor.find({ parentId: this._id, deleted: false }).sort({ position: 1, createdAt: 1 });
};

module.exports = mongoose.model("Category", schema, "categories");
