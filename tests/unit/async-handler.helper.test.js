// Unit test cho asyncHandler: lỗi của handler phải được chuyển cho next(error)
// thay vì thành "unhandled rejection" làm sập server.
const { asyncHandler } = require("../../helpers/async-handler.helper");

describe("asyncHandler", () => {
  test("asyncHandler_HandlerChayXong_KhongGoiNext", async () => {
    // Arrange
    const handler = jest.fn().mockResolvedValue(undefined);
    const next = jest.fn();
    const req = {};
    const res = {};

    // Act
    await asyncHandler(handler)(req, res, next);

    // Assert: handler nhận đúng req, res, next; không có lỗi nên next không bị gọi
    expect(handler).toHaveBeenCalledWith(req, res, next);
    expect(next).not.toHaveBeenCalled();
  });

  test("asyncHandler_HandlerAsyncNemLoi_ChuyenLoiChoNext", async () => {
    // Arrange
    const error = new Error("Mất kết nối CSDL");
    const handler = async () => {
      throw error;
    };
    const next = jest.fn();

    // Act
    await asyncHandler(handler)({}, {}, next);

    // Assert
    expect(next).toHaveBeenCalledWith(error);
  });

  test("asyncHandler_HandlerDongBoNemLoi_ChuyenLoiChoNext", async () => {
    // Arrange: hàm thường (không async) ném lỗi, ví dụ đọc thuộc tính của null
    const handler = () => {
      throw new TypeError("Cannot read properties of null");
    };
    const next = jest.fn();

    // Act
    await asyncHandler(handler)({}, {}, next);

    // Assert
    expect(next).toHaveBeenCalledWith(expect.any(TypeError));
  });
});
