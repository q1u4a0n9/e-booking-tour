// Test ghi nhận tiền với MongoDB THẬT (SEQ-03, SEQ-04; UC05 luồng 5c, UC09 luồng 2a): tiền về đúng lúc Bộ hẹn giờ hủy
// đơn quá hạn, cổng thanh toán gửi lặp cùng một kết quả nhiều lần cùng lúc. Chỉ chạy khi có TEST_MONGO_URL (MongoDB
// replica set) như booking-race.api.test.js; CI tự dựng. Trên máy:
//   docker compose up -d mongo
//   $env:TEST_MONGO_URL="mongodb://localhost:27018/?directConnection=true"; yarn test payment-race
jest.mock("../../services/email.service", () => ({ send: jest.fn().mockResolvedValue() }));

const mongoose = require("mongoose");
const crypto = require("crypto");
const request = require("supertest");
const app = require("../../app");
const vnpay = require("../../services/vnpay.gateway");
const City = require("../../models/city.model");
const Category = require("../../models/category.model");
const Tour = require("../../models/tour.model");
const Departure = require("../../models/departure.model");
const Order = require("../../models/order.model");
const Payment = require("../../models/payment.model");
const bookingService = require("../../services/booking.service");
const paymentService = require("../../services/payment.service");

const URL = process.env.TEST_MONGO_URL;
const DAY = 86400000;
const MINUTE = 60000;
const describeDb = URL ? describe : describe.skip;
const SECRET = "TESTSECRETKEY0123456789ABCDEFGHIJ";

// URL IPN như VNPay gọi: tham số vnp_* ký HMAC-SHA512 bằng chuỗi bí mật (giả) của website.
const ipnUrl = (order, txnRef, amount = 7000000, extra = {}) => {
  const params = {
    vnp_Amount: String(amount * 100), vnp_BankCode: "NCB", vnp_OrderInfo: `Thanh toan don ${order.code}`, vnp_PayDate: "20261214100230",
    vnp_ResponseCode: "00", vnp_TmnCode: "TESTTMN1", vnp_TransactionNo: "14700001", vnp_TransactionStatus: "00", vnp_TxnRef: txnRef, ...extra
  };
  return `/order/payment-vnpay-ipn?${new URLSearchParams({ ...params, vnp_SecureHash: vnpay.sign(SECRET, params) })}`;
};

// Body callback như máy chủ ZaloPay gửi: data là chuỗi JSON, mac = HMAC-SHA256(key2, data).
const zaloCallback = (order, appTransId, amount = 7000000) => {
  const data = JSON.stringify({ app_id: 2553, app_trans_id: appTransId, app_user: order.code, amount, server_time: Date.now() });
  return { data, mac: crypto.createHmac("sha256", SECRET).update(data).digest("hex"), type: 1 };
};

jest.setTimeout(120000);

describeDb("Ghi nhận tiền với MongoDB replica set thật (SEQ-03)", () => {
  let city;
  let tour;
  let seq = 0;

  // Lịch 20 chỗ đã bị một đơn giữ 2 chỗ, và đơn đó (cọc 70% của 2 × 5.000.000). holdOffset < 0: đã quá hạn giữ chỗ.
  const heldOrder = async (holdOffset) => {
    seq += 1;
    const n = seq; // các đơn tạo song song: đọc seq sau await thì trùng số
    const date = new Date(Date.now() + (40 + n) * DAY); // mỗi đơn một ngày đi: (tour, ngày đi) là unique
    const departure = await Departure.create({
      code: `PAY-${n}`, tourId: tour._id, departureDate: date, returnDate: new Date(date.getTime() + 2 * DAY),
      bookingDeadline: new Date(date.getTime() - 3 * DAY), priceAdult: 5000000, priceChildren: 3000000, priceBaby: 500000,
      seats: 20, stock: 18, locations: [city._id], status: "open"
    });
    const order = await Order.create({
      code: `OD261214${String(n).padStart(4, "0")}`, fullName: "Khách thử", phone: "0912345678", email: "khach@pay.test", agreedTerms: true,
      items: [{ departureId: departure._id, tourName: tour.name, departureDate: date, locationFromId: city._id, quantityAdult: 2, priceAdult: 5000000, priceChildren: 3000000, priceBaby: 500000 }],
      subTotal: 10000000, total: 10000000, paymentMethod: "vnpay", paymentType: "deposit", depositAmount: 7000000,
      holdExpiresAt: new Date(Date.now() + holdOffset * MINUTE), remainingDueDate: new Date(date.getTime() - 10 * DAY), passengerInfoLater: true
    });
    return { order, departure };
  };
  const result = (order, transactionCode, amount = 7000000) => ({
    gateway: "vnpay", orderCode: order.code, transactionCode, amount, success: true, paidAt: new Date()
  });

  beforeAll(async () => {
    process.env.VNPAY_TMN_CODE = "TESTTMN1";
    process.env.VNPAY_SECRET = SECRET;
    Object.assign(process.env, { ZALOPAY_APPID: "2553", ZALOPAY_KEY1: "key1-gia", ZALOPAY_KEY2: SECRET });
    jest.spyOn(console, "warn").mockImplementation(() => {}); // cảnh báo "từ chối kết quả" là đúng ý trong các test này
    await mongoose.connect(URL, { dbName: `ebt_pay_${process.pid}_${Date.now()}` });
    await Promise.all([Order.init(), Departure.init(), Payment.init(), Tour.init()]); // tạo index (transactionCode unique...)
    city = await City.create({ name: "Hà Nội" });
    const category = await Category.create({ name: "Tour thử", slug: "tour-thu-pay" });
    tour = await Tour.create({
      code: "PAY01", name: "Tour thanh toán", slug: "tour-thanh-toan-pay01", categoryId: category._id,
      locations: [city._id], schedules: [{ day: 1, title: "Ngày 1" }], domestic: true
    });
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  test("CongGuiLap5LanCungLuc_ChiGhiMotPaymentVaCongTienMotLan", async () => {
    // Arrange
    const { order } = await heldOrder(10);

    // Act: luồng 5c – cùng một mã giao dịch tới 5 lần cùng lúc
    const outcomes = await Promise.all(Array.from({ length: 5 }, () => paymentService.recordResult(result(order, "TXN-LAP"))));

    // Assert
    expect(outcomes.filter((o) => o.outcome === "paid")).toHaveLength(1);
    expect(outcomes.filter((o) => o.outcome === "duplicate")).toHaveLength(4);
    expect(await Payment.countDocuments({ orderId: order._id })).toBe(1);
    const after = await Order.findById(order._id);
    expect(after.paidAmount).toBe(7000000);
    expect(after.status).toBe("pending_confirm");
    expect(after.paymentStatus).toBe("deposit");
    expect(after.holdExpiresAt).toBeNull();
  });

  test("TienVeCungLucBoHenGioHuy_10Don_MoiDonChiMotViecThang", async () => {
    // Arrange: 10 đơn vừa quá hạn giữ chỗ, Bộ hẹn giờ chưa kịp hủy
    const pairs = await Promise.all(Array.from({ length: 10 }, () => heldOrder(-1)));

    // Act: tiền về cho cả 10 đơn đúng lúc ExpireHoldJob chạy
    const [payments] = await Promise.all([
      Promise.all(pairs.map(({ order }, i) => paymentService.recordResult(result(order, `TXN-DUA-${i}`)).catch((error) => error))),
      bookingService.expireHolds(new Date())
    ]);

    // Assert: mỗi đơn hoặc đã ghi nhận tiền và vẫn giữ 2 chỗ, hoặc hết hạn, trả 2 chỗ và không có tiền nào được ghi
    // (R16 ở PR sau). Không bao giờ vừa "Chờ xác nhận" vừa bị trả chỗ.
    for (const [i, { order, departure }] of pairs.entries()) {
      const after = await Order.findById(order._id);
      const dep = await Departure.findById(departure._id);
      const paid = await Payment.countDocuments({ orderId: order._id, status: "success" });
      if (after.status === "pending_confirm") {
        expect(payments[i].outcome).toBe("paid");
        expect(after.paidAmount).toBe(7000000);
        expect(dep.stock).toBe(18);
        expect(paid).toBe(1);
      } else {
        expect(after.status).toBe("expired");
        expect(payments[i]).toBeInstanceOf(paymentService.InvalidPaymentError);
        expect(after.paidAmount).toBe(0);
        expect(dep.stock).toBe(20);
        expect(paid).toBe(0);
      }
    }
  });

  test("DaGhiNhanTienRoiBoHenGioChay_KhongHuyDon", async () => {
    // Arrange: luồng 2a của UC09 – tiền về ngay trước hạn, Bộ hẹn giờ chạy sau hạn
    const { order, departure } = await heldOrder(1);
    await paymentService.recordResult(result(order, "TXN-TRUOC"));

    // Act
    await bookingService.expireHolds(new Date(Date.now() + 5 * MINUTE));

    // Assert
    expect((await Order.findById(order._id)).status).toBe("pending_confirm");
    expect((await Departure.findById(departure._id)).stock).toBe(18);
  });

  test("TraPhanConLai_DaThanhToanDu", async () => {
    // Arrange
    const { order } = await heldOrder(10);
    await paymentService.recordResult(result(order, "TXN-COC"));

    // Act
    const res = await paymentService.recordResult(result(order, "TXN-CON-LAI", 3000000));

    // Assert
    expect(res.outcome).toBe("paid");
    const after = await Order.findById(order._id);
    expect(after.paymentStatus).toBe("paid");
    expect(after.paidAmount).toBe(10000000);
    expect((await Payment.find({ orderId: order._id }).sort({ createdAt: 1 })).map((p) => p.kind)).toEqual(["deposit", "remaining"]);
  });
  test("IpnQuaHttp_KyDung00_GuiLap02_SaiSoTien04_SaiChuKy97", async () => {
    // Arrange
    const { order } = await heldOrder(10);
    const forged = ipnUrl(order, `${order.code}-2`).replace(/vnp_SecureHash=[0-9a-f]+/, `vnp_SecureHash=${"0".repeat(128)}`);

    // Act: lần lượt như VNPay gửi
    const wrongSignature = await request(app).get(forged);
    const wrongAmount = await request(app).get(ipnUrl(order, `${order.code}-3`, 10000000));
    const first = await request(app).get(ipnUrl(order, `${order.code}-1`));
    const again = await request(app).get(ipnUrl(order, `${order.code}-1`));

    // Assert
    expect(wrongSignature.body.RspCode).toBe("97");
    expect(wrongAmount.body.RspCode).toBe("04");
    expect(first.body).toEqual({ RspCode: "00", Message: "Confirm Success" });
    expect(again.body).toEqual({ RspCode: "02", Message: "Order already confirmed" });
    const after = await Order.findById(order._id);
    expect(after.paidAmount).toBe(7000000);
    expect(after.status).toBe("pending_confirm");
    expect(await Payment.countDocuments({ orderId: order._id })).toBe(1);
  });

  test("IpnQuaHttpGuiLap3LanCungLucBoHenGioChay_DonNhatQuan", async () => {
    // Arrange: đơn vừa quá hạn giữ chỗ
    const { order, departure } = await heldOrder(-1);
    const url = ipnUrl(order, `${order.code}-9`);

    // Act
    const [replies] = await Promise.all([
      Promise.all([1, 2, 3].map(() => request(app).get(url))),
      bookingService.expireHolds(new Date())
    ]);

    // Assert: mọi lần đều được trả lời 200 với mã VNPay hợp lệ; đơn hoặc đã thu tiền + giữ chỗ, hoặc hết hạn + trả chỗ
    replies.forEach((res) => expect(["00", "02"]).toContain(res.body.RspCode));
    const after = await Order.findById(order._id);
    const stock = (await Departure.findById(departure._id)).stock;
    if (after.status === "pending_confirm") {
      expect(replies.filter((res) => res.body.RspCode === "00")).toHaveLength(1);
      expect(after.paidAmount).toBe(7000000);
      expect(stock).toBe(18);
    } else {
      expect(after.status).toBe("expired");
      expect(after.paidAmount).toBe(0);
      expect(stock).toBe(20);
    }
  });
  test("CallbackZaloPayQuaHttp_GuiLapCungLuc_Mot1ConLai2", async () => {
    // Arrange
    const { order } = await heldOrder(10);
    const body = zaloCallback(order, `261214_${order.code}_1`);

    // Act: ZaloPay gọi lại cùng callback 3 lần cùng lúc
    const replies = await Promise.all([1, 2, 3].map(() => request(app).post("/order/payment-zalopay-result").send(body)));

    // Assert
    expect(replies.map((res) => res.body.return_code).sort()).toEqual([1, 2, 2]);
    const after = await Order.findById(order._id);
    expect(after.paidAmount).toBe(7000000);
    expect(after.paymentStatus).toBe("deposit");
    expect(await Payment.countDocuments({ orderId: order._id, gateway: "zalopay" })).toBe(1);
  });
});
