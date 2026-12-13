// Unit test mã VietQR (helpers/vietqr.helper.js; chốt 26/11/2026, R19): chuỗi EMVCo + CRC16, tạo ảnh SVG ở server.
const { crc16, payload, bankTransfer } = require("../../helpers/vietqr.helper");

describe("crc16 – mã kiểm tra CRC-16/CCITT-FALSE", () => {
  test("crc16_ChuoiChuan123456789_29B1", () => {
    // Act + Assert: giá trị kiểm tra chuẩn của thuật toán CRC-16/CCITT-FALSE
    expect(crc16("123456789")).toBe("29B1");
  });
});

describe("payload – chuỗi VietQR", () => {
  test("payload_DuThongTin_DungCacTruongEmvcoVaCrcKhop", () => {
    // Act
    const text = payload({ bin: "970436", account: "0011001234567", amount: 4900000, content: "OD2612120417" });

    // Assert
    expect(text.startsWith("000201010212")).toBe(true);                                   // phiên bản 01, mã có số tiền (12)
    expect(text).toContain("38570010A000000727012700069704360113001100123456702" + "08QRIBFTTA");
    expect(text).toContain("5303704");                                                      // tiền VND
    expect(text).toContain("54074900000");                                                  // số tiền
    expect(text).toContain("5802VN");
    expect(text).toContain("62160812OD2612120417");                                         // nội dung = mã đơn
    expect(text.slice(-8, -4)).toBe("6304");
    expect(text.slice(-4)).toBe(crc16(text.slice(0, -4)));
  });

  test.each([
    ["BinSai", { bin: "123", account: "0011001234567" }],
    ["SoTaiKhoanCoKyTuLa", { bin: "970436", account: "0011-00" }]
  ])("payload_%s_Null", (name, data) => {
    // Act + Assert
    expect(payload({ amount: 1000, content: "OD1", ...data })).toBeNull();
  });
});

describe("bankTransfer – thông tin chuyển khoản kèm ảnh VietQR", () => {
  const website = { bankName: "Vietcombank", bankAccount: "0011 0012 34567", bankOwner: "CONG TY TRAVELXHUNTER" };

  test("bankTransfer_DaCauHinhNganHang_TraThongTinVaAnhSvg", async () => {
    // Act
    const result = await bankTransfer(website, 2760000, "OD2611250012");

    // Assert
    expect(result).toMatchObject({ bankName: "Vietcombank", bankAccount: "0011 0012 34567", bankOwner: "CONG TY TRAVELXHUNTER", amount: 2760000, content: "OD2611250012" });
    expect(result.qr).toMatch(/^<svg/);
  });

  test("bankTransfer_ChuaCauHinhNganHang_Null", async () => {
    // Act + Assert: UC26 chưa nhập tài khoản thì trang hiện câu "nhân viên sẽ gửi số tài khoản"
    expect(await bankTransfer({ bankName: "", bankAccount: "" }, 1000, "OD1")).toBeNull();
  });
});
