// CatalogService (CLS-05): nghiệp vụ danh mục (UC14) và tour (UC15) của trang quản trị.
// Controller chỉ nhận request, gọi các hàm ở đây, trả JSON hoặc trang.
const Category = require("../models/category.model");
// Model tài khoản: populate("updatedBy") và ô lọc "Người tạo".
const AccountAdmin = require("../models/account-admin.model");
const AppError = require("../helpers/app-error.helper");
const uploadService = require("./upload.service");
const { slugify, escapeRegex } = require("../helpers/string.helper");
const { cleanHtml } = require("../helpers/html.helper");
const { flattenTree, descendantIds } = require("../helpers/category.helper");
const { paginate } = require("../helpers/pagination.helper");
const { parseDateVN, endOfDayVN } = require("../helpers/date.helper");
const { RECORD_STATUS } = require("../config/enum");

const DUPLICATE_KEY = 11000; // mã lỗi MongoDB khi vi phạm index unique
const SLUG_TAKEN = "Tên này trùng đường dẫn với danh mục khác!";

// ---------- Danh mục (UC14) ----------

const CATEGORY_PAGE_SIZE = 20;
const isObjectId = (value) => typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

// Điều kiện lọc chung cho danh mục và tour: trạng thái, người tạo, khoảng ngày tạo, từ khóa.
// Tham số lấy từ req.query nên chỉ nhận giá trị đúng kiểu, đúng danh sách (chống NoSQL injection, Y4);
// từ khóa được thoát ký tự đặc biệt trước khi đưa vào RegExp (Y1).
const buildListFilter = ({ keyword, status, createdBy, dateFrom, dateTo } = {}, keywordFields = ["name"]) => {
  const filter = { deleted: false };
  if (RECORD_STATUS.includes(status)) {
    filter.status = status;
  }
  if (isObjectId(createdBy)) {
    filter.createdBy = createdBy;
  }
  const from = parseDateVN(dateFrom);
  const to = parseDateVN(dateTo);
  if (from || to) {
    filter.createdAt = {};
    if (from) {
      filter.createdAt.$gte = from;
    }
    if (to) {
      filter.createdAt.$lte = endOfDayVN(to); // hết ngày "đến ngày"
    }
  }
  const q = typeof keyword === "string" ? keyword.trim() : "";
  if (q) {
    const regex = new RegExp(escapeRegex(q), "i");
    filter.$or = keywordFields.map((field) => ({ [field]: regex }));
  }
  return filter;
};

// Danh sách danh mục theo thứ tự cây (cha rồi tới con), kèm người sửa (UC14 bước 1),
// có lọc, tìm kiếm và phân trang. Số danh mục ít nên lấy hết các bản ghi khớp bộ lọc,
// xếp theo cây rồi cắt trang trong bộ nhớ (giữ được thứ tự cha – con).
module.exports.listCategories = async (query = {}) => {
  const categories = await Category.find(buildListFilter(query)).populate("updatedBy", "fullName");
  const rows = flattenTree(categories);
  const pagination = paginate(rows.length, query.page, CATEGORY_PAGE_SIZE);
  return { rows: rows.slice(pagination.skip, pagination.skip + pagination.limit), pagination };
};

// Nhân viên đã tạo danh mục, cho ô lọc "Người tạo".
module.exports.categoryCreators = async () => {
  const ids = await Category.distinct("createdBy", { deleted: false });
  if (ids.length === 0) {
    return [];
  }
  return AccountAdmin.find({ _id: { $in: ids } }).select("fullName").sort({ fullName: 1 });
};

// Đổi trạng thái hoặc xóa mềm nhiều danh mục một lần (PATCH /category/change-multi).
// action: "active" | "inactive" | "delete"; ids đã qua Joi (mảng ObjectId).
// Xóa nhiều: danh mục còn con chưa xóa mà con đó không nằm trong danh sách chọn thì từ chối cả lệnh.
module.exports.changeMultiCategory = async (action, ids, actor) => {
  const categories = await Category.find({ _id: { $in: ids }, deleted: false }).select("name");
  if (categories.length === 0) {
    throw new AppError("Không tìm thấy danh mục nào trong các mục đã chọn!", 404);
  }
  const found = categories.map((c) => c._id);

  if (action === "delete") {
    const chosen = new Set(found.map(String));
    const children = await Category.find({ parentId: { $in: found }, deleted: false }).select("name parentId");
    const blocked = children.filter((child) => !chosen.has(String(child._id)));
    if (blocked.length) {
      const parents = new Set(blocked.map((child) => String(child.parentId)));
      const names = categories.filter((c) => parents.has(String(c._id))).map((c) => c.name).join(", ");
      throw new AppError(`Không xóa được vì còn danh mục con: ${names}. Hãy chọn cả danh mục con hoặc chuyển chúng đi trước!`, 409);
    }
    await Category.updateMany(
      { _id: { $in: found }, deleted: false },
      { deleted: true, deletedBy: actor._id, deletedAt: new Date() }
    );
    return found.length;
  }

  await Category.updateMany({ _id: { $in: found }, deleted: false }, { status: action, updatedBy: actor._id });
  return found.length;
};

// Danh mục cho ô chọn "Danh mục cha" (theo thứ tự cây). Khi sửa: bỏ chính nó và các con
// cháu của nó ra khỏi danh sách, để cây không bị vòng (UC14 luồng 3a).
module.exports.categoryOptions = async (excludeId = null) => {
  const categories = await Category.find({ deleted: false }).select("name parentId position");
  const excluded = excludeId ? descendantIds(categories, excludeId) : new Set();
  return flattenTree(categories).filter((row) => !excluded.has(String(row.category._id)));
};

// Danh mục theo id (chưa xóa), không có thì báo 404.
module.exports.getCategory = async (id) => {
  const category = await Category.findOne({ _id: id, deleted: false });
  if (!category) {
    throw new AppError("Không tìm thấy danh mục!", 404);
  }
  return category;
};

// Danh mục cha phải tồn tại, và khi sửa thì không được là chính nó hay con cháu của nó
// (lỗi Y8 của code mẫu: chọn cha là chính mình làm cây bị vòng, trang khách lặp vô hạn).
const checkParent = async (parentId, id) => {
  if (!parentId) {
    return;
  }
  if (id && String(parentId) === String(id)) {
    throw new AppError("Danh mục cha không được là chính nó!", 400);
  }
  if (!(await Category.findOne({ _id: parentId, deleted: false }))) {
    throw new AppError("Danh mục cha không tồn tại!", 400);
  }
  if (id) {
    const all = await Category.find({ deleted: false }).select("parentId");
    if (descendantIds(all, id).has(String(parentId))) {
      throw new AppError("Danh mục cha không được là danh mục con của nó!", 400);
    }
  }
};

// Tạo (không có id) hoặc sửa (có id) danh mục (CLS-05: saveCategory(data)).
// data đã qua Joi (validates/category.validate.js); actor là tài khoản đang thao tác;
// file là ảnh đại diện mới (multer), chỉ tải lên Cloudinary sau khi kiểm tra xong.
module.exports.saveCategory = async (data, actor, id = null, file = undefined) => {
  // UC14 bước 4: sinh đường dẫn từ tên và kiểm tra không trùng (luồng 4b).
  const slug = slugify(data.name);
  if (!slug) {
    throw new AppError("Tên danh mục phải có chữ hoặc số!", 400);
  }
  const duplicateFilter = { slug: slug, deleted: false };
  if (id) {
    duplicateFilter._id = { $ne: id };
  }
  if (await Category.findOne(duplicateFilter)) {
    throw new AppError(SLUG_TAKEN, 409);
  }
  await checkParent(data.parentId, id);

  const category = id ? await module.exports.getCategory(id) : null;
  const avatar = await uploadService.resolveImage(file, data.avatar, category ? category.avatar : "", "categories");
  const fields = {
    name: data.name,
    slug: slug,
    parentId: data.parentId || null,
    position: data.position,
    status: data.status,
    description: cleanHtml(data.description),
    avatar: avatar
  };

  try {
    if (!category) {
      return await Category.create({ ...fields, createdBy: actor._id, updatedBy: actor._id });
    }
    Object.assign(category, fields, { updatedBy: actor._id });
    return await category.save();
  } catch (error) {
    // Hai người lưu cùng tên đúng một lúc: index unique chặn, báo như trùng đường dẫn.
    if (error.code === DUPLICATE_KEY) {
      throw new AppError(SLUG_TAKEN, 409);
    }
    throw error;
  }
};

// Xóa mềm danh mục: chỉ đánh dấu, lưu người xóa và thời điểm (UC14 bước 6, R20).
// Danh mục còn danh mục con thì không xóa, để danh mục con không bị "mồ côi" trên menu khách.
module.exports.softDeleteCategory = async (id, actor) => {
  const category = await module.exports.getCategory(id);
  const children = await Category.countDocuments({ parentId: category._id, deleted: false });
  if (children > 0) {
    throw new AppError(`Danh mục đang có ${children} danh mục con, hãy chuyển hoặc xóa danh mục con trước!`, 409);
  }
  return category.softDelete(actor._id);
};
