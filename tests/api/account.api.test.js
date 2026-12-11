// Test API quản lý tài khoản nhân viên (UC24) bằng Supertest, model giả.
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn(), find: jest.fn(), create: jest.fn() }));
jest.mock("../../models/role.model", () => ({ find: jest.fn(), findOne: jest.fn() }));

const request = require("supertest");
const app = require("../../app");
const AccountAdmin = require("../../models/account-admin.model");
const Role = require("../../models/role.model");
const uploadService = require("../../services/upload.service");
const { TEST_SECRET, makeAccount, tokenCookie } = require("../helpers/admin-fixtures");

let admin;
let sale;

// verifyToken gọi findOne(...).populate("role") → tài khoản đang đăng nhập (forAuth);
// service gọi findOne(...) rồi await luôn → forService (tài khoản cần sửa, hoặc null khi kiểm email trùng).
const findOneReturns = (forAuth, forService = null) => {
  AccountAdmin.findOne.mockImplementation(() => {
    const query = Promise.resolve(forService);
    query.populate = jest.fn().mockResolvedValue(forAuth);
    return query;
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = TEST_SECRET;
  admin = makeAccount("Quản trị");
  sale = makeAccount("Bán hàng");
  Role.find.mockReturnValue({ sort: jest.fn().mockResolvedValue([admin.role, sale.role]) });
});

describe("GET danh sách, form tài khoản", () => {
  test("GET_DanhSachBangQuanTri_CoBadgeBanVaKhongCoNutKhoaChinhMinh", async () => {
    // Arrange
    findOneReturns(admin);
    AccountAdmin.find.mockReturnValue({ populate: jest.fn().mockReturnValue({ sort: jest.fn().mockResolvedValue([admin, sale]) }) });

    // Act
    const res = await request(app).get("/admin/setting/account-admin/list?keyword=h&status=active").set("Cookie", tokenCookie(admin));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain("Nhân viên Quản trị");
    expect(res.text).toContain('<span class="badge badge-blue">Bạn</span>');
    expect(res.text).toContain(`data-lock="${sale._id}"`);
    expect(res.text).not.toContain(`data-lock="${admin._id}"`);
    expect(res.text).toContain('<option value="active" selected');
  });

  test("GET_DanhSachBangKeToan_Tra403", async () => {
    // Arrange
    const accountant = makeAccount("Kế toán");
    findOneReturns(accountant);

    // Act
    const res = await request(app).get("/admin/setting/account-admin/list").set("Cookie", tokenCookie(accountant));

    // Assert
    expect(res.status).toBe(403);
    expect(AccountAdmin.find).not.toHaveBeenCalled();
  });

  test("GET_FormSuaChinhMinh_KhoaONhomQuyenVaTrangThai", async () => {
    // Arrange
    findOneReturns(admin, admin);

    // Act
    const res = await request(app).get(`/admin/setting/account-admin/edit/${admin._id}`).set("Cookie", tokenCookie(admin));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain('<select class="form-control" id="a-role" name="role" disabled');
    expect(res.text).toContain("Không tự đổi nhóm quyền của chính mình.");
  });
});

describe("POST tạo tài khoản", () => {
  test("POST_TaoHopLe_LuuMatKhauDaBamVaTraThanhCong", async () => {
    // Arrange
    findOneReturns(admin, null);
    Role.findOne.mockResolvedValue(sale.role);
    AccountAdmin.create.mockImplementation(async (fields) => fields);

    // Act
    const res = await request(app).post("/admin/setting/account-admin/create").set("Cookie", tokenCookie(admin))
      .send({ fullName: "Đỗ Minh Khôi", email: "khoi@x.test", password: "abc123", role: String(sale.role._id) });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ code: "success", redirect: "/admin/setting/account-admin/list" });
    const saved = AccountAdmin.create.mock.calls[0][0];
    expect(saved.password).toMatch(/^\$2[aby]\$10\$/);
    expect(saved.createdBy).toBe(admin._id);
  });

  test("POST_MatKhauDuoi6KyTu_Tra400", async () => {
    // Arrange
    findOneReturns(admin);

    // Act
    const res = await request(app).post("/admin/setting/account-admin/create").set("Cookie", tokenCookie(admin))
      .send({ fullName: "Khôi", email: "khoi@x.test", password: "123", role: String(sale.role._id) });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Mật khẩu phải có ít nhất 6 ký tự!");
    expect(AccountAdmin.create).not.toHaveBeenCalled();
  });

  test("POST_BanHangGoiThangApi_Tra403", async () => {
    // Arrange
    findOneReturns(sale);

    // Act
    const res = await request(app).post("/admin/setting/account-admin/create").set("Cookie", tokenCookie(sale))
      .send({ fullName: "Kẻ lạ", email: "la@x.test", password: "abc123", role: String(admin.role._id) });

    // Assert
    expect(res.status).toBe(403);
    expect(AccountAdmin.create).not.toHaveBeenCalled();
  });
});

describe("PATCH sửa, khóa tài khoản", () => {
  test("PATCH_TuDoiNhomQuyenCuaMinhBangPostman_Tra400", async () => {
    // Arrange
    findOneReturns(admin, admin);

    // Act
    const res = await request(app).patch(`/admin/setting/account-admin/edit/${admin._id}`).set("Cookie", tokenCookie(admin))
      .send({ role: String(sale.role._id) });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Không tự đổi nhóm quyền của chính mình!");
  });

  test("PATCH_KhoaTaiKhoanBanHang_TraThongBaoDaKhoa", async () => {
    // Arrange
    sale.save = jest.fn().mockImplementation(function () {
      return Promise.resolve(this);
    });
    findOneReturns(admin, sale);

    // Act
    const res = await request(app).patch(`/admin/setting/account-admin/edit/${sale._id}`).set("Cookie", tokenCookie(admin))
      .send({ status: "inactive" });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.message).toBe(`Đã khóa tài khoản ${sale.email}.`);
    expect(sale.status).toBe("inactive");
  });
});

describe("Ảnh đại diện ở form tài khoản (UC24)", () => {
  const PNG = Buffer.from("89504e470d0a1a0a", "hex");

  test("GET_FormThem_CoOAnhDaiDien", async () => {
    // Arrange
    findOneReturns(admin);

    // Act
    const res = await request(app).get("/admin/setting/account-admin/create").set("Cookie", tokenCookie(admin));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain('id="a-avatar"');
    expect(res.text).toContain("filepond.min.js");
  });

  test("PATCH_KemAnhMoi_LuuDuongDanCloudinary", async () => {
    // Arrange
    const upload = jest.spyOn(uploadService, "upload").mockResolvedValue("https://res.cloudinary.com/demo/ha.png");
    sale.save = jest.fn().mockResolvedValue(sale);
    findOneReturns(admin, sale);

    // Act
    const res = await request(app).patch(`/admin/setting/account-admin/edit/${sale._id}`).set("Cookie", tokenCookie(admin))
      .field("payload", JSON.stringify({ fullName: "Lê Thu Hà", avatar: "" }))
      .attach("avatar", PNG, { filename: "ha.png", contentType: "image/png" });

    // Assert
    expect(res.status).toBe(200);
    expect(sale.avatar).toBe("https://res.cloudinary.com/demo/ha.png");
    upload.mockRestore();
  });

  test("POST_KeToanGuiKemAnh_Tra403KhongTaiAnh", async () => {
    // Arrange
    const upload = jest.spyOn(uploadService, "upload");
    const accountant = makeAccount("Kế toán");
    findOneReturns(accountant);

    // Act
    const res = await request(app).post("/admin/setting/account-admin/create").set("Cookie", tokenCookie(accountant))
      .attach("avatar", PNG, { filename: "a.png", contentType: "image/png" });

    // Assert
    expect(res.status).toBe(403);
    expect(upload).not.toHaveBeenCalled();
    upload.mockRestore();
  });
});
