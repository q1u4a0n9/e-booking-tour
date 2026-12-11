// Đường dẫn /admin/category/... (bản Thiết kế mục 4.2; GET trang form theo đề xuất số 5).
// Thứ tự middleware: requirePermission → multer (ảnh) → Joi → controller.
// Quyền đứng đầu nên người không có quyền bị chặn trước khi server phải đọc file ảnh.
const router = require("express").Router();
const categoryController = require("../../controllers/admin/category.controller");
const categoryValidate = require("../../validates/category.validate");
const { changeMulti } = require("../../validates/common.validate");
const { validate } = require("../../middlewares/validate.middleware");
const { requirePermission } = require("../../middlewares/permission.middleware");
const { uploadSingle } = require("../../middlewares/upload.middleware");
const { asyncHandler } = require("../../helpers/async-handler.helper");

router.get("/list", requirePermission("category-view"), asyncHandler(categoryController.list));

router.get("/create", requirePermission("category-create"), asyncHandler(categoryController.createPage));
router.post("/create", requirePermission("category-create"), uploadSingle("avatar"),
  validate(categoryValidate.save), asyncHandler(categoryController.create));

router.get("/edit/:id", requirePermission("category-edit"), asyncHandler(categoryController.editPage));
router.patch("/edit/:id", requirePermission("category-edit"), uploadSingle("avatar"),
  validate(categoryValidate.save), asyncHandler(categoryController.update));

router.patch("/delete/:id", requirePermission("category-delete"), asyncHandler(categoryController.softDelete));

// Thùng rác: người xóa được danh mục thì xem, khôi phục, xóa vĩnh viễn được (không thêm mã quyền mới,
// giữ đúng 24 mã của bản Thiết kế mục 4.3).
router.get("/trash", requirePermission("category-delete"), asyncHandler(categoryController.trash));
router.patch("/undo/:id", requirePermission("category-delete"), asyncHandler(categoryController.restore));
router.patch("/delete-destroy/:id", requirePermission("category-delete"), asyncHandler(categoryController.destroy));

// Đổi trạng thái (cần category-edit) hoặc xóa nhiều (cần category-delete): route nhận một trong hai,
// controller kiểm đúng quyền của hành động được chọn.
router.patch("/change-multi", requirePermission("category-edit", "category-delete"),
  validate(changeMulti), asyncHandler(categoryController.changeMulti));

module.exports = router;
