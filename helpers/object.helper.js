// Chép từ code mẫu (helpers/object.helper.js, điểm tốt Đ5).
// Chỉ lấy các trường được phép từ dữ liệu người dùng gửi lên. Không truyền thẳng
// req.body vào model, vì người gửi có thể tự thêm trường như deleted hay total
// (lỗi "mass assignment" – gán thừa trường).
module.exports.pick = (source, allowedFields) => {
  const result = {};

  for (const field of allowedFields) {
    if (source && source[field] !== undefined) {
      result[field] = source[field];
    }
  }

  return result;
};
