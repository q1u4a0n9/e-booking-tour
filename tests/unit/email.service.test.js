// Unit test EmailService: thay fetch bằng hàm giả (giống Moq trong tài liệu của thầy),
// nên không gọi Google thật, không cần mạng, không cần biến GMAIL_* thật.
const emailService = require("../../services/email.service");
const SettingWebsiteInfo = require("../../models/setting-website-info.model");

const ENV = {
  GMAIL_CLIENT_ID: "client-id-test",
  GMAIL_CLIENT_SECRET: "client-secret-test",
  GMAIL_REFRESH_TOKEN: "refresh-token-test",
  GMAIL_SENDER: "guithu@gmail.com"
};

// Phản hồi giả của fetch.
const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const tokenReply = (expiresIn = 3599) => reply(200, { access_token: "access-1", expires_in: expiresIn });

// Giải mã thư đã gửi (raw base64url) để kiểm tra nội dung.
const sentMessage = (call) => Buffer.from(JSON.parse(call[1].body).raw, "base64url").toString();
const decodeHeader = (value) => value.split("\r\n ")
  .map((part) => Buffer.from(part.match(/^=\?UTF-8\?B\?(.*)\?=$/)[1], "base64").toString())
  .join("");

const savedEnv = { ...process.env };

beforeEach(() => {
  Object.assign(process.env, ENV);
  global.fetch = jest.fn();
  emailService.resetTokenCache();
});

afterEach(() => {
  process.env = { ...savedEnv };
  delete global.fetch;
});

describe("encodeHeader", () => {
  test("encodeHeader_ChuoiASCII_GiuNguyen", () => {
    // Act
    const result = emailService.encodeHeader("Test email");

    // Assert
    expect(result).toBe("Test email");
  });

  test("encodeHeader_TiengViet_MaHoaRfc2047GiaiMaRaDungChu", () => {
    // Act
    const result = emailService.encodeHeader("Mã OTP đặt lại mật khẩu");

    // Assert
    expect(result).toMatch(/^=\?UTF-8\?B\?/);
    expect(decodeHeader(result)).toBe("Mã OTP đặt lại mật khẩu");
  });

  test("encodeHeader_TieuDeDai_CatNhieuDoanMoiDoanToiDa75KyTu", () => {
    // Arrange
    const subject = "Xác nhận giữ chỗ tour Hà Nội – Hạ Long – Ninh Bình 3 ngày 2 đêm khởi hành 20/12";

    // Act
    const parts = emailService.encodeHeader(subject).split("\r\n ");

    // Assert
    expect(parts.length).toBeGreaterThan(1);
    parts.forEach((part) => expect(part.length).toBeLessThanOrEqual(75));
    expect(decodeHeader(parts.join("\r\n "))).toBe(subject);
  });
});

describe("buildMessage", () => {
  test("buildMessage_ThuHtml_CoTieuDeMimeVaNoiDungBase64", () => {
    // Act
    const message = emailService.buildMessage({ name: "TravelxHunter", from: "a@gmail.com", to: "b@gmail.com", subject: "Chào", html: "<p>Xin chào</p>" });

    // Assert
    const [head, body] = message.split("\r\n\r\n");
    expect(head).toContain("To: b@gmail.com");
    expect(head).toContain("From: TravelxHunter <a@gmail.com>");
    expect(head).toContain("Content-Type: text/html; charset=UTF-8");
    expect(head).toContain("Content-Transfer-Encoding: base64");
    expect(Buffer.from(body, "base64").toString()).toBe("<p>Xin chào</p>");
  });

  test("buildMessage_NoiDungDai_XuongDongMoi76KyTu", () => {
    // Act
    const message = emailService.buildMessage({ name: "TravelxHunter", from: "a@gmail.com", to: "b@gmail.com", subject: "x", html: "a".repeat(300) });

    // Assert
    const lines = message.split("\r\n\r\n")[1].split("\r\n");
    expect(lines.length).toBeGreaterThan(1);
    lines.forEach((line) => expect(line.length).toBeLessThanOrEqual(76));
  });
});

describe("Tên người gửi theo Thông tin website (UC26)", () => {
  const fromLine = (name) => emailService.buildMessage({ name, from: "a@gmail.com", to: "b@gmail.com", subject: "x", html: "" })
    .split("\r\nTo: ")[0];

  test.each([
    ["Travelx Hunter", "From: Travelx Hunter <a@gmail.com>"],
    ["ABC, Tour <vip@x.vn>", 'From: "ABC, Tour <vip@x.vn>" <a@gmail.com>'],
    ['Tour "Ngon"', 'From: "Tour \\"Ngon\\"" <a@gmail.com>']
  ])("buildMessage_TenWebsite %p_MotNguoiGuiDuyNhat", (name, expected) => {
    // Act + Assert: dấu phẩy, ngoặc trong tên không biến thành địa chỉ thứ hai
    expect(fromLine(name)).toBe(expected);
  });

  test("buildMessage_TenTiengVietCoXuongDong_MaHoaKhongChenDuocDongMoi", () => {
    // Act
    const line = fromLine("Du lịch Việt\r\nBcc: ke-xau@x.vn");

    // Assert
    expect(line).toContain("=?UTF-8?B?");
    expect(line).not.toContain("Bcc");
  });

  test("send_QuanTriDaDoiTen_ThuGhiTenMoi", async () => {
    // Arrange
    const current = jest.spyOn(SettingWebsiteInfo, "current").mockResolvedValue({ websiteName: "Cong ty Moi" });
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ access_token: "t", expires_in: 3600 }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({}) });

    // Act
    await emailService.send("b@gmail.com", "Chào", "<p>x</p>");

    // Assert
    const { raw } = JSON.parse(global.fetch.mock.calls[1][1].body);
    expect(Buffer.from(raw, "base64url").toString()).toContain("From: Cong ty Moi <");
    current.mockRestore();
  });
});

describe("send", () => {
  test("send_ThieuBienMoiTruong_NemLoiNeuTenBienKhongGoiGoogle", async () => {
    // Arrange
    delete process.env.GMAIL_REFRESH_TOKEN;
    delete process.env.GMAIL_SENDER;

    // Act + Assert
    await expect(emailService.send("b@gmail.com", "Chào", "<p>x</p>"))
      .rejects.toThrow("Thiếu biến môi trường GMAIL_REFRESH_TOKEN, GMAIL_SENDER");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test.each([
    ["b@gmail.com\r\nBcc: ke-xau@x.vn"],
    ["a@x.vn, b@y.vn"],
    ["khong-phai-email"],
    [undefined]
  ])("send_NguoiNhanKhongHopLe_NemLoiKhongGoiGoogle (%p)", async (to) => {
    // Act + Assert
    await expect(emailService.send(to, "Chào", "<p>x</p>")).rejects.toThrow("Địa chỉ email người nhận không hợp lệ");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("send_TieuDeCoXuongDong_NemLoiKhongGoiGoogle", async () => {
    // Act + Assert
    await expect(emailService.send("b@gmail.com", "Chào\r\nBcc: x@y.vn", "<p>x</p>")).rejects.toThrow("Tiêu đề email không hợp lệ");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("send_HopLe_DoiRefreshTokenRoiGuiThuBase64Url", async () => {
    // Arrange
    global.fetch.mockResolvedValueOnce(tokenReply()).mockResolvedValueOnce(reply(200, { id: "msg-1" }));

    // Act
    await emailService.send("nhan@gmail.com", "Mã OTP của bạn", "<p>123456</p>");

    // Assert: lần 1 đổi token
    const [tokenUrl, tokenInit] = global.fetch.mock.calls[0];
    expect(tokenUrl).toBe("https://oauth2.googleapis.com/token");
    const form = new URLSearchParams(tokenInit.body);
    expect(form.get("grant_type")).toBe("refresh_token");
    expect(form.get("refresh_token")).toBe("refresh-token-test");
    // Lần 2 gửi thư bằng access token vừa lấy
    const [sendUrl, sendInit] = global.fetch.mock.calls[1];
    expect(sendUrl).toBe("https://gmail.googleapis.com/gmail/v1/users/me/messages/send");
    expect(sendInit.headers.Authorization).toBe("Bearer access-1");
    const message = sentMessage(global.fetch.mock.calls[1]);
    expect(message).toContain("To: nhan@gmail.com");
    expect(message).toContain("<guithu@gmail.com>");
    expect(decodeHeader(message.match(/Subject: (.*(?:\r\n .*)*)/)[1])).toBe("Mã OTP của bạn");
  });

  test("send_GuiHaiThu_DungLaiAccessTokenChiDoiMotLan", async () => {
    // Arrange
    global.fetch.mockResolvedValueOnce(tokenReply())
      .mockResolvedValueOnce(reply(200, { id: "1" }))
      .mockResolvedValueOnce(reply(200, { id: "2" }));

    // Act
    await emailService.send("a@gmail.com", "Thư 1", "<p>1</p>");
    await emailService.send("b@gmail.com", "Thư 2", "<p>2</p>");

    // Assert
    expect(global.fetch).toHaveBeenCalledTimes(3);
    expect(global.fetch.mock.calls.filter(([url]) => url.includes("oauth2"))).toHaveLength(1);
  });

  test("send_TokenSapHetHan_DoiTokenMoiTruocKhiGui", async () => {
    // Arrange: token chỉ còn 30 giây (< 1 phút) nên thư sau phải đổi token mới
    global.fetch.mockResolvedValueOnce(tokenReply(30))
      .mockResolvedValueOnce(reply(200, { id: "1" }))
      .mockResolvedValueOnce(tokenReply())
      .mockResolvedValueOnce(reply(200, { id: "2" }));

    // Act
    await emailService.send("a@gmail.com", "Thư 1", "<p>1</p>");
    await emailService.send("b@gmail.com", "Thư 2", "<p>2</p>");

    // Assert
    expect(global.fetch.mock.calls.filter(([url]) => url.includes("oauth2"))).toHaveLength(2);
  });

  test("send_RefreshTokenHetHan_BaoCanLayTokenMoiKhongLoBiMat", async () => {
    // Arrange
    global.fetch.mockResolvedValueOnce(reply(400, { error: "invalid_grant", error_description: "Token has been expired or revoked." }));

    // Act
    const error = await emailService.send("a@gmail.com", "Chào", "<p>x</p>").catch((e) => e);

    // Assert
    expect(error.message).toContain("invalid_grant");
    expect(error.message).toContain("GMAIL_REFRESH_TOKEN mới");
    expect(error.message).not.toContain("client-secret-test");
    expect(error.message).not.toContain("refresh-token-test");
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test("send_GmailTraLoi401_XoaTokenDaNhoLanSauDoiTokenMoi", async () => {
    // Arrange
    global.fetch.mockResolvedValueOnce(tokenReply())
      .mockResolvedValueOnce(reply(401, { error: { message: "Invalid Credentials" } }))
      .mockResolvedValueOnce(tokenReply())
      .mockResolvedValueOnce(reply(200, { id: "2" }));

    // Act
    const error = await emailService.send("a@gmail.com", "Thư 1", "<p>1</p>").catch((e) => e);
    await emailService.send("a@gmail.com", "Thư 2", "<p>2</p>");

    // Assert
    expect(error.message).toContain("HTTP 401");
    expect(global.fetch.mock.calls.filter(([url]) => url.includes("oauth2"))).toHaveLength(2);
  });

  test("send_GmailTuChoiThu_NemLoiCoMaHttpVaLyDo", async () => {
    // Arrange
    global.fetch.mockResolvedValueOnce(tokenReply())
      .mockResolvedValueOnce(reply(400, { error: { message: "Invalid To header" } }));

    // Act + Assert
    await expect(emailService.send("a@gmail.com", "Chào", "<p>x</p>"))
      .rejects.toThrow("Gmail API không gửi được thư (HTTP 400): Invalid To header");
  });
});
