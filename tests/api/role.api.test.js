// Test API trang Cài đặt chung và Nhóm quyền (UC25) bằng Supertest, model giả.
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn(), aggregate: jest.fn() }));
jest.mock("../../models/role.model", () => ({ find: jest.fn(), findOne: jest.fn(), create: jest.fn() }));

const request = require("supertest");
const app = require("../../app");
const AccountAdmin = require("../../models/account-admin.model");
const Role = require("../../models/role.model");
const { PERMISSION_CODES } = require("../../config/permission");
const { TEST_SECRET, makeAccount, mockFindOne, tokenCookie } = require("../helpers/admin-fixtures");

let admin;

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = TEST_SECRET;
  admin = makeAccount("Quản trị");
  mockFindOne(AccountAdmin, admin);
});

const as = (account) => {
  mockFindOne(AccountAdmin, account);
  return tokenCookie(account);
};

describe("GET /admin/setting/list", () => {
  test("GET_QuanTri_ThayBaTheCaiDat", async () => {
    // Act
    const res = await request(app).get("/admin/setting/list").set("Cookie", as(admin));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain('href="/admin/setting/website-info"');
    expect(res.text).toContain('href="/admin/setting/account-admin/list"');
    expect(res.text).toContain('href="/admin/setting/role/list"');
  });

  test("GET_NhomChiCoRoleManage_ChiThayTheNhomQuyen", async () => {
    // Arrange
    const account = makeAccount("Phân quyền", { permissions: ["role-manage"] });

    // Act
    const res = await request(app).get("/admin/setting/list").set("Cookie", as(account));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain('href="/admin/setting/role/list"');
    expect(res.text).not.toContain('href="/admin/setting/account-admin/list"');
  });
});

describe("Danh sách và form nhóm quyền", () => {
  test("GET_DanhSach_HienTenNhomSoTaiKhoanVaNhomCuaBan", async () => {
    // Arrange
    Role.find.mockReturnValue({ sort: jest.fn().mockResolvedValue([admin.role, makeAccount("Kế toán").role]) });
    AccountAdmin.aggregate.mockResolvedValue([{ _id: admin.role._id, count: 1 }]);

    // Act
    const res = await request(app).get("/admin/setting/role/list").set("Cookie", as(admin));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain("<b>Quản trị</b>");
    expect(res.text).toContain("Nhóm của bạn");
    expect(res.text).toContain("<b>Kế toán</b>");
    expect(res.text).toContain("payment-record");
  });

  test("GET_DanhSachBangTaiKhoanBanHang_Tra403", async () => {
    // Act
    const res = await request(app).get("/admin/setting/role/list").set("Cookie", as(makeAccount("Bán hàng")));

    // Assert
    expect(res.status).toBe(403);
    expect(Role.find).not.toHaveBeenCalled();
  });

  test("GET_FormTaoMoi_Du24OTichQuyen", async () => {
    // Act
    const res = await request(app).get("/admin/setting/role/create").set("Cookie", as(admin));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text.match(/name="permissions"/g)).toHaveLength(PERMISSION_CODES.length);
    expect(res.text).toContain('data-method="POST"');
  });

  test("GET_FormSuaNhomKeToan_TichSanQuyenCuaNhom", async () => {
    // Arrange
    const role = makeAccount("Kế toán").role;
    Role.findOne.mockResolvedValue(role);

    // Act
    const res = await request(app).get(`/admin/setting/role/edit/${role._id}`).set("Cookie", as(admin));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain('value="payment-record" data-in="Thanh toán" checked');
    expect(res.text).not.toContain('value="tour-edit" data-in="Tour" checked');
    expect(res.text).toContain('data-method="PATCH"');
  });
});

describe("POST, PATCH nhóm quyền", () => {
  test("POST_TaoNhomHopLe_LuuVaTraThanhCong", async () => {
    // Arrange
    Role.findOne.mockResolvedValue(null);
    Role.create.mockImplementation(async (fields) => fields);

    // Act
    const res = await request(app).post("/admin/setting/role/create").set("Cookie", as(admin))
      .send({ name: "Hướng dẫn viên", permissions: ["departure-view"], createdBy: "gia-mao" });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ code: "success", redirect: "/admin/setting/role/list" });
    expect(Role.create.mock.calls[0][0]).toMatchObject({ name: "Hướng dẫn viên", createdBy: admin._id });
  });

  test("POST_MaQuyenTuBia_Tra400KhongLuu", async () => {
    // Act
    const res = await request(app).post("/admin/setting/role/create").set("Cookie", as(admin))
      .send({ name: "Thử", permissions: ["super-admin"] });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Có mã quyền không hợp lệ!");
    expect(Role.create).not.toHaveBeenCalled();
  });

  test("POST_GiamDocGoiThangApi_Tra403Json", async () => {
    // Act: gọi bằng Postman, bỏ qua giao diện (UC25 luồng *a)
    const res = await request(app).post("/admin/setting/role/create").set("Cookie", as(makeAccount("Giám đốc")))
      .send({ name: "Toàn quyền", permissions: PERMISSION_CODES });

    // Assert
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("error");
    expect(Role.create).not.toHaveBeenCalled();
  });

  test("PATCH_BoRoleManageKhoiNhomCuaMinh_Tra400", async () => {
    // Arrange
    Role.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(admin.role);

    // Act
    const res = await request(app).patch(`/admin/setting/role/edit/${admin.role._id}`).set("Cookie", as(admin))
      .send({ name: "Quản trị", permissions: ["dashboard-view"] });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toContain("role-manage");
  });
});
