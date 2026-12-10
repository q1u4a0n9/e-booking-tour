// Test phân quyền (RBAC) qua HTTP bằng Supertest: cả trường hợp "được phép" và "bị từ chối".
// Model AccountAdmin giả: mỗi request trả về tài khoản của nhóm đang thử, không cần MongoDB.
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn() }));
// Các trang danh sách đọc CSDL: model giả trả danh sách rỗng (chỉ cần kiểm tra quyền).
jest.mock("../../models/category.model", () => {
  const { chain } = require("../helpers/model-mocks");
  return { find: jest.fn(() => chain([])), countDocuments: jest.fn(() => chain(0)), distinct: jest.fn(() => chain([])) };
});

jest.mock("../../models/tour.model", () => {
  const { chain } = require("../helpers/model-mocks");
  return { find: jest.fn(() => chain([])), countDocuments: jest.fn(() => chain(0)), distinct: jest.fn(() => chain([])), aggregate: jest.fn(() => chain([])) };
});

jest.mock("../../models/departure.model", () => {
  const { chain } = require("../helpers/model-mocks");
  return { find: jest.fn(() => chain([])), findOne: jest.fn(() => chain(null)), aggregate: jest.fn(() => chain([])) };
});

jest.mock("../../models/city.model", () => {
  const { chain } = require("../helpers/model-mocks");
  return { find: jest.fn(() => chain([])) };
});

const request = require("supertest");
const app = require("../../app");
const AccountAdmin = require("../../models/account-admin.model");
const adminRouter = require("../../routes/admin/index.route");
const { verifyToken } = require("../../middlewares/auth.middleware");
const { DEFAULT_ROLES } = require("../../config/permission");
const { MAIN_MENU, SUB_MENU } = require("../../helpers/admin-menu.helper");
const { TEST_SECRET, makeAccount, mockFindOne, tokenCookie } = require("../helpers/admin-fixtures");

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = TEST_SECRET;
});

// Đường dẫn gắn router con, ví dụ /^\/account\/?(?=\/|$)/i → "/account" (Express 4).
const mountPathOf = (layer) => layer.regexp.source
  .replace("^\\", "")
  .replace("\\/?(?=\\/|$)", "")
  .replace(/\\\//g, "/");

// Duyệt toàn bộ route của router quản trị (kể cả router con), ghi lại route nào
// đứng sau verifyToken và route nào có middleware khai báo quyền.
const collectRoutes = (router, prefix = "", authed = false) => {
  const routes = [];
  router.stack.forEach((layer) => {
    if (layer.handle === verifyToken) {
      authed = true;
    } else if (layer.route) {
      const handlers = layer.route.stack.map((l) => l.handle);
      Object.keys(layer.route.methods).forEach((method) => {
        routes.push({
          name: `${method.toUpperCase()} /admin${prefix}${layer.route.path}`,
          authed: authed || handlers.includes(verifyToken),
          declared: handlers.some((h) => Array.isArray(h.permissions))
        });
      });
    } else if (layer.handle && layer.handle.stack) {
      routes.push(...collectRoutes(layer.handle, prefix + mountPathOf(layer), authed));
    }
  });
  return routes;
};

describe("Mọi route /admin đều được bảo vệ", () => {
  // Route không cần đăng nhập: đăng nhập và quên mật khẩu (UC12). reset-password được giữ
  // bằng phiên tạm sau OTP (verifyResetToken), có test riêng trong forgot-password.api.test.js.
  const PUBLIC = [
    "GET /admin/account/login", "POST /admin/account/login",
    "GET /admin/account/forgot-password", "POST /admin/account/forgot-password",
    "POST /admin/account/otp-password", "POST /admin/account/reset-password"
  ];
  const routes = collectRoutes(adminRouter);

  test("collectRoutes_RouterQuanTri_TimThayRoute", () => {
    // Assert: chắc chắn hàm duyệt chạy đúng (không thì test dưới luôn xanh)
    expect(routes.length).toBeGreaterThan(10);
    expect(routes.map((r) => r.name)).toEqual(expect.arrayContaining(PUBLIC));
  });

  test("route_KhongPhaiDangNhap_PhaiQuaVerifyTokenVaKhaiBaoQuyen", () => {
    // Act
    const unprotected = routes
      .filter((r) => !PUBLIC.includes(r.name))
      .filter((r) => !r.authed || !r.declared)
      .map((r) => r.name);

    // Assert: thêm route mới mà quên requirePermission/allowAnyStaff thì test này đỏ
    expect(unprotected).toEqual([]);
  });
});

// Ma trận: 5 nhóm × mọi trang trên menu. Có ít nhất một mã của mục menu → 200, không → 403.
const pages = [...MAIN_MENU, ...SUB_MENU]
  .filter((item, i, all) => all.findIndex((x) => x.href.split("?")[0] === item.href.split("?")[0]) === i)
  .map((item) => ({ ...item, path: item.href.split("?")[0] }));
const matrix = [];
DEFAULT_ROLES.forEach((role) => {
  pages.forEach((page) => {
    const allowed = page.permissions.length === 0 || page.permissions.some((p) => role.permissions.includes(p));
    matrix.push([role.name, page.path, allowed ? 200 : 403]);
  });
});

describe("Ma trận phân quyền 5 nhóm × trang quản trị", () => {
  test.each(matrix)("GET_Nhom %s mo %s_Tra %i", async (roleName, path, expected) => {
    // Arrange
    const account = makeAccount(roleName);
    mockFindOne(AccountAdmin, account);

    // Act
    const res = await request(app).get(path).set("Cookie", tokenCookie(account));

    // Assert
    expect(res.status).toBe(expected);
  });
});

describe("Trang 403 và API bị từ chối", () => {
  test("GET_BanHangGoThangTrangCaiDat_Trang403CoTenNhomVaNutVeTrangCuaMinh", async () => {
    // Arrange
    const account = makeAccount("Bán hàng");
    mockFindOne(AccountAdmin, account);

    // Act
    const res = await request(app).get("/admin/setting/list").set("Cookie", tokenCookie(account));

    // Assert
    expect(res.status).toBe(403);
    expect(res.text).toContain("Bạn không có quyền");
    expect(res.text).toContain("<b>Bán hàng</b>");
    expect(res.text).toContain('href="/admin/departure/list"');
    expect(res.text).not.toContain('href="/admin/setting/list"'); // menu cũng không có mục này
  });

  test("GET_DoiQuyenNhomTrongDb_CoHieuLucNgayRequestSau", async () => {
    // Arrange: cùng một tài khoản, lần 1 nhóm chưa có tour-view, lần 2 quản trị vừa thêm quyền
    const before = makeAccount("Bán hàng");
    const after = makeAccount("Bán hàng", { permissions: [...before.role.permissions, "tour-view"] });
    const cookie = tokenCookie(before);

    // Act
    mockFindOne(AccountAdmin, before);
    const first = await request(app).get("/admin/tour/list").set("Cookie", cookie);
    mockFindOne(AccountAdmin, after);
    const second = await request(app).get("/admin/tour/list").set("Cookie", cookie);

    // Assert: quyền đọc từ DB mỗi request, không nằm cứng trong JWT
    expect(first.status).toBe(403);
    expect(second.status).toBe(200);
  });
});
