// Thông tin website mặc định (tên, liên hệ) hiện trên header, footer.
// Lấy theo dữ liệu mẫu của bản FE-preview đã duyệt. Khi có collection
// setting-website-info (trang Cài đặt → Thông tin website, UC26), một middleware sẽ
// nạp bản ghi trong CSDL vào res.locals.settingWebsiteInfo để thay các giá trị này.
module.exports = {
  websiteName: "TravelxHunter",
  phone: "1900 1234",
  email: "hotro@travelxhunter.test",
  address: "55 Giải Phóng, Hai Bà Trưng, Hà Nội",
  logo: "",
  favicon: ""
};
