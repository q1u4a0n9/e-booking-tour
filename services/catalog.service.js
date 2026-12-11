// CatalogService (CLS-05): nghiệp vụ danh mục (UC14) và tour (UC15) của trang quản trị.
// Controller chỉ nhận request, gọi các hàm ở đây, trả JSON hoặc trang.
const Category = require("../models/category.model");
const AppError = require("../helpers/app-error.helper");
const uploadService = require("./upload.service");
const { slugify } = require("../helpers/string.helper");
const { cleanHtml } = require("../helpers/html.helper");
const { flattenTree, descendantIds } = require("../helpers/category.helper");
// Nạp model tài khoản để populate("updatedBy") tìm thấy model được tham chiếu.
require("../models/account-admin.model");

const DUPLICATE_KEY = 11000; // mã lỗi MongoDB khi vi phạm index unique
const SLUG_TAKEN = "Tên này trùng đường dẫn với danh mục khác!";

// ---------- Danh mục (UC14) ----------

// Danh sách danh mục theo thứ tự cây (cha rồi tới con), kèm người sửa (UC14 bước 1).
module.exports.listCategories = async () => {
  const categories = await Category.find({ deleted: false }).populate("updatedBy", "fullName");
  return flattenTree(categories);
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
