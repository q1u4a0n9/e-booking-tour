// OrderController (CLS-04): đặt tour (UC04), trang đặt thành công, tra cứu đơn (UC06). Controller chỉ nhận
// request, gọi BookingService và trả trang hoặc JSON; nghiệp vụ giữ chỗ, tính tiền nằm ở service.
const bookingService = require("../../services/booking.service");
const { DEPOSIT_PERCENT, REMAINING_DUE_DAYS, HOLD_MINUTES_ONLINE, HOLD_MINUTES_OFFLINE } = require("../../helpers/booking.helper");

// "15 phút", "24 giờ" để trang Đặt tour ghi đúng hạn giữ chỗ đang dùng ở server (R13).
const holdText = (minutes) => (minutes < 60 ? `${minutes} phút` : `${minutes / 60} giờ`);

// GET /checkout – trang Đặt tour (CLS-04: checkout(departureId?)). Các lịch cần đặt (giỏ hoặc ?departureId= của
// "Đặt ngay") do checkout.js đọc ở trình duyệt rồi hỏi giá, chỗ mới nhất qua POST /cart/detail.
module.exports.checkout = (req, res) => {
  res.render("client/pages/checkout", {
    pageTitle: "Đặt tour",
    activeMenu: "cart",
    rules: {
      depositPercent: DEPOSIT_PERCENT,
      dueDays: REMAINING_DUE_DAYS,
      holdOnline: holdText(HOLD_MINUTES_ONLINE),
      holdOffline: holdText(HOLD_MINUTES_OFFLINE)
    }
  });
};

// POST /order/create – tạo đơn và giữ chỗ (CLS-04: create(); SEQ-01). req.body đã qua Joi (validates/order.validate.js).
// Thiếu chỗ: BookingService ném SeatNotEnoughError (409) kèm gợi ý lịch khác, errorHandler trả JSON.
module.exports.create = async (req, res) => {
  const order = await bookingService.createOrder(req.body);
  res.json({
    code: "success",
    message: `Đặt tour thành công, mã đơn ${order.code}`,
    order: { code: order.code, paymentMethod: order.paymentMethod },
    redirect: `/order/success?code=${order.code}`
  });
};
