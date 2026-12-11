// Nạp cây danh mục đang hoạt động vào res.locals.categoryTree cho menu (header) và footer trang khách.
// Gắn ở app.js cho mọi request vì trang lỗi 404/500 cũng dùng header này. Bộ nhớ tạm 60 giây nằm ở
// Category.activeTree(), hàm này không ném lỗi. Chưa kết nối CSDL (chạy test) thì menu không có danh mục.
const database = require("../config/database");
const Category = require("../models/category.model");

module.exports.categoryTree = async (req, res, next) => {
  res.locals.categoryTree = database.isConnected() ? await Category.activeTree() : [];
  next();
};
