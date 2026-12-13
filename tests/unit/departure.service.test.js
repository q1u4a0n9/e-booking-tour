// Unit test DepartureService (UC15.1): mã lịch, hạn đặt, tạo một/nhiều ngày, sửa số chỗ, danh sách theo tháng.
jest.mock("../../models/departure.model", () => ({
  find: jest.fn(), findOne: jest.fn(), insertMany: jest.fn(), updateOne: jest.fn(),
  aggregate: jest.fn(), syncFullStatus: jest.fn(),
  bookableFilter: jest.fn(() => ({ status: "open" }))
}));
jest.mock("../../models/tour.model", () => ({ find: jest.fn(), findOne: jest.fn() }));
jest.mock("../../models/order.model", () => ({ exists: jest.fn() }));

const Departure = require("../../models/departure.model");
const Tour = require("../../models/tour.model");
const Order = require("../../models/order.model");
const departureService = require("../../services/departure.service");
const { parseDateVN, toInputDate } = require("../../helpers/date.helper");
const { chain, doc } = require("../helpers/model-mocks");

const actor = { _id: "acc-dieuhanh" };
const HN = "64b7f0a1c2d3e4f5a6b7c901";
const SG = "64b7f0a1c2d3e4f5a6b7c902";
const TOUR = { _id: "tour1", code: "HG001", domestic: true, locations: [HN] };
// Ngày đi luôn ở tương lai so với lúc chạy test: 30 ngày nữa (giờ Việt Nam).
const future = (days) => toInputDate(new Date(Date.now() + days * 86400000));
const data = (extra = {}) => ({
  departureDate: future(30), returnDate: future(32),
  priceAdult: 3990000, priceChildren: 2990000, priceBaby: 500000,
  priceNewAdult: 3590000, priceNewChildren: null, priceNewBaby: null,
  seats: 20, locations: [HN], outbound: { type: "Xe giường nằm" }, inbound: {}, meetingPoint: "", meetingTime: "", note: "",
  ...extra
});

beforeEach(() => {
  jest.clearAllMocks();
  Tour.findOne.mockResolvedValue(TOUR);
  Departure.find.mockImplementation(() => chain([]));
  Departure.insertMany.mockImplementation(async (docs) => docs);
  Order.exists.mockResolvedValue(null); // mặc định lịch chưa có đơn
});

describe("Hàm thuần: mã lịch, hạn đặt, lặp lại mỗi tuần", () => {
  test("departureCode_MaTourVaNgayDi_ThemDdmmyy", () => {
    // Act + Assert: bản Thiết kế mục 2.3
    expect(departureService.departureCode("HG001", parseDateVN("2026-12-20"))).toBe("HG001-201226");
  });

  test.each([[true, "2026-12-17"], [false, "2026-12-05"]])("bookingDeadlineOf_TrongNuoc %s_CuoiNgay %s", (domestic, expected) => {
    // Act
    const deadline = departureService.bookingDeadlineOf(parseDateVN("2026-12-20"), domestic);

    // Assert: R07 trong nước trước 3 ngày, nước ngoài 15 ngày; hết 23:59 giờ Việt Nam
    expect(toInputDate(deadline)).toBe(expected);
    expect(deadline.toISOString().slice(11)).toBe("16:59:59.999Z");
  });

  test("weeklyDates_TuThuBayDenCuoiThang_MoiThuBay", () => {
    // Act
    const dates = departureService.weeklyDates(parseDateVN("2026-12-05"), parseDateVN("2026-12-31"));

    // Assert: UC15.1 bước 3 "mọi thứ Bảy trong tháng"
    expect(dates.map(toInputDate)).toEqual(["2026-12-05", "2026-12-12", "2026-12-19", "2026-12-26"]);
  });
});

describe("DepartureService.create", () => {
  test("create_DuLieuDung_LuuMoBanStockBangSeats", async () => {
    // Act
    const departure = await departureService.create("tour1", data(), actor);

    // Assert
    const departureDate = parseDateVN(data().departureDate);
    expect(departure).toMatchObject({
      tourId: "tour1", seats: 20, stock: 20, status: "open", priceNewAdult: 3590000,
      createdBy: "acc-dieuhanh", updatedBy: "acc-dieuhanh"
    });
    expect(departure.code).toBe(departureService.departureCode("HG001", departureDate));
    expect(departure.departureDate).toEqual(departureDate);
    expect(toInputDate(departure.returnDate)).toBe(data().returnDate);
    expect(toInputDate(departure.bookingDeadline)).toBe(future(27));
  });

  test.each([
    ["NgayDiHomNay", { departureDate: future(0), returnDate: future(1) }, "Ngày đi phải ở tương lai!"],
    ["NgayVeTruocNgayDi", { returnDate: future(29) }, "Ngày về phải từ ngày đi trở đi!"],
    ["GiaBanKhongThapHonGiaGoc", { priceNewAdult: 3990000 }, "Giá bán người lớn phải thấp hơn giá gốc!"],
    ["DiemDonKhongThuocTour", { locations: [SG] }, "Điểm khởi hành phải là điểm khởi hành của tour!"]
  ])("create_%s_Bao400", async (name, extra, message) => {
    // Act
    const error = await departureService.create("tour1", data(extra), actor).catch((e) => e);

    // Assert
    expect(error.status).toBe(400);
    expect(error.message).toBe(message);
    expect(Departure.insertMany).not.toHaveBeenCalled();
  });

  test("create_TrungNgayLichKhac_Bao409", async () => {
    // Arrange
    Departure.find.mockImplementation(() => chain([{ departureDate: parseDateVN(data().departureDate) }]));

    // Act
    const error = await departureService.create("tour1", data(), actor).catch((e) => e);

    // Assert: luồng 4a; lịch đã xóa không tính là trùng
    expect(Departure.find.mock.calls[0][0]).toMatchObject({ tourId: "tour1", deleted: false });
    expect(error.status).toBe(409);
    expect(error.message).toContain("Trùng ngày với lịch khác của tour");
  });

  test("create_TourDaVaoThungRac_Bao404", async () => {
    // Arrange
    Tour.findOne.mockResolvedValue(null);

    // Act + Assert
    await expect(departureService.create("tour1", data(), actor)).rejects.toMatchObject({ status: 404 });
    expect(Tour.findOne).toHaveBeenCalledWith({ _id: "tour1", deleted: false });
  });

  test("create_TourNuocNgoai_HanDatTruoc15Ngay", async () => {
    // Arrange
    Tour.findOne.mockResolvedValue({ ...TOUR, domestic: false });

    // Act
    const departure = await departureService.create("tour1", data(), actor);

    // Assert
    expect(toInputDate(departure.bookingDeadline)).toBe(future(15));
  });
});

describe("DepartureService.createBulk", () => {
  test("createBulk_LapLaiBaTuan_TaoBonLichCungKhoangNgay", async () => {
    // Act
    const list = await departureService.createBulk("tour1", data({ repeatUntil: future(51) }), actor);

    // Assert
    expect(list.map((d) => toInputDate(d.departureDate))).toEqual([future(30), future(37), future(44), future(51)]);
    expect(list.map((d) => toInputDate(d.returnDate))).toEqual([future(32), future(39), future(46), future(53)]);
    expect(new Set(list.map((d) => d.code)).size).toBe(4);
  });

  test("createBulk_QuaBaMuoiLich_Bao400", async () => {
    // Act
    const error = await departureService.createBulk("tour1", data({ repeatUntil: future(30 + 7 * 30) }), actor).catch((e) => e);

    // Assert
    expect(error.message).toBe("Mỗi lần tạo tối đa 30 lịch!");
  });

  test("createBulk_NgayKetThucTruocNgayDi_Bao400", async () => {
    // Act + Assert
    await expect(departureService.createBulk("tour1", data({ repeatUntil: future(10) }), actor)).rejects.toMatchObject({ status: 400 });
  });
});

describe("DepartureService.update", () => {
  const current = (extra = {}) => doc({ _id: "dep1", code: "HG001-201226", tourId: "tour1", seats: 20, stock: 5, status: "open", ...extra });

  beforeEach(() => {
    Departure.updateOne.mockResolvedValue({ modifiedCount: 1 });
  });

  test("update_BotChoVanDuSoDaDat_IncCaSeatsVaStockCoDieuKien", async () => {
    // Arrange: 15 chỗ đã đặt, bớt từ 20 xuống 16
    Departure.findOne.mockResolvedValue(current());

    // Act
    await departureService.update("dep1", data({ seats: 16 }), actor);

    // Assert: một lệnh nguyên tử, giữ nguyên số đã đặt, không cho stock âm
    expect(Departure.updateOne.mock.calls[0]).toEqual([
      { _id: "dep1", seats: 20, stock: { $gte: 4 } },
      { $inc: { seats: -4, stock: -4 } }
    ]);
    expect(Departure.updateOne.mock.calls[1][1].$set).toMatchObject({ priceAdult: 3990000, updatedBy: "acc-dieuhanh" });
    expect(Departure.syncFullStatus).toHaveBeenCalledWith("dep1");
  });

  test("update_BotThapHonSoDaDat_Bao409", async () => {
    // Arrange: điều kiện stock >= 6 sai nên MongoDB không sửa
    Departure.findOne.mockResolvedValue(current());
    Departure.updateOne.mockResolvedValueOnce({ modifiedCount: 0 });

    // Act
    const error = await departureService.update("dep1", data({ seats: 14 }), actor).catch((e) => e);

    // Assert: luồng 6a
    expect(error.status).toBe(409);
    expect(error.message).toBe("Đã có 15 chỗ được đặt, không bớt số chỗ thấp hơn số này!");
  });

  test("update_NguoiKhacVuaSuaSoCho_Bao409TaiLai", async () => {
    // Arrange: đọc lại thấy seats đã khác
    Departure.findOne.mockResolvedValueOnce(current()).mockResolvedValueOnce(current({ seats: 25, stock: 10 }));
    Departure.updateOne.mockResolvedValueOnce({ modifiedCount: 0 });

    // Act
    const error = await departureService.update("dep1", data({ seats: 30 }), actor).catch((e) => e);

    // Assert
    expect(error.message).toBe("Lịch vừa được người khác sửa số chỗ, vui lòng tải lại trang!");
  });

  test("update_KhongDoiSoCho_ChiSuaGiaKhongIncSeats", async () => {
    // Arrange
    Departure.findOne.mockResolvedValue(current());

    // Act
    await departureService.update("dep1", data({ seats: 20 }), actor);

    // Assert
    expect(Departure.updateOne).toHaveBeenCalledTimes(1);
    expect(Departure.updateOne.mock.calls[0][1]).toHaveProperty("$set");
  });

  test("update_LichDaHuy_Bao409", async () => {
    // Arrange
    Departure.findOne.mockResolvedValue(current({ status: "cancelled" }));

    // Act + Assert
    await expect(departureService.update("dep1", data(), actor)).rejects.toMatchObject({ status: 409 });
    expect(Departure.updateOne).not.toHaveBeenCalled();
  });
});

describe("DepartureService.list", () => {
  const dep = (date, code) => ({ code, departureDate: parseDateVN(date), tourId: { _id: "tour1", deleted: false } });

  test("list_NhieuThang_ChonThangHienTaiVaDemTheoThang", async () => {
    // Arrange
    Tour.find.mockImplementation(() => chain([{ _id: "tour1" }]));
    Departure.find.mockImplementation(() => chain([
      dep("2026-11-28", "A"), dep("2026-12-12", "B"), dep("2026-12-19", "C"), dep("2027-01-09", "D")
    ]));

    // Act
    const result = await departureService.list({}, new Date("2026-12-10T03:00:00Z"));

    // Assert
    expect(result.months).toEqual([{ key: "2026-11", count: 1 }, { key: "2026-12", count: 2 }, { key: "2027-01", count: 1 }]);
    expect(result.month).toBe("2026-12");
    expect(result.departures.map((d) => d.code)).toEqual(["B", "C"]);
  });

  test("list_ChonThangVaTimTuKhoa_DungDieuKien", async () => {
    // Arrange
    Tour.find.mockImplementation(() => chain([{ _id: "tour1" }]));
    Departure.find.mockImplementation(() => chain([dep("2027-01-09", "D")]));

    // Act
    const result = await departureService.list({ keyword: "hg(", month: "2027-01", status: "open", tourId: "64b7f0a1c2d3e4f5a6b7ca01" });

    // Assert
    const filter = Departure.find.mock.calls[0][0];
    expect(filter.status).toBe("open");
    expect(filter.tourId).toBe("64b7f0a1c2d3e4f5a6b7ca01");
    expect(filter.$or[0].code.source).toBe("hg\\(");
    expect(result.month).toBe("2027-01");
  });

  test("list_LichCuaTourDaVaoThungRac_BiBo", async () => {
    // Arrange
    Tour.find.mockImplementation(() => chain([]));
    Departure.find.mockImplementation(() => chain([{ ...dep("2026-12-12", "X"), tourId: { deleted: true } }]));

    // Act
    const result = await departureService.list({}, new Date("2026-12-10T03:00:00Z"));

    // Assert
    expect(result.departures).toEqual([]);
  });
});

describe("DepartureService.templateFor, summaryByTours", () => {
  test("templateFor_TourChuaCoLich_LayTheoTour", async () => {
    // Arrange
    Departure.findOne.mockReturnValue(chain(null));

    // Act
    const template = await departureService.templateFor({ _id: "tour1", vehicle: "Máy bay", destination: "Đà Nẵng", locations: [HN], schedules: [{}, {}, {}] });

    // Assert
    expect(template).toMatchObject({ days: 3, seats: 20, locations: [HN] });
    expect(template.outbound).toMatchObject({ type: "Máy bay", to: "Đà Nẵng" });
  });

  test("templateFor_TourCoLich_LayTheoLichGanNhat", async () => {
    // Arrange
    Departure.findOne.mockReturnValue(chain({ priceAdult: 5000000, seats: 30, locations: [HN], outbound: { type: "Xe" } }));

    // Act
    const template = await departureService.templateFor({ _id: "tour1", locations: [HN], schedules: [{}] });

    // Assert
    expect(template).toMatchObject({ priceAdult: 5000000, seats: 30, days: 1 });
  });

  test("summaryByTours_KetQuaAggregate_TraMapTheoTour", async () => {
    // Arrange
    Departure.aggregate.mockResolvedValue([{ _id: "tour1", total: 3, open: 2, next: null }]);

    // Act
    const map = await departureService.summaryByTours(["tour1"]);

    // Assert
    expect(map.get("tour1")).toMatchObject({ total: 3, open: 2 });
    expect(Departure.aggregate.mock.calls[0][0][0].$match).toMatchObject({ tourId: { $in: ["tour1"] }, status: { $ne: "cancelled" } });
  });
});

describe("DepartureService.close, daysLeft", () => {
  test("close_LichMoBan_LenhCoDieuKienChuyenDaChotDoan", async () => {
    // Arrange
    Departure.updateOne.mockResolvedValue({ modifiedCount: 1 });
    Departure.findOne.mockResolvedValue({ _id: "dep1", code: "HG001-201226", status: "closed" });

    // Act
    const departure = await departureService.close("dep1", actor);

    // Assert
    expect(Departure.updateOne).toHaveBeenCalledWith(
      { _id: "dep1", deleted: false, status: { $in: ["open", "full"] } },
      { $set: { status: "closed", updatedBy: "acc-dieuhanh" } }
    );
    expect(departure.status).toBe("closed");
  });

  test.each([["closed", "Đã chốt đoàn"], ["cancelled", "Đã hủy"]])("close_LichDangLa %s_Bao409", async (status, label) => {
    // Arrange
    Departure.updateOne.mockResolvedValue({ modifiedCount: 0 });
    Departure.findOne.mockResolvedValue({ _id: "dep1", code: "HG001-201226", status });

    // Act
    const error = await departureService.close("dep1", actor).catch((e) => e);

    // Assert
    expect(error.status).toBe(409);
    expect(error.message).toBe(`Lịch HG001-201226 đang ở trạng thái "${label}", không chốt đoàn được!`);
  });

  test("close_KhongCoLich_Bao404", async () => {
    // Arrange
    Departure.updateOne.mockResolvedValue({ modifiedCount: 0 });
    Departure.findOne.mockResolvedValue(null);

    // Act + Assert
    await expect(departureService.close("dep1", actor)).rejects.toMatchObject({ status: 404 });
  });

  test("daysLeft_SangSomGioVietNam_TinhTheoNgayVietNam", () => {
    // Act + Assert: 23:30 UTC ngày 12 = 06:30 ngày 13 giờ Việt Nam; đi ngày 20 → còn 7 ngày
    expect(departureService.daysLeft({ departureDate: parseDateVN("2026-12-20") }, new Date("2026-12-12T23:30:00Z"))).toBe(7);
  });
});

describe("DepartureService.softDelete", () => {
  test("softDelete_LichChuaAiGiuCho_MotLenhCoDieuKienLuuNguoiXoa", async () => {
    // Arrange
    Departure.updateOne.mockResolvedValue({ modifiedCount: 1 });
    Departure.findOne.mockResolvedValue({ _id: "dep1", code: "HG001-201226" });

    // Act
    const departure = await departureService.softDelete("dep1", actor);

    // Assert: điều kiện "chưa ai giữ chỗ" nằm ngay trong lệnh ghi, không đọc trước rồi mới xóa
    const [filter, update] = Departure.updateOne.mock.calls[0];
    expect(filter).toEqual({ _id: "dep1", deleted: false, status: { $ne: "cancelled" }, $expr: { $eq: ["$stock", "$seats"] } });
    expect(update.$set).toMatchObject({ deleted: true, deletedBy: "acc-dieuhanh" });
    expect(update.$set.deletedAt).toBeInstanceOf(Date);
    expect(departure.code).toBe("HG001-201226");
  });

  test("softDelete_LichDaCoNguoiGiuCho_Bao409NeuSoCho", async () => {
    // Arrange
    Departure.updateOne.mockResolvedValue({ modifiedCount: 0 });
    Departure.findOne.mockResolvedValue({ _id: "dep1", code: "HG001-201226", status: "open", seats: 20, stock: 17 });

    // Act
    const error = await departureService.softDelete("dep1", actor).catch((e) => e);

    // Assert: UC15.1 luồng 6b, R08
    expect(error.status).toBe(409);
    expect(error.message).toContain("đã có 3 chỗ được đặt nên không xóa được");
  });

  test("softDelete_LichDaHuy_Bao409GiuLaiDoiSoat", async () => {
    // Arrange: hủy lịch xong thì chỗ được trả đủ, nhưng các đơn vẫn trỏ tới lịch
    Departure.updateOne.mockResolvedValue({ modifiedCount: 0 });
    Departure.findOne.mockResolvedValue({ _id: "dep1", code: "HG001-201226", status: "cancelled", seats: 20, stock: 20 });

    // Act
    const error = await departureService.softDelete("dep1", actor).catch((e) => e);

    // Assert
    expect(error.status).toBe(409);
    expect(error.message).toContain("đối soát");
  });

  test("softDelete_LichDaCoDonDaHetHan_Bao409KhongGhiGi", async () => {
    // Arrange: đơn hết hạn đã trả chỗ (stock = seats) nhưng vẫn trỏ tới lịch (đề xuất #16, R08)
    Order.exists.mockResolvedValue({ _id: "o1" });
    Departure.findOne.mockReturnValue(chain({ code: "HG001-201226" }));

    // Act
    const error = await departureService.softDelete("dep1", actor).catch((e) => e);

    // Assert
    expect(Order.exists).toHaveBeenCalledWith({ "items.departureId": "dep1" });
    expect(error.status).toBe(409);
    expect(error.message).toContain("Lịch HG001-201226 đã có đơn đặt (kể cả đơn đã hủy, hết hạn) nên không xóa được");
    expect(Departure.updateOne).not.toHaveBeenCalled();
  });

  test("softDelete_KhongCoLich_Bao404", async () => {
    // Arrange
    Departure.updateOne.mockResolvedValue({ modifiedCount: 0 });
    Departure.findOne.mockResolvedValue(null);

    // Act + Assert
    await expect(departureService.softDelete("dep1", actor)).rejects.toMatchObject({ status: 404 });
  });
});

describe("DepartureService.openByTours – lịch còn nhận đặt cho thẻ tour (R04, R07)", () => {
  test("openByTours_NhieuTour_MotTruyVanVaNhomTheoTour", async () => {
    // Arrange
    const now = new Date("2026-12-12T03:00:00Z");
    const rows = [{ tourId: "t1", code: "A" }, { tourId: "t2", code: "B" }, { tourId: "t1", code: "C" }];
    Departure.find.mockImplementation(() => chain(rows));

    // Act
    const map = await departureService.openByTours(["t1", "t2"], now);

    // Assert: dùng đúng bộ lọc "còn nhận đặt" của model, giữ thứ tự ngày đi
    expect(Departure.bookableFilter).toHaveBeenCalledWith(now);
    expect(Departure.find).toHaveBeenCalledTimes(1);
    expect(Departure.find).toHaveBeenCalledWith({ status: "open", tourId: { $in: ["t1", "t2"] } });
    expect(map.get("t1").map((d) => d.code)).toEqual(["A", "C"]);
    expect(map.get("t2").map((d) => d.code)).toEqual(["B"]);
  });
});

describe("DepartureService.openByTours – bộ lọc của khách (UC01 bước 3)", () => {
  test("openByTours_CoTieuChi_GhepVaoBoLocMongo", async () => {
    // Arrange
    const date = parseDateVN("2026-12-20");

    // Act
    await departureService.openByTours(["t1"], new Date(), { date, guests: 4, locationId: HN });

    // Assert
    expect(Departure.find).toHaveBeenCalledWith(expect.objectContaining({ departureDate: { $gte: date }, stock: { $gte: 4 }, locations: HN }));
  });

  test("openByTours_KhoangGia_SoTheoGiaDangBan", async () => {
    // Arrange: giá gốc 3,2 triệu nhưng đang bán 2,9 triệu
    Departure.find.mockImplementation(() => chain([
      { tourId: "t1", code: "A", priceAdult: 3200000, priceNewAdult: 2900000 },
      { tourId: "t1", code: "B", priceAdult: 3500000, priceNewAdult: null }
    ]));

    // Act
    const map = await departureService.openByTours(["t1"], new Date(), { price: [0, 2999999] });

    // Assert
    expect(map.get("t1").map((d) => d.code)).toEqual(["A"]);
  });
});

describe("DepartureService.listOpen – lịch hiện ở trang chi tiết (UC02 bước 2)", () => {
  test("listOpen_LayTuHomNayTruLichDaHuy", async () => {
    // Arrange: 23:30 ngày 12/12 giờ Việt Nam
    const now = new Date("2026-12-12T16:30:00Z");

    // Act
    await departureService.listOpen("t1", now);

    // Assert: gồm lịch hết chỗ, đã chốt đoàn (chỉ xem), không gồm lịch công ty hủy
    expect(Departure.find).toHaveBeenCalledWith({
      tourId: "t1", deleted: false, status: { $ne: "cancelled" }, departureDate: { $gte: parseDateVN("2026-12-12") }
    });
  });
});

describe("DepartureService.cartDetail – giá, chỗ, trạng thái mới nhất của giỏ (UC03 bước 5)", () => {
  const mongoose = require("mongoose");
  const RealDeparture = jest.requireActual("../../models/departure.model");
  const RealTour = jest.requireActual("../../models/tour.model");
  const DAY = 86400000;
  const now = new Date();
  const hn = { _id: new mongoose.Types.ObjectId(), name: "Hà Nội" };
  const lc = { _id: new mongoose.Types.ObjectId(), name: "Lào Cai" };
  const tour = new RealTour({ code: "SP001", name: "Sa Pa", slug: "sa-pa-sp001", status: "active" });
  const make = (offset, fields = {}) => {
    const date = new Date(now.getTime() + offset * DAY);
    const item = new RealDeparture({
      code: `SP001-${offset}`, tourId: new mongoose.Types.ObjectId(), departureDate: date, returnDate: new Date(date.getTime() + 3 * DAY),
      bookingDeadline: new Date(date.getTime() - 3 * DAY), priceAdult: 3900000, priceNewAdult: 3500000, priceChildren: 2200000, priceBaby: 0,
      seats: 20, stock: 3, ...fields
    });
    Object.defineProperty(item, "tourId", { value: tour });
    Object.defineProperty(item, "locations", { value: [hn, lc], configurable: true });
    return item;
  };
  const line = (departure, fields = {}) => ({ departureId: departure.id, locationFrom: String(lc._id), adult: 1, children: 0, baby: 0, ...fields });

  test("cartDetail_LichConDat_TraGiaTuCsdlVaGiuDiemDon", async () => {
    // Arrange
    const open = make(20);
    Departure.find.mockImplementation(() => chain([open]));

    // Act
    const result = await departureService.cartDetail([line(open, { adult: 2 })], now);

    // Assert
    expect(result.notices).toEqual([]);
    expect(result.items[0]).toMatchObject({ departureId: open.id, adult: 2, locationFrom: String(lc._id), stock: 3, prices: { adult: 3500000, children: 2200000, baby: 0 } });
  });

  test("cartDetail_VuotChoConLai_GiamSoKhachVaBao", async () => {
    // Arrange
    const open = make(20);
    Departure.find.mockImplementation(() => chain([open]));

    // Act
    const result = await departureService.cartDetail([line(open, { adult: 2, children: 2 })], now);

    // Assert (luồng 5b)
    expect(result.items[0]).toMatchObject({ adult: 2, children: 1 });
    expect(result.notices[0]).toContain("chỉ còn 3 chỗ, số khách đã giảm còn 3");
  });

  test("cartDetail_LichQuaHanHoacKhongCo_BoKhoiGioVaBao", async () => {
    // Arrange: lịch 2 ngày nữa đã qua hạn đặt (trước 3 ngày); một mã lịch không còn trong CSDL
    const late = make(2);
    Departure.find.mockImplementation(() => chain([late]));

    // Act
    const result = await departureService.cartDetail([line(late), line({ id: "aaaaaaaaaaaaaaaaaaaaaaaa" })], now);

    // Assert (luồng 5a)
    expect(result.items).toEqual([]);
    expect(result.notices[0]).toContain("đã quá hạn nhận đặt");
    expect(result.notices[1]).toBe("Đã bỏ một lịch khởi hành khỏi giỏ: lịch khởi hành không còn tồn tại.");
  });

  test("cartDetail_DiemDonKhongConApDung_DoiSangDiemDauVaBao", async () => {
    // Arrange
    const open = make(20);
    Object.defineProperty(open, "locations", { value: [hn] });
    Departure.find.mockImplementation(() => chain([open]));

    // Act
    const result = await departureService.cartDetail([line(open)], now);

    // Assert
    expect(result.items[0].locationFrom).toBe(String(hn._id));
    expect(result.notices[0]).toContain("đã đổi thành Hà Nội");
  });

  test("cartDetail_TrangDatTour_CoNgayDiDuocCocHanTraPhuongTienVaLyDoBo", async () => {
    // Arrange: GĐ5 – trang Đặt tour dùng lại API này (cả "Đặt ngay"); lịch 20 ngày nữa được cọc (R15)
    const open = make(20, { outbound: { type: "Xe giường nằm", from: "Hà Nội", departTime: "21:00", to: "Sa Pa", arriveTime: "05:00" } });
    const late = make(2);
    Departure.find.mockImplementation(() => chain([open, late]));

    // Act
    const result = await departureService.cartDetail([line(open), line(late)], now);

    // Assert
    expect(result.items[0]).toMatchObject({
      departureDate: toInputDate(open.departureDate), returnDate: toInputDate(open.returnDate),
      domestic: true, canDeposit: true, remainingDue: expect.stringMatching(/^\d{2}\/\d{2}\/\d{4}$/)
    });
    expect(result.items[0].legs).toEqual([{ label: "Chiều đi", text: expect.stringContaining("Xe giường nằm · Hà Nội 21:00") }]);
    expect(result.unavailable).toEqual([{ departureId: late.id, reason: expect.stringContaining("quá hạn nhận đặt"), slug: "sa-pa-sp001" }]);
  });

  test("cartDetail_LichDiTrong10Ngay_KhongDuocCoc", async () => {
    // Arrange: R15 – còn 8 ngày (vẫn trong hạn nhận đặt trong nước) thì chỉ cho trả đủ
    const soon = make(8);
    Departure.find.mockImplementation(() => chain([soon]));

    // Act
    const result = await departureService.cartDetail([line(soon)], now);

    // Assert
    expect(result.items[0].canDeposit).toBe(false);
  });

  test("cartDetail_LichKhongConDiemDon_VanTraDongKhongLoi", async () => {
    // Arrange: dữ liệu lỗi, lịch không còn điểm đón nào
    const open = make(20);
    Object.defineProperty(open, "locations", { value: [] });
    Departure.find.mockImplementation(() => chain([open]));

    // Act
    const result = await departureService.cartDetail([line(open)], now);

    // Assert
    expect(result.items[0]).toMatchObject({ departureId: open.id, locationFrom: "", locations: [] });
  });
});

describe("DepartureService – ngày đi sớm nhất theo hạn nhận đặt (R07, đề xuất #25)", () => {
  test.each([
    ["TrongNuocConHon3Ngay", true, 2, "Tour trong nước nhận đặt đến trước ngày đi 3 ngày (R07), ngày đi sớm nhất là"],
    ["NuocNgoaiConHon15Ngay", false, 7, "Tour nước ngoài nhận đặt đến trước ngày đi 15 ngày (R07), ngày đi sớm nhất là"]
  ])("create_%s_TuChoiVaBaoNgaySomNhat", async (name, domestic, days, message) => {
    // Arrange: lịch vừa tạo đã quá hạn đặt thì khách không đặt được
    Tour.findOne.mockResolvedValue({ ...TOUR, domestic });

    // Act
    const error = await departureService.create("tour1", data({ departureDate: future(days), returnDate: future(days + 2) }), actor).catch((e) => e);

    // Assert
    expect(error.status).toBe(400);
    expect(error.message).toContain(message);
    expect(Departure.insertMany).not.toHaveBeenCalled();
  });

  test("create_NuocNgoaiDung15Ngay_TaoDuocVaHanDatChuaQua", async () => {
    // Arrange
    Tour.findOne.mockResolvedValue({ ...TOUR, domestic: false });

    // Act
    const created = await departureService.create("tour1", data({ departureDate: future(15), returnDate: future(17) }), actor);

    // Assert
    expect(created.bookingDeadline.getTime()).toBeGreaterThan(Date.now());
  });

  test("createBulk_NgayBatDauQuaHanDat_TuChoiCaLoat", async () => {
    // Arrange
    Tour.findOne.mockResolvedValue({ ...TOUR, domestic: false });

    // Act
    const error = await departureService.createBulk("tour1", data({ departureDate: future(5), returnDate: future(7), repeatUntil: future(40) }), actor).catch((e) => e);

    // Assert
    expect(error.status).toBe(400);
    expect(Departure.insertMany).not.toHaveBeenCalled();
  });

  test("earliestDepartureDate_TheoGioVietNam", () => {
    // Arrange: 23:30 ngày 12/12 giờ Việt Nam
    const now = new Date("2026-12-12T16:30:00Z");

    // Act + Assert
    expect(toInputDate(departureService.earliestDepartureDate(true, now))).toBe("2026-12-15");
    expect(toInputDate(departureService.earliestDepartureDate(false, now))).toBe("2026-12-27");
  });

  test("templateFor_CoNgaySomNhatChoONgayDi", async () => {
    // Arrange
    Departure.findOne.mockReturnValue(chain(null));
    const now = new Date("2026-12-12T03:00:00Z");

    // Act
    const template = await departureService.templateFor({ _id: "tour1", domestic: false, locations: [HN], schedules: [{}] }, now);

    // Assert
    expect(template.earliestDate).toBe("2026-12-27");
  });
});

describe("DepartureService.reserve, release – giữ, trả chỗ một dòng đơn trong transaction (CLS-04, SEQ-01, SEQ-04)", () => {
  const item = { departureId: "dep1", quantityAdult: 2, quantityChildren: 1, quantityBaby: 1 };
  const departure = (bookable) => ({ isBookable: jest.fn(() => bookable), reserve: jest.fn().mockResolvedValue(true), release: jest.fn().mockResolvedValue() });

  test("reserve_LichConNhanDat_DocBangSessionVaTruSoChoKhongTinhEmBe", async () => {
    // Arrange
    const found = departure(true);
    const query = chain(found);
    Departure.findOne.mockReturnValue(query);
    const now = new Date();

    // Act
    const ok = await departureService.reserve(item, "phien", now);

    // Assert: 2 người lớn + 1 trẻ em = 3 chỗ, em bé không chiếm chỗ (R06)
    expect(ok).toBe(true);
    expect(Departure.findOne).toHaveBeenCalledWith({ _id: "dep1", deleted: false });
    expect(query.session).toHaveBeenCalledWith("phien");
    expect(found.isBookable).toHaveBeenCalledWith(now);
    expect(found.reserve).toHaveBeenCalledWith(3, "phien");
  });

  test.each([["KhongConNhanDat", departure(false)], ["KhongCoLich", null]])("reserve_%s_TraFalseKhongTru", async (name, found) => {
    // Arrange
    Departure.findOne.mockReturnValue(chain(found));

    // Act + Assert
    expect(await departureService.reserve(item, "phien")).toBe(false);
    if (found) {
      expect(found.reserve).not.toHaveBeenCalled();
    }
  });

  test("release_CoLich_TraSoChoCuaDongTrongSession", async () => {
    // Arrange
    const found = departure(true);
    Departure.findOne.mockReturnValue(chain(found));

    // Act
    await departureService.release(item, "phien");

    // Assert
    expect(found.release).toHaveBeenCalledWith(3, "phien");
  });
});
