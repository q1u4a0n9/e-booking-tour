// Đường dẫn phía khách (bản Thiết kế mục 4.1): công khai, không cần đăng nhập (R02).
const router = require("express").Router();
const homeController = require("../../controllers/home.controller");
const tourController = require("../../controllers/client/tour.controller");
const comingSoonController = require("../../controllers/client/coming-soon.controller");
const { asyncHandler } = require("../../helpers/async-handler.helper");

router.get("/", asyncHandler(homeController.index));

// Danh sách, tìm kiếm, lọc tour (UC01).
router.get("/category/:slug", asyncHandler(tourController.listByCategory));
router.get("/search", asyncHandler(tourController.search));

// Chưa làm: hiện trang "đang xây dựng". Làm xong mục nào thì thay bằng route thật.
router.get("/tour/detail/:slug", comingSoonController.show({ title: "Chi tiết tour" }));
router.get("/cart", comingSoonController.show({ title: "Giỏ hàng" }));
router.get("/checkout", comingSoonController.show({ title: "Đặt tour" }));
router.get("/order/lookup", comingSoonController.show({ title: "Tra cứu đơn", menu: "lookup" }));

module.exports = router;
