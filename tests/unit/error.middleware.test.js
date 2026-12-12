// Unit test cho notFound và errorHandler, dùng req/res giả (không cần server thật).
const AppError = require("../../helpers/app-error.helper");
const { notFound, errorHandler } = require("../../middlewares/error.middleware");

// req giả: method GET/POST, accepts() trả kiểu nội dung trình duyệt muốn nhận.
const createRequest = ({ method = "GET", accepts = "html" } = {}) => ({
  method: method,
  originalUrl: "/thu",
  xhr: false,
  accepts: jest.fn().mockReturnValue(accepts)
});

// res giả. render() giả gọi lại callback với HTML có chứa message, như Pug render xong.
const createResponse = () => {
  const res = { headersSent: false };
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  res.render = jest.fn((view, data, callback) => callback(null, `<main>${data.message}</main>`));
  return res;
};

describe("notFound", () => {
  test("notFound_KhongRouteNaoKhop_ChuyenLoi404ChoNext", () => {
    // Arrange
    const next = jest.fn();

    // Act
    notFound(createRequest(), createResponse(), next);

    // Assert
    const error = next.mock.calls[0][0];
    expect(error).toBeInstanceOf(AppError);
    expect(error.status).toBe(404);
  });
});

describe("errorHandler", () => {
  // Lỗi 500 có ghi log console.error: tắt đi cho log test gọn.
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("errorHandler_AppErrorTuRequestPost_TraJsonDungMaVaThongBao", () => {
    // Arrange: service báo hết chỗ khi khách bấm Đặt tour (fetch POST)
    const req = createRequest({ method: "POST" });
    const res = createResponse();

    // Act
    errorHandler(new AppError("Lịch khởi hành đã hết chỗ", 409), req, res, jest.fn());

    // Assert
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ code: "error", message: "Lịch khởi hành đã hết chỗ" });
  });

  test("errorHandler_AppErrorCoDetails_GhepVaoJsonKhongDeCodeMessage", () => {
    // Arrange: GĐ5 – lịch vừa hết chỗ, kèm các lịch khác của tour để gợi ý (UC04 luồng 6a)
    const req = createRequest({ method: "POST" });
    const res = createResponse();
    const details = { suggestions: [{ departureId: "d2" }], code: "khong-de-duoc", message: "khong-de-duoc" };

    // Act
    errorHandler(new AppError("Lịch 20/12/2026 chỉ còn 1 chỗ", 409, details), req, res, jest.fn());

    // Assert
    expect(res.json).toHaveBeenCalledWith({ code: "error", message: "Lịch 20/12/2026 chỉ còn 1 chỗ", suggestions: [{ departureId: "d2" }] });
  });

  test("errorHandler_LoiLapTrinh_TraVe500VaKhongLoChiTiet", () => {
    // Arrange: lỗi bất ngờ, message chứa chi tiết bên trong không được lộ ra
    const req = createRequest({ method: "POST" });
    const res = createResponse();

    // Act
    errorHandler(new Error("E11000 duplicate key ebooking_tour.orders"), req, res, jest.fn());

    // Assert
    expect(res.status).toHaveBeenCalledWith(500);
    const body = res.json.mock.calls[0][0];
    expect(body.code).toBe("error");
    expect(body.message).not.toContain("E11000");
    expect(console.error).toHaveBeenCalled();
  });

  test("errorHandler_AppError503_HienCauCuaServiceVaVanGhiLog", () => {
    // Arrange: service chủ động báo lỗi 5xx bằng câu viết sẵn (ví dụ gửi email thất bại)
    const req = createRequest({ method: "POST" });
    const res = createResponse();

    // Act
    errorHandler(new AppError("Không gửi được email, vui lòng thử lại sau", 503), req, res, jest.fn());

    // Assert
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({ code: "error", message: "Không gửi được email, vui lòng thử lại sau" });
    expect(console.error).toHaveBeenCalled();
  });

  test("errorHandler_RequestGetTuTrinhDuyet_RenderTrangLoiPug", () => {
    // Arrange
    const req = createRequest({ method: "GET", accepts: "html" });
    const res = createResponse();

    // Act
    errorHandler(new AppError("Không tìm thấy trang bạn yêu cầu.", 404), req, res, jest.fn());

    // Assert: render đúng view với mã lỗi và thông báo, không trả JSON
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).not.toHaveBeenCalled();
    expect(res.render).toHaveBeenCalledWith(
      "client/pages/error",
      expect.objectContaining({ status: 404, message: "Không tìm thấy trang bạn yêu cầu." }),
      expect.any(Function)
    );
    expect(res.send).toHaveBeenCalledWith(expect.stringContaining("Không tìm thấy trang"));
  });

  test("errorHandler_RenderPugLoi_DungTrangDuPhongDaEscape", () => {
    // Arrange: layout Pug bị lỗi; thông báo có ký tự < > (dữ liệu người dùng lọt vào câu lỗi)
    const req = createRequest();
    const res = createResponse();
    res.render.mockImplementation((view, data, callback) => callback(new Error("Lỗi cú pháp Pug")));

    // Act
    errorHandler(new AppError("<script>alert(1)</script>", 400), req, res, jest.fn());

    // Assert: vẫn trả trang lỗi, và không chèn được mã script vào trang (chống XSS)
    const html = res.send.mock.calls[0][0];
    expect(res.status).toHaveBeenCalledWith(400);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  test("errorHandler_RenderNemLoiNgay_VanTraTrangDuPhong", () => {
    // Arrange: app chưa cấu hình view engine thì res.render ném lỗi đồng bộ
    const res = createResponse();
    res.render.mockImplementation(() => {
      throw new Error("No default engine was specified");
    });

    // Act
    errorHandler(new AppError("Không tìm thấy trang bạn yêu cầu.", 404), createRequest(), res, jest.fn());

    // Assert
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.send).toHaveBeenCalledWith(expect.stringContaining("Không tìm thấy trang"));
  });

  test.each([
    ["CastError", { name: "CastError" }, 400],
    ["ValidationError", { name: "ValidationError" }, 400],
    ["JSON sai định dạng", { type: "entity.parse.failed", status: 400 }, 400],
    ["lỗi không có mã", {}, 500]
  ])("errorHandler_%s_TraVeMa%i", (ten, props, expectedStatus) => {
    // Arrange
    const error = Object.assign(new Error("chi tiết nội bộ"), props);
    const res = createResponse();

    // Act
    errorHandler(error, createRequest({ method: "POST" }), res, jest.fn());

    // Assert
    expect(res.status).toHaveBeenCalledWith(expectedStatus);
    expect(res.json.mock.calls[0][0].message).not.toBe("chi tiết nội bộ");
  });

  test("errorHandler_DaGuiHeader_ChuyenLoiChoExpress", () => {
    // Arrange: phản hồi đã gửi dở thì không ghi tiếp được
    const res = createResponse();
    res.headersSent = true;
    const next = jest.fn();
    const error = new Error("lỗi giữa chừng");

    // Act
    errorHandler(error, createRequest(), res, next);

    // Assert
    expect(next).toHaveBeenCalledWith(error);
    expect(res.status).not.toHaveBeenCalled();
  });
});
