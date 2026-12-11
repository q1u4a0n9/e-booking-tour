// Upload ảnh cho trình soạn thảo TinyMCE (bản Thiết kế mục 4.2: POST /admin/upload/image,
// chép ý controllers/admin/upload.controller.js của code mẫu). Ảnh đưa lên Cloudinary qua UploadService.
const uploadService = require("../../services/upload.service");
const AppError = require("../../helpers/app-error.helper");

// POST /admin/upload/image (ô "file"): trả { location } đúng định dạng TinyMCE cần.
module.exports.image = async (req, res) => {
  if (!req.file) {
    throw new AppError("Chưa chọn ảnh để tải lên!", 400);
  }
  const location = await uploadService.upload(req.file, "editor");
  res.json({ code: "success", location });
};
