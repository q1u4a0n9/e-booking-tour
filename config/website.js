// Thông tin website mặc định (tên, liên hệ) hiện trên header, footer, theo dữ liệu mẫu của
// bản FE-preview đã duyệt. Khi quản trị lưu trang Cài đặt → Thông tin website (UC26),
// middlewares/setting.middleware.js nạp bản ghi setting-website-info đè lên các giá trị này.
// Thông tin chuyển khoản để trống: quản trị nhập số tài khoản thật, không dùng số mẫu.
module.exports = {
  websiteName: "TravelxHunter",
  phone: "1900 1234",
  email: "hotro@travelxhunter.test",
  address: "55 Giải Phóng, Hai Bà Trưng, Hà Nội",
  officeHours: "8:00 – 17:30, thứ Hai đến thứ Bảy",
  logo: "",
  favicon: "",
  bankName: "",
  bankAccount: "",
  bankOwner: ""
};
