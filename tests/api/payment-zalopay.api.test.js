// Test API ZaloPay (UC05, SEQ-03): Supertest gửi callback như máy chủ ZaloPay (MAC đúng, sai MAC, sai số tiền, gửi lặp),
// trang khách quay về, tạo đơn ZaloPay. MAC thật (HMAC-SHA256 với khóa giả), PaymentService thật; model và fetch là
// giả. Chạy với MongoDB thật: tests/api/payment-race.api.test.js.
jest.mock("../../services/email.service", () => ({ send: jest.fn().mockResolvedValue() }));

const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../../app");
const Order = require("../../models/order.model");
const Payment = require("../../models/payment.model");
const { chain } = require("../helpers/model-mocks");

const KEY1 = "test-key1-PcY4iZIKFCIdgZvA6ueMcMHH";
const KEY2 = "test-key2-kLtgPl8HHhfvMuDHPwKfgfsY";
const HOUR = 3600000;
const sha256 = (key, text) => crypto.createHmac("sha256", key).update(text).digest("hex");

// Đơn trả đủ 14.000.000 còn giữ chỗ.
const order = (extra = {}) => new Order({
  code: "OD2612140417", fullName: "Nguyễn Văn An", phone: "0912345678", email: "an@example.com", agreedTerms: true,
  items: [{ departureId: new mongoose.Types.ObjectId(), tourName: "Sa Pa 3N2Đ", departureDate: new Date(Date.now() + 40 * 24 * HOUR), locationFromId: new mongoose.Types.ObjectId(), quantityAdult: 2, priceAdult: 7000000, priceChildren: 0, priceBaby: 0 }],
  subTotal: 14000000, total: 14000000, paymentMethod: "zalopay", paymentType: "full", holdExpiresAt: new Date(Date.now() + HOUR / 4), ...extra
});
const callback = (extra = {}, key = KEY2) => {
  const data = JSON.stringify({ app_id: 2553, app_trans_id: "261214_OD2612140417_1797217200000", app_user: "OD2612140417", amount: 14000000, zp_trans_id: 261214000000123, server_time: Date.now(), ...extra });
  return { data, mac: sha256(key, data), type: 1 };
};
const redirectQuery = (extra = {}) => {
  const q = { appid: "2553", apptransid: "261214_OD2612140417_1797217200000", pmcid: "38", bankcode: "", amount: "14000000", discountamount: "0", status: "1", ...extra };
  return new URLSearchParams({ ...q, checksum: sha256(KEY2, [q.appid, q.apptransid, q.pmcid, q.bankcode, q.amount, q.discountamount, q.status].join("|")) }).toString();
};

let current;
let create;
const env = { ...process.env };
beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(process.env, { ZALOPAY_APPID: "2553", ZALOPAY_KEY1: KEY1, ZALOPAY_KEY2: KEY2, JWT_SECRET: "test-secret-zalopay-api" });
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

describe("POST /order/payment-zalopay-result – callback ZaloPay (máy chủ gọi máy chủ)", () => {
  test("Callback_MacDung_1VaGhiNhanTien", async () => {
    // Act
    const res = await request(app).post("/order/payment-zalopay-result").send(callback());

    // Assert
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ return_code: 1, return_message: "success" });
    expect(create.mock.calls[0][0][0]).toMatchObject({ gateway: "zalopay", transactionCode: "261214_OD2612140417_1797217200000", amount: 14000000, kind: "full", status: "success" });
    expect(Order.updateOne.mock.calls[0][1].$set).toMatchObject({ status: "pending_confirm", paymentStatus: "paid", paidAmount: 14000000 });
  });

  test("Callback_SaiMac_TruMot", async () => {
    // Act: ký bằng key1 (hoặc kẻ giả mạo không có key2)
    const res = await request(app).post("/order/payment-zalopay-result").send(callback({}, KEY1));

    // Assert
    expect(res.body).toEqual({ return_code: -1, return_message: "mac not equal" });
    expect(Order.findOne).not.toHaveBeenCalled();
  });

  test("Callback_SoTienKhacAmountDue_TruMotKhongDoiDon", async () => {
    // Act
    const res = await request(app).post("/order/payment-zalopay-result").send(callback({ amount: 9800000 }));

    // Assert
    expect(res.body.return_code).toBe(-1);
    expect(create).not.toHaveBeenCalled();
    expect(Order.updateOne).not.toHaveBeenCalled();
  });

  test("Callback_GuiLap_2", async () => {
    // Arrange
    Payment.exists.mockImplementation(() => chain({ _id: "p1" }));

    // Act
    const res = await request(app).post("/order/payment-zalopay-result").send(callback());

    // Assert
    expect(res.body).toEqual({ return_code: 2, return_message: "duplicate" });
    expect(create).not.toHaveBeenCalled();
  });

  test("Callback_LoiCsdl_0DeZaloPayGoiLai", async () => {
    // Arrange
    Order.findOne.mockImplementation(() => { throw new Error("mất kết nối CSDL"); });

    // Act
    const res = await request(app).post("/order/payment-zalopay-result").send(callback());

    // Assert
    expect(res.body.return_code).toBe(0);
  });

  test("Callback_KhongPhaiJson_TruMot", async () => {
    // Act
    const res = await request(app).post("/order/payment-zalopay-result").send({ data: { amount: 1 }, mac: "x" });

    // Assert
    expect(res.body.return_code).toBe(-1);
  });
});

describe("GET /order/payment-zalopay-result – khách quay về từ ZaloPay (chỉ hiện)", () => {
  test("Return_ThanhCongChuaCoCallback_DangChoXacNhan", async () => {
    // Act
    const res = await request(app).get(`/order/payment-zalopay-result?${redirectQuery()}`);

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain("Đang chờ cổng thanh toán xác nhận");
    expect(create).not.toHaveBeenCalled();
  });

  test("Return_ThatBai_ThanhToanLaiQuaZaloPay", async () => {
    // Act
    const res = await request(app).get(`/order/payment-zalopay-result?${redirectQuery({ status: "-49" })}`);

    // Assert
    expect(res.text).toContain("Giao dịch chưa thành công");
    expect(res.text).toContain('href="/order/payment-zalopay?code=OD2612140417"');
  });

  test("Return_SuaStatus_KetQuaKhongHopLe", async () => {
    // Act
    const res = await request(app).get(`/order/payment-zalopay-result?${redirectQuery({ status: "-49" }).replace("status=-49", "status=1")}`);

    // Assert
    expect(res.text).toContain("Kết quả không hợp lệ");
  });
});

describe("GET /order/payment-zalopay?code= – tạo đơn ZaloPay", () => {
  const cookie = () => `recentOrders=${jwt.sign({ orders: [{ code: "OD2612140417", phone: "0912345678" }] }, process.env.JWT_SECRET)}`;

  test("Create_CoCookie_ChuyenSangOrderUrl", async () => {
    // Arrange
    global.fetch = jest.fn().mockResolvedValue({ json: async () => ({ return_code: 1, order_url: "https://qcgateway.zalopay.vn/openinapp?order=abc" }) });

    // Act
    const res = await request(app).get("/order/payment-zalopay?code=OD2612140417").set("Cookie", cookie());

    // Assert
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("https://qcgateway.zalopay.vn/openinapp?order=abc");
    expect(Object.fromEntries(global.fetch.mock.calls[0][1].body).amount).toBe("14000000");
  });

  test("Create_ZaloPayTuChoi_TrangBao502", async () => {
    // Arrange
    global.fetch = jest.fn().mockResolvedValue({ json: async () => ({ return_code: 2, return_message: "Giao dịch thất bại", sub_return_message: "app_id không hợp lệ" }) });

    // Act
    const res = await request(app).get("/order/payment-zalopay?code=OD2612140417").set("Cookie", cookie());

    // Assert
    expect(res.status).toBe(502);
    expect(res.text).toContain("app_id không hợp lệ");
  });
});
