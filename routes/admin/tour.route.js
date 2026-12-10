// Đường dẫn /admin/tour/... (bản Thiết kế mục 4.2; GET trang form theo đề xuất số 5).
// Thứ tự middleware: requirePermission → multer (ảnh) → Joi → controller.
const router = require("express").Router();
const tourController = require("../../controllers/admin/tour.controller");
const departureController = require("../../controllers/admin/departure.controller");
const tourValidate = require("../../validates/tour.validate");
const departureValidate = require("../../validates/departure.validate");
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

// Thùng rác (UC15 bước 7): xem, khôi phục, xóa vĩnh viễn đều cần tour-trash.
router.get("/trash", requirePermission("tour-trash"), asyncHandler(tourController.trash));
router.patch("/undo/:id", requirePermission("tour-trash"), validate(tourValidate.restore), asyncHandler(tourController.restore));
router.patch("/delete-destroy/:id", requirePermission("tour-trash"), asyncHandler(tourController.destroy));

// Lịch khởi hành của một tour (UC15.1). Một đường dẫn POST thêm một lịch, hoặc nhiều lịch khi
// có repeatUntil (lặp lại mỗi tuần): gọi DepartureController.create hoặc createBulk.
router.get("/:tourId/departures", requirePermission("departure-view"), asyncHandler(departureController.listByTour));
router.post("/:tourId/departures", requirePermission("departure-edit"), validate(departureValidate.create),
  asyncHandler((req, res) => (req.body.repeatUntil
    ? departureController.createBulk(req, res)
    : departureController.create(req, res))));

module.exports = router;
