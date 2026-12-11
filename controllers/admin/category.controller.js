// CategoryController (CLS-05): quản lý danh mục tour (UC14, màn hình A4).
// list/create/update/softDelete theo sơ đồ lớp; createPage/editPage là trang form (GET).
const catalogService = require("../../services/catalog.service");
const { queryString } = require("../../helpers/pagination.helper");
const { FORBIDDEN_MESSAGE } = require("../../middlewares/permission.middleware");

const LIST_URL = "/admin/category/list";

// Nút nào được hiện trên trang (server vẫn kiểm quyền ở từng route).
const buttons = (account) => ({
  create: account.can("category-create"),
  edit: account.can("category-edit"),
  delete: account.can("category-delete")
});

const str = (value) => (typeof value === "string" ? value : "");

// GET /admin/category/list?keyword=&status=&createdBy=&dateFrom=&dateTo=&page=
module.exports.list = async (req, res) => {
  // Chỉ nhận chuỗi từ query (?status[$ne]=x gửi lên object thì coi như trống, Y4).
  const filter = {
    keyword: str(req.query.keyword),
    status: str(req.query.status),
    createdBy: str(req.query.createdBy),
    dateFrom: str(req.query.dateFrom),
    dateTo: str(req.query.dateTo)
  };
  const [{ rows, pagination }, creators] = await Promise.all([
    catalogService.listCategories({ ...filter, page: str(req.query.page) }),
    catalogService.categoryCreators()
  ]);

  res.render("admin/pages/category-list", {
    pageTitle: "Danh mục tour",
    activeMenu: "category",
    rows,
    pagination,
    filter,
    baseQuery: queryString(filter),
    creators,
    can: buttons(req.account)
  });
};

// PATCH /admin/category/change-multi { action: "active" | "inactive" | "delete", ids: [...] }
// Route cho qua khi có category-edit HOẶC category-delete; ở đây kiểm đúng quyền của từng hành động.
module.exports.changeMulti = async (req, res) => {
  const { action, ids } = req.body;
  const needed = action === "delete" ? "category-delete" : "category-edit";
  if (!req.account.can(needed)) {
    return res.status(403).json({ code: "error", message: FORBIDDEN_MESSAGE });
  }
  const count = await catalogService.changeMultiCategory(action, ids, req.account);
  const done = { active: "chuyển sang Hoạt động", inactive: "chuyển sang Dừng hoạt động", delete: "chuyển vào thùng rác" }[action];
  return res.json({ code: "success", message: `Đã ${done} ${count} danh mục.` });
};

const renderForm = async (res, { title, categoryData, excludeId, formAction, formMethod }) => {
  res.render("admin/pages/category-form", {
    pageTitle: title,
    activeMenu: "category",
    categoryData,
    parentOptions: await catalogService.categoryOptions(excludeId),
    formAction,
    formMethod
  });
};

// GET /admin/category/create
module.exports.createPage = (req, res) => renderForm(res, {
  title: "Thêm danh mục",
  categoryData: { name: "", parentId: null, position: "", status: "active", avatar: "", description: "" },
  excludeId: null,
  formAction: "/admin/category/create",
  formMethod: "POST"
});

// POST /admin/category/create (body đã qua Joi, req.file là ảnh đại diện nếu có)
module.exports.create = async (req, res) => {
  const category = await catalogService.saveCategory(req.body, req.account, null, req.file);
  res.json({ code: "success", message: `Đã thêm danh mục ${category.name}.`, redirect: LIST_URL });
};

// GET /admin/category/edit/:id
module.exports.editPage = async (req, res) => {
  const category = await catalogService.getCategory(req.params.id);
  await renderForm(res, {
    title: "Sửa danh mục",
    categoryData: category,
    excludeId: category._id,
    formAction: `/admin/category/edit/${category._id}`,
    formMethod: "PATCH"
  });
};

// PATCH /admin/category/edit/:id
module.exports.update = async (req, res) => {
  const category = await catalogService.saveCategory(req.body, req.account, req.params.id, req.file);
  res.json({ code: "success", message: `Đã lưu danh mục ${category.name}.`, redirect: LIST_URL });
};

// PATCH /admin/category/delete/:id: xóa mềm.
module.exports.softDelete = async (req, res) => {
  const category = await catalogService.softDeleteCategory(req.params.id, req.account);
  res.json({ code: "success", message: `Đã chuyển danh mục ${category.name} vào thùng rác.` });
};

// GET /admin/category/trash?keyword=&page=: thùng rác danh mục.
module.exports.trash = async (req, res) => {
  const keyword = str(req.query.keyword);
  const { rows, pagination } = await catalogService.listCategoryTrash({ keyword, page: str(req.query.page) });
  res.render("admin/pages/category-trash", {
    pageTitle: "Thùng rác danh mục",
    activeMenu: "category",
    rows,
    pagination,
    keyword,
    baseQuery: queryString({ keyword })
  });
};

// PATCH /admin/category/undo/:id: khôi phục.
module.exports.restore = async (req, res) => {
  const category = await catalogService.restoreCategory(req.params.id, req.account);
  res.json({ code: "success", message: `Đã khôi phục danh mục ${category.name}.` });
};

// PATCH /admin/category/delete-destroy/:id: xóa vĩnh viễn.
module.exports.destroy = async (req, res) => {
  const category = await catalogService.destroyCategory(req.params.id);
  res.json({ code: "success", message: `Đã xóa vĩnh viễn danh mục ${category.name}.` });
};
