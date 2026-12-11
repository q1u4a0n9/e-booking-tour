// Test API đăng ký nhận tin (UC08): POST /contact/create.
jest.mock("../../services/contact.service", () => ({ subscribe: jest.fn() }));

const request = require("supertest");
const app = require("../../app");
const AppError = require("../../helpers/app-error.helper");
const contactService = require("../../services/contact.service");

beforeEach(() => {
  jest.clearAllMocks();
  contactService.subscribe.mockResolvedValue({ contact: {}, restored: false });
});

describe("POST /contact/create", () => {
  test("POST_EmailDung_ChuThuongBoKhoangTrangVaBaoThanhCong", async () => {
    // Act
    const res = await request(app).post("/contact/create").send({ email: "  Khach@Gmail.com ", deleted: true });

    // Assert: chỉ chuyển email cho service, trường thừa bị bỏ
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ code: "success", message: "Đăng ký nhận tin thành công" });
    expect(contactService.subscribe).toHaveBeenCalledWith("khach@gmail.com");
  });

  test.each([["SaiDinhDang", { email: "abc@" }], ["LaObject", { email: { $ne: null } }], ["DeTrong", { email: "" }], ["KhongGui", {}]])(
    "POST_Email%s_Tra400KhongLuu", async (name, body) => {
      // Act (luồng 2a)
      const res = await request(app).post("/contact/create").send(body);

      // Assert
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("error");
      expect(contactService.subscribe).not.toHaveBeenCalled();
    }
  );

  test("POST_EmailDaDangKy_Tra409VaCauBao", async () => {
    // Arrange (luồng 3a)
    contactService.subscribe.mockRejectedValue(new AppError("Email này đã đăng ký nhận tin", 409));

    // Act
    const res = await request(app).post("/contact/create").send({ email: "khach@gmail.com" });

    // Assert
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ code: "error", message: "Email này đã đăng ký nhận tin" });
  });
});
