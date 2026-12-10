// Xử lý chuỗi dùng chung.

// Thoát ký tự đặc biệt trước khi đưa chuỗi người dùng gõ vào RegExp / $regex của Mongo.
// Không thoát thì gõ "(" làm RegExp lỗi (sập request như Y1), gõ ".*" thì khớp mọi thứ.
module.exports.escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// So khớp không phân biệt hoa thường, dùng cho kiểm tra trùng tên.
module.exports.exactInsensitive = (text) => new RegExp(`^${module.exports.escapeRegex(text)}$`, "i");
