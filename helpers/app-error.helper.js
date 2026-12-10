// Lỗi nghiệp vụ có chủ đích, kèm mã HTTP. Service ném lỗi này khi dữ liệu
// không hợp lệ hoặc không được phép, ví dụ: throw new AppError("Lịch khởi hành đã hết chỗ", 409).
// errorHandler sẽ trả đúng mã HTTP và hiện nguyên câu thông báo cho người dùng.
// Lỗi khác (lỗi lập trình, mất kết nối DB...) thì errorHandler chỉ báo chung chung.
class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "AppError";
    this.status = status;
  }
}

module.exports = AppError;
