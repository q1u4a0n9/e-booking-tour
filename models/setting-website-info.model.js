// Thông tin website (lớp SettingWebsiteInfo trong CLS-02, collection setting-website-info): chỉ có
// MỘT bản ghi. Tên, liên hệ, logo, favicon hiện ở trang khách; thông tin chuyển khoản (bankName,
// bankAccount, bankOwner, chốt 26/11/2026) hiện ở trang Đặt tour thành công, Tra cứu đơn và email
// nhắc trả phần còn lại (R15, R19). Chưa có bản ghi thì dùng giá trị mặc định ở config/website.js.
const mongoose = require("mongoose");
const { BANK_NAMES } = require("../config/banks");

const text = { type: String, trim: true, default: "" };

const schema = new mongoose.Schema({
  websiteName: { type: String, required: true, trim: true },
  phone: text,
  email: text,
  address: text,
  officeHours: text, // giờ làm việc (UC26 bước 1)
  logo: text,
  favicon: text,
  sakuraEffect: { type: Boolean, default: false },
  bankName: { type: String, trim: true, enum: ["", ...BANK_NAMES], default: "" },
  bankAccount: text,
  bankOwner: text,
  // UC26: lưu người sửa (kèm thời điểm nhờ timestamps).
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "AccountAdmin" }
}, { timestamps: true });

module.exports = mongoose.model("SettingWebsiteInfo", schema, "setting-website-info");
