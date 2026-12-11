// Nạp thông tin website (setting-website-info) cho mọi trang: res.locals.settingWebsiteInfo đè lên
// giá trị mặc định app.locals (config/website.js). Lưu tạm trong bộ nhớ 60 giây để không hỏi CSDL
// mỗi request (lỗi Y12 của code mẫu); lưu thông tin mới thì xóa bộ nhớ tạm ngay (clearCache).
const mongoose = require("mongoose");
const SettingWebsiteInfo = require("../models/setting-website-info.model");
const websiteDefault = require("../config/website");

const TTL_MS = 60 * 1000;
let cache = null;
let cachedAt = 0;

// Thông tin hiện tại: bản ghi trong CSDL ghép lên giá trị mặc định.
const load = async () => {
  const doc = await SettingWebsiteInfo.findOne().lean();
  return { ...websiteDefault, ...(doc || {}) };
};

// Đã kết nối CSDL chưa (readyState 1). Tách thành hàm để test thay được.
module.exports.isConnected = () => mongoose.connection.readyState === 1;

module.exports.websiteInfo = async (req, res, next) => {
  // Chưa kết nối CSDL (ví dụ khi chạy test): dùng giá trị mặc định, không chờ CSDL.
  if (!module.exports.isConnected()) {
    return next();
  }
  try {
    if (!cache || Date.now() - cachedAt > TTL_MS) {
      cache = await load();
      cachedAt = Date.now();
    }
    res.locals.settingWebsiteInfo = cache;
  } catch (error) {
    // Lỗi đọc CSDL không được làm hỏng mọi trang: ghi log và dùng giá trị mặc định.
    console.error("Không đọc được thông tin website:", error.message);
  }
  return next();
};

module.exports.clearCache = () => {
  cache = null;
  cachedAt = 0;
};

module.exports.load = load;
