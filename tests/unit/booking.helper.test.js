// Unit test cho các quy tắc tính tiền và số chỗ (helpers/booking.helper.js).
// Mỗi test theo mẫu AAA: Arrange (chuẩn bị) – Act (gọi hàm) – Assert (kiểm tra).
// Tên test theo quy ước TenHam_DieuKienDauVao_KetQuaMongDoi.
const booking = require("../../helpers/booking.helper");

describe("lineTotal – thành tiền một dòng", () => {
  test("lineTotal_2NguoiLon1TreEm1EmBe_TraVeTongDung", () => {
    // Arrange
    const item = {
      quantityAdult: 2, priceAdult: 5000000,
      quantityChildren: 1, priceChildren: 3500000,
      quantityBaby: 1, priceBaby: 500000
    };

    // Act
    const result = booking.lineTotal(item);

    // Assert
    expect(result).toBe(14000000);
  });

  test("lineTotal_SoKhachAm_NemLoi", () => {
    // Arrange
    const item = { quantityAdult: -1, priceAdult: 5000000 };

    // Act + Assert: hàm phải ném lỗi thay vì trả về tiền âm
    expect(() => booking.lineTotal(item)).toThrow("Số khách không hợp lệ");
  });
});

describe("orderTotal – tổng tiền của đơn", () => {
  test("orderTotal_HaiDong_TraVeTongCacDong", () => {
    // Arrange
    const items = [
      { quantityAdult: 2, priceAdult: 5000000, priceChildren: 0, priceBaby: 0 },
      { quantityAdult: 1, priceAdult: 7850000, priceChildren: 0, priceBaby: 0 }
    ];

    // Act
    const result = booking.orderTotal(items);

    // Assert
    expect(result).toBe(17850000);
  });

  test("orderTotal_KhongCoDong_TraVe0", () => {
    expect(booking.orderTotal([])).toBe(0);
  });
});

describe("depositOf – tiền cọc 70% (R15)", () => {
  test("depositOf_Tong17850000_TraVe12495000", () => {
    // Arrange: đơn mẫu trong bản Phân tích
    const total = 17850000;

    // Act
    const result = booking.depositOf(total);

    // Assert
    expect(result).toBe(12495000);
  });

  test("depositOf_KetQuaLe_LamTronDenHangNghin", () => {
    // 1.234.567 x 70% = 864.196,9 → làm tròn 864.000
    expect(booking.depositOf(1234567)).toBe(864000);
  });
});

describe("canDeposit – được đặt cọc khi còn hơn 10 ngày (R15)", () => {
  // test.each: một test chạy với nhiều bộ dữ liệu (giống [Theory] của xUnit)
  test.each([
    [11, true],
    [10, false], // trường hợp biên: đúng 10 ngày thì phải trả đủ
    [3, false]
  ])("canDeposit_Con%iNgay_TraVe%s", (daysLeft, expected) => {
    expect(booking.canDeposit(daysLeft)).toBe(expected);
  });
});

describe("cancelFeePercent – phí hủy theo bảng R17", () => {
  test.each([
    [30, 10],
    [15, 10], // biên dưới của mức 10%
    [14, 30], // biên trên của mức 30%
    [7, 30],
    [6, 50],
    [3, 50],
    [2, 100],
    [0, 100]  // hủy đúng ngày đi
  ])("cancelFeePercent_Con%iNgay_Phi%i%%", (daysLeft, expected) => {
    expect(booking.cancelFeePercent(daysLeft)).toBe(expected);
  });
});

describe("cancelFee – phí hủy và tiền hoàn", () => {
  test("cancelFee_DonDaCocConMuoiNgay_Phi5355000Hoan7140000", () => {
    // Arrange: ví dụ trong bản Phân tích – đơn 17.850.000 đã cọc 12.495.000,
    // quá hạn trả phần còn lại, hủy khi còn 10 ngày (phí 30%)
    const total = 17850000;
    const paidAmount = 12495000;

    // Act
    const result = booking.cancelFee(total, paidAmount, 10);

    // Assert
    expect(result).toEqual({ percent: 30, fee: 5355000, refund: 7140000 });
  });

  test("cancelFee_DaTraItHonPhi_HoanBang0", () => {
    // Arrange: chưa trả đồng nào, hủy sát ngày đi
    // Act
    const result = booking.cancelFee(10000000, 0, 1);

    // Assert: tiền hoàn không bao giờ âm
    expect(result.refund).toBe(0);
  });
});

describe("seatsOf và hasEnoughSeats – kiểm tra còn chỗ", () => {
  test("seatsOf_CoEmBe_EmBeKhongChiemCho", () => {
    // Arrange
    const item = { quantityAdult: 2, quantityChildren: 1, quantityBaby: 2 };

    // Act
    const result = booking.seatsOf(item);

    // Assert: 2 người lớn + 1 trẻ em = 3 chỗ
    expect(result).toBe(3);
  });

  test("hasEnoughSeats_ConDungBangSoChoCan_TraVeTrue", () => {
    const item = { quantityAdult: 2, quantityChildren: 1 };
    expect(booking.hasEnoughSeats(3, item)).toBe(true);
  });

  test("hasEnoughSeats_ThieuMotCho_TraVeFalse", () => {
    const item = { quantityAdult: 2, quantityChildren: 1 };
    expect(booking.hasEnoughSeats(2, item)).toBe(false);
  });
});

describe("priceOf – giá bán và giá gốc của một loại khách (R04)", () => {
  test("priceOf_CoGiaGiam_BanTheoGiaGiamKemGiaGoc", () => {
    // Arrange
    const departure = { priceAdult: 3900000, priceNewAdult: 3500000 };

    // Act + Assert
    expect(booking.priceOf(departure, "Adult")).toEqual({ price: 3500000, oldPrice: 3900000 });
  });

  test("priceOf_KhongGiam_BanTheoGiaGocOldPriceNull", () => {
    // Arrange
    const departure = { priceChildren: 2200000, priceNewChildren: null };

    // Act + Assert
    expect(booking.priceOf(departure, "Children")).toEqual({ price: 2200000, oldPrice: null });
  });

  test("priceOf_GiaGiamBang0_LaMienPhi", () => {
    // Arrange: em bé được miễn phí dịp khuyến mãi
    const departure = { priceBaby: 500000, priceNewBaby: 0 };

    // Act + Assert
    expect(booking.priceOf(departure, "Baby")).toEqual({ price: 0, oldPrice: 500000 });
  });
});

describe("cancelPolicyRows – bảng phí hủy hiện cho khách (R17)", () => {
  test("cancelPolicyRows_KhopVoiPhiDangTinh", () => {
    // Act
    const rows = booking.cancelPolicyRows();

    // Assert: đúng chữ trong bản Phân tích, và đúng phần trăm mà cancelFeePercent trừ
    expect(rows).toEqual([
      { label: "Từ 15 ngày trở lên", percent: 10 },
      { label: "Từ 7 đến 14 ngày", percent: 30 },
      { label: "Từ 3 đến 6 ngày", percent: 50 },
      { label: "Dưới 3 ngày", percent: 100 }
    ]);
    expect([15, 14, 6, 2].map(booking.cancelFeePercent)).toEqual(rows.map((row) => row.percent));
  });
});

describe("fitQuantity – giảm số khách cho vừa số chỗ còn (UC03 luồng 5b)", () => {
  test("fitQuantity_DuCho_GiuNguyen", () => {
    // Act + Assert
    expect(booking.fitQuantity({ adult: 2, children: 1, baby: 1 }, 16)).toEqual({ adult: 2, children: 1, baby: 1 });
  });

  test("fitQuantity_ThieuCho_BotTreEmTruocRoiNguoiLonEmBeGiuNguyen", () => {
    // Act + Assert: còn 3 chỗ, em bé không chiếm chỗ
    expect(booking.fitQuantity({ adult: 2, children: 3, baby: 1 }, 3)).toEqual({ adult: 2, children: 1, baby: 1 });
    expect(booking.fitQuantity({ adult: 5, children: 2, baby: 1 }, 3)).toEqual({ adult: 3, children: 0, baby: 1 });
  });

  test("fitQuantity_KhongCoNguoiLon_ThemMotNguoiLon", () => {
    // Act + Assert: R11 mỗi dòng ít nhất 1 người lớn
    expect(booking.fitQuantity({ adult: 0, children: 1, baby: 0 }, 5).adult).toBe(1);
  });

  test("fitQuantity_QuaMuoiKhach_BotEmBeTruoc", () => {
    // Act + Assert: R11 tối đa 10 khách
    expect(booking.fitQuantity({ adult: 4, children: 2, baby: 6 }, 20)).toEqual({ adult: 4, children: 2, baby: 4 });
  });
});

// ---------- GĐ5: giữ chỗ, hạn trả, số tiền cần trả, loại khách theo tuổi ----------
const vn = (text) => new Date(`${text}+07:00`); // "2026-12-12T09:00:00" giờ Việt Nam

describe("holdExpiresAtOf – hạn giữ chỗ (R13)", () => {
  test.each([
    ["vnpay", 15], ["zalopay", 15], ["bank", 24 * 60], ["cash", 24 * 60]
  ])("holdExpiresAtOf_%s_Giu %s phut", (method, minutes) => {
    // Arrange
    const now = vn("2026-12-12T09:00:00");

    // Act
    const result = booking.holdExpiresAtOf(method, now);

    // Assert
    expect(result.getTime() - now.getTime()).toBe(minutes * 60 * 1000);
  });

  test("isOnline_VnpayZalopayLaOnline_ChuyenKhoanTienMatKhong", () => {
    // Act + Assert
    expect(["vnpay", "zalopay", "bank", "cash"].map(booking.isOnline)).toEqual([true, true, false, false]);
  });
});

describe("daysLeft – số ngày còn lại theo ngày giờ Việt Nam", () => {
  test("daysLeft_TruaNay_DemTheoNgayKhongTheoGio", () => {
    // Act + Assert: 23:00 ngày 10/12 vẫn là ngày 10 → đi 20/12 còn 10 ngày
    expect(booking.daysLeft(vn("2026-12-20T00:00:00"), vn("2026-12-10T23:00:00"))).toBe(10);
  });

  test("daysLeft_KetHopCanDeposit_DungMoc10Ngay", () => {
    // Act + Assert: R15 – còn đúng 10 ngày thì không được cọc, 11 ngày thì được
    const now = vn("2026-12-10T08:00:00");
    expect(booking.canDeposit(booking.daysLeft(vn("2026-12-20T00:00:00"), now))).toBe(false);
    expect(booking.canDeposit(booking.daysLeft(vn("2026-12-21T00:00:00"), now))).toBe(true);
  });
});

describe("earliestDateOf, remainingDueDateOf, finalDueDateOf – hạn trả phần còn lại (R15)", () => {
  test("earliestDateOf_HaiDong_LayNgayDiSomNhat", () => {
    // Arrange
    const items = [{ departureDate: vn("2027-01-20T00:00:00") }, { departureDate: vn("2027-01-05T00:00:00") }];

    // Act + Assert
    expect(booking.earliestDateOf(items)).toEqual(vn("2027-01-05T00:00:00"));
    expect(booking.earliestDateOf([])).toBeNull();
  });

  test("remainingDueDateOf_Di20Thang1_HetNgay10Thang1", () => {
    // Act
    const due = booking.remainingDueDateOf(vn("2027-01-20T00:00:00"));

    // Assert: hết ngày (đi − 10) giờ Việt Nam
    expect(due).toEqual(vn("2027-01-10T23:59:59.999"));
  });

  test("finalDueDateOf_HanTra10Thang1_HanChotHetNgay11Thang1", () => {
    // Act + Assert: quá hạn được trả đến hết ngày (đi − 9); đơn trả đủ không có hạn
    expect(booking.finalDueDateOf(vn("2027-01-10T23:59:59.999"))).toEqual(vn("2027-01-11T23:59:59.999"));
    expect(booking.finalDueDateOf(null)).toBeNull();
  });
});

describe("amountDue – số tiền cần trả lần tới (SEQ-03)", () => {
  const order = (extra) => ({ status: "pending_payment", paymentStatus: "unpaid", paymentType: "deposit", total: 17850000, depositAmount: 12495000, paidAmount: 0, ...extra });

  test.each([
    ["ChuaTraChonCoc_70PhanTram", {}, 12495000],
    ["ChuaTraChonTraDu_100PhanTram", { paymentType: "full", depositAmount: 0 }, 17850000],
    ["KeToanGhiMotPhan_TruSoDaTra", { paidAmount: 5000000 }, 7495000],
    ["DaCoc_PhanConLai", { status: "pending_confirm", paymentStatus: "deposit", paidAmount: 12495000 }, 5355000],
    ["DaTraDu_0", { status: "confirmed", paymentStatus: "paid", paidAmount: 17850000 }, 0],
    ["HetHan_0", { status: "expired" }, 0],
    ["DaHuy_0", { status: "cancelled", paymentStatus: "deposit", paidAmount: 12495000 }, 0]
  ])("amountDue_%s", (name, extra, expected) => {
    // Act + Assert
    expect(booking.amountDue(order(extra))).toBe(expected);
  });
});

describe("ageAt, ageGroupOf – loại khách theo tuổi vào ngày đi (R06)", () => {
  const trip = vn("2026-12-20T00:00:00");

  test.each([
    ["Du12TuoiDungNgayDi_NguoiLon", "2014-12-20", "adult"],
    ["Thieu1NgayDu12_TreEm", "2014-12-21", "child"],
    ["Du2Tuoi_TreEm", "2024-12-20", "child"],
    ["Thieu1NgayDu2_EmBe", "2024-12-21", "baby"],
    ["SinhSauNgayDi_Null", "2026-12-25", null]
  ])("ageGroupOf_%s", (name, birthday, expected) => {
    // Act + Assert
    expect(booking.ageGroupOf(vn(`${birthday}T00:00:00`), trip)).toBe(expected);
  });

  test("ageAt_NgaySinhSai_Null", () => {
    // Act + Assert
    expect(booking.ageAt(new Date("abc"), trip)).toBeNull();
  });
});

describe("paymentKindOf, paymentStatusOf – khoản tiền và trạng thái thanh toán (GĐ6, R15)", () => {
  const order = { paymentType: "deposit", total: 17850000, depositAmount: 12495000 };

  test.each([
    ["ChuaTraChonCoc_Coc", { paymentStatus: "unpaid", paymentType: "deposit" }, "deposit"],
    ["ChuaTraChonTraDu_TraDu", { paymentStatus: "unpaid", paymentType: "full" }, "full"],
    ["DaCoc_PhanConLai", { paymentStatus: "deposit", paymentType: "deposit" }, "remaining"]
  ])("paymentKindOf_%s", (name, input, expected) => {
    // Act + Assert
    expect(booking.paymentKindOf(input)).toBe(expected);
  });

  test.each([
    ["Du70PhanTram_DaCoc", 12495000, "deposit"],
    ["DuTongTien_DaThanhToan", 17850000, "paid"],
    ["MotPhanDuoiMucCoc_ChuaThanhToan", 5000000, "unpaid"]
  ])("paymentStatusOf_DonCoc%s", (name, paid, expected) => {
    // Act + Assert
    expect(booking.paymentStatusOf(order, paid)).toBe(expected);
  });

  test("paymentStatusOf_DonTraDuMoiTra70PhanTram_VanChuaThanhToan", () => {
    // Act + Assert: đơn chọn trả đủ thì không có mức "Đã cọc"
    expect(booking.paymentStatusOf({ ...order, paymentType: "full", depositAmount: 0 }, 12495000)).toBe("unpaid");
  });
});

describe("canPayOf – còn thanh toán online được không (UC05 điều kiện tiên quyết)", () => {
  const now = vn("2026-12-14T10:00:00");
  const order = (extra) => ({ status: "pending_payment", paymentStatus: "unpaid", holdExpiresAt: vn("2026-12-14T10:15:00"), remainingDueDate: null, ...extra });

  test.each([
    ["ChoThanhToanConHanGiu_True", {}, true],
    ["ChoThanhToanQuaHanGiu_False", { holdExpiresAt: vn("2026-12-14T09:59:59") }, false],
    ["DaCocTrongHanTra_True", { status: "pending_confirm", paymentStatus: "deposit", remainingDueDate: vn("2026-12-14T23:59:59.999") }, true],
    ["DaCocQuaHanTraConHanChot_True", { status: "confirmed", paymentStatus: "deposit", remainingDueDate: vn("2026-12-13T23:59:59.999") }, true],
    ["DaCocQuaHanChot_False", { status: "confirmed", paymentStatus: "deposit", remainingDueDate: vn("2026-12-12T23:59:59.999") }, false],
    ["DaThanhToanDu_False", { status: "confirmed", paymentStatus: "paid" }, false],
    ["HetHan_False", { status: "expired" }, false],
    ["DaHuy_False", { status: "cancelled", paymentStatus: "deposit", remainingDueDate: vn("2026-12-30T23:59:59.999") }, false]
  ])("canPayOf_%s", (name, extra, expected) => {
    // Act + Assert
    expect(booking.canPayOf(order(extra), now)).toBe(expected);
  });
});
