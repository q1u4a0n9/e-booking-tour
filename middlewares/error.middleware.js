// Hai middleware gắn ở CUỐI app.js (sau mọi route):
//   notFound     : không route nào khớp → tạo lỗi 404.
//   errorHandler : mọi lỗi (next(error), lỗi từ asyncHandler) đều về đây,
//                  trả JSON { code: "error", message } hoặc trang lỗi HTML.
// Nhờ vậy một request lỗi chỉ nhận thông báo lỗi, server vẫn chạy (sửa lỗi Y1 của code mẫu).
const AppError = require("../helpers/app-error.helper");

const SERVER_ERROR_MESSAGE = "Hệ thống đang gặp lỗi, vui lòng thử lại sau.";

module.exports.notFound = (req, res, next) => {
  next(new AppError("Không tìm thấy trang bạn yêu cầu.", 404));
};

// Mã HTTP của lỗi: lỗi có sẵn status (AppError, lỗi của express.json...)
// thì dùng luôn; dữ liệu sai kiểu của Mongoose là 400; còn lại là 500.
const statusOf = (error) => {
  const status = error.status || error.statusCode;
  if (Number.isInteger(status) && status >= 400 && status <= 599) {
    return status;
  }
  if (error.name === "CastError" || error.name === "ValidationError") {
    return 400;
  }
  return 500;
};

// Câu thông báo cho người dùng. Chỉ AppError mới hiện nguyên câu của nó (kể cả AppError 5xx
// do service chủ động viết, ví dụ "Không gửi được email"); lỗi khác dùng câu chung để không
// lộ chi tiết bên trong (tên collection, đường dẫn file...).
const messageOf = (error, status) => {
  if (error instanceof AppError) {
    return error.message;
  }
  if (status >= 500) {
    return SERVER_ERROR_MESSAGE;
  }
  if (error.type === "entity.parse.failed") {
    return "Dữ liệu gửi lên không đúng định dạng JSON.";
  }
  if (status === 404) {
    return "Không tìm thấy trang bạn yêu cầu.";
  }
  return "Dữ liệu không hợp lệ.";
};

// Theo bản Thiết kế mục 4: GET trả trang HTML, POST/PUT/PATCH trả JSON cho fetch().
const wantsJson = (req) => {
  return req.method !== "GET" || req.xhr || req.accepts(["html", "json"]) === "json";
};

const escapeHtml = (text) => String(text)
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;");

// Trang lỗi dự phòng, chỉ dùng khi chính việc render Pug bị lỗi (ví dụ lỗi cú pháp trong layout).
const fallbackPage = (status, message) => `<!DOCTYPE html>
<html lang="vi">
  <head><meta charset="utf-8"><title>Lỗi ${status} - E-Booking Tour</title></head>
  <body>
    <h1>Lỗi ${status}</h1>
    <p>${escapeHtml(message)}</p>
    <p><a href="/">Về trang chủ</a></p>
  </body>
</html>`;

// Express nhận biết middleware lỗi nhờ đủ 4 tham số, nên phải giữ cả "next".
module.exports.errorHandler = (error, req, res, next) => {
  // Đã gửi một phần phản hồi thì không ghi tiếp được: để Express tự đóng kết nối.
  if (res.headersSent) {
    return next(error);
  }

  const status = statusOf(error);
  const message = messageOf(error, status);

  // Lỗi 5xx là lỗi của hệ thống: ghi log đầy đủ để sửa (log nằm trên server, người dùng không thấy).
  if (status >= 500) {
    console.error(`[${req.method} ${req.originalUrl}]`, error);
  }

  res.status(status);

  if (wantsJson(req)) {
    const details = error instanceof AppError && error.details ? error.details : {};
    return res.json({ ...details, code: "error", message: message });
  }

  // Trang lỗi dùng layout trang khách (views/client/pages/error.pug).
  // Render hỏng (báo qua callback hoặc ném lỗi ngay) thì dùng trang dự phòng.
  const sendFallback = (renderError) => {
    console.error("Không render được trang lỗi:", renderError);
    return res.send(fallbackPage(status, message));
  };

  try {
    return res.render("client/pages/error", { pageTitle: `Lỗi ${status}`, status, message }, (renderError, html) => {
      return renderError ? sendFallback(renderError) : res.send(html);
    });
  } catch (renderError) {
    return sendFallback(renderError);
  }
};
