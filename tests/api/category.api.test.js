// Test API danh mục (UC14) bằng Supertest: quyền, Joi, multer đứng sau requirePermission.
// Model giả, UploadService giả (không gọi Cloudinary).
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn() }));
jest.mock("../../models/category.model", () => ({
  find: jest.fn(), findOne: jest.fn(), create: jest.fn(), countDocuments: jest.fn()
}));
jest.mock("../../services/upload.service", () => ({ resolveImage: jest.fn() }));

const request = require("supertest");
const app = require("../../app");
const AccountAdmin = require("../../models/account-admin.model");
const Category = require("../../models/category.model");
const uploadService = require("../../services/upload.service");
const { TEST_SECRET, makeAccount, mockFindOne, tokenCookie } = require("../helpers/admin-fixtures");
const { chain, doc } = require("../helpers/model-mocks");

const PNG = Buffer.from("89504e470d0a1a0a", "hex");
const ID = { trong: "64b7f0a1c2d3e4f5a6b7c801", bac: "64b7f0a1c2d3e4f5a6b7c802" };
const TREE = [
  { _id: ID.trong, name: "Tour trong nước", slug: "tour-trong-nuoc", parentId: null, position: 1, status: "active", updatedBy: { fullName: "Nguyễn Hoàng Nam" }, updatedAt: new Date("2026-12-10T03:00:00Z") },
  { _id: ID.bac, name: "Miền Bắc", slug: "mien-bac", parentId: ID.trong, position: 1, status: "inactive" }
];

const as = (roleName) => {
  const account = makeAccount(roleName);
  mockFindOne(AccountAdmin, account);
  return tokenCookie(account);
};

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = TEST_SECRET;
  Category.find.mockImplementation(() => chain(TREE));
  Category.create.mockImplementation(async (fields) => ({ _id: "moi", ...fields }));
  uploadService.resolveImage.mockResolvedValue("");
});

describe("GET /admin/category/list", () => {
  test("GET_DieuHanh_ThayCayDanhMucVaNutThemSuaXoa", async () => {
    // Act
    const res = await request(app).get("/admin/category/list").set("Cookie", as("Điều hành"));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain("<b>Tour trong nước</b>");
    expect(res.text).toContain("└</span> Miền Bắc");
    expect(res.text).toContain("Nguyễn Hoàng Nam");
    expect(res.text).toContain("10/12/2026 10:00"); // giờ Việt Nam
    expect(res.text).toContain('href="/admin/category/create"');
    expect(res.text).toContain(`data-delete="${ID.bac}"`);
  });

  test("GET_NhomChiCoQuyenXem_KhongCoNutThemSuaXoa", async () => {
    // Arrange
    const account = makeAccount("Chỉ xem", { permissions: ["category-view"] });
    mockFindOne(AccountAdmin, account);

    // Act
    const res = await request(app).get("/admin/category/list").set("Cookie", tokenCookie(account));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).not.toContain('href="/admin/category/create"');
    expect(res.text).not.toContain("data-delete=");
  });

  test.each([["Bán hàng"], ["Kế toán"], ["Giám đốc"], ["Quản trị"]])("GET_Nhom %s_Tra403", async (roleName) => {
    // Act
    const res = await request(app).get("/admin/category/list").set("Cookie", as(roleName));

    // Assert
    expect(res.status).toBe(403);
    expect(Category.find).not.toHaveBeenCalled();
  });
});

describe("POST /admin/category/create", () => {
  test("POST_DieuHanhKemAnh_TaoDanhMucTraJson", async () => {
    // Arrange: không trùng đường dẫn, danh mục cha có thật
    Category.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(TREE[0]);

    // Act
    const res = await request(app).post("/admin/category/create").set("Cookie", as("Điều hành"))
      .field("payload", JSON.stringify({ name: "Miền Trung", parentId: ID.trong, position: "2", status: "active", description: "" }))
      .attach("avatar", PNG, { filename: "a.png", contentType: "image/png" });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ code: "success", message: "Đã thêm danh mục Miền Trung.", redirect: "/admin/category/list" });
    expect(Category.create).toHaveBeenCalledWith(expect.objectContaining({ slug: "mien-trung", parentId: ID.trong, position: 2 }));
    expect(uploadService.resolveImage.mock.calls[0][0]).toMatchObject({ originalname: "a.png" });
  });

  test("POST_BanHangGuiKemAnh_Tra403TruocKhiDocFile", async () => {
    // Act
    const res = await request(app).post("/admin/category/create").set("Cookie", as("Bán hàng"))
      .field("payload", JSON.stringify({ name: "Miền Trung" }))
      .attach("avatar", PNG, { filename: "a.png", contentType: "image/png" });

    // Assert: requirePermission đứng trước multer
    expect(res.status).toBe(403);
    expect(res.body.message).toBe("Bạn không có quyền thực hiện thao tác này!");
    expect(uploadService.resolveImage).not.toHaveBeenCalled();
    expect(Category.create).not.toHaveBeenCalled();
  });

  test("POST_TenTrong_Tra400NhapTenDanhMuc", async () => {
    // Act
    const res = await request(app).post("/admin/category/create").set("Cookie", as("Điều hành")).send({ name: "" });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Vui lòng nhập tên danh mục!");
  });

  test("POST_TrungDuongDan_Tra409", async () => {
    // Arrange
    Category.findOne.mockResolvedValue(TREE[1]);

    // Act
    const res = await request(app).post("/admin/category/create").set("Cookie", as("Điều hành")).send({ name: "Miền Bắc" });

    // Assert
    expect(res.status).toBe(409);
    expect(res.body.message).toBe("Tên này trùng đường dẫn với danh mục khác!");
  });
});

describe("GET, PATCH /admin/category/edit/:id", () => {
  test("GET_FormSua_KhongCoChinhNoTrongDanhMucCha", async () => {
    // Arrange
    Category.findOne.mockResolvedValue(doc(TREE[0]));

    // Act
    const res = await request(app).get(`/admin/category/edit/${ID.trong}`).set("Cookie", as("Điều hành"));

    // Assert: danh mục đang sửa và con của nó (Miền Bắc) không được chọn làm cha
    expect(res.status).toBe(200);
    expect(res.text).toContain('value="Tour trong nước"');
    expect(res.text).not.toContain(`<option value="${ID.trong}"`);
    expect(res.text).not.toContain(`<option value="${ID.bac}"`);
  });

  test("GET_FormTao_CoDuDanhMucChaVaTinyMce", async () => {
    // Act
    const res = await request(app).get("/admin/category/create").set("Cookie", as("Điều hành"));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain(`<option value="${ID.bac}">— Miền Bắc</option>`);
    expect(res.text).toContain("tinymce.min.js");
    expect(res.text).toContain("/assets/js/admin/category-form.js");
  });

  test("PATCH_ChonChaLaChinhNo_Tra400", async () => {
    // Arrange
    Category.findOne.mockResolvedValue(null);

    // Act
    const res = await request(app).patch(`/admin/category/edit/${ID.bac}`).set("Cookie", as("Điều hành"))
      .send({ name: "Miền Bắc", parentId: ID.bac });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Danh mục cha không được là chính nó!");
  });
});

describe("PATCH /admin/category/delete/:id", () => {
  test("PATCH_DieuHanh_XoaMem", async () => {
    // Arrange
    const category = doc(TREE[1]);
    Category.findOne.mockResolvedValue(category);
    Category.countDocuments.mockResolvedValue(0);

    // Act
    const res = await request(app).patch(`/admin/category/delete/${ID.bac}`).set("Cookie", as("Điều hành"));

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Đã xóa danh mục Miền Bắc.");
    expect(category.softDelete).toHaveBeenCalled();
  });

  test("PATCH_NhomKhongCoCategoryDelete_Tra403", async () => {
    // Arrange
    const account = makeAccount("Sửa danh mục", { permissions: ["category-view", "category-edit"] });
    mockFindOne(AccountAdmin, account);

    // Act
    const res = await request(app).patch(`/admin/category/delete/${ID.bac}`).set("Cookie", tokenCookie(account));

    // Assert
    expect(res.status).toBe(403);
    expect(Category.findOne).not.toHaveBeenCalled();
  });
});
