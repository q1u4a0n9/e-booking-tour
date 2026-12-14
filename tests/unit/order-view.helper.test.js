// Unit test dữ liệu hiện một đơn ở trang khách (helpers/order-view.helper.js): nhãn, dòng tour, tiền, che giấy tờ (L6).
const mongoose = require("mongoose");
const Order = require("../../models/order.model");
const { toOrderView, maskId } = require("../../helpers/order-view.helper");

const depId = new mongoose.Types.ObjectId();
const order = (extra = {}) => {
  const doc = new Order({
    code: "OD2612120417", fullName: "An", phone: "0912345678", email: "an@x.test", agreedTerms: true,
    items: [{ departureId: depId, tourName: "Hàn Quốc 5N4Đ", departureDate: new Date("2027-01-19T17:00:00Z"), locationFromId: new mongoose.Types.ObjectId(), quantityAdult: 2, quantityBaby: 1, priceAdult: 15000000, priceChildren: 0, priceBaby: 1000000 }],
    subTotal: 31000000, total: 31000000, paymentMethod: "bank", paymentType: "deposit", depositAmount: 21700000,
    holdExpiresAt: new Date("2026-12-13T03:00:00Z"), remainingDueDate: new Date("2027-01-10T16:59:59.999Z"),
    history: [{ kind: "status", fromStatus: null, toStatus: "pending_payment", note: "Khách đặt tour", createdAt: new Date("2026-12-12T03:00:00Z") }, { kind: "email", note: "Đã gửi email" }],
    ...extra
  });
  // Giả kết quả populate của BookingService.lookup: lịch (mã, ngày về, phương tiện, tour) và điểm đón. Đơn giả là object
  // thường mượn phương thức của Order thật (Mongoose không cho gán object vào trường ObjectId của document).
  const item = doc.items[0];
  return {
    ...doc.toObject(),
    amountDue: () => doc.amountDue(),
    finalDueDate: () => doc.finalDueDate(),
    items: [{
      ...item.toObject(),
      subTotal: () => item.subTotal(),
      departureId: { _id: depId, code: "HQ001-200127", returnDate: new Date("2027-01-23T17:00:00Z"), outbound: { type: "Máy bay", code: "VJ960", from: "Hà Nội", departTime: "23:50", to: "Incheon", arriveTime: "06:10" }, inbound: {}, tourId: { slug: "han-quoc-hq001", domestic: false } },
      locationFromId: { name: "Hà Nội" }
    }]
  };
};

describe("toOrderView", () => {
  test("toOrderView_DonDangGiuCho_NhanDongTourVaTien", () => {
    // Act
    const view = toOrderView(order(), new Date("2026-12-12T05:00:00Z"));

    // Assert
    expect(view.status).toEqual({ text: "Chờ thanh toán", color: "orange" });
    expect(view.holding).toBe(true);
    expect(view.due).toBe(21700000);
    expect(view.items[0]).toMatchObject({
      link: "/tour/detail/han-quoc-hq001", departureCode: "HQ001-200127", location: "Hà Nội", guests: "2 người lớn, 1 em bé", total: 31000000, domestic: false
    });
    expect(view.items[0].dates).toContain("20/01/2027 → ");
    expect(view.items[0].legs).toEqual([{ label: "Chiều đi", text: "Máy bay VJ960 · Hà Nội 23:50 (20/01) → Incheon 06:10" }]);
    expect(view.history).toEqual([{ at: "12/12/2026 10:00", status: { text: "Chờ thanh toán", color: "orange" }, note: "Khách đặt tour" }]);
  });

  test("toOrderView_QuaHanGiuCho_KhongConHolding", () => {
    // Act + Assert
    expect(toOrderView(order(), new Date("2026-12-14T00:00:00Z")).holding).toBe(false);
  });

  test("toOrderView_HanhKhachTourNuocNgoai_HienHoChieuDaChe", () => {
    // Arrange
    const doc = order();
    doc.passengers = [{ fullName: "Nguyễn An", type: "adult", gender: "male", birthday: new Date("1990-04-30T17:00:00Z"), departureId: depId, idNumber: "001090012345", passportNumber: "C1234567" }];

    // Act
    const [passenger] = toOrderView(doc, new Date()).passengers;

    // Assert: L6 – không hiện đủ số giấy tờ
    expect(passenger).toEqual({ fullName: "Nguyễn An", type: "Người lớn", gender: "Nam", birthday: "01/05/1990", document: "Hộ chiếu *****567" });
  });

  test("maskId_ChiHien3SoCuoi", () => {
    // Act + Assert
    expect(maskId("001090012345")).toBe("*********345");
    expect(maskId("")).toBe("");
  });
});

describe("toOrderView – hạn trả phần còn lại, nút thanh toán và hủy (R15, UC06 bước 4)", () => {
  const paid = (extra = {}) => order({ status: "pending_confirm", paymentStatus: "deposit", paidAmount: 21700000, holdExpiresAt: null, ...extra });

  test.each([
    ["TrongHan", "2027-01-05T00:00:00Z", "ok", true],
    ["QuaHanConHanChot", "2027-01-11T05:00:00Z", "late", true],
    ["QuaHanChot", "2027-01-12T00:00:00Z", "over", false]
  ])("toOrderView_DaCoc%s_DueState %s", (name, at, state, canPay) => {
    // Act
    const view = toOrderView(paid(), new Date(at));

    // Assert: hạn trả hết 10/01, hạn chót hết 11/01 (giờ Việt Nam)
    expect(view.dueState).toBe(state);
    expect(view.canPay).toBe(canPay);
    expect(view.cancelKind).toBe("request");
  });

  test("toOrderView_DangGiuCho_ThanhToanVaHuyNgay", () => {
    // Act
    const view = toOrderView(order(), new Date("2026-12-12T05:00:00Z"));

    // Assert
    expect(view.canPay).toBe(true);
    expect(view.cancelKind).toBe("cancel");
  });

  test.each([["expired"], ["cancelled"]])("toOrderView_%s_KhongCoNut", (status) => {
    // Act
    const view = toOrderView(order({ status }), new Date("2026-12-12T05:00:00Z"));

    // Assert
    expect(view.canPay).toBe(false);
    expect(view.cancelKind).toBeNull();
  });
});

describe("toOrderView – khoản sẽ được hoàn (R16)", () => {
  test("toOrderView_CoYeuCauHoanChoHoan_CongSoTienChoHoan", () => {
    // Arrange: tiền về khi đơn đã hết hạn mà hết chỗ
    const expired = { ...order({ status: "expired" }), refunds: [{ amount: 21700000, status: "pending" }, { amount: 500000, status: "done" }] };

    // Act + Assert
    expect(toOrderView(expired, new Date("2026-12-13T05:00:00Z")).refundPending).toBe(21700000);
  });

  test("toOrderView_KhongCoYeuCauHoan_0", () => {
    // Act + Assert
    expect(toOrderView(order(), new Date("2026-12-12T05:00:00Z")).refundPending).toBe(0);
  });
});

describe("toOrderView – khối Thanh toán (PaymentPage.pay())", () => {
  test("toOrderView_DonChuyenKhoanChuaTra_CocVnpayTruoc", () => {
    // Act
    const view = toOrderView(order(), new Date("2026-12-12T05:00:00Z"));

    // Assert
    expect(view).toMatchObject({ canPay: true, payKind: "deposit", payKindText: "Đặt cọc 70%" });
    expect(view.payGateways.map((g) => g.key)).toEqual(["vnpay", "zalopay"]);
  });

  test("toOrderView_DonZaloPayDaCoc_PhanConLaiZaloPayTruoc", () => {
    // Act
    const view = toOrderView(order({ paymentMethod: "zalopay", status: "pending_confirm", paymentStatus: "deposit", paidAmount: 21700000 }), new Date("2026-12-20T05:00:00Z"));

    // Assert
    expect(view).toMatchObject({ canPay: true, payKind: "remaining", payKindText: "Phần còn lại", due: 9300000 });
    expect(view.payGateways[0].key).toBe("zalopay");
  });
});
