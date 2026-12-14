// Unit test VNPayGateway (CLS-04): dựng URL thanh toán có chữ ký HMAC-SHA512, kiểm chữ ký kết quả VNPay gửi về.
// Dùng chuỗi bí mật giả; không gọi VNPay thật.
const crypto = require("crypto");
const vnpay = require("../../services/vnpay.gateway");

const SECRET = "TESTSECRETKEY0123456789ABCDEFGHIJ";
const now = new Date("2026-12-14T03:00:00Z"); // 10:00 giờ Việt Nam
const order = (extra = {}) => ({ code: "OD2612140417", status: "pending_payment", holdExpiresAt: new Date("2026-12-14T03:10:00Z"), ...extra });

// Kết quả VNPay gửi về (IPN / Return URL), ký bằng cùng chuỗi bí mật như VNPay làm.
const signed = (extra = {}) => {
  const params = {
    vnp_Amount: "980000000", vnp_BankCode: "NCB", vnp_OrderInfo: "Thanh toan don OD2612140417", vnp_PayDate: "20261214100230",
    vnp_ResponseCode: "00", vnp_TmnCode: "TESTTMN1", vnp_TransactionNo: "14700001", vnp_TransactionStatus: "00",
    vnp_TxnRef: "OD2612140417-1797216000000", ...extra
  };
  return { ...params, vnp_SecureHashType: "HmacSHA512", vnp_SecureHash: vnpay.sign(SECRET, params) };
};

const env = { ...process.env };
beforeEach(() => {
  process.env.VNPAY_TMN_CODE = "TESTTMN1";
  process.env.VNPAY_SECRET = SECRET;
  delete process.env.VNPAY_URL;
  process.env.RENDER_EXTERNAL_URL = "https://e-booking-tour.onrender.com";
});
afterAll(() => {
  process.env = env;
});

describe("VNPayGateway.createUrl – tạo yêu cầu thanh toán (SEQ-03 giai đoạn 1)", () => {
  test("createUrl_DonGiuCho_DuThamSoVaChuKyDung", async () => {
    // Act
    const url = new URL(await vnpay.createUrl(order(), 9800000, { ipAddr: "::ffff:203.0.113.5", now }));

    // Assert
    const params = Object.fromEntries(url.searchParams);
    expect(`${url.origin}${url.pathname}`).toBe(vnpay.SANDBOX_URL);
    expect(params).toMatchObject({
      vnp_Version: "2.1.0", vnp_Command: "pay", vnp_TmnCode: "TESTTMN1", vnp_CurrCode: "VND", vnp_Locale: "vn",
      vnp_Amount: "980000000",                                  // đơn vị 1/100 đồng
      vnp_TxnRef: "OD2612140417-1797217200000",                 // mã đơn + thời điểm: mỗi lần bấm một mã mới
      vnp_ReturnUrl: "https://e-booking-tour.onrender.com/order/payment-vnpay-return",
      vnp_IpAddr: "203.0.113.5",
      vnp_CreateDate: "20261214100000",                         // giờ Việt Nam
      vnp_ExpireDate: "20261214101000"                          // = hạn giữ chỗ (còn 10 phút < 15 phút)
    });
    // Chữ ký là HMAC-SHA512 của các tham số còn lại theo thứ tự tên A→Z
    expect(vnpay.verify(params)).toBe(true);
  });

  test("createUrl_DonDaCoc_HanThanhToan15Phut", async () => {
    // Act
    const url = new URL(await vnpay.createUrl(order({ status: "pending_confirm", holdExpiresAt: null }), 4200000, { now }));

    // Assert
    expect(url.searchParams.get("vnp_ExpireDate")).toBe("20261214101500");
    expect(url.searchParams.get("vnp_IpAddr")).toBe("127.0.0.1");
  });

  test("createUrl_CoVnpayUrl_DungDiaChiCauHinh", async () => {
    // Arrange
    process.env.VNPAY_URL = "https://pay.vnpay.vn/vpcpay.html";

    // Act + Assert
    expect(await vnpay.createUrl(order(), 1000, { now })).toMatch(/^https:\/\/pay\.vnpay\.vn\/vpcpay\.html\?vnp_Amount=100000&/);
  });

  test("isConfigured_ThieuChuoiBiMat_False", () => {
    // Arrange
    delete process.env.VNPAY_SECRET;

    // Act + Assert
    expect(vnpay.isConfigured()).toBe(false);
  });
});

describe("VNPayGateway.verify – kiểm chữ ký (UC05 bước 5, luồng 5a)", () => {
  test("verify_ChuKyDung_True", () => {
    // Act + Assert
    expect(vnpay.verify(signed())).toBe(true);
  });

  test("verify_ChuKyVietHoa_True", () => {
    // Arrange
    const data = signed();
    data.vnp_SecureHash = data.vnp_SecureHash.toUpperCase();

    // Act + Assert
    expect(vnpay.verify(data)).toBe(true);
  });

  test("verify_SuaSoTien_False", () => {
    // Arrange: kẻ xấu đổi 9.800.000 thành 98.000 mà giữ chữ ký cũ
    const data = { ...signed(), vnp_Amount: "9800000" };

    // Act + Assert
    expect(vnpay.verify(data)).toBe(false);
  });

  test("verify_KySaiChuoiBiMat_False", () => {
    // Arrange
    const data = signed();
    process.env.VNPAY_SECRET = "CHUOIBIMATKHAC";

    // Act + Assert
    expect(vnpay.verify(data)).toBe(false);
  });

  test.each([
    ["ThieuChuKy", (d) => { delete d.vnp_SecureHash; }],
    ["ChuKyNgan", (d) => { d.vnp_SecureHash = "abc"; }],
    ["ThamSoLaMang", (d) => { d.vnp_Amount = ["980000000"]; }]
  ])("verify_%s_False", (name, change) => {
    // Arrange
    const data = signed();
    change(data);

    // Act + Assert
    expect(vnpay.verify(data)).toBe(false);
  });

  test("verify_ThamSoNgoaiVnp_BoQua", () => {
    // Act + Assert: chỉ ký các tham số vnp_*
    expect(vnpay.verify({ ...signed(), code: "OD2612140417" })).toBe(true);
  });

  test("sign_GiongCachKyCuaCodeMau", () => {
    // Arrange: code mẫu dùng qs.stringify(sortObject(params), { encode: false }) rồi HMAC-SHA512
    const params = { vnp_OrderInfo: "Thanh toan don OD1", vnp_Amount: "100000" };
    const data = "vnp_Amount=100000&vnp_OrderInfo=Thanh+toan+don+OD1";

    // Act + Assert
    expect(vnpay.sign(SECRET, params)).toBe(crypto.createHmac("sha512", SECRET).update(data, "utf8").digest("hex"));
  });
});

describe("VNPayGateway.parseResult – đổi về dạng chung", () => {
  test("parseResult_ThanhCong_MaDonSoTienGioTra", () => {
    // Act
    const result = vnpay.parseResult(signed());

    // Assert
    expect(result).toEqual({
      gateway: "vnpay", orderCode: "OD2612140417", transactionCode: "OD2612140417-1797216000000", amount: 9800000,
      success: true, paidAt: new Date("2026-12-14T03:02:30Z"), message: ""
    });
  });

  test("parseResult_KhachHuy_ThatBaiKemLyDo", () => {
    // Act
    const result = vnpay.parseResult(signed({ vnp_ResponseCode: "24", vnp_TransactionStatus: "02" }));

    // Assert
    expect(result.success).toBe(false);
    expect(result.paidAt).toBeNull();
    expect(result.message).toBe("Bạn đã hủy giao dịch");
  });

  test("parseResult_MaLa_CauChungKemMa", () => {
    // Act + Assert
    expect(vnpay.parseResult(signed({ vnp_ResponseCode: "99" })).message).toBe("Giao dịch không thành công (mã 99)");
  });
});
