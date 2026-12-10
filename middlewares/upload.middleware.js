// Nhận file ảnh gửi lên (multipart/form-data) bằng multer. MỘT cấu hình dùng chung cho mọi route
// (code mẫu tạo 5 bản multer giống nhau, không giới hạn gì: lỗi Y11).
// Thứ tự trên route: requirePermission → upload → validate(Joi) → controller,
// để người không có quyền bị chặn trước khi server phải đọc file.
//   router.patch("/edit", allowAnyStaff, uploadSingle("avatar"), validate(schema), controller.edit)
const multer = require("multer");
const AppError = require("../helpers/app-error.helper");

const MAX_FILE_SIZE_MB = 5;
// Chỉ nhận ảnh thường. Không nhận SVG vì file SVG có thể chứa mã JavaScript.
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/x-icon", "image/vnd.microsoft.icon"];

const upload = multer({
  // Giữ file trong bộ nhớ (file.buffer), chưa đẩy đi đâu: dữ liệu sai thì bỏ luôn,
  // không để lại ảnh rác trên Cloudinary (UploadService chỉ tải khi đã kiểm tra xong).
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_MB * 1024 * 1024, // mỗi ảnh tối đa 5 MB
    files: 11,                                // nhiều nhất: 1 ảnh đại diện + 10 ảnh album tour
    fieldSize: 2 * 1024 * 1024                // ô "payload" chứa nội dung TinyMCE của tour
  },
  fileFilter: (req, file, callback) => {
    if (IMAGE_TYPES.includes(file.mimetype)) {
      return callback(null, true);
    }
    return callback(new AppError("Chỉ nhận file ảnh JPG, PNG, WEBP hoặc GIF.", 400));
  }
});

// Lỗi của multer (mã LIMIT_...) đổi thành câu tiếng Việt, trả 400.
const MULTER_MESSAGES = {
  LIMIT_FILE_SIZE: `Ảnh quá lớn, mỗi ảnh tối đa ${MAX_FILE_SIZE_MB} MB.`,
  LIMIT_FILE_COUNT: "Gửi quá nhiều ảnh trong một lần.",
  LIMIT_UNEXPECTED_FILE: "Gửi quá số ảnh cho phép hoặc sai ô ảnh.",
  LIMIT_FIELD_VALUE: "Nội dung gửi lên quá dài."
};

const handleErrors = (middleware) => (req, res, next) => {
  middleware(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      return next(new AppError(MULTER_MESSAGES[error.code] || "Dữ liệu tải lên không hợp lệ.", 400));
    }
    return next(error);
  });
};

// Trình duyệt gửi FormData gồm các file ảnh và một ô "payload" là chuỗi JSON của các trường
// còn lại (họ tên, danh sách điểm khởi hành, lịch trình...). Đổi "payload" về object để
// validate(schema) và controller dùng giống hệt route nhận JSON.
// Request JSON (không có file) thì để nguyên req.body.
const parsePayload = (req, res, next) => {
  if (!req.body || typeof req.body.payload !== "string") {
    return next();
  }
  try {
    const data = JSON.parse(req.body.payload);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("payload phải là object");
    }
    req.body = data;
    return next();
  } catch {
    return next(new AppError("Dữ liệu gửi lên không đúng định dạng.", 400));
  }
};

// Một ảnh ở ô field: req.file.
module.exports.uploadSingle = (field) => [handleErrors(upload.single(field)), parsePayload];

// Nhiều ô ảnh, ví dụ [{ name: "avatar", maxCount: 1 }, { name: "images", maxCount: 10 }]: req.files.
module.exports.uploadFields = (fields) => [handleErrors(upload.fields(fields)), parsePayload];

module.exports.IMAGE_TYPES = IMAGE_TYPES;
module.exports.parsePayload = parsePayload;
