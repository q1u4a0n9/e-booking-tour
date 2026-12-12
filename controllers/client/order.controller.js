// OrderController (CLS-04): đặt tour (UC04), trang đặt thành công, tra cứu đơn (UC06). Controller chỉ nhận
// request, gọi BookingService và trả trang hoặc JSON; nghiệp vụ giữ chỗ, tính tiền nằm ở service.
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

// POST /order/create – TẠM (PR 3): trang Đặt tour đã gửi được dữ liệu, phần tạo đơn và giữ chỗ trong transaction
// (BookingService.createOrder, SEQ-01) làm ở PR sau.
module.exports.create = (req, res) => {
  res.status(503).json({ code: "error", message: "Chức năng tạo đơn đang được hoàn thiện, vui lòng thử lại sau." });
};
