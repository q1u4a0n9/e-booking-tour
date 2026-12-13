// Dựng nội dung HTML của email từ file Pug trong views/emails (layout chung + từng loại thư).
// Pug tự escape dữ liệu (#{...}), nên tên khách, mã OTP... không chèn được mã HTML lạ vào thư.
const path = require("path");
const pug = require("pug");
const websiteDefault = require("../config/website");

const EMAIL_VIEWS = path.join(__dirname, "../views/emails");

// renderEmail("otp", { otp: "123456" }) → chuỗi HTML. Tên thư chỉ gồm chữ thường, số, gạch ngang.
// Người gọi truyền website (SettingWebsiteInfo.current()) để thư ghi đúng tên, hotline quản trị đã sửa (UC26);
// không truyền thì dùng giá trị mặc định.
module.exports.renderEmail = (name, data = {}) => {
  if (!/^[a-z0-9-]+$/.test(name)) {
    throw new Error(`Tên mẫu email không hợp lệ: ${name}`);
  }
  return pug.renderFile(path.join(EMAIL_VIEWS, `${name}.pug`), { website: websiteDefault, ...data });
};

// Địa chỉ gốc của website để đặt link trong email (link tra cứu đơn...). Render tự đặt RENDER_EXTERNAL_URL
// (https://e-booking-tour.onrender.com); chạy trên máy thì dùng localhost với cổng PORT.
module.exports.siteUrl = () => (process.env.RENDER_EXTERNAL_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, "");
