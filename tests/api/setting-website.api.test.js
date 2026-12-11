// Test API Thông tin website (UC26): xem cần setting-view, sửa cần setting-edit; logo qua UploadService.
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn() }));
jest.mock("../../models/setting-website-info.model", () => ({
  findOne: jest.fn(), findOneAndUpdate: jest.fn(), load: jest.fn(), current: jest.fn(), clearCache: jest.fn()
}));
jest.mock("../../services/upload.service", () => ({ resolveImage: jest.fn() }));

const request = require("supertest");
const app = require("../../app");
const AccountAdmin = require("../../models/account-admin.model");
const SettingWebsiteInfo = require("../../models/setting-website-info.model");
const uploadService = require("../../services/upload.service");
const { TEST_SECRET, makeAccount, mockFindOne, tokenCookie } = require("../helpers/admin-fixtures");

const PNG = Buffer.from("89504e470d0a1a0a", "hex");
const SAVED = { websiteName: "TravelxHunter", phone: "1900 1234", bankName: "Vietcombank", bankAccount: "0123456789", bankOwner: "CONG TY TRAVELXHUNTER", logo: "https://res.cloudinary.com/demo/logo.png" };
const body = { websiteName: "TravelxHunter", phone: "1900 1234", email: "hotro@travelxhunter.test", bankName: "BIDV", bankAccount: "1234567890", bankOwner: "cong ty abc" };

const as = (roleName, permissions) => {
  const account = makeAccount(roleName, permissions ? { permissions } : {});
  mockFindOne(AccountAdmin, account);
  return tokenCookie(account);
};

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = TEST_SECRET;
  SettingWebsiteInfo.load.mockResolvedValue(SAVED);
  SettingWebsiteInfo.current.mockResolvedValue(SAVED);
  SettingWebsiteInfo.findOne.mockResolvedValue(SAVED);
  SettingWebsiteInfo.findOneAndUpdate.mockResolvedValue({});
  uploadService.resolveImage.mockImplementation(async (file, kept, current) => (file ? "https://res.cloudinary.com/demo/moi.png" : current));
});

describe("GET /admin/setting/website-info", () => {
  test("GET_QuanTri_FormSuaCoThongTinChuyenKhoanVaNutLuu", async () => {
    // Act
    const res = await request(app).get("/admin/setting/website-info").set("Cookie", as("Quản trị"));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain('value="TravelxHunter"');
    expect(res.text).toContain('<option value="Vietcombank" selected>Vietcombank</option>');
    expect(res.text).toContain('value="CONG TY TRAVELXHUNTER"');
    expect(res.text).toContain("Lưu thông tin");
    expect(res.text).toContain("/assets/js/admin/setting-website.js");
    expect(res.text).not.toContain("Đang xây dựng");
  });

  test("GET_ChiCoSettingView_FormChiXemKhongCoNutLuu", async () => {
    // Act
    const res = await request(app).get("/admin/setting/website-info").set("Cookie", as("Xem cài đặt", ["setting-view"]));

    // Assert: UC26 luồng 1a
    expect(res.status).toBe(200);
    expect(res.text).toContain("Bạn chỉ có quyền xem");
    expect(res.text).toMatch(/<fieldset disabled/);
    expect(res.text).not.toContain("Lưu thông tin");
  });

  test.each([["Giám đốc"], ["Điều hành"], ["Kế toán"]])("GET_Nhom %s_Tra403", async (roleName) => {
    // Act
    const res = await request(app).get("/admin/setting/website-info").set("Cookie", as(roleName));

    // Assert
    expect(res.status).toBe(403);
  });
});

describe("PATCH /admin/setting/website-info", () => {
  test("PATCH_QuanTriKemLogo_LuuMotBanGhiGhiNguoiSua", async () => {
    // Act
    const res = await request(app).patch("/admin/setting/website-info").set("Cookie", as("Quản trị"))
      .field("payload", JSON.stringify({ ...body, logo: SAVED.logo, favicon: "" }))
      .attach("logo", PNG, { filename: "logo.png", contentType: "image/png" });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Đã lưu thông tin website.");
    const [filter, update, options] = SettingWebsiteInfo.findOneAndUpdate.mock.calls[0];
    expect(filter).toEqual({});
    expect(update.$set).toMatchObject({
      websiteName: "TravelxHunter", bankName: "BIDV", bankOwner: "CONG TY ABC",
      logo: "https://res.cloudinary.com/demo/moi.png", favicon: ""
    });
    expect(update.$set.updatedBy).toBeDefined();
    expect(options).toMatchObject({ upsert: true });
    expect(SettingWebsiteInfo.clearCache).toHaveBeenCalled(); // trang và email dùng thông tin mới ngay
  });

  test("PATCH_ChiCoSettingView_Tra403", async () => {
    // Act
    const res = await request(app).patch("/admin/setting/website-info").set("Cookie", as("Xem cài đặt", ["setting-view"]))
      .send(body);

    // Assert
    expect(res.status).toBe(403);
    expect(SettingWebsiteInfo.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test("PATCH_TenWebsiteTrong_Tra400", async () => {
    // Act
    const res = await request(app).patch("/admin/setting/website-info").set("Cookie", as("Quản trị")).send({ ...body, websiteName: "" });

    // Assert: UC26 luồng 3a
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Vui lòng nhập tên website!");
  });
});
