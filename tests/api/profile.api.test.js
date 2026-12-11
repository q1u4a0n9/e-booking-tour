// Test API hồ sơ cá nhân, đổi mật khẩu (UC13) bằng Supertest, model giả.
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn() }));

const request = require("supertest");
const app = require("../../app");
const AccountAdmin = require("../../models/account-admin.model");
const uploadService = require("../../services/upload.service");
const { TEST_SECRET, PASSWORD, makeAccount, tokenCookie } = require("../helpers/admin-fixtures");

let me;

// verifyToken: findOne(...).populate("role"); AccountService: await findOne(...) luôn. Cả hai trả về "me".
const useAccount = (account) => {
  AccountAdmin.findOne.mockImplementation(() => {
    const query = Promise.resolve(account);
    query.populate = jest.fn().mockResolvedValue(account);
    return query;
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = TEST_SECRET;
  me = makeAccount("Giám đốc");
  me.phone = "0911111111";
  me.save = jest.fn().mockResolvedValue(me);
  useAccount(me);
});

describe("GET /admin/profile/edit", () => {
  test.each([["Quản trị"], ["Điều hành"], ["Bán hàng"], ["Kế toán"], ["Giám đốc"]])("GET_NhomQuyen %s_MoDuocTrangHoSo", async (roleName) => {
    // Arrange
    me = makeAccount(roleName);
    useAccount(me);

    // Act
    const res = await request(app).get("/admin/profile/edit").set("Cookie", tokenCookie(me));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain('id="profile-form"');
    expect(res.text).toMatch(/id="password-form"[^>]*method="post"/);
    expect(res.text).toContain(`value="${roleName}" readonly`);
    expect(res.text).toContain(`value="${me.email}" readonly`);
  });

  test("GET_ChuaDangNhap_ChuyenVeDangNhap", async () => {
    // Act
    const res = await request(app).get("/admin/profile/edit");

    // Assert
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/admin/account/login?next=%2Fadmin%2Fprofile%2Fedit");
  });
});

describe("PATCH /admin/profile/edit", () => {
  test("PATCH_GuiKemNhomQuyenTrangThai_ChiDoiHoTenSoDienThoai", async () => {
    // Arrange: sửa thẳng request để tự nâng quyền, tự đổi email
    const roleBefore = me.role;
    const emailBefore = me.email;

    // Act
    const res = await request(app).patch("/admin/profile/edit").set("Cookie", tokenCookie(me))
      .send({ fullName: "Vũ Quốc Bảo", phone: "0922222222", role: "64b7f0a1c2d3e4f5a6b7c8d9", status: "inactive", email: "khac@x.vn" });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ code: "success", message: "Đã lưu hồ sơ" });
    expect(me.fullName).toBe("Vũ Quốc Bảo");
    expect(me.phone).toBe("0922222222");
    expect(me.role).toBe(roleBefore);
    expect(me.status).toBe("active");
    expect(me.email).toBe(emailBefore);
  });

  test("PATCH_HoTenTrong_Tra400ChuaLuu", async () => {
    // Act
    const res = await request(app).patch("/admin/profile/edit").set("Cookie", tokenCookie(me)).send({ fullName: " " });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Vui lòng nhập họ tên!");
    expect(me.save).not.toHaveBeenCalled();
  });

  test("PATCH_ChuaDangNhap_Tra401", async () => {
    // Act
    const res = await request(app).patch("/admin/profile/edit").send({ fullName: "Ai Đó" });

    // Assert
    expect(res.status).toBe(401);
  });
});

describe("PATCH /admin/profile/edit kèm ảnh đại diện (UploadService)", () => {
  const PNG = Buffer.from("89504e470d0a1a0a", "hex");
  const OLD = "https://res.cloudinary.com/demo/cu.jpg";
  const NEW = "https://res.cloudinary.com/demo/moi.jpg";

  beforeEach(() => {
    me.avatar = OLD;
    jest.spyOn(uploadService, "upload").mockResolvedValue(NEW);
  });

  afterEach(() => uploadService.upload.mockRestore());

  test("PATCH_CoFileAnhMoi_TaiLenCloudinaryVaLuuDuongDanMoi", async () => {
    // Act
    const res = await request(app).patch("/admin/profile/edit").set("Cookie", tokenCookie(me))
      .field("payload", JSON.stringify({ fullName: "Vũ Quốc Bảo", phone: "", avatar: "" }))
      .attach("avatar", PNG, { filename: "a.png", contentType: "image/png" });

    // Assert
    expect(res.status).toBe(200);
    expect(uploadService.upload).toHaveBeenCalledWith(expect.objectContaining({ originalname: "a.png" }), "avatars");
    expect(me.avatar).toBe(NEW);
  });

  test("PATCH_PayloadAvatarRong_BoAnhKhongTaiGi", async () => {
    // Act
    const res = await request(app).patch("/admin/profile/edit").set("Cookie", tokenCookie(me))
      .field("payload", JSON.stringify({ fullName: "Vũ Quốc Bảo", phone: "", avatar: "" }));

    // Assert
    expect(res.status).toBe(200);
    expect(uploadService.upload).not.toHaveBeenCalled();
    expect(me.avatar).toBe("");
  });

  test("PATCH_FileKhongPhaiAnh_Tra400KhongLuu", async () => {
    // Act
    const res = await request(app).patch("/admin/profile/edit").set("Cookie", tokenCookie(me))
      .field("payload", JSON.stringify({ fullName: "Vũ Quốc Bảo" }))
      .attach("avatar", Buffer.from("<script>"), { filename: "x.html", contentType: "text/html" });

    // Assert
    expect(res.status).toBe(400);
    expect(uploadService.upload).not.toHaveBeenCalled();
    expect(me.save).not.toHaveBeenCalled();
  });

  test("PATCH_HoTenSaiKemAnh_Tra400ChuaTaiAnhLenCloudinary", async () => {
    // Act: Joi chạy trước khi tải ảnh nên form sai không để lại ảnh rác
    const res = await request(app).patch("/admin/profile/edit").set("Cookie", tokenCookie(me))
      .field("payload", JSON.stringify({ fullName: "" }))
      .attach("avatar", PNG, { filename: "a.png", contentType: "image/png" });

    // Assert
    expect(res.status).toBe(400);
    expect(uploadService.upload).not.toHaveBeenCalled();
  });

  test("GET_TrangHoSo_CoOAnhVaAnhDangCo", async () => {
    // Act
    const res = await request(app).get("/admin/profile/edit").set("Cookie", tokenCookie(me));

    // Assert
    expect(res.text).toContain(`id="pf-avatar" type="file" accept="image/*" data-default="${OLD}"`);
    expect(res.text).toContain("filepond.min.js");
  });
});

describe("PATCH /admin/profile/change-password", () => {
  test("PATCH_DungMatKhauHienTai_DoiDuocVaDangNhapBangMatKhauMoi", async () => {
    // Act
    const res = await request(app).patch("/admin/profile/change-password").set("Cookie", tokenCookie(me))
      .send({ currentPassword: PASSWORD, newPassword: "MatKhauMoi1", confirmPassword: "MatKhauMoi1" });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Đã đổi mật khẩu");
    expect(await me.checkPassword("MatKhauMoi1")).toBe(true);
    expect(await me.checkPassword(PASSWORD)).toBe(false);
  });

  test("PATCH_SaiMatKhauHienTai_Tra400KhongDoi", async () => {
    // Act
    const res = await request(app).patch("/admin/profile/change-password").set("Cookie", tokenCookie(me))
      .send({ currentPassword: "sai-roi", newPassword: "MatKhauMoi1", confirmPassword: "MatKhauMoi1" });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Mật khẩu hiện tại không đúng");
    expect(me.save).not.toHaveBeenCalled();
  });

  test("PATCH_HaiMatKhauMoiKhongKhop_Tra400", async () => {
    // Act
    const res = await request(app).patch("/admin/profile/change-password").set("Cookie", tokenCookie(me))
      .send({ currentPassword: PASSWORD, newPassword: "MatKhauMoi1", confirmPassword: "MatKhauMoi2" });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Hai mật khẩu chưa khớp!");
  });
});
