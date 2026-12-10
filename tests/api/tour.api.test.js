// Test API tour (UC15) bằng Supertest: quyền, multer sau requirePermission, Joi, thùng rác.
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn(), find: jest.fn() }));
jest.mock("../../models/tour.model", () => ({
  find: jest.fn(), findOne: jest.fn(), create: jest.fn(), countDocuments: jest.fn(),
  updateMany: jest.fn(), distinct: jest.fn(), aggregate: jest.fn(), deleteOne: jest.fn()
}));
jest.mock("../../models/category.model", () => ({ find: jest.fn(), findOne: jest.fn() }));
jest.mock("../../models/city.model", () => ({ find: jest.fn(), countDocuments: jest.fn() }));
jest.mock("../../services/upload.service", () => ({ resolveImage: jest.fn(), resolveImages: jest.fn(), upload: jest.fn() }));
jest.mock("../../models/departure.model", () => ({ aggregate: jest.fn(), deleteMany: jest.fn() }));

const request = require("supertest");
const app = require("../../app");
const AccountAdmin = require("../../models/account-admin.model");
const Tour = require("../../models/tour.model");
const Category = require("../../models/category.model");
const City = require("../../models/city.model");
const uploadService = require("../../services/upload.service");
const Departure = require("../../models/departure.model");
const { TEST_SECRET, makeAccount, mockFindOne, tokenCookie } = require("../helpers/admin-fixtures");
const { chain, doc } = require("../helpers/model-mocks");

const PNG = Buffer.from("89504e470d0a1a0a", "hex");
const CAT = "64b7f0a1c2d3e4f5a6b7c801";
const CITY = "64b7f0a1c2d3e4f5a6b7c901";
const TOUR_ID = "64b7f0a1c2d3e4f5a6b7ca01";
const TOUR = {
  _id: TOUR_ID, code: "HG001", name: "Hà Giang 3N2Đ", time: "3 ngày 2 đêm", status: "active",
  categoryId: { _id: CAT, name: "Miền Bắc" }, locations: [CITY], avatar: "", images: [],
  schedules: [{ day: 1, title: "Ngày 1", description: "<p>Đi</p>" }], domestic: true,
  updatedBy: { fullName: "Nguyễn Hoàng Nam" }, updatedAt: new Date("2026-12-10T03:00:00Z")
};
const body = { code: "SP002", name: "Sa Pa 2N1Đ", categoryId: CAT, locations: [CITY], schedules: [{ title: "Ngày 1" }] };

const as = (roleName, permissions) => {
  const account = makeAccount(roleName, permissions ? { permissions } : {});
  mockFindOne(AccountAdmin, account);
  return tokenCookie(account);
};

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = TEST_SECRET;
  Tour.countDocuments.mockResolvedValue(1);
  Tour.find.mockImplementation(() => chain([TOUR]));
  Tour.distinct.mockResolvedValue([]);
  Tour.findOne.mockResolvedValue(null);
  Tour.create.mockImplementation(async (fields) => ({ _id: "moi", ...fields }));
  Category.find.mockImplementation(() => chain([{ _id: CAT, name: "Miền Bắc", parentId: null }]));
  Category.findOne.mockResolvedValue({ _id: CAT });
  City.find.mockImplementation(() => chain([{ _id: CITY, name: "Hà Nội" }]));
  City.countDocuments.mockResolvedValue(1);
  uploadService.resolveImage.mockResolvedValue("");
  uploadService.resolveImages.mockResolvedValue([]);
  Departure.aggregate.mockResolvedValue([{ _id: TOUR_ID, total: 3, open: 2, next: new Date("2026-12-19T17:00:00Z") }]);
});

describe("GET /admin/tour/list", () => {
  test("GET_DieuHanh_ThayTourVaNutThungRacThemSuaXoa", async () => {
    // Act
    const res = await request(app).get("/admin/tour/list").set("Cookie", as("Điều hành"));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain("<b>Hà Giang 3N2Đ</b>");
    expect(res.text).toContain("HG001 · 3 ngày 2 đêm");
    expect(res.text).toContain("Miền Bắc");
    expect(res.text).toContain('href="/admin/tour/trash"');
    expect(res.text).toContain('href="/admin/tour/create"');
    expect(res.text).toContain(`href="/admin/tour/edit/${TOUR_ID}"`);
    expect(res.text).toContain(`data-delete="${TOUR_ID}"`);
    expect(res.text).toContain(`href="/admin/tour/${TOUR_ID}/departures"`);
    expect(res.text).toContain("2 / 3 đang mở bán");
    expect(res.text).toContain("Gần nhất: 20/12/2026");
  });

  test.each([["Bán hàng"], ["Kế toán"], ["Giám đốc"], ["Quản trị"]])("GET_Nhom %s_Tra403", async (roleName) => {
    // Act
    const res = await request(app).get("/admin/tour/list").set("Cookie", as(roleName));

    // Assert
    expect(res.status).toBe(403);
    expect(Tour.find).not.toHaveBeenCalled();
  });
});

describe("POST /admin/tour/create", () => {
  test("POST_DieuHanhKemAnhVaAlbum_TaoTour", async () => {
    // Act
    const res = await request(app).post("/admin/tour/create").set("Cookie", as("Điều hành"))
      .field("payload", JSON.stringify({ ...body, avatar: "", images: ["new", "new"] }))
      .attach("avatar", PNG, { filename: "a.png", contentType: "image/png" })
      .attach("images", PNG, { filename: "1.png", contentType: "image/png" })
      .attach("images", PNG, { filename: "2.png", contentType: "image/png" });

    // Assert
    expect(res.status).toBe(200);
    // Điều hành được thêm lịch: chuyển sang trang lịch khởi hành của tour, mở sẵn hộp thoại "Thêm lịch"
    expect(res.body).toEqual({
      code: "success",
      message: "Đã tạo tour SP002. Thêm lịch khởi hành để mở bán.",
      redirect: "/admin/tour/moi/departures?add=1"
    });
    expect(uploadService.resolveImages.mock.calls[0][0]).toHaveLength(2);
    expect(Tour.create).toHaveBeenCalledWith(expect.objectContaining({ code: "SP002", slug: "sa-pa-2n1d-sp002" }));
  });

  test("POST_BanHangGuiKemAnh_Tra403TruocKhiDocFile", async () => {
    // Act
    const res = await request(app).post("/admin/tour/create").set("Cookie", as("Bán hàng"))
      .field("payload", JSON.stringify(body))
      .attach("images", PNG, { filename: "1.png", contentType: "image/png" });

    // Assert
    expect(res.status).toBe(403);
    expect(uploadService.resolveImages).not.toHaveBeenCalled();
  });

  test("POST_QuaMuoiAnh_Tra400", async () => {
    // Arrange
    let req = request(app).post("/admin/tour/create").set("Cookie", as("Điều hành")).field("payload", JSON.stringify(body));
    for (let i = 0; i < 11; i++) {
      req = req.attach("images", PNG, { filename: `${i}.png`, contentType: "image/png" });
    }

    // Act
    const res = await req;

    // Assert
    expect(res.status).toBe(400);
    expect(Tour.create).not.toHaveBeenCalled();
  });

  test("POST_KhongCoLichTrinh_Tra400", async () => {
    // Act
    const res = await request(app).post("/admin/tour/create").set("Cookie", as("Điều hành")).send({ ...body, schedules: [] });

    // Assert: UC15 bước 2
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Cần ít nhất một ngày lịch trình!");
  });
});

describe("GET, PATCH /admin/tour/edit/:id", () => {
  test("GET_FormSua_MaTourChiDocVaCoLichTrinh", async () => {
    // Arrange
    Tour.findOne.mockResolvedValue(doc({ ...TOUR, categoryId: CAT }));

    // Act
    const res = await request(app).get(`/admin/tour/edit/${TOUR_ID}`).set("Cookie", as("Điều hành"));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/id="t-code"[^>]*value="HG001"[^>]*readonly/);
    expect(res.text).toContain(`<option value="${CAT}" selected>Miền Bắc</option>`);
    expect(res.text).toMatch(new RegExp(`value="${CITY}" checked`));
    expect(res.text).toContain("data-schedules=");
    expect(res.text).toContain("Sortable.min.js");
  });

  test("PATCH_ChiCoTourCreate_Tra403", async () => {
    // Act
    const res = await request(app).patch(`/admin/tour/edit/${TOUR_ID}`).set("Cookie", as("Tạo tour", ["tour-view", "tour-create"]))
      .send(body);

    // Assert
    expect(res.status).toBe(403);
  });
});

describe("Xóa tour, đổi trạng thái nhiều", () => {
  test("PATCH_Xoa_ChuyenVaoThungRac", async () => {
    // Arrange
    const tour = doc(TOUR);
    Tour.findOne.mockResolvedValue(tour);

    // Act
    const res = await request(app).patch(`/admin/tour/delete/${TOUR_ID}`).set("Cookie", as("Điều hành"));

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Đã chuyển tour HG001 vào thùng rác.");
    expect(tour.softDelete).toHaveBeenCalled();
  });

  test("PATCH_ChangeMultiXoaKhiChiCoTourEdit_Tra403", async () => {
    // Act
    const res = await request(app).patch("/admin/tour/change-multi").set("Cookie", as("Sửa tour", ["tour-view", "tour-edit"]))
      .send({ action: "delete", ids: [TOUR_ID] });

    // Assert
    expect(res.status).toBe(403);
    expect(Tour.updateMany).not.toHaveBeenCalled();
  });

  test("PATCH_ChangeMultiDungTrangThai_ThanhCong", async () => {
    // Arrange
    Tour.updateMany.mockResolvedValue({ matchedCount: 1 });

    // Act
    const res = await request(app).patch("/admin/tour/change-multi").set("Cookie", as("Điều hành"))
      .send({ action: "inactive", ids: [TOUR_ID] });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Đã chuyển sang Dừng hoạt động 1 tour.");
  });
});

describe("Thùng rác: GET /admin/tour/trash, PATCH undo, delete-destroy", () => {
  const trashed = () => ({ ...doc({ ...TOUR, deleted: true, deletedBy: { fullName: "Nguyễn Hoàng Nam" }, deletedAt: new Date("2026-12-10T03:00:00Z") }), hasOrders: jest.fn().mockResolvedValue(false) });

  test("GET_DieuHanh_ThayTourDaXoaNguoiXoaVaNut", async () => {
    // Arrange
    Tour.find.mockImplementation(() => chain([trashed()]));

    // Act
    const res = await request(app).get("/admin/tour/trash").set("Cookie", as("Điều hành"));

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain("Nguyễn Hoàng Nam");
    expect(res.text).toContain("10/12/2026 10:00");
    expect(res.text).toContain(`data-undo="${TOUR_ID}"`);
    expect(res.text).toContain(`data-destroy="${TOUR_ID}"`);
  });

  test("GET_NhomKhongCoTourTrash_Tra403", async () => {
    // Act
    const res = await request(app).get("/admin/tour/trash").set("Cookie", as("Sửa tour", ["tour-view", "tour-edit", "tour-delete"]));

    // Assert
    expect(res.status).toBe(403);
  });

  test("PATCH_KhoiPhucVaDungHoatDong_ThanhCong", async () => {
    // Arrange
    const tour = trashed();
    Tour.findOne.mockResolvedValue(tour);

    // Act
    const res = await request(app).patch(`/admin/tour/undo/${TOUR_ID}`).set("Cookie", as("Điều hành")).send({ status: "inactive" });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Đã khôi phục tour HG001 và chuyển sang Dừng hoạt động.");
    expect(tour.status).toBe("inactive");
  });

  test("PATCH_XoaVinhVienTourDaCoDon_Tra409R08", async () => {
    // Arrange
    const tour = trashed();
    tour.hasOrders.mockResolvedValue(true);
    Tour.findOne.mockResolvedValue(tour);

    // Act
    const res = await request(app).patch(`/admin/tour/delete-destroy/${TOUR_ID}`).set("Cookie", as("Điều hành"));

    // Assert
    expect(res.status).toBe(409);
    expect(res.body.message).toContain("R08");
    expect(Tour.deleteOne).not.toHaveBeenCalled();
  });

  test("PATCH_XoaVinhVienTourChuaCoDon_XoaLichVaTour", async () => {
    // Arrange
    Tour.findOne.mockResolvedValue(trashed());

    // Act
    const res = await request(app).patch(`/admin/tour/delete-destroy/${TOUR_ID}`).set("Cookie", as("Điều hành"));

    // Assert
    expect(res.status).toBe(200);
    expect(Departure.deleteMany).toHaveBeenCalled();
    expect(Tour.deleteOne).toHaveBeenCalled();
  });
});

describe("POST /admin/upload/image (TinyMCE)", () => {
  test.each([["Kế toán"], ["Điều hành"]])("POST_Nhom %s_CoAnh_TraLocation", async (roleName) => {
    // Arrange: bản Thiết kế 4.2 ghi quyền "Nhân viên": ai đã đăng nhập cũng được
    uploadService.upload.mockResolvedValue("https://res.cloudinary.com/demo/editor/a.jpg");

    // Act
    const res = await request(app).post("/admin/upload/image").set("Cookie", as(roleName))
      .attach("file", PNG, { filename: "a.png", contentType: "image/png" });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.location).toBe("https://res.cloudinary.com/demo/editor/a.jpg");
    expect(uploadService.upload.mock.calls[0][1]).toBe("editor");
  });

  test("POST_KhongCoFile_Tra400", async () => {
    // Act
    const res = await request(app).post("/admin/upload/image").set("Cookie", as("Điều hành"));

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Chưa chọn ảnh để tải lên!");
  });

  test("POST_FileKhongPhaiAnh_Tra400", async () => {
    // Act
    const res = await request(app).post("/admin/upload/image").set("Cookie", as("Điều hành"))
      .attach("file", Buffer.from("<svg onload=alert(1)>"), { filename: "x.svg", contentType: "image/svg+xml" });

    // Assert
    expect(res.status).toBe(400);
    expect(uploadService.upload).not.toHaveBeenCalled();
  });

  test("POST_ChuaDangNhap_Tra401", async () => {
    // Act
    const res = await request(app).post("/admin/upload/image").attach("file", PNG, { filename: "a.png", contentType: "image/png" });

    // Assert
    expect(res.status).toBe(401);
  });
});
