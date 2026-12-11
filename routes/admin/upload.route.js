// Đường dẫn /admin/upload/... (bản Thiết kế mục 4.2): ảnh chèn trong nội dung TinyMCE.
// Quyền "Nhân viên" theo bản Thiết kế (allowAnyStaff), multer dùng chung có giới hạn 5 MB, chỉ ảnh.
const router = require("express").Router();
const uploadController = require("../../controllers/admin/upload.controller");
const { allowAnyStaff } = require("../../middlewares/permission.middleware");
const { uploadSingle } = require("../../middlewares/upload.middleware");
const { asyncHandler } = require("../../helpers/async-handler.helper");

router.post("/image", allowAnyStaff, uploadSingle("file"), asyncHandler(uploadController.image));

module.exports = router;
