// Unit test model Departure (CLS-01): isBookable, reserve, release. updateOne giả (không cần MongoDB),
// kiểm tra đúng câu lệnh CÓ ĐIỀU KIỆN được gửi xuống MongoDB. Phần chạy thật nhiều người cùng đặt
// với MongoDB thật nằm ở kịch bản chạy thử đầu-cuối (mô tả PR) và test tranh chỗ ở GĐ5 (SEQ-02).
const mongoose = require("mongoose");
const Departure = require("../../models/departure.model");

const make = (fields = {}) => new Departure({
  code: "HG001-201226",
  tourId: new mongoose.Types.ObjectId(),
  departureDate: new Date("2026-12-19T17:00:00Z"),
  returnDate: new Date("2026-12-21T17:00:00Z"),
  bookingDeadline: new Date("2026-12-17T16:59:59.999Z"),
  priceAdult: 3990000, priceChildren: 2990000, priceBaby: 500000,
  seats: 20, stock: 5,
  ...fields
});

let updateOne;
beforeEach(() => {
  updateOne = jest.spyOn(Departure, "updateOne").mockResolvedValue({ modifiedCount: 1 });
});
afterEach(() => updateOne.mockRestore());

describe("Departure.isBookable", () => {
  const before = new Date("2026-12-17T10:00:00Z");
  test.each([
    ["MoBanConChoTruocHan_True", {}, before, true],
    ["HetCho_False", { stock: 0 }, before, false],
    ["DaChotDoan_False", { status: "closed" }, before, false],
    ["DaHuy_False", { status: "cancelled" }, before, false],
    ["QuaHanDat_False", {}, new Date("2026-12-17T17:00:00Z"), false],
    ["DungHanDat_True", {}, new Date("2026-12-17T16:59:59.999Z"), true]
  ])("isBookable_%s", (name, fields, now, expected) => {
    // Act + Assert
    expect(make(fields).isBookable(now)).toBe(expected);
  });
});

describe("Departure.reserve", () => {
  test("reserve_DuCho_GuiLenhTruCoDieuKienVaTraTrue", async () => {
    // Arrange
    const d = make();

    // Act
    const ok = await d.reserve(3, "phien-giao-dich");

    // Assert: một lệnh: chỉ trừ khi đang Mở bán VÀ stock >= 3 (bản Thiết kế mục 2.5)
    expect(ok).toBe(true);
    expect(updateOne.mock.calls[0]).toEqual([
      { _id: d._id, status: "open", deleted: false, stock: { $gte: 3 } },
      { $inc: { stock: -3 } },
      { session: "phien-giao-dich" }
    ]);
    expect(d.stock).toBe(2);
  });

  test("reserve_KhongDuCho_TraFalseKhongDoiGi", async () => {
    // Arrange: MongoDB không sửa document nào vì điều kiện stock >= qty sai
    updateOne.mockResolvedValue({ modifiedCount: 0 });
    const d = make({ stock: 1 });

    // Act
    const ok = await d.reserve(2);

    // Assert
    expect(ok).toBe(false);
    expect(d.stock).toBe(1);
    expect(updateOne).toHaveBeenCalledTimes(1);
  });

  test("reserve_LayChoCuoi_ChuyenHetCho", async () => {
    // Arrange
    const d = make({ stock: 2 });

    // Act
    await d.reserve(2);

    // Assert: lệnh thứ hai chỉ đổi khi stock đã về 0
    expect(updateOne.mock.calls[1][0]).toEqual({ _id: d._id, status: "open", stock: 0 });
    expect(updateOne.mock.calls[1][1]).toEqual({ $set: { status: "full" } });
    expect(d.status).toBe("full");
  });

  test("reserve_ChiCoEmBe_KhongTruCho", async () => {
    // Act + Assert: em bé không chiếm chỗ (R06)
    expect(await make().reserve(0)).toBe(true);
    expect(updateOne).not.toHaveBeenCalled();
  });

  test.each([[-1], [1.5], ["2"]])("reserve_SoChoSai %p_BaoLoi", async (qty) => {
    // Act + Assert
    await expect(make().reserve(qty)).rejects.toThrow("Số chỗ phải là số nguyên không âm");
  });
});

describe("Departure.release", () => {
  test("release_TraCho_CongCoDieuKienKhongVuotTongCho", async () => {
    // Arrange
    const d = make({ stock: 0, status: "full" });

    // Act
    await d.release(2);

    // Assert
    expect(updateOne.mock.calls[0][0]).toEqual({ _id: d._id, $expr: { $lte: [{ $add: ["$stock", 2] }, "$seats"] } });
    expect(updateOne.mock.calls[0][1]).toEqual({ $inc: { stock: 2 } });
    // Hết chỗ có chỗ trả lại thì về Mở bán (UC15.1 bước 7)
    expect(updateOne.mock.calls[1][0]).toEqual({ _id: d._id, status: "full", stock: { $gt: 0 } });
    expect(d.stock).toBe(2);
    expect(d.status).toBe("open");
  });

  test("release_VuotTongSoCho_BaoLoi", async () => {
    // Arrange
    updateOne.mockResolvedValue({ modifiedCount: 0 });

    // Act + Assert
    await expect(make({ stock: 20 }).release(1)).rejects.toThrow("vượt tổng số chỗ");
  });
});

describe("Departure schema", () => {
  test("booked_SeatsTruStock_SoChoDaDat", () => {
    // Act + Assert
    expect(make({ seats: 20, stock: 5 }).booked).toBe(15);
  });

  test("validate_StockAm_BaoLoi", () => {
    // Act + Assert: số chỗ còn lại không bao giờ âm
    expect(make({ stock: -1 }).validateSync().errors.stock).toBeDefined();
  });

  test("validate_TrangThaiLa_BaoLoi", () => {
    // Act + Assert
    expect(make({ status: "dang-ban" }).validateSync().errors.status).toBeDefined();
  });

  test("schema_Index_MotTourKhongHaiLichTrungNgay", () => {
    // Act
    const index = Departure.schema.indexes().find(([fields]) => fields.tourId === 1);

    // Assert
    expect(index[0]).toEqual({ tourId: 1, departureDate: 1 });
    expect(index[1]).toMatchObject({ unique: true });
  });

  test("schema_IndexUnique_ChiTinhLichChuaXoa", () => {
    // Act
    const unique = Departure.schema.indexes().filter(([, options]) => options.unique);

    // Assert: xóa lịch tạo nhầm rồi vẫn mở lại được đúng ngày đó
    expect(unique.map(([fields]) => Object.keys(fields)[0]).sort()).toEqual(["code", "tourId"]);
    unique.forEach(([, options]) => expect(options.partialFilterExpression).toEqual({ deleted: false }));
  });

  test("syncFullStatus_GoiHaiLenhCoDieuKien", async () => {
    // Act
    await Departure.syncFullStatus("id1");

    // Assert
    expect(updateOne.mock.calls.map((c) => c[0])).toEqual([
      { _id: "id1", status: "open", stock: 0 },
      { _id: "id1", status: "full", stock: { $gt: 0 } }
    ]);
  });
});

describe("Departure.bookableFilter", () => {
  test("bookableFilter_CungDieuKienVoiIsBookable", () => {
    // Arrange
    const now = new Date("2026-12-12T03:00:00Z");

    // Act
    const filter = Departure.bookableFilter(now);

    // Assert: mở bán, còn chỗ, chưa xóa, chưa quá hạn nhận đặt (R07)
    expect(filter).toEqual({ status: "open", deleted: false, stock: { $gt: 0 }, bookingDeadline: { $gte: now } });
  });
});
