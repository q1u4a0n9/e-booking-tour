// Đường dẫn phía khách (bản Thiết kế mục 4.1): công khai, không cần đăng nhập (R02).
const router = require("express").Router();
const homeController = require("../../controllers/home.controller");
const tourController = require("../../controllers/client/tour.controller");
const cartController = require("../../controllers/client/cart.controller");
const contactController = require("../../controllers/client/contact.controller");
const orderController = require("../../controllers/client/order.controller");
const paymentController = require("../../controllers/client/payment.controller");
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
// Thanh toán online (UC05, SEQ-03). VNPay: tạo yêu cầu rồi chuyển sang VNPay, trang kết quả khi khách quay về (chỉ
// hiện), IPN do máy chủ VNPay gọi (ghi nhận tiền, kiểm chữ ký nên không cần đăng nhập).
router.get("/order/payment-vnpay", asyncHandler(paymentController.createVNPay));
router.get("/order/payment-vnpay-return", asyncHandler(paymentController.vnpayReturn));
router.get("/order/payment-vnpay-ipn", asyncHandler(paymentController.vnpayIpn));
// ZaloPay: tạo đơn trên ZaloPay rồi chuyển sang; cùng đường dẫn kết quả: GET là trang khách quay về (chỉ hiện), POST là
// callback máy chủ ZaloPay gọi (ghi nhận tiền, kiểm MAC).
router.get("/order/payment-zalopay", asyncHandler(paymentController.createZaloPay));
router.get("/order/payment-zalopay-result", asyncHandler(paymentController.zaloPayReturn));
router.post("/order/payment-zalopay-result", asyncHandler(paymentController.zaloPayCallback));

// Tra cứu đơn (UC06): mã đơn + SĐT, SĐT chỉ gửi trong body (Y20).
router.get("/order/lookup", asyncHandler(orderController.lookupPage));
router.post("/order/lookup", validate(orderValidate.lookup), asyncHandler(orderController.lookup));

module.exports = router;
