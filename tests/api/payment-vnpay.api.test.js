// Test API VNPay (UC05, SEQ-03): Supertest gửi request như VNPay gửi – IPN ký đúng, sai chữ ký, sai số tiền, gửi lặp,
// trang kết quả khi khách quay về, tạo yêu cầu thanh toán. Chữ ký thật (HMAC-SHA512 với chuỗi bí mật giả), PaymentService
// thật; model là giả (không cần MongoDB). Chạy với MongoDB thật, cùng lúc Bộ hẹn giờ: tests/api/payment-race.api.test.js.
jest.mock("../../services/email.service", () => ({ send: jest.fn().mockResolvedValue() }));

const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../../app");
const Order = require("../../models/order.model");
const Payment = require("../../models/payment.model");
const vnpay = require("../../services/vnpay.gateway");
const { chain } = require("../helpers/model-mocks");

const SECRET = "TESTSECRETKEY0123456789ABCDEFGHIJ";
const HOUR = 3600000;

// Đơn cọc 70% còn giữ chỗ: tổng 14.000.000, cọc 9.800.000.
const order = (extra = {}) => new Order({
  code: "OD2612140417", fullName: "Nguyễn Văn An", phone: "0912345678", email: "an@example.com", agreedTerms: true,
  items: [{ departureId: new mongoose.Types.ObjectId(), tourName: "Sa Pa 3N2Đ", departureDate: new Date(Date.now() + 40 * 24 * HOUR), locationFromId: new mongoose.Types.ObjectId(), quantityAdult: 2, priceAdult: 7000000, priceChildren: 0, priceBaby: 0 }],
  subTotal: 14000000, total: 14000000, paymentMethod: "vnpay", paymentType: "deposit", depositAmount: 9800000,
  holdExpiresAt: new Date(Date.now() + HOUR / 4), remainingDueDate: new Date(Date.now() + 30 * 24 * HOUR), ...extra
});

// Query VNPay gửi tới IPN / Return URL, ký như VNPay.
const vnpQuery = (extra = {}, secret = SECRET) => {
  const params = {
    vnp_Amount: "980000000", vnp_BankCode: "NCB", vnp_OrderInfo: "Thanh toan don OD2612140417", vnp_PayDate: "20261214100230",
    vnp_ResponseCode: "00", vnp_TmnCode: "TESTTMN1", vnp_TransactionNo: "14700001", vnp_TransactionStatus: "00",
    vnp_TxnRef: "OD2612140417-1797216000000", ...extra
  };
  return new URLSearchParams({ ...params, vnp_SecureHashType: "HmacSHA512", vnp_SecureHash: vnpay.sign(secret, params) }).toString();
};

let current;
let create;
const env = { ...process.env };
beforeEach(() => {
  jest.clearAllMocks();
  process.env.VNPAY_TMN_CODE = "TESTTMN1";
  process.env.VNPAY_SECRET = SECRET;
  process.env.JWT_SECRET = "test-secret-payment-api";
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
  current = order();
  jest.spyOn(Order, "findOne").mockImplementation(() => chain(current));
  jest.spyOn(Order, "updateOne").mockResolvedValue({ modifiedCount: 1 });
  jest.spyOn(Payment, "exists").mockImplementation(() => chain(null));
  jest.spyOn(Payment, "findOne").mockImplementation(() => chain(null));
  create = jest.spyOn(Payment, "create").mockImplementation(async (docs) => (Array.isArray(docs) ? docs.map((d) => new Payment(d)) : new Payment(docs)));
  jest.spyOn(mongoose, "startSession").mockResolvedValue({ withTransaction: async (fn) => fn(), endSession: jest.fn() });
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => {
  process.env = env;
});

describe("GET /order/payment-vnpay-ipn – VNPay báo kết quả (máy chủ gọi máy chủ)", () => {
  test("IPN_ChuKyDungSoTienDung_00VaGhiNhanTien", async () => {
    // Act
    const res = await request(app).get(`/order/payment-vnpay-ipn?${vnpQuery()}`);

    // Assert: JSON đúng định dạng VNPay; Payment lưu, đơn sang "Chờ xác nhận" "Đã cọc"
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ RspCode: "00", Message: "Confirm Success" });
    expect(create.mock.calls[0][0][0]).toMatchObject({ gateway: "vnpay", transactionCode: "OD2612140417-1797216000000", amount: 9800000, status: "success", kind: "deposit" });
    expect(Order.updateOne.mock.calls[0][1].$set).toMatchObject({ status: "pending_confirm", paymentStatus: "deposit", paidAmount: 9800000 });
  });

  test("IPN_SaiChuKy_97KhongDocCsdl", async () => {
    // Act: ký bằng chuỗi bí mật khác (không phải VNPay gửi)
    const res = await request(app).get(`/order/payment-vnpay-ipn?${vnpQuery({}, "CHUOI-BI-MAT-GIA")}`);

    // Assert
    expect(res.body).toEqual({ RspCode: "97", Message: "Invalid Checksum" });
    expect(Order.findOne).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  test("IPN_SuaSoTienSauKhiKy_97", async () => {
    // Act
    const res = await request(app).get(`/order/payment-vnpay-ipn?${vnpQuery().replace("vnp_Amount=980000000", "vnp_Amount=100")}`);

    // Assert
    expect(res.body.RspCode).toBe("97");
  });

  test("IPN_SoTienKhacAmountDue_04KhongDoiDon", async () => {
    // Act: VNPay ký đúng nhưng số tiền 14.000.000 khác số cần trả 9.800.000 (UC05 luồng 5a)
    const res = await request(app).get(`/order/payment-vnpay-ipn?${vnpQuery({ vnp_Amount: "1400000000" })}`);

    // Assert
    expect(res.body).toEqual({ RspCode: "04", Message: "Invalid amount" });
    expect(create).not.toHaveBeenCalled();
    expect(Order.updateOne).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("khác số cần trả"));
  });

  test("IPN_GuiLap_02KhongGhiLanHai", async () => {
    // Arrange: lần trước đã lưu giao dịch này (UC05 luồng 5c)
    Payment.exists.mockImplementation(() => chain({ _id: "p1" }));

    // Act
    const res = await request(app).get(`/order/payment-vnpay-ipn?${vnpQuery()}`);

    // Assert
    expect(res.body).toEqual({ RspCode: "02", Message: "Order already confirmed" });
    expect(create).not.toHaveBeenCalled();
  });

  test("IPN_KhongCoDon_01", async () => {
    // Arrange
    current = null;

    // Act
    const res = await request(app).get(`/order/payment-vnpay-ipn?${vnpQuery()}`);

    // Assert
    expect(res.body).toEqual({ RspCode: "01", Message: "Order not found" });
  });

  test("IPN_KhachHuyGiaoDich_00LuuFailedDonGiuNguyen", async () => {
    // Act
    const res = await request(app).get(`/order/payment-vnpay-ipn?${vnpQuery({ vnp_ResponseCode: "24", vnp_TransactionStatus: "02" })}`);

    // Assert: luồng 3a
    expect(res.body.RspCode).toBe("00");
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ status: "failed" }));
    expect(Order.updateOne).not.toHaveBeenCalled();
  });

  test("IPN_LoiCsdl_99DeVnpayGuiLai", async () => {
    // Arrange
    Order.findOne.mockImplementation(() => { throw new Error("mất kết nối CSDL"); });

    // Act
    const res = await request(app).get(`/order/payment-vnpay-ipn?${vnpQuery()}`);

    // Assert
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ RspCode: "99", Message: "Unknown error" });
  });

  test("IPN_ThamSoLaMang_97", async () => {
    // Act: ?vnp_Amount[]=… (Express đọc thành mảng) – không bao giờ coi là hợp lệ
    const res = await request(app).get(`/order/payment-vnpay-ipn?${vnpQuery()}&vnp_TxnRef[]=x`);

    // Assert
    expect(res.body.RspCode).toBe("97");
  });
});

describe("GET /order/payment-vnpay-return – khách quay về từ VNPay (chỉ hiện kết quả)", () => {
  test("Return_IpnDaGhiNhan_ThanhToanThanhCongKhongGhiThem", async () => {
    // Arrange
    current = order({ status: "pending_confirm", paymentStatus: "deposit", paidAmount: 9800000, holdExpiresAt: null });
    Payment.findOne.mockImplementation(() => chain(new Payment({ orderId: current._id, gateway: "vnpay", transactionCode: "OD2612140417-1797216000000", kind: "deposit", amount: 9800000, status: "success" })));

    // Act
    const res = await request(app).get(`/order/payment-vnpay-return?${vnpQuery()}`);

    // Assert: Return URL không ghi nhận tiền
    expect(res.status).toBe(200);
    expect(res.text).toContain("Thanh toán thành công");
    expect(res.text).toContain("OD2612140417-1797216000000");
    expect(res.text).not.toContain("0912345678"); // không lộ SĐT
    expect(create).not.toHaveBeenCalled();
    expect(Order.updateOne).not.toHaveBeenCalled();
  });

  test("Return_ChuaCoIpn_DangChoXacNhan", async () => {
    // Act
    const res = await request(app).get(`/order/payment-vnpay-return?${vnpQuery()}`);

    // Assert: tự tải lại sau 5 giây, đếm số lần bằng ?wait= (không làm sai chữ ký)
    expect(res.text).toContain("Đang chờ cổng thanh toán xác nhận");
    expect(res.text).toMatch(/http-equiv="refresh" content="5;url=\/order\/payment-vnpay-return\?[^"]*wait=1"/);
    expect(create).not.toHaveBeenCalled();
  });

  test("Return_DaCho24Lan_KhongTaiLaiBaoGoiHotline", async () => {
    // Act
    const res = await request(app).get(`/order/payment-vnpay-return?${vnpQuery()}&wait=24`);

    // Assert
    expect(res.text).toContain("Chưa nhận được xác nhận từ VNPay");
    expect(res.text).not.toContain('http-equiv="refresh"');
  });

  test("Return_KhachHuy_ThanhToanLaiCungCong", async () => {
    // Act
    const res = await request(app).get(`/order/payment-vnpay-return?${vnpQuery({ vnp_ResponseCode: "24", vnp_TransactionStatus: "02" })}`);

    // Assert
    expect(res.text).toContain("Giao dịch chưa thành công");
    expect(res.text).toContain("Bạn đã hủy giao dịch");
    expect(res.text).toContain('href="/order/payment-vnpay?code=OD2612140417"');
  });

  test("Return_SaiChuKy_KetQuaKhongHopLe", async () => {
    // Act
    const res = await request(app).get(`/order/payment-vnpay-return?${vnpQuery({}, "CHUOI-BI-MAT-GIA")}`);

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain("Kết quả không hợp lệ");
    expect(Order.findOne).not.toHaveBeenCalled();
  });
});

describe("GET /order/payment-vnpay?code= – tạo yêu cầu thanh toán (SEQ-03 giai đoạn 1)", () => {
  // Cookie recentOrders như trình duyệt vừa đặt đơn (helpers/recent-order.helper.js).
  const cookie = () => `recentOrders=${jwt.sign({ orders: [{ code: "OD2612140417", phone: "0912345678" }] }, process.env.JWT_SECRET)}`;

  test("Create_CoCookie_ChuyenSangVnpayCoChuKySoTienServerTinh", async () => {
    // Act: trình duyệt tự thêm amount=1000 cũng không có tác dụng
    const res = await request(app).get("/order/payment-vnpay?code=OD2612140417&amount=1000").set("Cookie", cookie());

    // Assert
    expect(res.status).toBe(302);
    const url = new URL(res.headers.location);
    expect(`${url.origin}${url.pathname}`).toBe(vnpay.SANDBOX_URL);
    expect(url.searchParams.get("vnp_Amount")).toBe("980000000");
    expect(vnpay.verify(Object.fromEntries(url.searchParams))).toBe(true);
    expect(Order.findOne).toHaveBeenCalledWith({ code: "OD2612140417", phone: "0912345678" });
  });

  test("Create_KhongCookie_SangTraCuuDon", async () => {
    // Act
    const res = await request(app).get("/order/payment-vnpay?code=OD2612140417");

    // Assert
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/order/lookup?code=OD2612140417");
    expect(Order.findOne).not.toHaveBeenCalled();
  });

  test("Create_ChuaCauHinhVnpay_TrangBao503", async () => {
    // Arrange
    delete process.env.VNPAY_SECRET;

    // Act
    const res = await request(app).get("/order/payment-vnpay?code=OD2612140417").set("Cookie", cookie());

    // Assert: không để request treo như code mẫu (Y5)
    expect(res.status).toBe(503);
    expect(res.text).toContain("Chưa cấu hình cổng VNPay");
  });

  test("Create_DonHetHanGiuCho_TrangBao409", async () => {
    // Arrange
    current = order({ holdExpiresAt: new Date(Date.now() - 60000) });

    // Act
    const res = await request(app).get("/order/payment-vnpay?code=OD2612140417").set("Cookie", cookie());

    // Assert
    expect(res.status).toBe(409);
    expect(res.text).toContain("hết hạn giữ chỗ");
  });
});
