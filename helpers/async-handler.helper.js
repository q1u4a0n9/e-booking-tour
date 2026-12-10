// Bọc một handler async của Express để lỗi của nó đi về middleware errorHandler.
//
// Vì sao cần: Express 4 không tự bắt lỗi của hàm async. Lỗi đó thành
// "unhandled rejection" và từ Node 15 làm tiến trình thoát, tức là một request
// lỗi làm sập cả server (lỗi Y1 trong docs/danh-gia-code-mau.md).
//
// Cách dùng: router.get("/tour/detail/:slug", asyncHandler(tourController.detail));
module.exports.asyncHandler = (handler) => {
  return (req, res, next) => {
    // Promise.resolve().then(...) bắt được cả lỗi ném đồng bộ (throw) lẫn
    // Promise bị từ chối, rồi chuyển lỗi cho next(error).
    return Promise.resolve()
      .then(() => handler(req, res, next))
      .catch(next);
  };
};
