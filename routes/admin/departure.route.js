// Đường dẫn /admin/departure/... (bản Thiết kế mục 4.2; GET /list theo đề xuất số 5).
// Thêm lịch nằm ở /admin/tour/:tourId/departures (routes/admin/tour.route.js).
const router = require("express").Router();
const departureController = require("../../controllers/admin/departure.controller");
const departureValidate = require("../../validates/departure.validate");
const { validate } = require("../../middlewares/validate.middleware");
const { requirePermission } = require("../../middlewares/permission.middleware");
const { asyncHandler } = require("../../helpers/async-handler.helper");

// Trang "Lịch khởi hành" của mọi tour: Điều hành, Bán hàng (departure-view).
router.get("/list", requirePermission("departure-view"), asyncHandler(departureController.list));

// Sửa giá, số chỗ của lịch: chỉ Điều hành (departure-edit).
router.patch("/:id", requirePermission("departure-edit"), validate(departureValidate.update), asyncHandler(departureController.update));

module.exports = router;
