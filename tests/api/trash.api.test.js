// Test API thùng rác danh mục và lịch khởi hành: quyền và nội dung trang. Service giả.
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn() }));
jest.mock("../../services/catalog.service", () => ({ listCategoryTrash: jest.fn(), restoreCategory: jest.fn(), destroyCategory: jest.fn() }));
jest.mock("../../services/departure.service", () => ({ listTrash: jest.fn(), restore: jest.fn(), destroy: jest.fn() }));

const request = require("supertest");
const app = require("../../app");
const AccountAdmin = require("../../models/account-admin.model");
const catalogService = require("../../services/catalog.service");
const departureService = require("../../services/departure.service");
const { paginate } = require("../../helpers/pagination.helper");
const { TEST_SECRET, makeAccount, mockFindOne, tokenCookie } = require("../helpers/admin-fixtures");

const ID = "64b7f0a1c2d3e4f5a6b7c801";
const by = { deletedBy: { fullName: "Nguyễn Hoàng Nam" }, deletedAt: new Date("2026-12-11T03:00:00Z") };
const as = (roleName, permissions) => {
  const account = makeAccount(roleName, permissions ? { permissions } : {});
  mockFindOne(AccountAdmin, account);
  return tokenCookie(account);
};
const category = { path: "/admin/category/trash", undo: `/admin/category/undo/${ID}`, destroy: `/admin/category/delete-destroy/${ID}`, code: "category-delete" };
const departure = { path: "/admin/departure/trash", undo: `/admin/departure/${ID}/undo`, destroy: `/admin/departure/${ID}/delete-destroy`, code: "departure-edit" };

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = TEST_SECRET;
  catalogService.listCategoryTrash.mockResolvedValue({
    rows: [{ category: { _id: ID, name: "Sa Pa", parentId: { name: "Miền Bắc" }, ...by }, tourCount: 2 }], pagination: paginate(1)
  });
  catalogService.restoreCategory.mockResolvedValue({ name: "Sa Pa" });
  catalogService.destroyCategory.mockResolvedValue({ name: "Sa Pa" });
  departureService.listTrash.mockResolvedValue({
    departures: [{ _id: ID, code: "HG001-201226", seats: 20, tourId: { name: "Hà Giang", deleted: true }, departureDate: new Date("2026-12-19T17:00:00Z"), returnDate: new Date("2026-12-21T17:00:00Z"), ...by }],
    pagination: paginate(1)
  });
  departureService.restore.mockResolvedValue({ code: "HG001-201226" });
  departureService.destroy.mockResolvedValue({ code: "HG001-201226" });
});

describe("Trang thùng rác", () => {
  test.each([
    ["DanhMuc", category, ["<b>Sa Pa</b>", "Miền Bắc"]],
    ["LichKhoiHanh", departure, ["HG001-201226", "20/12/2026 – 22/12/2026", "Tour đang trong thùng rác"]]
  ])("GET_%s_DieuHanhThayNguoiXoaVaHaiNut", async (name, page, texts) => {
    // Act
    const res = await request(app).get(page.path).set("Cookie", as("Điều hành"));

    // Assert
    expect(res.status).toBe(200);
    [...texts, "Nguyễn Hoàng Nam", "11/12/2026 10:00", `data-patch="${page.undo}"`, `data-patch="${page.destroy}"`]
      .forEach((text) => expect(res.text).toContain(text));
  });

  test.each([["Bán hàng"], ["Giám đốc"]])("GET_Nhom %s_HaiTrangDeuTra403", async (roleName) => {
    // Act + Assert: Bán hàng xem được lịch nhưng không vào được thùng rác
    expect((await request(app).get(category.path).set("Cookie", as(roleName))).status).toBe(403);
    expect((await request(app).get(departure.path).set("Cookie", as(roleName))).status).toBe(403);
  });
});

describe("Khôi phục, xóa vĩnh viễn", () => {
  test("PATCH_DieuHanh_BonThaoTacThanhCong", async () => {
    // Act
    const messages = [];
    for (const url of [category.undo, category.destroy, departure.undo, departure.destroy]) {
      const res = await request(app).patch(url).set("Cookie", as("Điều hành"));
      expect(res.status).toBe(200);
      messages.push(res.body.message);
    }

    // Assert
    expect(messages).toEqual([
      "Đã khôi phục danh mục Sa Pa.", "Đã xóa vĩnh viễn danh mục Sa Pa.",
      "Đã khôi phục lịch HG001-201226.", "Đã xóa vĩnh viễn lịch HG001-201226."
    ]);
  });

  test.each([["DanhMuc", category, ["category-view", "category-edit"]], ["Lich", departure, ["departure-view"]]])(
    "PATCH_%s_ThieuMaQuyenXoa_Tra403", async (name, page, permissions) => {
      // Act + Assert
      for (const url of [page.undo, page.destroy]) {
        expect((await request(app).patch(url).set("Cookie", as("Thiếu quyền", permissions))).status).toBe(403);
      }
      expect(catalogService.destroyCategory).not.toHaveBeenCalled();
      expect(departureService.destroy).not.toHaveBeenCalled();
    }
  );
});
