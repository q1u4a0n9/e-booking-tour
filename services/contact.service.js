// ContactService (CLS-04): đăng ký nhận tin (UC08). Không cần tài khoản (R02).
const Contact = require("../models/contact.model");
const AppError = require("../helpers/app-error.helper");

const DUPLICATE_KEY = 11000; // mã lỗi MongoDB khi vi phạm index unique
const ALREADY = "Email này đã đăng ký nhận tin";

// Lưu email (đã qua Joi: đúng định dạng, chữ thường). Trả { contact, restored }.
module.exports.subscribe = async (email) => {
  const existing = await Contact.findOne({ email: email });

  // Luồng 3a: đang có trong danh sách thì không lưu trùng.
  if (existing && !existing.deleted) {
    throw new AppError(ALREADY, 409);
  }

  // Luồng 3b: email từng bị quản trị xóa (UC27): khôi phục, thời điểm đăng ký là bây giờ.
  // createdAt mặc định không sửa được (immutable) nên phải bật overwriteImmutable. Điều kiện deleted: true
  // để hai lần bấm cùng lúc chỉ khôi phục một lần, lần sau nhận "đã đăng ký".
  if (existing) {
    const result = await Contact.updateOne(
      { _id: existing._id, deleted: true },
      { $set: { deleted: false, createdAt: new Date() }, $unset: { deletedBy: 1, deletedAt: 1 } },
      { overwriteImmutable: true }
    );
    if (result.modifiedCount === 0) {
      throw new AppError(ALREADY, 409);
    }
    return { contact: await Contact.findById(existing._id), restored: true };
  }

  try {
    return { contact: await Contact.create({ email: email }), restored: false };
  } catch (error) {
    // Hai lần gửi cùng email đúng một lúc: index unique chặn bản thứ hai.
    if (error.code === DUPLICATE_KEY) {
      throw new AppError(ALREADY, 409);
    }
    throw error;
  }
};
