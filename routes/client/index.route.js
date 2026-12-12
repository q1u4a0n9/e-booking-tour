// Đường dẫn phía khách (bản Thiết kế mục 4.1): công khai, không cần đăng nhập (R02).
const router = require("express").Router();
const homeController = require("../../controllers/home.controller");
const tourController = require("../../controllers/client/tour.controller");
const cartController = require("../../controllers/client/cart.controller");
const contactController = require("../../controllers/client/contact.controller");
const orderController = require("../../controllers/client/order.controller");
const comingSoonController = require("../../controllers/client/coming-soon.controller");
const { asyncHandler } = require("../../helpers/async-handler.helper");
const { validate } = require("../../middlewares/validate.middleware");
const cartValidate = require("../../validates/cart.validate");
const contactValidate = require("../../validates/contact.validate");
const orderValidate = require("../../validates/order.validate");

router.get("/", asyncHandler(homeController.index));

// Danh sách, tìm kiếm, lọc tour (UC01).
router.get("/category/:slug", asyncHandler(tourController.listByCategory));
router.get("/search", asyncHandler(tourController.search));

// Chi tiết tour và lịch khởi hành (UC02).
router.get("/tour/detail/:slug", asyncHandler(tourController.detail));

// Giỏ hàng (UC03): giỏ nằm ở localStorage, POST chỉ để lấy giá, số chỗ, trạng thái mới nhất.
router.get("/cart", cartController.view);
router.post("/cart/detail", validate(cartValidate.detail), asyncHandler(cartController.detail));

// Đăng ký nhận tin ở footer (UC08).
router.post("/contact/create", validate(contactValidate.subscribe), asyncHandler(contactController.subscribe));

// Đặt tour (UC04): trang Đặt tour, tạo đơn và giữ chỗ.
router.get("/checkout", orderController.checkout);
router.post("/order/create", validate(orderValidate.create), asyncHandler(orderController.create));
router.get("/order/success", asyncHandler(orderController.success));
// Thanh toán online: GĐ5 chỉ có trang "đang xây dựng", GĐ6 nối VNPay, ZaloPay (SEQ-03).
router.get("/order/payment-vnpay", asyncHandler(orderController.paymentPending("VNPay")));
router.get("/order/payment-zalopay", asyncHandler(orderController.paymentPending("ZaloPay")));

// Chưa làm: hiện trang "đang xây dựng". Làm xong mục nào thì thay bằng route thật.
router.get("/order/lookup", comingSoonController.show({ title: "Tra cứu đơn", menu: "lookup" }));

module.exports = router;
