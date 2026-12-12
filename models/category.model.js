// Danh mục tour (lớp Category trong CLS-01), cây cha – con (ví dụ Tour trong nước → Tour miền Bắc).
// Kế thừa AuditableEntity (plugin audit): người tạo, sửa, xóa mềm.
// So với code mẫu: parent (chuỗi) đổi thành parentId (ObjectId, tên theo CLS-01, đề xuất #4),
// status có enum, slug do CatalogService sinh và kiểm tra trùng (không dùng plugin slug).
const mongoose = require("mongoose");
const auditPlugin = require("./plugins/audit.plugin");
const { RECORD_STATUS } = require("../config/enum"); // enum RecordStatus (CLS-06)
const { buildCategoryTree } = require("../helpers/category.helper");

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

// ---------- Cây danh mục cho menu trang khách ----------
// Menu có ở mọi trang khách nên giữ kết quả trong bộ nhớ 60 giây, không hỏi CSDL ở mỗi request
// (cùng cách với SettingWebsiteInfo.current()).
const TTL_MS = 60 * 1000;
let treeCache = null;
let cachedAt = 0;

// Cây các danh mục đang hoạt động, chưa xóa. Danh mục cha dừng hoạt động thì cả nhánh con không hiện.
// Không ném lỗi: CSDL trục trặc thì menu thiếu danh mục chứ trang vẫn mở được.
schema.statics.activeTree = async function () {
  try {
    if (!treeCache || Date.now() - cachedAt > TTL_MS) {
      const categories = await this.find({ deleted: false, status: "active" }).select("name slug parentId position").lean();
      treeCache = buildCategoryTree(categories);
      cachedAt = Date.now();
    }
    return treeCache;
  } catch (error) {
    console.error("Không đọc được cây danh mục:", error.message);
    return treeCache || [];
  }
};

const clearTree = () => {
  treeCache = null;
};
schema.statics.clearTreeCache = clearTree;

// Quản trị thêm, sửa, xóa, khôi phục danh mục: xóa bộ nhớ tạm để menu đổi ngay. Gắn vào schema (hook của
// Mongoose) nên không hàm nào của CatalogService phải nhớ tự gọi.
schema.post("save", clearTree);
schema.post(["updateOne", "updateMany", "deleteOne", "findOneAndUpdate", "findOneAndDelete"], clearTree);

module.exports = mongoose.model("Category", schema, "categories");
