// CatalogService (CLS-05): nghiệp vụ danh mục (UC14) và tour (UC15) của trang quản trị.
// Controller chỉ nhận request, gọi các hàm ở đây, trả JSON hoặc trang.
const Category = require("../models/category.model");
const Tour = require("../models/tour.model");
const City = require("../models/city.model");
const Departure = require("../models/departure.model");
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
  const [categories, counts] = await Promise.all([
    Category.find(buildListFilter(query)).populate("updatedBy", "fullName"),
    // Số tour (chưa vào thùng rác) của từng danh mục: cột "Số tour", báo trước khi xóa (UC14 luồng 6a).
    Tour.aggregate([
      { $match: { deleted: false } },
      { $group: { _id: "$categoryId", count: { $sum: 1 } } }
    ])
  ]);
  const tourCount = new Map(counts.map((c) => [String(c._id), c.count]));
  const rows = flattenTree(categories).map((row) => ({ ...row, tourCount: tourCount.get(String(row.category._id)) || 0 }));
  const pagination = paginate(rows.length, query.page, CATEGORY_PAGE_SIZE);
  return { rows: rows.slice(pagination.skip, pagination.skip + pagination.limit), pagination };
};

// Nhân viên đã tạo bản ghi (danh mục hoặc tour), cho ô lọc "Người tạo".
const creatorsOf = async (Model) => {
  const ids = await Model.distinct("createdBy", { deleted: false });
  if (ids.length === 0) {
    return [];
  }
  return AccountAdmin.find({ _id: { $in: ids } }).select("fullName").sort({ fullName: 1 });
};

module.exports.categoryCreators = () => creatorsOf(Category);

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

// ---------- Tour (UC15) ----------

const TOUR_PAGE_SIZE = 10;
const TOUR_CODE_TAKEN = "Mã tour đã tồn tại!";

module.exports.tourCreators = () => creatorsOf(Tour);

// Tour (chưa vào thùng rác) cho ô lọc ở trang Lịch khởi hành.
module.exports.tourOptions = () => Tour.find({ deleted: false }).select("code name").sort({ code: 1 });

// Thành phố cho ô chọn điểm khởi hành (dữ liệu nạp bằng yarn seed).
module.exports.cityOptions = () => City.find().sort({ name: 1 });

// Danh sách tour (chưa vào thùng rác): lọc theo danh mục (gồm cả danh mục con), trạng thái,
// người tạo, ngày tạo; tìm theo tên hoặc mã; phân trang bằng skip/limit của Mongo.
module.exports.listTours = async (query = {}) => {
  const filter = buildListFilter(query, ["name", "code"]);
  if (isObjectId(query.categoryId)) {
    const categories = await Category.find({ deleted: false }).select("parentId");
    filter.categoryId = { $in: [...descendantIds(categories, query.categoryId)] };
  }
  const total = await Tour.countDocuments(filter);
  const pagination = paginate(total, query.page, TOUR_PAGE_SIZE);
  const tours = await Tour.find(filter)
    .populate("categoryId", "name")
    .populate("updatedBy", "fullName")
    .sort({ position: 1, createdAt: -1 })
    .skip(pagination.skip)
    .limit(pagination.limit);
  return { tours, pagination };
};

// Tour theo id (chưa vào thùng rác), không có thì báo 404.
module.exports.getTour = async (id) => {
  const tour = await Tour.findOne({ _id: id, deleted: false });
  if (!tour) {
    throw new AppError("Không tìm thấy tour!", 404);
  }
  return tour;
};

// Tạo (không có id) hoặc sửa (có id) tour (CLS-05: saveTour(data)).
// data đã qua Joi (validates/tour.validate.js); files: { avatar: [file], images: [file...] } của multer.
// Kiểm tra mã, danh mục, điểm khởi hành xong mới tải ảnh lên Cloudinary.
module.exports.saveTour = async (data, actor, id = null, files = {}) => {
  const tour = id ? await module.exports.getTour(id) : null;
  const code = tour ? tour.code : data.code; // sửa thì giữ mã cũ (mã lịch khởi hành sinh theo mã tour)

  if (!tour && await Tour.findOne({ code: code })) {
    throw new AppError(TOUR_CODE_TAKEN, 409);
  }
  if (!(await Category.findOne({ _id: data.categoryId, deleted: false }))) {
    throw new AppError("Danh mục không tồn tại!", 400);
  }
  if (await City.countDocuments({ _id: { $in: data.locations } }) !== data.locations.length) {
    throw new AppError("Điểm khởi hành không tồn tại!", 400);
  }

  const images = await uploadService.resolveImages(files.images || [], data.images, tour ? tour.images : [], "tours");
  const avatar = await uploadService.resolveImage((files.avatar || [])[0], data.avatar, tour ? tour.avatar : "", "tours");
  const fields = {
    name: data.name,
    // Đường dẫn = tên không dấu + mã tour: luôn khác nhau vì mã tour không trùng.
    slug: `${slugify(data.name) || "tour"}-${code.toLowerCase()}`,
    categoryId: data.categoryId,
    position: data.position,
    status: data.status,
    locations: data.locations,
    destination: data.destination,
    time: data.time,
    vehicle: data.vehicle,
    domestic: data.domestic,
    // Không chọn ảnh đại diện thì lấy ảnh đầu của album (như FE-preview).
    avatar: avatar || images[0] || "",
    images: images,
    information: cleanHtml(data.information),
    schedules: data.schedules.map((day, index) => ({
      day: index + 1,
      title: day.title,
      description: cleanHtml(day.description)
    }))
  };

  try {
    if (!tour) {
      return await Tour.create({ ...fields, code: code, createdBy: actor._id, updatedBy: actor._id });
    }
    Object.assign(tour, fields, { updatedBy: actor._id });
    return await tour.save();
  } catch (error) {
    if (error.code === DUPLICATE_KEY) {
      throw new AppError(TOUR_CODE_TAKEN, 409);
    }
    throw error;
  }
};

// Xóa mềm tour: chuyển vào thùng rác, lưu người xóa và thời điểm (UC15 bước 5–6, CLS-05: softDelete(id)).
module.exports.softDelete = async (id, actor) => {
  const tour = await module.exports.getTour(id);
  return tour.softDelete(actor._id);
};

// Đổi trạng thái hoặc chuyển vào thùng rác nhiều tour (PATCH /tour/change-multi).
module.exports.changeMultiTour = async (action, ids, actor) => {
  const filter = { _id: { $in: ids }, deleted: false };
  const update = action === "delete"
    ? { deleted: true, deletedBy: actor._id, deletedAt: new Date() }
    : { status: action, updatedBy: actor._id };
  const result = await Tour.updateMany(filter, update);
  if (result.matchedCount === 0) {
    throw new AppError("Không tìm thấy tour nào trong các mục đã chọn!", 404);
  }
  return result.matchedCount;
};

// ---------- Thùng rác tour (UC15 bước 7) ----------

// Tour đã xóa mềm, tìm theo tên hoặc mã, mới xóa đứng trước.
module.exports.listTrash = async (query = {}) => {
  const filter = { deleted: true };
  const q = typeof query.keyword === "string" ? query.keyword.trim() : "";
  if (q) {
    const regex = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ name: regex }, { code: regex }];
  }
  const total = await Tour.countDocuments(filter);
  const pagination = paginate(total, query.page, TOUR_PAGE_SIZE);
  const tours = await Tour.find(filter)
    .populate("deletedBy", "fullName")
    .sort({ deletedAt: -1 })
    .skip(pagination.skip)
    .limit(pagination.limit);
  return { tours, pagination };
};

// Tour trong thùng rác theo id, không có thì báo 404.
const getTrashedTour = async (id) => {
  const tour = await Tour.findOne({ _id: id, deleted: true });
  if (!tour) {
    throw new AppError("Không tìm thấy tour trong thùng rác!", 404);
  }
  return tour;
};

// Khôi phục tour từ thùng rác (CLS-05: restore(id)). status "inactive": khôi phục và dừng hoạt động
// luôn (gợi ý của R08 khi tour đã có đơn mà muốn ngừng bán).
module.exports.restore = async (id, actor, status = undefined) => {
  const tour = await getTrashedTour(id);
  if (status) {
    tour.status = status;
  }
  tour.updatedBy = actor._id;
  return tour.restore();
};

// Xóa vĩnh viễn tour trong thùng rác cùng các lịch khởi hành của nó (CLS-05: destroy(id)).
// R08, UC15 luồng 7a: tour đã có đơn thì từ chối, gợi ý khôi phục rồi chuyển "Dừng hoạt động".
module.exports.destroy = async (id) => {
  const tour = await getTrashedTour(id);
  if (await tour.hasOrders()) {
    throw new AppError(`Tour ${tour.code} đã có đơn đặt nên không được xóa vĩnh viễn (R08). Hãy khôi phục rồi chuyển sang Dừng hoạt động để ngừng bán.`, 409);
  }
  // Xóa lịch trước rồi mới xóa tour: lỗi giữa chừng thì tour vẫn còn trong thùng rác để xóa lại.
  await Departure.deleteMany({ tourId: tour._id });
  await Tour.deleteOne({ _id: tour._id });
  return tour;
};

// ---------- Thùng rác danh mục (đề xuất số 17, cùng cách với thùng rác tour) ----------

// Danh mục đã xóa mềm, tìm theo tên, mới xóa đứng trước; kèm số tour còn dùng danh mục (tính cả
// tour trong thùng rác) để biết trước danh mục nào chưa xóa vĩnh viễn được.
module.exports.listCategoryTrash = async (query = {}) => {
  const filter = { deleted: true };
  const q = typeof query.keyword === "string" ? query.keyword.trim() : "";
  if (q) {
    filter.name = new RegExp(escapeRegex(q), "i");
  }
  const pagination = paginate(await Category.countDocuments(filter), query.page, CATEGORY_PAGE_SIZE);
  const categories = await Category.find(filter)
    .populate("deletedBy", "fullName")
    .populate("parentId", "name")
    .sort({ deletedAt: -1 })
    .skip(pagination.skip)
    .limit(pagination.limit);
  const counts = await Tour.aggregate([
    { $match: { categoryId: { $in: categories.map((c) => c._id) } } },
    { $group: { _id: "$categoryId", count: { $sum: 1 } } }
  ]);
  const tourCount = new Map(counts.map((c) => [String(c._id), c.count]));
  return { rows: categories.map((category) => ({ category, tourCount: tourCount.get(String(category._id)) || 0 })), pagination };
};

const getTrashedCategory = async (id) => {
  const category = await Category.findOne({ _id: id, deleted: true });
  if (!category) {
    throw new AppError("Không tìm thấy danh mục trong thùng rác!", 404);
  }
  return category;
};

// Khôi phục danh mục về đúng chỗ cũ trong cây. Từ chối khi tên đã có danh mục khác dùng (đường dẫn
// không được trùng), hoặc danh mục cha cũng đang trong thùng rác (phải khôi phục cha trước).
module.exports.restoreCategory = async (id, actor) => {
  const category = await getTrashedCategory(id);
  const nameTaken = `Đang có danh mục khác trùng tên "${category.name}", hãy đổi tên danh mục đó rồi khôi phục!`;
  if (await Category.findOne({ slug: category.slug, deleted: false })) {
    throw new AppError(nameTaken, 409);
  }
  if (category.parentId) {
    const parent = await Category.findOne({ _id: category.parentId });
    if (parent && parent.deleted) {
      throw new AppError(`Danh mục cha "${parent.name}" cũng đang trong thùng rác, hãy khôi phục danh mục cha trước!`, 409);
    }
    if (!parent) {
      category.parentId = null; // cha đã bị xóa vĩnh viễn: trở thành danh mục gốc
    }
  }
  category.updatedBy = actor._id;
  try {
    return await category.restore();
  } catch (error) {
    if (error.code === DUPLICATE_KEY) {
      throw new AppError(nameTaken, 409);
    }
    throw error;
  }
};

// Xóa vĩnh viễn danh mục trong thùng rác. Còn tour dùng danh mục (kể cả tour trong thùng rác) thì từ chối:
// tour bắt buộc có danh mục, xóa đi thì tour trỏ vào chỗ trống.
module.exports.destroyCategory = async (id) => {
  const category = await getTrashedCategory(id);
  const tours = await Tour.countDocuments({ categoryId: category._id });
  if (tours > 0) {
    throw new AppError(`Danh mục "${category.name}" còn ${tours} tour (tính cả tour trong thùng rác) nên không xóa vĩnh viễn được. Hãy chuyển các tour đó sang danh mục khác trước!`, 409);
  }
  // Danh mục con (nếu có) cũng đang trong thùng rác: bỏ liên kết tới cha sắp mất.
  await Category.updateMany({ parentId: category._id }, { parentId: null });
  await Category.deleteOne({ _id: category._id, deleted: true });
  return category;
};
