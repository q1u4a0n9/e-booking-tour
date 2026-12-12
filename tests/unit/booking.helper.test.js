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
