// Đường dẫn /admin/tour/... (bản Thiết kế mục 4.2; GET trang form theo đề xuất số 5).
// Thứ tự middleware: requirePermission → multer (ảnh) → Joi → controller.
const router = require("express").Router();
const tourController = require("../../controllers/admin/tour.controller");
const tourValidate = require("../../validates/tour.validate");
const { changeMulti } = require("../../validates/common.validate");
const { validate } = require("../../middlewares/validate.middleware");
const { requirePermission } = require("../../middlewares/permission.middleware");
const { uploadFields } = require("../../middlewares/upload.middleware");
const { asyncHandler } = require("../../helpers/async-handler.helper");

// Ảnh của tour: 1 ảnh đại diện + album tối đa 10 ảnh (như code mẫu).
const tourImages = () => uploadFields([
  { name: "avatar", maxCount: 1 },
  { name: "images", maxCount: tourValidate.MAX_IMAGES }
]);

router.get("/list", requirePermission("tour-view"), asyncHandler(tourController.list));

router.get("/create", requirePermission("tour-create"), asyncHandler(tourController.createPage));
router.post("/create", requirePermission("tour-create"), tourImages(),
  validate(tourValidate.create), asyncHandler(tourController.create));

router.get("/edit/:id", requirePermission("tour-edit"), asyncHandler(tourController.editPage));
router.patch("/edit/:id", requirePermission("tour-edit"), tourImages(),
  validate(tourValidate.update), asyncHandler(tourController.update));

router.patch("/delete/:id", requirePermission("tour-delete"), asyncHandler(tourController.softDelete));

router.patch("/change-multi", requirePermission("tour-edit", "tour-delete"),
  validate(changeMulti), asyncHandler(tourController.changeMulti));

module.exports = router;
