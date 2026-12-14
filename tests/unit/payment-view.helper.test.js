// Unit test dữ liệu trang kết quả thanh toán (C8, PaymentPage.showResult()).
const { toPaymentResultView, toPaymentErrorView } = require("../../helpers/payment-view.helper");

const now = new Date("2026-12-14T03:05:00Z");
const order = (extra = {}) => ({
  status: "pending_payment", paymentStatus: "unpaid", paidAmount: 0, total: 14000000,
  holdExpiresAt: new Date("2026-12-14T03:10:00Z"), remainingDueDate: new Date("2027-01-10T16:59:59.999Z"), ...extra
});
const result = (extra = {}) => ({
  gateway: "vnpay", orderCode: "OD2612140417", transactionCode: "OD2612140417-1", amount: 9800000,
  success: true, paidAt: new Date("2026-12-14T03:04:30Z"), message: "", ...extra
});

describe("toPaymentResultView", () => {
  test("view_DaGhiNhan_Success", () => {
    // Arrange
    const paid = order({ status: "pending_confirm", paymentStatus: "deposit", paidAmount: 9800000, holdExpiresAt: null });

    // Act
    const view = toPaymentResultView({ valid: true, result: result(), order: paid, payment: { status: "success", kind: "deposit" } }, now);

    // Assert
    expect(view).toMatchObject({ state: "success", code: "OD2612140417", gateway: "VNPay", kind: "Cọc 70%", firstPayment: true, paid: 9800000 });
    expect(view.orderStatus.text).toBe("Chờ xác nhận");
    expect(view.remainingDueDate).toEqual(paid.remainingDueDate);
  });

  test("view_CongBaoThanhCongChuaCoIpn_WaitingTuTaiLai", () => {
    // Act
    const view = toPaymentResultView({ valid: true, result: result(), order: order(), payment: null }, now);

    // Assert
    expect(view.state).toBe("waiting");
    expect(view.refresh).toBe(true);
  });

  test("view_DaTaiLai24Lan_KhongTaiLaiNua", () => {
    // Act: đã chờ 2 phút (24 lần × 5 giây)
    const view = toPaymentResultView({ valid: true, result: result(), order: order(), payment: null }, now, 24);

    // Assert
    expect(view).toMatchObject({ state: "waiting", refresh: false });
  });

  test("view_KhachHuy_FailedConThanhToanLaiDuoc", () => {
    // Act
    const view = toPaymentResultView({ valid: true, result: result({ success: false, paidAt: null, message: "Bạn đã hủy giao dịch" }), order: order(), payment: { status: "failed" } }, now);

    // Assert
    expect(view).toMatchObject({ state: "failed", message: "Bạn đã hủy giao dịch", canPay: true, payUrl: "/order/payment-vnpay?code=OD2612140417" });
    expect(view.holdExpiresAt).toEqual(order().holdExpiresAt);
  });

  test("view_ChuKySai_InvalidKhongCoMaDon", () => {
    // Act + Assert
    expect(toPaymentResultView({ valid: false }, now)).toEqual({ state: "invalid", code: "", canPay: false });
  });

  test("errorView_MaDonLa_BoMaDon", () => {
    // Act + Assert
    expect(toPaymentErrorView("<script>", "Lỗi")).toEqual({ state: "error", code: "", message: "Lỗi", canPay: false });
    expect(toPaymentErrorView("OD2612140417", "Lỗi").code).toBe("OD2612140417");
  });
});

describe("toPaymentResultView – tiền về khi đơn không giữ được (R16)", () => {
  test.each([["HetHan", "expired"], ["DaHuy", "cancelled"]])("view_DaGhiGiaoDichDon%s_RefundKhongChoThanhToanLai", (name, status) => {
    // Act
    const view = toPaymentResultView({ valid: true, result: result(), order: order({ status }), payment: { status: "success", kind: "deposit" } }, now);

    // Assert
    expect(view).toMatchObject({ state: "refund", canPay: false, amount: 9800000 });
  });
});
