// Đường dẫn /admin/departure/... (bản Thiết kế mục 4.2; GET /list theo đề xuất số 5).
// Thêm lịch nằm ở /admin/tour/:tourId/departures (routes/admin/tour.route.js).
const router = require("express").Router();
const departureController = require("../../controllers/admin/departure.controller");
const orderController = require("../../controllers/admin/order.controller");
const departureValidate = require("../../validates/departure.validate");
const { validate } = require("../../middlewares/validate.middleware");
const { requirePermission } = require("../../middlewares/permission.middleware");
const { asyncHandler } = require("../../helpers/async-handler.helper");

// Trang "Lịch khởi hành" của mọi tour: Điều hành, Bán hàng (departure-view).
router.get("/list", requirePermission("departure-view"), asyncHandler(departureController.list));

// Sửa giá, số chỗ của lịch: chỉ Điều hành (departure-edit).
router.patch("/:id", requirePermission("departure-edit"), validate(departureValidate.update), asyncHandler(departureController.update));

// Chốt đoàn (UC15.1 bước 6): chỉ Điều hành.
router.patch("/:id/close", requirePermission("departure-edit"), asyncHandler(departureController.close));

// Xóa lịch tạo nhầm (UC15.1 luồng 6b): chỉ Điều hành, chỉ lịch chưa có ai giữ chỗ. Hủy lịch đã có khách
// là việc khác (UC19, order-cancel của Bán hàng): làm ở GĐ7 vì phải hủy đơn và hoàn tiền.
router.patch("/:id/delete", requirePermission("departure-edit"), asyncHandler(departureController.softDelete));

// Thùng rác lịch khởi hành: cùng quyền với xóa lịch.
router.get("/trash", requirePermission("departure-edit"), asyncHandler(departureController.trash));
router.patch("/:id/undo", requirePermission("departure-edit"), asyncHandler(departureController.restore));
router.patch("/:id/delete-destroy", requirePermission("departure-edit"), asyncHandler(departureController.destroy));

// Danh sách đoàn (UC20): Điều hành, Bán hàng (departure-view, đổi từ order-view ngày 26/11/2026).
// GĐ3 là khung trang; GĐ7 nối hành khách và tải Excel.
router.get("/:id/group-list", requirePermission("departure-view"), asyncHandler(orderController.exportGroupList));

module.exports = router;
