// Unit test PaymentService.recordResult (UC05 bước 5–7, SEQ-03 giai đoạn 2): ghi nhận kết quả giao dịch đã kiểm chữ ký.
// Model và transaction là giả; chạy thật với MongoDB replica set (tiền về cùng lúc Bộ hẹn giờ hủy đơn, gửi lặp cùng lúc)
// ở tests/api/payment-race.api.test.js.
jest.mock("../../services/email.service", () => ({ send: jest.fn() }));
jest.mock("../../services/departure.service", () => ({ reserve: jest.fn() }));
jest.mock("../../services/refund.service", () => ({ create: jest.fn() }));
jest.mock("../../services/vnpay.gateway", () => ({
  isConfigured: jest.fn(), createUrl: jest.fn(), verify: jest.fn(), parseResult: jest.fn(), verifyReturn: jest.fn(), parseReturn: jest.fn()
}));

const mongoose = require("mongoose");
const Order = require("../../models/order.model");
const Payment = require("../../models/payment.model");
const emailService = require("../../services/email.service");
const departureService = require("../../services/departure.service");
const refundService = require("../../services/refund.service");
const paymentService = require("../../services/payment.service");
const vnpay = require("../../services/vnpay.gateway");
const { chain } = require("../helpers/model-mocks");

const now = new Date("2026-12-14T03:00:00Z");

// Đơn cọc 70%: tổng 14.000.000, cọc 9.800.000, còn giữ chỗ.
const order = (extra = {}) => new Order({
  code: "OD2612140417", fullName: "Nguyễn Văn An", phone: "0912345678", email: "an@example.com", agreedTerms: true,
  items: [{ departureId: new mongoose.Types.ObjectId(), tourName: "Sa Pa 3N2Đ", departureDate: new Date("2027-01-20T00:00:00Z"), locationFromId: new mongoose.Types.ObjectId(), quantityAdult: 2, priceAdult: 7000000, priceChildren: 0, priceBaby: 0 }],
  subTotal: 14000000, total: 14000000, paymentMethod: "vnpay", paymentType: "deposit", depositAmount: 9800000,
  holdExpiresAt: new Date("2026-12-14T03:10:00Z"), remainingDueDate: new Date("2027-01-10T16:59:59.999Z"), ...extra
});
const result = (extra = {}) => ({
  gateway: "vnpay", orderCode: "OD2612140417", transactionCode: "OD2612140417-1765700000000", amount: 9800000,
  success: true, paidAt: new Date("2026-12-14T02:59:00Z"), ...extra
});

let withTransaction;
let current;
let create;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
  emailService.send.mockResolvedValue();
  departureService.reserve.mockResolvedValue(true);
  refundService.create.mockResolvedValue({ _id: "r1", amount: 9800000, status: "pending" });
  current = order();
  jest.spyOn(Order, "findOne").mockImplementation(() => chain(current));
  jest.spyOn(Order, "updateOne").mockResolvedValue({ modifiedCount: 1 });
  jest.spyOn(Payment, "exists").mockImplementation(() => chain(null));
  create = jest.spyOn(Payment, "create").mockImplementation(async (docs) => (Array.isArray(docs) ? docs.map((d) => new Payment(d)) : new Payment(docs)));
  // Transaction giả: chạy hàm một lần như MongoDB, ném lỗi thì ném ra ngoài (MongoDB hủy transaction).
  withTransaction = jest.fn(async (fn) => fn());
  jest.spyOn(mongoose, "startSession").mockResolvedValue({ withTransaction, endSession: jest.fn() });
});
afterEach(() => jest.restoreAllMocks());

describe("PaymentService.recordResult – giao dịch thành công", () => {
  test("recordResult_CocDungSoTien_LuuPaymentVaMarkPaidTrongMotTransaction", async () => {
    // Act
    const res = await paymentService.recordResult(result(), now);

    // Assert: Payment và đơn ghi cùng transaction (SEQ-03: create(paymentData) → markPaid(amount))
    expect(res.outcome).toBe("paid");
    expect(withTransaction).toHaveBeenCalledTimes(1);
    const [docs, options] = create.mock.calls[0];
    expect(docs[0]).toMatchObject({ gateway: "vnpay", transactionCode: "OD2612140417-1765700000000", kind: "deposit", amount: 9800000, status: "success", paidAt: result().paidAt });
    expect(options.session).toBeDefined();
    const [filter, update] = Order.updateOne.mock.calls[0];
    expect(filter).toMatchObject({ status: "pending_payment", paymentStatus: "unpaid", paidAmount: 0 });
    expect(update.$set).toMatchObject({ status: "pending_confirm", paymentStatus: "deposit", paidAmount: 9800000, holdExpiresAt: null });
    expect(update.$push.history.note).toBe("Thanh toán 9.800.000 ₫ qua VNPay (cọc 70%), mã giao dịch OD2612140417-1765700000000");
  });

  test("recordResult_ThanhCong_GuiEmailBienNhanSauTransaction", async () => {
    // Act
    await paymentService.recordResult(result(), now);

    // Assert: UC05 bước 7, ghi lịch sử "email"
    expect(emailService.send).toHaveBeenCalledWith("an@example.com", "Biên nhận thanh toán đơn OD2612140417", expect.stringContaining("9.800.000 ₫"));
    expect(Order.updateOne).toHaveBeenLastCalledWith({ _id: current._id }, { $push: { history: expect.objectContaining({ kind: "email" }) } });
  });

  test("recordResult_GuiEmailLoi_VanGhiNhanTien", async () => {
    // Arrange
    emailService.send.mockRejectedValue(new Error("Thiếu biến môi trường GMAIL_SENDER"));

    // Act
    const res = await paymentService.recordResult(result(), now);

    // Assert
    expect(res.outcome).toBe("paid");
    expect(console.error).toHaveBeenCalled();
  });

  test("recordResult_PhanConLaiDonDaCoc_KindRemainingDaThanhToan", async () => {
    // Arrange
    current = order({ status: "confirmed", paymentStatus: "deposit", paidAmount: 9800000, holdExpiresAt: null });

    // Act
    await paymentService.recordResult(result({ amount: 4200000, gateway: "zalopay", transactionCode: "261214_OD2612140417_1" }), now);

    // Assert
    expect(create.mock.calls[0][0][0]).toMatchObject({ kind: "remaining", gateway: "zalopay", amount: 4200000 });
    expect(Order.updateOne.mock.calls[0][1].$set).toEqual({ paymentStatus: "paid", paidAmount: 14000000 });
  });
});

describe("PaymentService.recordResult – không nhận (UC05 luồng 5a)", () => {
  test("recordResult_SoTienKhacAmountDue_TuChoiKhongGhiGi", async () => {
    // Act
    const error = await paymentService.recordResult(result({ amount: 14000000 }), now).catch((e) => e);

    // Assert
    expect(error).toBeInstanceOf(paymentService.InvalidPaymentError);
    expect(error.reason).toBe("amount");
    expect(create).not.toHaveBeenCalled();
    expect(Order.updateOne).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("OD2612140417-1765700000000"));
  });

  test.each([["KhongCoDon", null, "OD2612149999"], ["MaDonLa", undefined, { $ne: "" }]])("recordResult_%s_TuChoiReasonOrder", async (name, found, code) => {
    // Arrange
    current = found;

    // Act
    const error = await paymentService.recordResult(result({ orderCode: code }), now).catch((e) => e);

    // Assert
    expect(error.reason).toBe("order");
    expect(create).not.toHaveBeenCalled();
  });

  test("recordResult_MaDonLaObject_KhongDuaVaoCauTruyVan", async () => {
    // Act: Y4 – object không được lọt vào filter Mongo
    await paymentService.recordResult(result({ orderCode: { $ne: "" } }), now).catch(() => {});

    // Assert
    expect(Order.findOne).not.toHaveBeenCalled();
  });

  test("recordResult_DonDaThanhToanDu_TuChoiReasonAmount", async () => {
    // Arrange: lần thanh toán thứ hai cho đơn đã trả đủ (mở hai tab) – số cần trả là 0
    current = order({ status: "pending_confirm", paymentStatus: "paid", paymentType: "full", depositAmount: 0, paidAmount: 14000000 });

    // Act
    const error = await paymentService.recordResult(result({ amount: 14000000 }), now).catch((e) => e);

    // Assert
    expect(error.reason).toBe("amount");
  });

  test("recordResult_DonDaHoanThanh_TuChoiReasonState", async () => {
    // Arrange
    current = order({ status: "completed", paymentStatus: "paid", paidAmount: 14000000 });

    // Act
    const error = await paymentService.recordResult(result({ amount: 14000000 }), now).catch((e) => e);

    // Assert
    expect(error.reason).toBe("state");
    expect(create).not.toHaveBeenCalled();
  });

  test("recordResult_MarkPaidKhongKhop_NemLoiDeCongGuiLai", async () => {
    // Arrange
    Order.updateOne.mockResolvedValue({ modifiedCount: 0 });

    // Act + Assert
    await expect(paymentService.recordResult(result(), now)).rejects.toThrow("vừa đổi trạng thái");
    expect(emailService.send).not.toHaveBeenCalled();
  });
});

describe("PaymentService.recordResult – gửi lặp, thất bại (UC05 luồng 5c, 3a)", () => {
  test("recordResult_MaGiaoDichDaGhi_DuplicateKhongGhiLai", async () => {
    // Arrange
    Payment.exists.mockImplementation(() => chain({ _id: "p1" }));

    // Act
    const res = await paymentService.recordResult(result(), now);

    // Assert
    expect(res.outcome).toBe("duplicate");
    expect(withTransaction).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(emailService.send).not.toHaveBeenCalled();
  });

  test("recordResult_HaiLanGuiCungLuc_IndexUniqueChan_Duplicate", async () => {
    // Arrange: cả hai lần đều qua bước exists, lần sau bị index unique chặn khi ghi
    create.mockRejectedValue(Object.assign(new Error("E11000"), { code: 11000, keyPattern: { transactionCode: 1 } }));

    // Act
    const res = await paymentService.recordResult(result(), now);

    // Assert
    expect(res.outcome).toBe("duplicate");
    expect(emailService.send).not.toHaveBeenCalled();
  });

  test("recordResult_LanKiaVuaGhiKhiChayLaiTransaction_DuplicateKhongBaoSaiSoTien", async () => {
    // Arrange: lần đầu exists chưa thấy, trong transaction (chạy lại sau xung đột ghi) thì thấy
    Payment.exists.mockImplementationOnce(() => chain(null)).mockImplementationOnce(() => chain({ _id: "p1" }));

    // Act
    const res = await paymentService.recordResult(result(), now);

    // Assert
    expect(res.outcome).toBe("duplicate");
    expect(create).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });

  test("recordResult_GiaoDichThatBai_LuuFailedDonGiuNguyen", async () => {
    // Act
    const res = await paymentService.recordResult(result({ success: false, paidAt: null }), now);

    // Assert
    expect(res.outcome).toBe("failed");
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ status: "failed", kind: "deposit", amount: 9800000 }));
    expect(withTransaction).not.toHaveBeenCalled();
    expect(Order.updateOne).not.toHaveBeenCalled();
  });

  test("recordResult_ThatBaiGuiLap_Duplicate", async () => {
    // Arrange
    create.mockRejectedValue(Object.assign(new Error("E11000"), { code: 11000, keyPattern: { transactionCode: 1 } }));

    // Act + Assert
    expect((await paymentService.recordResult(result({ success: false }), now)).outcome).toBe("duplicate");
  });
});

describe("PaymentService.createPaymentUrl – tạo yêu cầu thanh toán (SEQ-03 giai đoạn 1, UC05 bước 1–2)", () => {
  beforeEach(() => {
    vnpay.isConfigured.mockReturnValue(true);
    vnpay.createUrl.mockResolvedValue("https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_Amount=980000000");
    Order.findOne.mockImplementation(() => chain(current));
  });

  test("createPaymentUrl_DonGiuCho_TimTheoMaVaSdtSoTienAmountDue", async () => {
    // Act
    const url = await paymentService.createPaymentUrl(" od2612140417 ", "vnpay", { phone: "0912 345 678", ipAddr: "1.2.3.4" }, now);

    // Assert: số tiền tính ở server (cọc 70%), không nhận từ trình duyệt
    expect(url).toContain("sandbox.vnpayment.vn");
    expect(Order.findOne).toHaveBeenCalledWith({ code: "OD2612140417", phone: "0912345678" });
    expect(vnpay.createUrl).toHaveBeenCalledWith(current, 9800000, { ipAddr: "1.2.3.4", now });
  });

  test("createPaymentUrl_DonDaCoc_SoTienPhanConLai", async () => {
    // Arrange
    current = order({ status: "confirmed", paymentStatus: "deposit", paidAmount: 9800000, holdExpiresAt: null });

    // Act
    await paymentService.createPaymentUrl("OD2612140417", "vnpay", { phone: "0912345678" }, now);

    // Assert
    expect(vnpay.createUrl.mock.calls[0][1]).toBe(4200000);
  });

  test.each([
    ["HetHanGiuCho", { holdExpiresAt: new Date("2026-12-14T02:59:00Z") }, "hết hạn giữ chỗ"],
    ["DaThanhToanDu", { status: "pending_confirm", paymentStatus: "paid", paidAmount: 14000000, holdExpiresAt: null }, "thanh toán đủ"],
    ["DaCocQuaHanChot", { status: "confirmed", paymentStatus: "deposit", paidAmount: 9800000, remainingDueDate: new Date("2026-12-12T16:59:59.999Z") }, "quá hạn chót"],
    ["DaHuy", { status: "cancelled" }, "đã hủy"]
  ])("createPaymentUrl_%s_Bao409KhongTaoUrl", async (name, extra, text) => {
    // Arrange
    current = order(extra);

    // Act
    const error = await paymentService.createPaymentUrl("OD2612140417", "vnpay", { phone: "0912345678" }, now).catch((e) => e);

    // Assert
    expect(error.status).toBe(409);
    expect(error.message).toContain(text);
    expect(vnpay.createUrl).not.toHaveBeenCalled();
  });

  test("createPaymentUrl_SaiSdt_Bao404", async () => {
    // Arrange
    current = null;

    // Act + Assert
    await expect(paymentService.createPaymentUrl("OD2612140417", "vnpay", { phone: "0900000000" }, now)).rejects.toMatchObject({ status: 404 });
  });

  test("createPaymentUrl_SdtLaObject_KhongTruyVan", async () => {
    // Act: Y4
    await paymentService.createPaymentUrl("OD2612140417", "vnpay", { phone: { $ne: "" } }, now).catch(() => {});

    // Assert
    expect(Order.findOne).not.toHaveBeenCalled();
  });

  test("createPaymentUrl_ChuaCauHinhVnpay_Bao503", async () => {
    // Arrange
    vnpay.isConfigured.mockReturnValue(false);

    // Act + Assert
    await expect(paymentService.createPaymentUrl("OD2612140417", "vnpay", { phone: "0912345678" }, now)).rejects.toMatchObject({ status: 503, message: expect.stringContaining("Chưa cấu hình cổng VNPay") });
  });

  test("createPaymentUrl_CongLa_Bao400", async () => {
    // Act + Assert
    await expect(paymentService.createPaymentUrl("OD2612140417", "momo", { phone: "0912345678" }, now)).rejects.toMatchObject({ status: 400 });
  });
});

describe("PaymentService.handleResult, readReturn – kết quả từ cổng (SEQ-03 giai đoạn 2)", () => {
  test("handleResult_ChuKySai_TuChoiSignatureKhongDocCsdl", async () => {
    // Arrange
    vnpay.verify.mockReturnValue(false);

    // Act
    const error = await paymentService.handleResult("vnpay", { vnp_TxnRef: "x" }, now).catch((e) => e);

    // Assert
    expect(error.reason).toBe("signature");
    expect(Order.findOne).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalled();
  });

  test("handleResult_ChuKyDung_GhiNhanQuaRecordResult", async () => {
    // Arrange
    vnpay.verify.mockReturnValue(true);
    vnpay.parseResult.mockReturnValue(result());

    // Act
    const res = await paymentService.handleResult("vnpay", { vnp_TxnRef: "OD2612140417-1765700000000" }, now);

    // Assert
    expect(res.outcome).toBe("paid");
    expect(create).toHaveBeenCalled();
  });

  test("readReturn_ChuKyDung_TraKetQuaDonVaGiaoDichDaGhi", async () => {
    // Arrange
    vnpay.verifyReturn.mockReturnValue(true);
    vnpay.parseReturn.mockReturnValue(result());
    jest.spyOn(Payment, "findOne").mockResolvedValue({ status: "success" });

    // Act
    const res = await paymentService.readReturn("vnpay", {});

    // Assert: chỉ đọc, không ghi gì
    expect(res).toMatchObject({ valid: true, result: result(), order: current, payment: { status: "success" } });
    expect(create).not.toHaveBeenCalled();
    expect(Order.updateOne).not.toHaveBeenCalled();
  });

  test("readReturn_ChuKySai_ValidFalse", async () => {
    // Arrange
    vnpay.verifyReturn.mockReturnValue(false);

    // Act + Assert
    expect(await paymentService.readReturn("vnpay", {})).toEqual({ valid: false });
  });
});

describe("PaymentService.recordResult – tiền về khi đơn đã hết hạn hoặc đã hủy (R16, UC05 luồng 5b)", () => {
  test("recordResult_DonHetHanConCho_GiuLaiChoTungDongRoiGhiNhan", async () => {
    // Arrange: Bộ hẹn giờ đã chuyển "Hết hạn" và trả chỗ; tiền cọc về sau đó
    current = order({ status: "expired" });

    // Act
    const res = await paymentService.recordResult(result(), now);

    // Assert: giữ lại chỗ bằng DepartureService.reserve(item, session) trong CÙNG transaction với Payment, markPaid
    expect(res.outcome).toBe("paid");
    expect(withTransaction).toHaveBeenCalledTimes(1);
    expect(departureService.reserve).toHaveBeenCalledWith(current.items[0], expect.anything(), now);
    const [filter, update] = Order.updateOne.mock.calls[0];
    expect(filter.status).toBe("expired");
    expect(update.$set).toMatchObject({ status: "pending_confirm", paymentStatus: "deposit", paidAmount: 9800000 });
    expect(update.$push.history.note).toContain("đã giữ lại được chỗ (R16)");
    expect(refundService.create).not.toHaveBeenCalled();
  });

  test("recordResult_DonHetHanHetCho_LuuGiaoDichVaTaoYeuCauHoan", async () => {
    // Arrange
    current = order({ status: "expired" });
    departureService.reserve.mockResolvedValue(false);

    // Act
    const res = await paymentService.recordResult(result(), now);

    // Assert: transaction đầu bị hủy (không giữ một phần), transaction sau lưu giao dịch + yêu cầu hoàn toàn bộ
    expect(res.outcome).toBe("refund");
    expect(withTransaction).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0][0]).toMatchObject({ status: "success", amount: 9800000 });
    expect(refundService.create).toHaveBeenCalledWith(current, 9800000, expect.anything(), expect.stringContaining("không còn đủ chỗ"), now);
    expect(Order.updateOne).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ $set: expect.anything() }), expect.anything());
    expect(emailService.send).toHaveBeenCalledWith("an@example.com", "Đơn OD2612140417: đã nhận tiền, sẽ hoàn lại", expect.stringContaining("hoàn lại"));
  });

  test("recordResult_DonHetHanSaiSoTien_TuChoiKhongGiuCho", async () => {
    // Arrange
    current = order({ status: "expired" });

    // Act
    const error = await paymentService.recordResult(result({ amount: 1000 }), now).catch((e) => e);

    // Assert
    expect(error.reason).toBe("amount");
    expect(departureService.reserve).not.toHaveBeenCalled();
    expect(refundService.create).not.toHaveBeenCalled();
  });

  test("recordResult_DonDaHuy_TaoYeuCauHoanSoDaNhan", async () => {
    // Arrange: R16 – tiền về khi đơn đã hủy
    current = order({ status: "cancelled" });

    // Act
    const res = await paymentService.recordResult(result(), now);

    // Assert
    expect(res.outcome).toBe("refund");
    expect(departureService.reserve).not.toHaveBeenCalled();
    expect(refundService.create).toHaveBeenCalledWith(current, 9800000, expect.anything(), expect.stringContaining("đã hủy"), now);
  });

  test("recordResult_HoanTienGuiLap_Duplicate", async () => {
    // Arrange: lần trước đã lưu giao dịch + yêu cầu hoàn, lần này tới cùng lúc nên thấy trong transaction thứ hai
    current = order({ status: "expired" });
    departureService.reserve.mockResolvedValue(false);
    Payment.exists.mockImplementationOnce(() => chain(null)).mockImplementationOnce(() => chain(null)).mockImplementationOnce(() => chain({ _id: "p1" }));

    // Act
    const res = await paymentService.recordResult(result(), now);

    // Assert
    expect(res.outcome).toBe("duplicate");
    expect(refundService.create).not.toHaveBeenCalled();
  });
});
