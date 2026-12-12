// Test API lịch khởi hành (UC15.1) bằng Supertest: quyền xem (Điều hành, Bán hàng), quyền sửa
// (chỉ Điều hành), một đường dẫn POST cho thêm một hoặc nhiều lịch.
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn() }));
jest.mock("../../services/departure.service", () => ({
  list: jest.fn(), templateFor: jest.fn(), create: jest.fn(), createBulk: jest.fn(), update: jest.fn(), summaryByTours: jest.fn(),
  close: jest.fn(), softDelete: jest.fn(), getDeparture: jest.fn(), daysLeft: jest.fn(), MIN_GROUP: 10, WARN_DAYS: 10, CANCEL_DAYS: 7
}));
jest.mock("../../services/catalog.service", () => ({ tourOptions: jest.fn(), cityOptions: jest.fn(), getTour: jest.fn() }));

const request = require("supertest");
const app = require("../../app");
const AccountAdmin = require("../../models/account-admin.model");
const departureService = require("../../services/departure.service");
const catalogService = require("../../services/catalog.service");
const { parseDateVN } = require("../../helpers/date.helper");
const { TEST_SECRET, makeAccount, mockFindOne, tokenCookie } = require("../helpers/admin-fixtures");

const TOUR_ID = "64b7f0a1c2d3e4f5a6b7ca01";
const HN = "64b7f0a1c2d3e4f5a6b7c901";
const TOUR = { _id: TOUR_ID, code: "HG001", name: "Hà Giang 3N2Đ", domestic: true, locations: [HN] };
const DEP = {
  _id: "64b7f0a1c2d3e4f5a6b7cb01", code: "HG001-201226", tourId: TOUR,
  departureDate: parseDateVN("2026-12-20"), returnDate: parseDateVN("2026-12-22"), bookingDeadline: new Date("2026-12-17T16:59:59Z"),
  priceAdult: 3990000, priceChildren: 2990000, priceBaby: 500000, priceNewAdult: 3590000, priceNewChildren: null, priceNewBaby: null,
  seats: 20, stock: 6, status: "open", locations: [HN], outbound: { type: "Xe giường nằm" }, inbound: {}, meetingPoint: "", meetingTime: "", note: ""
};
const body = { departureDate: "2027-01-09", returnDate: "2027-01-11", priceAdult: 3990000, seats: 20, locations: [HN] };

const as = (roleName) => {
  const account = makeAccount(roleName);
  mockFindOne(AccountAdmin, account);
  return tokenCookie(account);
};

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = TEST_SECRET;
  departureService.list.mockResolvedValue({ months: [{ key: "2026-12", count: 1 }], month: "2026-12", departures: [DEP] });
  departureService.templateFor.mockResolvedValue({ days: 3, seats: 20, locations: [HN] });
  catalogService.tourOptions.mockResolvedValue([TOUR]);
  catalogService.cityOptions.mockResolvedValue([{ _id: HN, name: "Hà Nội" }]);
  catalogService.getTour.mockResolvedValue(TOUR);
  departureService.daysLeft.mockReturnValue(20);
});

describe("GET danh sách lịch khởi hành", () => {
  test("GET_DieuHanhXemLichCuaTour_CoNutThemSuaVaHopThoai", async () => {
    // Act
    const res = await request(app).get(`/admin/tour/${TOUR_ID}/departures`).set("Cookie", as("Điều hành"));

    // Assert
    expect(res.status).toBe(200);
    expect(departureService.list.mock.calls[0][0]).toMatchObject({ tourId: TOUR_ID });
    expect(res.text).toContain("HG001-201226");
    expect(res.text).toContain("3.590.000 / 2.990.000 / 500.000"); // giá bán (đang giảm) NL / TE / EB
    expect(res.text).toContain("giá gốc NL 3.990.000");
    expect(res.text).toContain("14 / 20"); // đã đặt / tổng chỗ
    expect(res.text).toContain("Tháng 12/2026");
    expect(res.text).toContain('id="btn-add"');
    expect(res.text).toContain('id="departure-form"');
    expect(res.text).toContain("data-edit=");
  });

  test("GET_LichMoBanDaQuaHanDat_HienHetHanDatGiongTrangKhach", async () => {
    // Arrange: lịch nước ngoài đi 19/12 tạo ngày 12/12 thì hạn đặt (04/12) đã qua (đề xuất #25)
    const late = { ...DEP, code: "HQ001-191226", bookingDeadline: new Date(Date.now() - 86400000) };
    departureService.list.mockResolvedValue({ months: [{ key: "2026-12", count: 2 }], month: "2026-12", departures: [late, DEP] });

    // Act
    const res = await request(app).get(`/admin/tour/${TOUR_ID}/departures`).set("Cookie", as("Điều hành"));

    // Assert: lịch quá hạn ghi "Hết hạn đặt", lịch còn hạn vẫn "Mở bán"
    const rows = res.text.split("<tr").slice(2);
    expect(rows[0]).toContain("Hết hạn đặt");
    expect(rows[1]).toContain(DEP.bookingDeadline.getTime() > Date.now() ? "Mở bán" : "Hết hạn đặt");
  });

  test("GET_BanHangXemMoiTour_KhongCoNutThemSua", async () => {
    // Act
    const res = await request(app).get("/admin/departure/list").set("Cookie", as("Bán hàng"));

    // Assert: Bán hàng có departure-view (để hủy lịch, xuất danh sách đoàn) nhưng không có departure-edit
    expect(res.status).toBe(200);
    expect(res.text).toContain("HG001-201226");
    expect(res.text).not.toContain('id="departure-form"');
    expect(res.text).not.toContain("data-edit=");
    expect(catalogService.getTour).not.toHaveBeenCalled();
  });

  test.each([["Kế toán"], ["Giám đốc"], ["Quản trị"]])("GET_Nhom %s_Tra403", async (roleName) => {
    // Act
    const res = await request(app).get("/admin/departure/list").set("Cookie", as(roleName));

    // Assert
    expect(res.status).toBe(403);
    expect(departureService.list).not.toHaveBeenCalled();
  });
});

describe("POST /admin/tour/:tourId/departures", () => {
  test("POST_MotNgay_GoiCreate", async () => {
    // Arrange
    departureService.create.mockResolvedValue({ code: "HG001-090127" });

    // Act
    const res = await request(app).post(`/admin/tour/${TOUR_ID}/departures`).set("Cookie", as("Điều hành")).send(body);

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Đã tạo lịch HG001-090127, trạng thái Mở bán.");
    expect(departureService.create).toHaveBeenCalledWith(TOUR_ID, expect.objectContaining({ priceAdult: 3990000 }), expect.anything());
    expect(departureService.createBulk).not.toHaveBeenCalled();
  });

  test("POST_CoRepeatUntil_GoiCreateBulk", async () => {
    // Arrange
    departureService.createBulk.mockResolvedValue([{}, {}, {}, {}]);

    // Act
    const res = await request(app).post(`/admin/tour/${TOUR_ID}/departures`).set("Cookie", as("Điều hành"))
      .send({ ...body, repeatUntil: "2027-01-30" });

    // Assert
    expect(res.body.message).toBe("Đã tạo 4 lịch, trạng thái Mở bán.");
    expect(departureService.create).not.toHaveBeenCalled();
  });

  test("POST_BanHang_Tra403", async () => {
    // Act
    const res = await request(app).post(`/admin/tour/${TOUR_ID}/departures`).set("Cookie", as("Bán hàng")).send(body);

    // Assert
    expect(res.status).toBe(403);
    expect(departureService.create).not.toHaveBeenCalled();
  });

  test("POST_ThieuGiaNguoiLon_Tra400", async () => {
    // Act
    const res = await request(app).post(`/admin/tour/${TOUR_ID}/departures`).set("Cookie", as("Điều hành"))
      .send({ ...body, priceAdult: undefined });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Vui lòng nhập giá người lớn!");
  });
});

describe("PATCH /admin/departure/:id", () => {
  test("PATCH_DieuHanh_SuaGiaSoCho", async () => {
    // Arrange
    departureService.update.mockResolvedValue({ code: "HG001-201226" });

    // Act
    const res = await request(app).patch(`/admin/departure/${DEP._id}`).set("Cookie", as("Điều hành")).send({ ...body, seats: 25 });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Đã lưu lịch HG001-201226.");
    expect(departureService.update.mock.calls[0][1]).not.toHaveProperty("departureDate");
  });

  test("PATCH_BanHang_Tra403", async () => {
    // Act
    const res = await request(app).patch(`/admin/departure/${DEP._id}`).set("Cookie", as("Bán hàng")).send(body);

    // Assert
    expect(res.status).toBe(403);
  });
});

describe("Chốt đoàn (UC15.1 bước 6) và cảnh báo R07", () => {
  test("GET_LichMoBanConItKhachSapDi_CanhBaoR07VaNutChotDoan", async () => {
    // Arrange: còn 6 ngày mà mới có 3 khách (20 chỗ, còn 17)
    departureService.list.mockResolvedValue({ months: [], month: "", departures: [{ ...DEP, stock: 17 }] });
    departureService.daysLeft.mockReturnValue(6);

    // Act
    const res = await request(app).get(`/admin/tour/${TOUR_ID}/departures`).set("Cookie", as("Điều hành"));

    // Assert
    expect(res.text).toContain("Chưa đủ 10 khách, còn 6 ngày – cân nhắc hủy lịch (R07)");
    expect(res.text).toContain(`data-close="${DEP._id}"`);
    expect(res.text).toContain(`href="/admin/departure/${DEP._id}/group-list"`);
  });

  test("GET_LichDaChotDoan_KhongCoNutChot", async () => {
    // Arrange
    departureService.list.mockResolvedValue({ months: [], month: "", departures: [{ ...DEP, status: "closed" }] });

    // Act
    const res = await request(app).get(`/admin/tour/${TOUR_ID}/departures`).set("Cookie", as("Điều hành"));

    // Assert
    expect(res.text).toContain("Đã chốt đoàn");
    expect(res.text).not.toContain("data-close=");
  });

  test("PATCH_DieuHanhChotDoan_ThanhCong", async () => {
    // Arrange
    departureService.close.mockResolvedValue({ code: "HG001-201226" });

    // Act
    const res = await request(app).patch(`/admin/departure/${DEP._id}/close`).set("Cookie", as("Điều hành"));

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.message).toContain("Đã chốt đoàn HG001-201226");
  });

  test.each([["Bán hàng"], ["Giám đốc"]])("PATCH_Nhom %s_ChotDoan_Tra403", async (roleName) => {
    // Act
    const res = await request(app).patch(`/admin/departure/${DEP._id}/close`).set("Cookie", as(roleName));

    // Assert
    expect(res.status).toBe(403);
    expect(departureService.close).not.toHaveBeenCalled();
  });
});

describe("GET /admin/departure/:id/group-list (khung UC20)", () => {
  beforeEach(() => {
    departureService.getDeparture.mockResolvedValue({ ...DEP, populate: jest.fn().mockResolvedValue() });
  });

  test("GET_BanHang_ThayKhungBangChuaCoHanhKhach", async () => {
    // Act
    const res = await request(app).get(`/admin/departure/${DEP._id}/group-list`).set("Cookie", as("Bán hàng"));

    // Assert: Bán hàng có departure-view nên xuất được danh sách đoàn (UC20)
    expect(res.status).toBe(200);
    expect(res.text).toContain("Danh sách đoàn HG001-201226");
    expect(res.text).toContain("<th>CCCD</th>");
    expect(res.text).toContain("Chưa có hành khách.");
    expect(res.text).toMatch(/<button class="btn btn-primary" type="button" disabled/);
  });

  test.each([["Giám đốc"], ["Kế toán"]])("GET_Nhom %s_Tra403", async (roleName) => {
    // Act
    const res = await request(app).get(`/admin/departure/${DEP._id}/group-list`).set("Cookie", as(roleName));

    // Assert: Giám đốc không có departure-view (chốt 26/11/2026)
    expect(res.status).toBe(403);
  });
});

describe("Xóa lịch tạo nhầm (UC15.1 luồng 6b)", () => {
  const listWith = (extra) => departureService.list.mockResolvedValue({ months: [], month: "", departures: [{ ...DEP, ...extra }] });

  test.each([
    ["ChuaAiDat_CoNutXoa", { stock: 20 }, true],
    ["DaCoKhach_KhongCoNutXoa", { stock: 6 }, false],
    ["DaHuy_KhongCoNutXoa", { stock: 20, status: "cancelled" }, false]
  ])("GET_Lich%s", async (name, extra, expected) => {
    // Arrange
    listWith(extra);

    // Act
    const res = await request(app).get(`/admin/tour/${TOUR_ID}/departures`).set("Cookie", as("Điều hành"));

    // Assert
    expect(res.text.includes(`data-delete="${DEP._id}"`)).toBe(expected);
  });

  test("PATCH_DieuHanh_XoaLich", async () => {
    // Arrange
    departureService.softDelete.mockResolvedValue({ code: "HG001-201226" });

    // Act
    const res = await request(app).patch(`/admin/departure/${DEP._id}/delete`).set("Cookie", as("Điều hành"));

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Đã chuyển lịch HG001-201226 vào thùng rác.");
  });

  test("BanHang_KhongCoNutXoaVaPatchTra403", async () => {
    // Arrange
    listWith({ stock: 20 });

    // Act
    const page = await request(app).get("/admin/departure/list").set("Cookie", as("Bán hàng"));
    const res = await request(app).patch(`/admin/departure/${DEP._id}/delete`).set("Cookie", as("Bán hàng"));

    // Assert: chỉ departure-edit (Điều hành) được xóa
    expect(page.text).not.toContain("data-delete=");
    expect(res.status).toBe(403);
    expect(departureService.softDelete).not.toHaveBeenCalled();
  });
});
