// Giá trị enum dùng chung (sơ đồ CLS-06). Để ở config (không để trong model) để Joi,
// service và test dùng được mà không phải nạp model Mongoose.
module.exports = {
  // AccountStatus: tài khoản nhân viên đang hoạt động hoặc đã khóa.
  ACCOUNT_STATUS: ["active", "inactive"],
  // RecordStatus: danh mục, tour đang hoạt động (hiện ở trang khách) hoặc dừng hoạt động.
  RECORD_STATUS: ["active", "inactive"],
  // DepartureStatus: Mở bán, Hết chỗ, Đã chốt đoàn, Đã hủy (bản Thiết kế mục 1.6).
  DEPARTURE_STATUS: ["open", "full", "closed", "cancelled"]
};
