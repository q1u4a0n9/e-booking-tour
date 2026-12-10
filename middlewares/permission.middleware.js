// Phân quyền (Authorization) theo mã quyền, chạy SAU verifyToken (Authentication):
// biết "bạn là ai" rồi mới hỏi "bạn được làm gì".
// Gộp checkPermission (JSON) và checkPagePermission (trang) của code mẫu làm một, và nhận
// NHIỀU mã: có ít nhất một mã là qua (ví dụ trang "Thu phần còn lại" cần order-confirm
// HOẶC payment-record, bản Thiết kế mục 4.3). Cùng quy tắc với menu (admin-menu.helper.js),
// nên mục nào ẩn trên menu thì gõ thẳng đường dẫn cũng bị chặn.
// Trên route có upload ảnh: đặt requirePermission TRƯỚC multer để file không lên Cloudinary
// rồi mới bị từ chối (GĐ3).
const { PERMISSION_CODES } = require("../config/permission");
const { firstMenuHref } = require("../helpers/admin-menu.helper");

const FORBIDDEN_MESSAGE = "Bạn không có quyền thực hiện thao tác này!";

// Từ chối: trang (GET) hiện trang 403 trong layout quản trị; API trả JSON 403 cho fetch().
const rejectForbidden = (req, res) => {
  res.status(403);
  if (req.method === "GET") {
    return res.render("admin/pages/403", {
      pageTitle: "Không có quyền",
      homeHref: firstMenuHref(req.role ? req.role.permissions : [])
    });
  }
  return res.json({ code: "error", message: FORBIDDEN_MESSAGE });
};

// Đánh dấu middleware bằng danh sách mã quyền để test kiểm tra MỌI route /admin đều đã khai báo quyền.
const mark = (middleware, permissions) => {
  middleware.permissions = permissions;
  return middleware;
};

// Dùng: router.patch("/tour/edit/:id", requirePermission("tour-edit"), ...)
module.exports.requirePermission = (...codes) => {
  // Kiểm tra ngay lúc khởi động: gõ sai mã quyền thì app báo lỗi luôn, không để route
  // lặng lẽ chặn tất cả (hoặc tệ hơn là quên chặn).
  if (codes.length === 0) {
    throw new Error("requirePermission cần ít nhất một mã quyền");
  }
  codes.forEach((code) => {
    if (!PERMISSION_CODES.includes(code)) {
      throw new Error(`Mã quyền không tồn tại trong config/permission.js: ${code}`);
    }
  });

  return mark((req, res, next) => {
    // can() là điểm kiểm tra quyền duy nhất (CLS-02), tài khoản bị khóa luôn false.
    if (req.account && codes.some((code) => req.account.can(code))) {
      return next();
    }
    return rejectForbidden(req, res);
  }, codes);
};

// Route mọi nhân viên đã đăng nhập đều dùng được (quyền "Nhân viên" trong bản Thiết kế
// mục 4.2: hồ sơ cá nhân, đổi mật khẩu, upload ảnh). Khai báo rõ ràng thay vì để trống,
// để người đọc route biết là CỐ Ý không cần mã quyền.
module.exports.allowAnyStaff = mark((req, res, next) => next(), []);

module.exports.FORBIDDEN_MESSAGE = FORBIDDEN_MESSAGE;
