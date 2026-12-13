// Test API đặt tour: POST /order/create (UC04). BookingService giả; nghiệp vụ có test ở booking.service.test.js,
// chạy thật nhiều người cùng đặt ở booking-race.api.test.js.
jest.mock("../../services/booking.service", () => {
  const AppError = jest.requireActual("../../helpers/app-error.helper");
  class SeatNotEnoughError extends AppError {}
  return { createOrder: jest.fn(), SeatNotEnoughError };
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

beforeEach(() => jest.clearAllMocks());

describe("POST /order/create", () => {
  test("POST_HopLe_TraMaDonVaDuongDanTrangTiepTheo", async () => {
    // Arrange
    bookingService.createOrder.mockResolvedValue({ code: "OD2612120417", paymentMethod: "bank" });

    // Act: trình duyệt tự thêm giá, trạng thái
    const res = await request(app).post("/order/create").send(body({ total: 1, status: "paid", paidAmount: 999 }));

    // Assert: chỉ dữ liệu đã qua Joi tới service; SĐT không nằm trong đường dẫn (Y20)
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ code: "success", order: { code: "OD2612120417" }, redirect: "/order/success?code=OD2612120417" });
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
