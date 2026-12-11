// Xử lý chuỗi dùng chung.

// Thoát ký tự đặc biệt trước khi đưa chuỗi người dùng gõ vào RegExp / $regex của Mongo.
// Không thoát thì gõ "(" làm RegExp lỗi (sập request như Y1), gõ ".*" thì khớp mọi thứ.
module.exports.escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// So khớp không phân biệt hoa thường, dùng cho kiểm tra trùng tên.
module.exports.exactInsensitive = (text) => new RegExp(`^${module.exports.escapeRegex(text)}$`, "i");

// Đường dẫn thân thiện (slug) từ tên: bỏ dấu tiếng Việt, chữ thường, nối bằng "-".
// Ví dụ "Tour miền Bắc – Sa Pa" → "tour-mien-bac-sa-pa". Thay plugin mongoose-slug-updater của
// code mẫu bằng hàm thuần để kiểm tra trùng đường dẫn trước khi lưu (UC14 luồng 4b) và viết test được.
module.exports.slugify = (text) => String(text)
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/đ/g, "d")
  .replace(/Đ/g, "D")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-+|-+$/g, "");
