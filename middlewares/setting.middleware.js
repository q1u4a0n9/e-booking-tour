// Nạp thông tin website (setting-website-info) cho mọi trang: res.locals.settingWebsiteInfo đè lên
// giá trị mặc định app.locals (config/website.js). Bộ nhớ tạm nằm ở SettingWebsiteInfo.current(),
// dùng chung với email.
const SettingWebsiteInfo = require("../models/setting-website-info.model");

module.exports.websiteInfo = async (req, res, next) => {
  res.locals.settingWebsiteInfo = await SettingWebsiteInfo.current();
  next();
};
