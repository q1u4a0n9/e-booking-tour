// Test API đặt tour: POST /order/create (UC04). BookingService giả; nghiệp vụ có test ở booking.service.test.js,
// chạy thật nhiều người cùng đặt ở booking-race.api.test.js.
jest.mock("../../services/booking.service", () => {
  const AppError = jest.requireActual("../../helpers/app-error.helper");
  class SeatNotEnoughError extends AppError {}
  return { createOrder: jest.fn(), lookup: jest.fn(), transferInfo: jest.fn(), SeatNotEnoughError };
});

const request = require("supertest");
const app = require("../../app");
const bookingService = require("../../services/booking.service");

const ID = "64b7f0a1c2d3e4f5a6b7ca01";
const body = (extra = {}) => ({
  fullName: "Nguyễn Văn An", phone: "0912345678", email: "an@example.com",
  paymentMethod: "bank", paymentType: "full", agreedTerms: true, passengerInfoLater: true,
  items: [{ departureId: ID, locationFrom: ID, adult: 1 }],
  ...extra
});

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = "test-secret-order-api";
});

describe("POST /order/create", () => {
  test("POST_HopLe_TraMaDonVaDuongDanTrangTiepTheo", async () => {
    // Arrange
    bookingService.createOrder.mockResolvedValue({ code: "OD2612120417", paymentMethod: "bank" });

    // Act: trình duyệt tự thêm giá, trạng thái
    const res = await request(app).post("/order/create").send(body({ total: 1, status: "paid", paidAmount: 999 }));

    // Assert: chỉ dữ liệu đã qua Joi tới service; SĐT không nằm trong đường dẫn (Y20)
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ code: "success", order: { code: "OD2612120417" }, redirect: "/order/success?code=OD2612120417" });
    expect(res.headers["set-cookie"][0]).toMatch(/^recentOrders=.+; Path=\/order; .*HttpOnly/);
    expect(res.body.redirect).not.toContain("0912345678");
    const data = bookingService.createOrder.mock.calls[0][0];
    expect(data.total).toBeUndefined();
    expect(data.status).toBeUndefined();
    expect(data.paidAmount).toBeUndefined();
  });

  test("POST_SaiDuLieu_Bao400KhongGoiService", async () => {
    // Act
    const res = await request(app).post("/order/create").send(body({ agreedTerms: false }));

    // Assert
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ code: "error", message: "Cần đồng ý Điều khoản và Chính sách hủy tour" });
    expect(bookingService.createOrder).not.toHaveBeenCalled();
  });

  test("POST_HetCho_Bao409KemGoiYLichKhac", async () => {
    // Arrange: UC04 luồng 6a
    const suggestions = [{ departureId: "d2", date: "T7 26/12/2026", stock: 9, slug: "sa-pa" }];
    bookingService.createOrder.mockRejectedValue(new bookingService.SeatNotEnoughError("Lịch 20/12/2026 vừa hết chỗ.", 409, { departureId: ID, stock: 0, suggestions }));

    // Act
    const res = await request(app).post("/order/create").send(body());

    // Assert
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ code: "error", message: "Lịch 20/12/2026 vừa hết chỗ.", departureId: ID, stock: 0, suggestions });
  });

  test("POST_MaLichLaObject_Bao400ChongNoSql", async () => {
    // Act: Y4 – object { $ne } không được lọt vào câu truy vấn
    const res = await request(app).post("/order/create").send(body({ items: [{ departureId: { $ne: null }, adult: 1 }] }));

    // Assert
    expect(res.status).toBe(400);
    expect(bookingService.createOrder).not.toHaveBeenCalled();
  });
});

describe("Trang đặt thành công, thanh toán online (UC04 bước 10; Y20)", () => {
  const mongoose = require("mongoose");
  const Order = require("../../models/order.model");
  const fake = (extra = {}) => {
    const doc = new Order({
      code: "OD2612120417", fullName: "Nguyễn Văn An", phone: "0912345678", email: "an@example.com", agreedTerms: true,
      items: [{ departureId: new mongoose.Types.ObjectId(), tourName: "Sa Pa 3N2Đ", departureDate: new Date(Date.now() + 30 * 86400000), locationFromId: new mongoose.Types.ObjectId(), quantityAdult: 1, priceAdult: 3500000, priceChildren: 0, priceBaby: 0 }],
      subTotal: 3500000, total: 3500000, paymentMethod: "bank", paymentType: "full", holdExpiresAt: new Date(Date.now() + 3600000), ...extra
    });
    return doc;
  };
  // Đặt một đơn qua API để trình duyệt (agent) nhận cookie recentOrders như thật.
  const placed = async (order) => {
    bookingService.createOrder.mockResolvedValue(order);
    const agent = request.agent(app);
    const res = await agent.post("/order/create").send(body({ paymentMethod: order.paymentMethod }));
    return { agent, redirect: res.body.redirect };
  };

  test("GET_success_CoCookieDonVuaDat_HienMaDonThongTinChuyenKhoanVaVietQr", async () => {
    // Arrange
    const order = fake();
    const { agent, redirect } = await placed(order);
    bookingService.lookup.mockResolvedValue(order);
    bookingService.transferInfo.mockResolvedValue({ bankName: "Vietcombank", bankAccount: "0011001234567", bankOwner: "CONG TY X", amount: 3500000, content: "OD2612120417", qr: "<svg id=\"qr\"></svg>" });

    // Act
    const res = await agent.get(redirect);

    // Assert: SĐT lấy từ cookie (không có trên URL) rồi tra như UC06
    expect(redirect).toBe("/order/success?code=OD2612120417");
    expect(bookingService.lookup).toHaveBeenCalledWith("OD2612120417", "0912345678");
    expect(res.status).toBe(200);
    expect(res.text).toContain("Đặt tour thành công");
    expect(res.text).toContain("0011001234567");
    expect(res.text).toContain('<svg id="qr"></svg>');
    expect(res.text).toContain("data-countdown=");
  });

  test("GET_success_DonZaloPayConGiuCho_KhoiThanhToanZaloPayTruoc", async () => {
    // Arrange: khách quay lại trang đặt thành công (ví dụ sau khi hủy trên cổng) trong hạn giữ chỗ
    const order = fake({ paymentMethod: "zalopay", holdExpiresAt: new Date(Date.now() + 10 * 60000) });
    const { agent } = await placed(order);
    bookingService.lookup.mockResolvedValue(order);
    bookingService.transferInfo.mockResolvedValue(null);

    // Act
    const res = await agent.get("/order/success?code=OD2612120417");

    // Assert
    expect(res.text).toContain("Đặt tour thành công");
    expect(res.text).toContain("Thanh toán online");
    expect(res.text).toContain('action="/order/payment-zalopay"');
    expect(res.text.indexOf('value="zalopay"')).toBeLessThan(res.text.indexOf('value="vnpay"'));
    expect(res.text).toContain("Thanh toán 3.500.000 ₫");
  });

  test("GET_success_KhongCoCookie_ChuyenSangTraCuuDon", async () => {
    // Act: người khác đoán được mã đơn nhưng không phải trình duyệt đã đặt
    const res = await request(app).get("/order/success?code=OD2612120417");

    // Assert
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/order/lookup?code=OD2612120417");
    expect(bookingService.lookup).not.toHaveBeenCalled();
  });

  test("GET_success_MaDonLaObject_ChuyenSangTraCuuKhongLoi", async () => {
    // Act: Y4 – ?code[$ne]=x
    const res = await request(app).get("/order/success?code[$ne]=x");

    // Assert
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/order/lookup");
  });

  test("POST_create_VnPay_ChuyenSangCongVnpay", async () => {
    // Arrange
    const env = { ...process.env };
    process.env.VNPAY_TMN_CODE = "TESTTMN1";
    process.env.VNPAY_SECRET = "TESTSECRET";
    const order = fake({ paymentMethod: "vnpay", holdExpiresAt: new Date(Date.now() + 15 * 60000) });
    const { agent, redirect } = await placed(order);
    jest.spyOn(Order, "findOne").mockResolvedValue(order);

    // Act
    const res = await agent.get(redirect);

    // Assert: UC04 bước 10 → UC05: GĐ6 nối cổng VNPay vào chính đường dẫn này (Thiết kế 4.1)
    expect(redirect).toBe("/order/payment-vnpay?code=OD2612120417");
    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/^https:\/\/sandbox\.vnpayment\.vn\/paymentv2\/vpcpay\.html\?vnp_Amount=350000000&/);
    jest.restoreAllMocks();
    process.env = env;
  });
});

describe("Tra cứu đơn /order/lookup (UC06; Y4, Y20)", () => {
  const mongoose = require("mongoose");
  const Order = require("../../models/order.model");
  const deposit = () => new Order({
    code: "OD2612123216", fullName: "Lê Văn An", phone: "0933333333", email: "an@example.com", agreedTerms: true,
    items: [{ departureId: new mongoose.Types.ObjectId(), tourName: "Mù Cang Chải", departureDate: new Date(Date.now() + 30 * 86400000), locationFromId: new mongoose.Types.ObjectId(), quantityAdult: 1, priceAdult: 4800000, priceChildren: 0, priceBaby: 0 }],
    subTotal: 4800000, total: 4800000, paymentMethod: "bank", paymentType: "deposit", depositAmount: 3360000, paidAmount: 3360000,
    status: "pending_confirm", paymentStatus: "deposit", remainingDueDate: new Date(Date.now() + 20 * 86400000)
  });

  test("GET_KhongCoCookie_ChiHienFormDienSanMaDon", async () => {
    // Act
    const res = await request(app).get("/order/lookup?code=OD2612123216");

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain('value="OD2612123216"');
    expect(res.text).not.toContain('id="lookup-result"');
    expect(bookingService.lookup).not.toHaveBeenCalled();
  });

  test("POST_DungMaVaSdt_NhoCookieRoiHienDonKhiTaiLai", async () => {
    // Arrange
    const order = deposit();
    bookingService.lookup.mockResolvedValue(order);
    bookingService.transferInfo.mockResolvedValue({ bankName: "Vietcombank", bankAccount: "0011001234567", bankOwner: "CONG TY X", amount: 1440000, content: "OD2612123216", qr: null });
    const agent = request.agent(app);

    // Act: SĐT gửi trong body, đường dẫn trả về chỉ có mã đơn (Y20)
    const post = await agent.post("/order/lookup").send({ code: " od2612123216 ", phone: "0933 333 333" });
    const page = await agent.get(post.body.redirect);

    // Assert
    expect(post.status).toBe(200);
    expect(post.body.redirect).toBe("/order/lookup?code=OD2612123216");
    expect(bookingService.lookup).toHaveBeenCalledWith("OD2612123216", "0933333333");
    expect(page.status).toBe(200);
    expect(page.text).toContain('id="lookup-result"');
    expect(page.text).toContain("Đã cọc");
    expect(page.text).toContain("1.440.000 ₫");          // còn lại
    expect(page.text).toContain("Thông tin chuyển khoản phần còn lại");
    expect(page.text).toContain("Gửi yêu cầu hủy");      // nút hủy (GĐ7 nối)
  });

  test("POST_SaiSdt_Bao404CauChungKhongNoiOSai", async () => {
    // Arrange: luồng 2a
    bookingService.lookup.mockResolvedValue(null);

    // Act
    const res = await request(app).post("/order/lookup").send({ code: "OD2612123216", phone: "0900000000" });

    // Assert
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ code: "error", message: "Mã đơn hoặc số điện thoại không đúng." });
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  test("GET_DonDaCoc_KhoiThanhToanPhanConLaiChonCong", async () => {
    // Arrange: UC06 bước 4 – nút "Thanh toán" cho đơn đã cọc (trả phần còn lại)
    bookingService.lookup.mockResolvedValue(deposit());
    bookingService.transferInfo.mockResolvedValue(null);
    const agent = request.agent(app);
    await agent.post("/order/lookup").send({ code: "OD2612123216", phone: "0933333333" });

    // Act
    const page = await agent.get("/order/lookup?code=OD2612123216");

    // Assert: form GET sang PaymentController (VNPay trước vì đơn đặt bằng chuyển khoản), số tiền do server tính
    expect(page.text).toContain('id="pay-box"');
    expect(page.text).toContain("Thanh toán phần còn lại");
    expect(page.text).toMatch(/<form class="pay-form" method="get" action="\/order\/payment-vnpay" data-pay-form/);
    expect(page.text).toContain('name="code" value="OD2612123216"');
    expect(page.text).toContain('value="zalopay"');
    expect(page.text).toContain("Thanh toán 1.440.000 ₫");
  });

  test("GET_DonHetHan_KhongCoKhoiThanhToan", async () => {
    // Arrange
    bookingService.lookup.mockResolvedValue(new Order({ ...deposit().toObject(), status: "expired", paymentStatus: "unpaid", paidAmount: 0 }));
    const agent = request.agent(app);
    await agent.post("/order/lookup").send({ code: "OD2612123216", phone: "0933333333" });

    // Act
    const page = await agent.get("/order/lookup?code=OD2612123216");

    // Assert
    expect(page.text).toContain("Đơn đã hết hạn giữ chỗ");
    expect(page.text).not.toContain('id="pay-box"');
  });

  test("POST_SdtLaObject_Bao400KhongTraCsdl", async () => {
    // Act: Y4 – { "$ne": "" } không được tới câu truy vấn
    const res = await request(app).post("/order/lookup").send({ code: "OD2612123216", phone: { $ne: "" } });

    // Assert
    expect(res.status).toBe(400);
    expect(bookingService.lookup).not.toHaveBeenCalled();
  });
});
