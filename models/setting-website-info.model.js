// Thông tin website (lớp SettingWebsiteInfo trong CLS-02, collection setting-website-info): chỉ có
// MỘT bản ghi. Tên, liên hệ, logo, favicon hiện ở trang khách; thông tin chuyển khoản (bankName,
// bankAccount, bankOwner, chốt 26/11/2026) hiện ở trang Đặt tour thành công, Tra cứu đơn và email
// nhắc trả phần còn lại (R15, R19). Chưa có bản ghi thì dùng giá trị mặc định ở config/website.js.
const mongoose = require("mongoose");
const { BANK_NAMES } = require("../config/banks");
const websiteDefault = require("../config/website");
const database = require("../config/database");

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

// Bộ nhớ tạm 60 giây để không hỏi CSDL ở mỗi request, mỗi email (lỗi Y12 của code mẫu).
const TTL_MS = 60 * 1000;
let cache = null;
let cachedAt = 0;

// Bản ghi mới nhất trong CSDL ghép lên giá trị mặc định (form sửa dùng, không qua bộ nhớ tạm).
schema.statics.load = async function () {
  const doc = await this.findOne().lean();
  return { ...websiteDefault, ...(doc || {}) };
};

// Thông tin đang dùng cho trang web VÀ email (UC26 bước 4). Không bao giờ ném lỗi: chưa kết nối CSDL
// (chạy test, yarn email:test) hoặc CSDL lỗi thì trả giá trị gần nhất hoặc mặc định, để trang vẫn mở
// được và mã OTP vẫn gửi được.
schema.statics.current = async function () {
  if (!database.isConnected()) {
    return websiteDefault;
  }
  try {
    if (!cache || Date.now() - cachedAt > TTL_MS) {
      cache = await this.load();
      cachedAt = Date.now();
    }
    return cache;
  } catch (error) {
    console.error("Không đọc được thông tin website:", error.message);
    return cache || websiteDefault;
  }
};

// Quản trị vừa lưu thông tin mới: lần đọc sau lấy lại từ CSDL ngay.
schema.statics.clearCache = () => {
  cache = null;
  cachedAt = 0;
};

module.exports = mongoose.model("SettingWebsiteInfo", schema, "setting-website-info");
