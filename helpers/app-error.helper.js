// Lỗi nghiệp vụ có chủ đích, kèm mã HTTP. Service ném lỗi này khi dữ liệu
// không hợp lệ hoặc không được phép, ví dụ: throw new AppError("Lịch khởi hành đã hết chỗ", 409).
// errorHandler sẽ trả đúng mã HTTP và hiện nguyên câu thông báo cho người dùng.
// Lỗi khác (lỗi lập trình, mất kết nối DB...) thì errorHandler chỉ báo chung chung.
// details (tùy chọn): dữ liệu thêm cho trình duyệt, ví dụ các lịch khác còn chỗ khi lịch khách chọn vừa hết chỗ;
// errorHandler ghép vào JSON trả về: { code: "error", message, ...details }.
class AppError extends Error {
  constructor(message, status = 400, details = undefined) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.details = details;
  }
}

module.exports = AppError;
