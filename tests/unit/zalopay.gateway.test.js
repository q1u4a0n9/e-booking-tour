// Unit test ZaloPayGateway (CLS-04): tạo đơn ZaloPay (API v2/create, MAC key1), kiểm MAC callback và trang quay về
// (key2). fetch là giả; không gọi ZaloPay thật.
const crypto = require("crypto");
const zalopay = require("../../services/zalopay.gateway");

const KEY1 = "test-key1-PcY4iZIKFCIdgZvA6ueMcMHH";
const KEY2 = "test-key2-kLtgPl8HHhfvMuDHPwKfgfsY";
const now = new Date("2026-12-14T03:00:00Z"); // 10:00 ngày 14/12 giờ Việt Nam
const order = (extra = {}) => ({ code: "OD2612140417", status: "pending_payment", holdExpiresAt: new Date("2026-12-14T03:10:00Z"), ...extra });
const sha256 = (key, text) => crypto.createHmac("sha256", key).update(text).digest("hex");

// Callback ZaloPay gửi: data là chuỗi JSON, mac = HMAC-SHA256(key2, data).
const callback = (extra = {}, key = KEY2) => {
  const data = JSON.stringify({
    app_id: 2553, app_trans_id: "261214_OD2612140417_1797217200000", app_time: 1797217200000, app_user: "OD2612140417",
    amount: 9800000, embed_data: "{}", item: "[]", zp_trans_id: 261214000000123, server_time: 1797217350000, channel: 38, ...extra
  });
  return { data, mac: sha256(key, data), type: 1 };
};
// Tham số ZaloPay gắn vào redirecturl khi chuyển trình duyệt khách về.
const redirect = (extra = {}) => {
  const q = { appid: "2553", apptransid: "261214_OD2612140417_1797217200000", pmcid: "38", bankcode: "", amount: "9800000", discountamount: "0", status: "1", ...extra };
  return { ...q, checksum: sha256(KEY2, [q.appid, q.apptransid, q.pmcid, q.bankcode, q.amount, q.discountamount, q.status].join("|")) };
};

const env = { ...process.env };
beforeEach(() => {
  process.env.ZALOPAY_APPID = "2553";
  process.env.ZALOPAY_KEY1 = KEY1;
  process.env.ZALOPAY_KEY2 = KEY2;
  delete process.env.ZALOPAY_DOMAIN;
  process.env.RENDER_EXTERNAL_URL = "https://e-booking-tour.onrender.com";
  global.fetch = jest.fn().mockResolvedValue({ json: async () => ({ return_code: 1, return_message: "Giao dịch thành công", order_url: "https://qcgateway.zalopay.vn/openinapp?order=abc" }) });
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => {
  process.env = env;
});

describe("ZaloPayGateway.createUrl – tạo đơn trên ZaloPay (SEQ-03 giai đoạn 1)", () => {
  test("createUrl_DonGiuCho_GuiDuThamSoMacKey1TraOrderUrl", async () => {
    // Act
    const url = await zalopay.createUrl(order(), 9800000, { now });

    // Assert
    expect(url).toBe("https://qcgateway.zalopay.vn/openinapp?order=abc");
    const [endpoint, options] = global.fetch.mock.calls[0];
    expect(endpoint).toBe("https://sb-openapi.zalopay.vn/v2/create");
    const sent = Object.fromEntries(options.body);
    expect(sent).toMatchObject({
      app_id: "2553", app_trans_id: "261214_OD2612140417_1797217200000", app_user: "OD2612140417", amount: "9800000",
      callback_url: "https://e-booking-tour.onrender.com/order/payment-zalopay-result",
      expire_duration_seconds: "600"                                   // còn 10 phút giữ chỗ
    });
    expect(JSON.parse(sent.embed_data)).toEqual({ redirecturl: "https://e-booking-tour.onrender.com/order/payment-zalopay-result" });
    expect(sent.mac).toBe(sha256(KEY1, [sent.app_id, sent.app_trans_id, sent.app_user, sent.amount, sent.app_time, sent.embed_data, sent.item].join("|")));
    expect(JSON.stringify(sent)).not.toContain("0912345678"); // không gửi SĐT khách
  });

  test("createUrl_ConDuoi5Phut_HanToiThieu300Giay", async () => {
    // Act
    await zalopay.createUrl(order({ holdExpiresAt: new Date("2026-12-14T03:01:00Z") }), 9800000, { now });

    // Assert
    expect(Object.fromEntries(global.fetch.mock.calls[0][1].body).expire_duration_seconds).toBe("300");
  });

  test("createUrl_ZaloPayTuChoi_AppError502KemLyDo", async () => {
    // Arrange
    global.fetch.mockResolvedValue({ json: async () => ({ return_code: 2, return_message: "Giao dịch thất bại", sub_return_message: "Sai chữ ký" }) });

    // Act + Assert
    await expect(zalopay.createUrl(order(), 9800000, { now })).rejects.toMatchObject({ status: 502, message: expect.stringContaining("Sai chữ ký") });
  });

  test("createUrl_KhongKetNoiDuoc_AppError502", async () => {
    // Arrange
    global.fetch.mockRejectedValue(new Error("The operation was aborted due to timeout"));

    // Act + Assert
    await expect(zalopay.createUrl(order(), 9800000, { now })).rejects.toMatchObject({ status: 502, message: expect.stringContaining("Không kết nối được ZaloPay") });
  });

  test("isConfigured_ThieuKey2_False", () => {
    // Arrange
    delete process.env.ZALOPAY_KEY2;

    // Act + Assert
    expect(zalopay.isConfigured()).toBe(false);
  });
});

describe("ZaloPayGateway.verify, parseResult – callback (UC05 bước 4–5)", () => {
  test("verify_MacKey2Dung_True", () => {
    // Act + Assert
    expect(zalopay.verify(callback())).toBe(true);
  });

  test("verify_KyBangKey1_False", () => {
    // Act + Assert: key1 chỉ để ký yêu cầu gửi đi; dữ liệu về phải ký bằng key2
    expect(zalopay.verify(callback({}, KEY1))).toBe(false);
  });

  test("verify_SuaSoTienGiuMacCu_False", () => {
    // Arrange
    const body = callback();
    body.data = body.data.replace("9800000", "98000");

    // Act + Assert
    expect(zalopay.verify(body)).toBe(false);
  });

  test.each([["ThieuData", { mac: "x" }], ["DataLaObject", { data: { amount: 1 }, mac: "x" }], ["Rong", undefined]])("verify_%s_False", (name, body) => {
    // Act + Assert
    expect(zalopay.verify(body)).toBe(false);
  });

  test("parseResult_Callback_MaDonSoTienThoiDiem", () => {
    // Act
    const result = zalopay.parseResult(callback());

    // Assert
    expect(result).toEqual({
      gateway: "zalopay", orderCode: "OD2612140417", transactionCode: "261214_OD2612140417_1797217200000", amount: 9800000,
      success: true, paidAt: new Date(1797217350000), message: ""
    });
  });
});

describe("ZaloPayGateway.verifyReturn, parseReturn – trang quay về", () => {
  test("verifyReturn_ChecksumDung_True", () => {
    // Act + Assert
    expect(zalopay.verifyReturn(redirect())).toBe(true);
  });

  test("verifyReturn_DoiStatus_False", () => {
    // Act + Assert: khách tự sửa status=-49 thành 1
    expect(zalopay.verifyReturn({ ...redirect({ status: "-49" }), status: "1" })).toBe(false);
  });

  test("parseReturn_ThatBai_SuccessFalse", () => {
    // Act
    const result = zalopay.parseReturn(redirect({ status: "-49" }));

    // Assert
    expect(result).toMatchObject({ orderCode: "OD2612140417", amount: 9800000, success: false });
    expect(result.message).toContain("chưa thành công");
  });
});
