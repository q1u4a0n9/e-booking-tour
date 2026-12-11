// Test API đăng nhập, đăng xuất, đường dẫn bảo mật (UC11) bằng Supertest gọi thẳng app.js.
// Model AccountAdmin được thay bằng bản giả nên không cần MongoDB.
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn() }));
// Trang danh mục (mục menu đầu của Điều hành) đọc CSDL: trả danh sách rỗng.
jest.mock("../../models/category.model", () => {
  const { chain } = require("../helpers/model-mocks");
  return { find: jest.fn(() => chain([])), distinct: jest.fn(() => chain([])) };
});

jest.mock("../../models/tour.model", () => {
  const { chain } = require("../helpers/model-mocks");
  return { find: jest.fn(() => chain([])), countDocuments: jest.fn(() => chain(0)), distinct: jest.fn(() => chain([])), aggregate: jest.fn(() => chain([])) };
});

const request = require("supertest");
const app = require("../../app");
const AccountAdmin = require("../../models/account-admin.model");
const { TEST_SECRET, PASSWORD, makeAccount, mockFindOne, tokenCookie } = require("../helpers/admin-fixtures");

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = TEST_SECRET;
});

const cookieOf = (res) => (res.headers["set-cookie"] || []).find((c) => c.startsWith("token=")) || "";

describe("Đường dẫn bảo mật /admin", () => {
  test("GET_AdminChuaDangNhap_ChuyenVeTrangDangNhap", async () => {
    // Act
    const res = await request(app).get("/admin");

    // Assert
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/admin/account/login");
  });

  test("GET_TrangQuanTriChuaDangNhap_ChuyenVeDangNhapKemNext", async () => {
    // Act
    const res = await request(app).get("/admin/tour/list");

    // Assert
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/admin/account/login?next=%2Fadmin%2Ftour%2Flist");
  });

  test("POST_DangXuatChuaDangNhap_Tra401Json", async () => {
    // Act
    const res = await request(app).post("/admin/account/logout");

    // Assert
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("error");
  });
});

describe("GET /admin/account/login", () => {
  test("GET_TrangDangNhap_CoFormKhongCoDangKy", async () => {
    // Act
    const res = await request(app).get("/admin/account/login?next=/admin/tour/list");

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain('id="login-form"');
    expect(res.text).toContain('value="/admin/tour/list"');
    expect(res.text).not.toContain("Tạo tài khoản"); // R03
    expect(res.text).toContain('href="/admin/account/forgot-password"'); // UC12
  });

  test("GET_TrangDangNhap_NapJustValidateTruocJsCuaTrangVaFormDungPost", async () => {
    // Act
    const res = await request(app).get("/admin/account/login");

    // Assert: JustValidate (bản cố định, có integrity) nạp trước layout.js và login.js thì login.js mới dùng được.
    const library = res.text.indexOf("just-validate@4.3.0/dist/just-validate.production.min.js");
    expect(library).toBeGreaterThan(-1);
    expect(res.text).toMatch(/just-validate\.production\.min\.js" integrity="sha256-[^"]+" crossorigin="anonymous"/);
    expect(library).toBeLessThan(res.text.indexOf("/assets/js/admin/layout.js"));
    expect(res.text.indexOf("/assets/js/admin/layout.js")).toBeLessThan(res.text.indexOf("/assets/js/admin/login.js"));
    // JS không chạy được thì trình duyệt gửi POST, mật khẩu không nằm trên đường dẫn.
    expect(res.text).toMatch(/id="login-form"[^>]*method="post"/);
    expect(res.text).not.toContain('id="login-error"'); // lỗi hiện dưới ô hoặc thông báo nổi, không còn hộp lỗi
  });

  test("GET_TrangDangNhapKhiDaDangNhap_VaoThangTrangCuaMinh", async () => {
    // Arrange
    const account = makeAccount("Bán hàng");
    mockFindOne(AccountAdmin, account);

    // Act
    const res = await request(app).get("/admin/account/login").set("Cookie", tokenCookie(account));

    // Assert
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/admin/departure/list");
  });
});

describe("POST /admin/account/login", () => {
  test("POST_DangNhapDung_DatCookieHttpOnlyVaVaoMucMenuDauTien", async () => {
    // Arrange
    const account = makeAccount("Điều hành");
    mockFindOne(AccountAdmin, account);

    // Act
    const res = await request(app).post("/admin/account/login").send({ email: account.email, password: PASSWORD });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ code: "success", message: "Đăng nhập thành công!", redirect: "/admin/category/list" });
    const cookie = cookieOf(res);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/admin/);
    expect(cookie).toMatch(/Max-Age=86400/); // 1 ngày
  });

  test("POST_DangNhapCoGhiNho_Cookie30Ngay", async () => {
    // Arrange
    const account = makeAccount("Kế toán");
    mockFindOne(AccountAdmin, account);

    // Act
    const res = await request(app).post("/admin/account/login")
      .send({ email: account.email, password: PASSWORD, rememberPassword: true });

    // Assert
    expect(cookieOf(res)).toMatch(/Max-Age=2592000/);
  });

  test("POST_DangNhapCoNext_QuayLaiTrangDangMoDo", async () => {
    // Arrange
    const account = makeAccount("Điều hành");
    mockFindOne(AccountAdmin, account);

    // Act
    const res = await request(app).post("/admin/account/login")
      .send({ email: account.email, password: PASSWORD, next: "/admin/tour/list" });

    // Assert
    expect(res.body.redirect).toBe("/admin/tour/list");
  });

  test("POST_SaiMatKhau_Tra401KhongDatCookie", async () => {
    // Arrange
    mockFindOne(AccountAdmin, makeAccount("Điều hành"));

    // Act
    const res = await request(app).post("/admin/account/login").send({ email: "dieuhanh@travelxhunter.test", password: "sai" });

    // Assert
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ code: "error", message: "Email hoặc mật khẩu không đúng" });
    expect(cookieOf(res)).toBe("");
  });

  test("POST_TaiKhoanBiKhoa_Tra403KhongHoatDong", async () => {
    // Arrange
    mockFindOne(AccountAdmin, makeAccount("Bán hàng", { status: "inactive" }));

    // Act
    const res = await request(app).post("/admin/account/login").send({ email: "banhang@travelxhunter.test", password: PASSWORD });

    // Assert
    expect(res.status).toBe(403);
    expect(res.body.message).toBe("Tài khoản không hoạt động");
  });

  test("POST_EmailSaiDinhDang_Tra400TruocKhiHoiDb", async () => {
    // Act
    const res = await request(app).post("/admin/account/login").send({ email: "abc", password: "x" });

    // Assert
    expect(res.status).toBe(400);
    expect(AccountAdmin.findOne).not.toHaveBeenCalled();
  });
});

describe("Sau khi đăng nhập", () => {
  test("GET_AdminCoCookie_ChuyenToiMucMenuDauTienCuaNhom", async () => {
    // Arrange
    const account = makeAccount("Giám đốc");
    mockFindOne(AccountAdmin, account);

    // Act
    const res = await request(app).get("/admin").set("Cookie", tokenCookie(account));

    // Assert
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/admin/dashboard");
  });

  test("GET_TrangQuanTri_HeaderCoTenTaiKhoanVaMenuTheoQuyen", async () => {
    // Arrange
    const account = makeAccount("Điều hành");
    mockFindOne(AccountAdmin, account);

    // Act
    const res = await request(app).get("/admin/category/list").set("Cookie", tokenCookie(account));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain("Nhân viên Điều hành");
    expect(res.text).toContain('<div class="inner-role">Điều hành</div>');
    expect(res.text).toContain('href="/admin/tour/list"');
    expect(res.text).not.toContain('href="/admin/order/list"');
    // Layout quản trị nạp JustValidate trước layout.js để mọi form dùng được.
    const library = res.text.indexOf("just-validate@4.3.0/dist/just-validate.production.min.js");
    expect(library).toBeGreaterThan(-1);
    expect(library).toBeLessThan(res.text.indexOf("/assets/js/admin/layout.js"));
  });

  test("POST_DangXuat_XoaCookie", async () => {
    // Arrange
    const account = makeAccount("Điều hành");
    mockFindOne(AccountAdmin, account);

    // Act
    const res = await request(app).post("/admin/account/logout").set("Cookie", tokenCookie(account));

    // Assert: cookie đặt lại rỗng, hết hạn từ năm 1970 → trình duyệt xóa
    expect(res.status).toBe(200);
    expect(cookieOf(res)).toMatch(/^token=;.*Expires=Thu, 01 Jan 1970/);
  });
});
