// Unit test dựng nội dung email từ Pug (views/emails).
const { renderEmail } = require("../../helpers/email-template.helper");

describe("renderEmail", () => {
  test("renderEmail_ThuThu_CoTenWebsiteVaThoiGianGui", () => {
    // Act
    const html = renderEmail("test", { sentAt: "10/12/2026 20:00" });

    // Assert
    expect(html).toContain("TravelxHunter");
    expect(html).toContain("Gửi lúc: 10/12/2026 20:00");
    expect(html).toContain("vui lòng không trả lời thư này");
  });

  test("renderEmail_DuLieuCoMaHtml_TuEscape", () => {
    // Act
    const html = renderEmail("test", { sentAt: "<script>alert(1)</script>" });

    // Assert
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  test.each([["../layouts/blank"], ["Test"], ["otp.pug"]])("renderEmail_TenMauLa_NemLoi (%p)", (name) => {
    // Act + Assert
    expect(() => renderEmail(name)).toThrow("Tên mẫu email không hợp lệ");
  });
});

describe("renderEmail otp (UC12)", () => {
  test("renderEmail_Otp_CoTenMaVaThoiHan", () => {
    // Act
    const html = renderEmail("otp", { fullName: "Phạm Thị Hương", otp: "012345", minutes: 5 });

    // Assert
    expect(html).toContain("Xin chào Phạm Thị Hương");
    expect(html).toContain(">012345<");
    expect(html).toContain("hết hạn sau 5 phút");
    expect(html).toContain("chỉ dùng được một lần");
  });

  test("renderEmail_OtpTenCoMaHtml_TuEscape", () => {
    // Act
    const html = renderEmail("otp", { fullName: "<img src=x onerror=alert(1)>", otp: "123456", minutes: 5 });

    // Assert
    expect(html).not.toContain("<img");
  });
});

describe("renderEmail với Thông tin website đã sửa (UC26 bước 4)", () => {
  test("renderEmail_CoWebsite_ThuGhiTenVaHotlineMoi", () => {
    // Act
    const html = renderEmail("otp", {
      fullName: "Phạm Thị Hương", otp: "123456", minutes: 5,
      website: { websiteName: "Du lịch Mới", phone: "1900 9999", email: "moi@x.test" }
    });

    // Assert
    expect(html).toContain("Du lịch Mới");
    expect(html).toContain("1900 9999");
    expect(html).not.toContain("TravelxHunter");
  });
});

describe("renderEmail order-hold – xác nhận giữ chỗ (UC04 bước 9, UC10)", () => {
  const mongoose = require("mongoose");
  const Order = require("../../models/order.model");
  const fmt = require("../../helpers/format.helper");
  const labels = require("../../helpers/order-label.helper");
  const { siteUrl } = require("../../helpers/email-template.helper");
  const website = { websiteName: "TravelxHunter", phone: "1900 1234", email: "hotro@x.test", address: "55 Giải Phóng", officeHours: "8:00 – 17:30", bankName: "Vietcombank", bankAccount: "0011001234567", bankOwner: "CONG TY TRAVELXHUNTER" };
  const order = (extra = {}) => new Order({
    code: "OD2612120417", fullName: "Nguyễn <b>An</b>", phone: "0912345678", email: "an@x.test", agreedTerms: true,
    items: [{ departureId: new mongoose.Types.ObjectId(), tourName: "Sa Pa 3N2Đ", departureDate: new Date("2027-01-19T17:00:00Z"), locationFromId: new mongoose.Types.ObjectId(), quantityAdult: 2, priceAdult: 3500000, priceChildren: 0, priceBaby: 0 }],
    subTotal: 7000000, total: 7000000, paymentMethod: "bank", paymentType: "deposit", depositAmount: 4900000,
    holdExpiresAt: new Date("2026-12-13T03:00:00Z"), remainingDueDate: new Date("2027-01-10T16:59:59.999Z"), ...extra
  });
  const render = (o) => renderEmail("order-hold", { order: o, website, labels, fmt, lookupUrl: `https://x.test/order/lookup?code=${o.code}`, isOnline: false });

  test("orderHold_ChuyenKhoan_CoSoTaiKhoanNoiDungMaDonVaSoTienCoc", () => {
    // Act
    const html = render(order());

    // Assert
    expect(html).toContain("OD2612120417");
    expect(html).toContain("0011001234567");
    expect(html).toContain("4.900.000 ₫");             // cần trả lần này: cọc 70%
    expect(html).toContain("trả trước hết ngày 10/01/2027");
    expect(html).toContain("13/12/2026 10:00");        // hạn giữ chỗ, giờ Việt Nam
    expect(html).toContain("Nguyễn &lt;b&gt;An&lt;/b&gt;"); // tên khách được escape
    expect(html).not.toContain("0912345678\""); // SĐT không nằm trong link (Y20)
  });

  test("orderHold_TienMat_CoDiaChiVanPhongKhongCoSoTaiKhoan", () => {
    // Act
    const html = render(order({ paymentMethod: "cash", paymentType: "full", depositAmount: 0, remainingDueDate: null }));

    // Assert
    expect(html).toContain("55 Giải Phóng");
    expect(html).not.toContain("0011001234567");
    expect(html).toContain("7.000.000 ₫");
  });

  test("siteUrl_CoRenderExternalUrl_DungDiaChiRender", () => {
    // Arrange
    const old = process.env.RENDER_EXTERNAL_URL;
    process.env.RENDER_EXTERNAL_URL = "https://e-booking-tour.onrender.com/";

    // Act + Assert
    expect(siteUrl()).toBe("https://e-booking-tour.onrender.com");
    process.env.RENDER_EXTERNAL_URL = old || "";
    if (!old) {
      delete process.env.RENDER_EXTERNAL_URL;
    }
  });
});

describe("renderEmail payment-receipt – biên nhận thanh toán (UC05 bước 7, UC10)", () => {
  const mongoose = require("mongoose");
  const Order = require("../../models/order.model");
  const Payment = require("../../models/payment.model");
  const fmt = require("../../helpers/format.helper");
  const labels = require("../../helpers/order-label.helper");
  const website = { websiteName: "TravelxHunter", phone: "1900 1234", email: "hotro@x.test" };
  const order = (extra = {}) => new Order({
    code: "OD2612140417", fullName: "Nguyễn <b>An</b>", phone: "0912345678", email: "an@x.test", agreedTerms: true,
    items: [{ departureId: new mongoose.Types.ObjectId(), tourName: "Sa Pa 3N2Đ", departureDate: new Date("2027-01-19T17:00:00Z"), locationFromId: new mongoose.Types.ObjectId(), quantityAdult: 2, priceAdult: 7000000, priceChildren: 0, priceBaby: 0 }],
    subTotal: 14000000, total: 14000000, paymentMethod: "vnpay", paymentType: "deposit", depositAmount: 9800000,
    status: "pending_confirm", paymentStatus: "deposit", paidAmount: 9800000, remainingDueDate: new Date("2027-01-10T16:59:59.999Z"), ...extra
  });
  const payment = (extra = {}) => new Payment({ orderId: new mongoose.Types.ObjectId(), gateway: "vnpay", transactionCode: "OD2612140417-1765700000000", kind: "deposit", amount: 9800000, status: "success", paidAt: new Date("2026-12-14T03:00:00Z"), ...extra });
  const render = (o, p) => renderEmail("payment-receipt", { order: o, payment: p, website, labels, fmt, lookupUrl: `https://x.test/order/lookup?code=${o.code}` });

  test("paymentReceipt_Coc_CoSoTienMaGiaoDichPhanConLaiVaHan", () => {
    // Act
    const html = render(order(), payment());

    // Assert
    expect(html).toContain("9.800.000 ₫");
    expect(html).toContain("OD2612140417-1765700000000");
    expect(html).toContain("Cọc 70%");
    expect(html).toContain("14/12/2026 10:00");          // thời gian giờ Việt Nam
    expect(html).toContain("4.200.000 ₫");                // còn lại
    expect(html).toContain("trả trước hết ngày 10/01/2027");
    expect(html).toContain("Nguyễn &lt;b&gt;An&lt;/b&gt;");
  });

  test("paymentReceipt_PhanConLai_BaoDaThanhToanDu", () => {
    // Act
    const html = render(order({ paymentStatus: "paid", paidAmount: 14000000 }), payment({ kind: "remaining", amount: 4200000 }));

    // Assert
    expect(html).toContain("Đơn đã được thanh toán đủ");
    expect(html).not.toContain("trả trước hết ngày");
  });
});

describe("renderEmail payment-refund – đã nhận tiền, sẽ hoàn lại (R16)", () => {
  const mongoose = require("mongoose");
  const fmt = require("../../helpers/format.helper");
  const labels = require("../../helpers/order-label.helper");
  const website = { websiteName: "TravelxHunter", phone: "1900 1234", email: "hotro@x.test" };
  const order = (status) => ({
    code: "OD2612140417", fullName: "An", phone: "0912345678", status,
    items: [{ departureId: new mongoose.Types.ObjectId(), tourName: "Sa Pa 3N2Đ", departureDate: new Date("2027-01-19T17:00:00Z"), quantityAdult: 2, quantityChildren: 0, quantityBaby: 0 }]
  });
  const payment = { gateway: "zalopay", transactionCode: "261214_OD2612140417_1", amount: 9800000 };

  test("paymentRefund_HetHanHetCho_BaoHoanToanBoSoTien", () => {
    // Act
    const html = renderEmail("payment-refund", { order: order("expired"), payment, website, labels, fmt });

    // Assert
    expect(html).toContain("9.800.000 ₫");
    expect(html).toContain("261214_OD2612140417_1");
    expect(html).toContain("không còn đủ chỗ");
    expect(html).toContain("1900 1234");
  });

  test("paymentRefund_DonDaHuy_BaoDonDaHuy", () => {
    // Act + Assert
    expect(renderEmail("payment-refund", { order: order("cancelled"), payment, website, labels, fmt })).toContain("đã được hủy trước khi tiền về");
  });
});
