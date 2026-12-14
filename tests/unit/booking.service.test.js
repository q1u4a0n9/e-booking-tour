// Unit test BookingService.createOrder (UC04, SEQ-01): kiểm tra quy tắc, giá lúc đặt, giữ chỗ từng dòng trong
// transaction, thiếu chỗ thì không tạo đơn. Model và transaction là giả; chạy thật nhiều người cùng đặt với MongoDB
// replica set ở tests/api/booking-race.api.test.js.
jest.mock("../../services/departure.service", () => ({ reserve: jest.fn(), release: jest.fn() }));
jest.mock("../../services/email.service", () => ({ send: jest.fn() }));
jest.mock("../../services/refund.service", () => ({ create: jest.fn() }));

const mongoose = require("mongoose");
const Departure = require("../../models/departure.model");
const Tour = require("../../models/tour.model");
const Order = require("../../models/order.model");
const Passenger = require("../../models/passenger.model");
const departureService = require("../../services/departure.service");
const emailService = require("../../services/email.service");
const refundService = require("../../services/refund.service");
const bookingService = require("../../services/booking.service");
const { toInputDate } = require("../../helpers/date.helper");
const { chain } = require("../helpers/model-mocks");

const DAY = 86400000;
const now = new Date("2026-12-12T03:00:00Z"); // 10:00 ngày 12/12/2026 giờ Việt Nam
const hn = { _id: new mongoose.Types.ObjectId(), name: "Hà Nội" };
const sg = { _id: new mongoose.Types.ObjectId(), name: "TP. Hồ Chí Minh" };
const domestic = new Tour({ code: "SP001", name: "Sa Pa 3N2Đ", slug: "sa-pa-sp001", status: "active", domestic: true });
const abroad = new Tour({ code: "HQ001", name: "Hàn Quốc 5N4Đ", slug: "han-quoc-hq001", status: "active", domestic: false });

// Lịch khởi hành thật (có isBookable, reserve) đi sau offset ngày, đã "populate" tour và điểm đón.
const make = (offset, { tour = domestic, ...fields } = {}) => {
  const date = new Date(now.getTime() + offset * DAY);
  const departure = new Departure({
    code: `${tour.code}-${offset}`, tourId: new mongoose.Types.ObjectId(), departureDate: date, returnDate: new Date(date.getTime() + 2 * DAY),
    bookingDeadline: new Date(date.getTime() - (tour.domestic ? 3 : 15) * DAY),
    priceAdult: 3900000, priceNewAdult: 3500000, priceChildren: 2200000, priceBaby: 500000, seats: 20, stock: 5, ...fields
  });
  Object.defineProperty(departure, "tourId", { value: tour });
  Object.defineProperty(departure, "locations", { value: [hn, sg] });
  return departure;
};

const contact = (extra = {}) => ({
  fullName: "Nguyễn Văn An", phone: "0912345678", email: "an@example.com", address: "", note: "",
  paymentMethod: "bank", paymentType: "full", agreedTerms: true, passengerInfoLater: true, passengers: [], ...extra
});
const line = (departure, extra = {}) => ({ departureId: departure.id, locationFrom: String(hn._id), adult: 2, children: 1, baby: 0, ...extra });
const pax = (departure, type, birthday, extra = {}) => ({
  departureId: departure.id, type, fullName: `Khách ${type}`, gender: "male", birthday, idNumber: "", passportNumber: "", passportExpiry: "", ...extra
});

let save;
let withTransaction;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
  departureService.reserve.mockResolvedValue(true);
  emailService.send.mockResolvedValue();
  save = jest.spyOn(Order.prototype, "save").mockImplementation(function () {
    return Promise.resolve(this);
  });
  jest.spyOn(Order, "updateOne").mockResolvedValue({ modifiedCount: 1 });
  jest.spyOn(Passenger, "insertMany").mockResolvedValue([]);
  jest.spyOn(Order, "find").mockReturnValue(chain([])); // createOrder hủy trước đơn quá hạn (đề xuất #31 b): mặc định không có
  // Transaction giả: chạy hàm một lần như MongoDB, ném lỗi thì ném ra ngoài (MongoDB hủy transaction).
  withTransaction = jest.fn(async (fn) => fn());
  jest.spyOn(mongoose, "startSession").mockResolvedValue({ withTransaction, endSession: jest.fn() });
});
afterEach(() => jest.restoreAllMocks());

const given = (...departures) => jest.spyOn(Departure, "find").mockImplementation(() => chain(departures));

describe("BookingService.createOrder – đặt thành công", () => {
  test("createOrder_HaiDong_GiuChoTungDongTrongMotTransactionVaLuuGiaLucDat", async () => {
    // Arrange
    const a = make(20);
    const b = make(30, { priceNewAdult: null });
    given(a, b);

    // Act
    const order = await bookingService.createOrder(contact({ items: [line(a), line(b, { adult: 1, children: 0, locationFrom: String(sg._id) })] }), now);

    // Assert: một transaction, mỗi dòng gọi DepartureService.reserve(item, session) (SEQ-01)
    expect(withTransaction).toHaveBeenCalledTimes(1);
    expect(departureService.reserve).toHaveBeenCalledTimes(2);
    expect(departureService.reserve.mock.calls[0][0]).toMatchObject({ quantityAdult: 2, quantityChildren: 1 });
    expect(save).toHaveBeenCalledWith({ session: expect.anything() });
    // R09: giá lúc đặt – lịch a đang giảm 3.500.000, lịch b giá gốc 3.900.000
    expect(order.items[0].priceAdult).toBe(3500000);
    expect(order.items[1].priceAdult).toBe(3900000);
    expect(String(order.items[1].locationFromId)).toBe(String(sg._id));
    expect(order.total).toBe(2 * 3500000 + 2200000 + 3900000);
    expect(order.status).toBe("pending_payment");
    expect(order.paymentStatus).toBe("unpaid");
    expect(order.depositAmount).toBe(0);
    expect(order.code).toMatch(/^OD261212\d{4}$/);
    // R13: chuyển khoản giữ 24 giờ; lịch sử ghi dòng đầu tiên
    expect(order.holdExpiresAt.getTime() - now.getTime()).toBe(24 * 60 * 60 * 1000);
    expect(order.history[0]).toMatchObject({ kind: "status", fromStatus: null, toStatus: "pending_payment" });
    expect(order.history[0].note).toContain("giữ 4 chỗ");
  });

  test("createOrder_DatCocOnline_Coc70PhanTramHanTraVaGiu15Phut", async () => {
    // Arrange
    const a = make(30);
    given(a);

    // Act
    const order = await bookingService.createOrder(contact({ paymentMethod: "vnpay", paymentType: "deposit", items: [line(a, { children: 0 })] }), now);

    // Assert: 2 × 3.500.000 = 7.000.000, cọc 70% = 4.900.000; hạn trả hết ngày (đi − 10)
    expect(order.depositAmount).toBe(4900000);
    expect(order.amountDue()).toBe(4900000);
    expect(toInputDate(order.remainingDueDate)).toBe(toInputDate(new Date(a.departureDate.getTime() - 10 * DAY)));
    expect(order.holdExpiresAt.getTime() - now.getTime()).toBe(15 * 60 * 1000);
  });

  test("createOrder_KhachNhapHanhKhach_LuuPassengerTrongCungTransaction", async () => {
    // Arrange: đi 01/01/2027; người lớn sinh 1990, trẻ em sinh 2018
    const a = make(20);
    given(a);
    const data = contact({
      passengerInfoLater: false,
      items: [line(a, { adult: 1, children: 1 })],
      passengers: [pax(a, "adult", "1990-05-01", { idNumber: "001090012345" }), pax(a, "child", "2018-01-01")]
    });

    // Act
    const order = await bookingService.createOrder(data, now);

    // Assert
    const [docs, options] = Passenger.insertMany.mock.calls[0];
    expect(options).toEqual({ session: expect.anything() });
    expect(docs).toHaveLength(2);
    expect(docs[0]).toMatchObject({ orderId: order._id, type: "adult", idNumber: "001090012345" });
    expect(toInputDate(docs[1].birthday)).toBe("2018-01-01");
  });

  test("createOrder_TruocKhiDocLich_HuyDonQuaHanTrenChinhCacLichNay", async () => {
    // Arrange: đề xuất #31 (b) – server vừa thức, đơn quá hạn chưa được Bộ hẹn giờ hủy
    const a = make(20);
    given(a);

    // Act
    await bookingService.createOrder(contact({ items: [line(a)] }), now);

    // Assert
    expect(Order.find).toHaveBeenCalledWith({ status: "pending_payment", holdExpiresAt: { $lt: now }, "items.departureId": { $in: [a.id] } });
  });

  test("createOrder_GuiEmailGiuChoVaGhiLichSu", async () => {
    // Arrange
    const a = make(20);
    given(a);

    // Act
    const order = await bookingService.createOrder(contact({ items: [line(a)] }), now);

    // Assert: UC10 – email sau khi transaction xong, ghi dòng lịch sử loại email
    expect(emailService.send).toHaveBeenCalledWith("an@example.com", `Xác nhận giữ chỗ đơn ${order.code}`, expect.stringContaining(order.code));
    expect(Order.updateOne).toHaveBeenCalledWith({ _id: order._id }, { $push: { history: expect.objectContaining({ kind: "email" }) } });
  });

  test("createOrder_GuiEmailLoi_VanTraDonChiGhiLog", async () => {
    // Arrange: UC10 luồng 4a – thiếu cấu hình Gmail
    const a = make(20);
    given(a);
    emailService.send.mockRejectedValue(new Error("Thiếu biến môi trường GMAIL_SENDER"));

    // Act
    const order = await bookingService.createOrder(contact({ items: [line(a)] }), now);

    // Assert
    expect(order.code).toMatch(/^OD/);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining(order.code), "Thiếu biến môi trường GMAIL_SENDER");
    expect(Order.updateOne).not.toHaveBeenCalled();
  });

  test("createOrder_MaDonTrung_SinhMaKhacThuLai", async () => {
    // Arrange: lần đầu index unique code báo trùng (E11000)
    const a = make(20);
    given(a);
    save.mockRejectedValueOnce(Object.assign(new Error("E11000"), { code: 11000, keyPattern: { code: 1 } }));

    // Act
    const order = await bookingService.createOrder(contact({ items: [line(a)] }), now);

    // Assert
    expect(withTransaction).toHaveBeenCalledTimes(2);
    expect(order.code).toMatch(/^OD/);
  });
});

describe("BookingService.createOrder – từ chối", () => {
  const rejects = async (data, status, text) => {
    const error = await bookingService.createOrder(data, now).catch((e) => e);
    expect(error.status).toBe(status);
    expect(error.message).toContain(text);
    expect(withTransaction).not.toHaveBeenCalled(); // chưa giữ chỗ nào
  };

  test("createOrder_Qua10Khach_Bao400", async () => {
    // Arrange: R11 – hai dòng cộng lại 11 khách
    const a = make(20, { stock: 20 });
    const b = make(30, { stock: 20 });
    given(a, b);

    // Act + Assert
    await rejects(contact({ items: [line(a, { adult: 5, children: 1 }), line(b, { adult: 4, children: 0, baby: 1 })] }), 400, "tối đa 10 khách");
  });

  test.each([
    ["QuaHanNhanDat", { offset: 2 }, "quá hạn nhận đặt"],
    ["DaChotDoan", { status: "closed" }, "đã chốt đoàn"],
    ["TourNgungBan", { tour: new Tour({ code: "X1", name: "Tour cũ", slug: "x", status: "inactive" }) }, "tour đã ngừng bán"]
  ])("createOrder_Lich%s_Bao409YeuCauCapNhatGio", async (name, { offset = 20, ...fields }, text) => {
    // Arrange: UC04 luồng 5a
    const a = make(offset, fields);
    given(a);

    // Act + Assert
    await rejects(contact({ items: [line(a)] }), 409, text);
  });

  test("createOrder_LichKhongConTonTai_Bao409", async () => {
    // Arrange
    given();

    // Act + Assert
    await rejects(contact({ items: [{ departureId: "aaaaaaaaaaaaaaaaaaaaaaaa", locationFrom: "", adult: 1, children: 0, baby: 0 }] }), 409, "lịch khởi hành không còn tồn tại");
  });

  test("createOrder_DiemDonKhongThuocLich_Bao409", async () => {
    // Arrange
    const a = make(20);
    given(a);

    // Act + Assert
    await rejects(contact({ items: [line(a, { locationFrom: "bbbbbbbbbbbbbbbbbbbbbbbb" })] }), 409, "Điểm khởi hành");
  });

  test("createOrder_DatCocKhiLichDiTrong10Ngay_Bao400", async () => {
    // Arrange: R15 – đi sau 8 ngày (còn hạn nhận đặt) nhưng chỉ được trả đủ
    const a = make(8);
    given(a);

    // Act + Assert
    await rejects(contact({ paymentType: "deposit", items: [line(a)] }), 400, "chỉ nhận trả đủ");
  });

  test.each([
    ["ThieuNguoi", (a) => [pax(a, "adult", "1990-01-01")], "chưa khớp số khách"],
    ["SaiDoTuoi", (a) => [pax(a, "adult", "1990-01-01"), pax(a, "adult", "1991-01-01"), pax(a, "child", "2000-01-01")], "không đúng độ tuổi trẻ em"]
  ])("createOrder_HanhKhach%s_Bao400", async (name, list, text) => {
    // Arrange: dòng có 2 người lớn, 1 trẻ em
    const a = make(20);
    given(a);

    // Act + Assert
    await rejects(contact({ passengerInfoLater: false, items: [line(a)], passengers: list(a) }), 400, text);
  });

  test.each([
    ["ThieuHoChieu", {}, "cần số hộ chiếu"],
    ["HoChieuHetHanTruocNgayVe", { passportNumber: "C1234567", passportExpiry: "2026-12-31" }, "phải còn hạn đến ngày về"]
  ])("createOrder_TourNuocNgoai%s_Bao400", async (name, extra, text) => {
    // Arrange: R12 – tour nước ngoài, đi sau 30 ngày (về 13/01/2027)
    const a = make(30, { tour: abroad });
    given(a);

    // Act + Assert
    await rejects(contact({ passengerInfoLater: false, items: [line(a, { adult: 1, children: 0 })], passengers: [pax(a, "adult", "1990-01-01", extra)] }), 400, text);
  });
});

describe("BookingService.createOrder – thiếu chỗ khi giữ (UC04 luồng 6a, SEQ-02)", () => {
  test("createOrder_DongThuHaiHetCho_NemSeatNotEnoughKhongLuuDonKemGoiY", async () => {
    // Arrange: dòng 1 giữ được, dòng 2 người khác vừa đặt mất chỗ cuối
    const a = make(20);
    const b = make(30, { stock: 1 });
    given(a, b);
    departureService.reserve.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const fresh = make(30, { stock: 1 });
    Object.defineProperty(fresh, "tourId", { value: domestic });
    jest.spyOn(Departure, "findOne").mockReturnValue(chain(fresh));
    const other = make(37, { stock: 9 });
    Departure.find.mockImplementationOnce(() => chain([a, b])).mockImplementationOnce(() => chain([other]));

    // Act
    const error = await bookingService.createOrder(contact({ items: [line(a), line(b)] }), now).catch((e) => e);

    // Assert: lỗi ném TRONG transaction (MongoDB hủy, trả lại chỗ dòng 1), đơn không được lưu
    expect(error).toBeInstanceOf(bookingService.SeatNotEnoughError);
    expect(error.status).toBe(409);
    expect(error.message).toBe(`Lịch ${new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" }).format(b.departureDate)} của tour "Sa Pa 3N2Đ" chỉ còn 1 chỗ, không đủ cho đơn của bạn.`);
    expect(error.details).toMatchObject({ departureId: fresh.id, stock: 1, suggestions: [{ departureId: other.id, stock: 9, slug: "sa-pa-sp001" }] });
    expect(save).not.toHaveBeenCalled();
    expect(emailService.send).not.toHaveBeenCalled();
    // gợi ý: lịch khác của tour, còn nhận đặt, đủ 3 chỗ (2 người lớn + 1 trẻ em)
    expect(Departure.find.mock.calls[1][0]).toMatchObject({ tourId: domestic._id, stock: { $gte: 3 } });
  });
});

describe("newCode – mã đơn", () => {
  test("newCode_OD_NgayVietNam_4So", () => {
    // Act + Assert: 23:30 UTC ngày 11 là 06:30 ngày 12/12 giờ Việt Nam
    expect(bookingService.newCode(new Date("2026-12-11T23:30:00Z"))).toMatch(/^OD261212\d{4}$/);
  });
});

describe("BookingService.lookup – tìm đơn theo mã đơn + SĐT (UC06; Y4)", () => {
  test.each([
    ["MaLaObject", { $ne: "" }, "0912345678"],
    ["SdtLaObject", "OD2612120417", { $ne: "" }],
    ["MaSaiDang", "OD12", "0912345678"],
    ["SdtSaiDang", "OD2612120417", "12345"]
  ])("lookup_%s_NullKhongHoiCsdl", async (name, code, phone) => {
    // Arrange
    const findOne = jest.spyOn(Order, "findOne");

    // Act + Assert: không đưa giá trị lạ vào câu truy vấn
    expect(await bookingService.lookup(code, phone)).toBeNull();
    expect(findOne).not.toHaveBeenCalled();
  });

  test("lookup_HopLe_ChuanHoaRoiTimDungCaHai", async () => {
    // Arrange
    const query = chain({ code: "OD2612120417" });
    const findOne = jest.spyOn(Order, "findOne").mockReturnValue(query);

    // Act
    const order = await bookingService.lookup(" od2612120417 ", "0912 345 678");

    // Assert: mã in hoa, SĐT bỏ dấu cách; kèm lịch, điểm đón, hành khách
    expect(findOne).toHaveBeenCalledWith({ code: "OD2612120417", phone: "0912345678" });
    expect(query.populate).toHaveBeenCalledWith(expect.objectContaining({ path: "passengers" }));
    expect(order.code).toBe("OD2612120417");
  });
});

describe("BookingService.lookup – đơn quá hạn mà Bộ hẹn giờ chưa hủy (đề xuất #31 c)", () => {
  test("lookup_DonQuaHanVanChoThanhToan_HuyLuonTraChoRoiDocLai", async () => {
    // Arrange
    const order = new Order({
      code: "OD2612120417", fullName: "An", phone: "0912345678", email: "an@x.test", agreedTerms: true,
      items: [{ departureId: new mongoose.Types.ObjectId(), tourName: "Sa Pa", departureDate: new Date(now.getTime() + 20 * DAY), locationFromId: hn._id, quantityAdult: 2, priceAdult: 1, priceChildren: 1, priceBaby: 1 }],
      subTotal: 2, total: 2, paymentMethod: "vnpay", paymentType: "full", holdExpiresAt: new Date(now.getTime() - 60000)
    });
    jest.spyOn(order, "expire").mockResolvedValue(true);
    const findOne = jest.spyOn(Order, "findOne").mockReturnValueOnce(chain(order)).mockReturnValueOnce(chain({ paidAmount: 0 }))
      .mockReturnValueOnce(chain({ code: "OD2612120417", status: "expired" }));

    // Act
    const result = await bookingService.lookup("OD2612120417", "0912345678", now);

    // Assert: hủy trong transaction, trả chỗ, gửi email, đọc lại đơn đã "Hết hạn"
    expect(order.expire).toHaveBeenCalledWith(expect.anything(), now);
    expect(departureService.release).toHaveBeenCalledTimes(1);
    expect(emailService.send).toHaveBeenCalledWith("an@x.test", "Đơn OD2612120417 đã hết hạn giữ chỗ", expect.any(String));
    expect(findOne).toHaveBeenCalledTimes(3); // tìm đơn, đọc số đã nhận trong transaction (luồng 2b), đọc lại
    expect(result.status).toBe("expired");
  });
});

describe("BookingService.transferInfo – khi nào hiện thông tin chuyển khoản (R19, UC06 bước 3)", () => {
  const SettingWebsiteInfo = require("../../models/setting-website-info.model");
  const base = (extra) => new Order({
    code: "OD2612120417", fullName: "An", phone: "0912345678", email: "an@x.test", agreedTerms: true,
    items: [{ departureId: new mongoose.Types.ObjectId(), tourName: "Sa Pa", departureDate: new Date(now.getTime() + 30 * DAY), locationFromId: hn._id, quantityAdult: 1, priceAdult: 3000000, priceChildren: 0, priceBaby: 0 }],
    subTotal: 3000000, total: 3000000, paymentMethod: "bank", paymentType: "deposit", depositAmount: 2100000,
    holdExpiresAt: new Date(now.getTime() + 3600000), remainingDueDate: new Date(now.getTime() + 20 * DAY), ...extra
  });

  beforeEach(() => {
    jest.spyOn(SettingWebsiteInfo, "current").mockResolvedValue({ bankName: "Vietcombank", bankAccount: "0011001234567", bankOwner: "CONG TY X" });
  });

  test.each([
    ["ChuyenKhoanDangGiuCho_SoTienCoc", {}, 2100000],
    ["DaCocChuaQuaHanChot_PhanConLai", { status: "pending_confirm", paymentStatus: "deposit", paidAmount: 2100000, paymentMethod: "vnpay" }, 900000],
    ["TienMatDangGiuCho_KhongHien", { paymentMethod: "cash" }, null],
    ["ChuyenKhoanQuaHanGiuCho_KhongHien", { holdExpiresAt: new Date(now.getTime() - 1000) }, null],
    ["DaCocQuaHanChot_KhongHien", { status: "confirmed", paymentStatus: "deposit", paidAmount: 2100000, remainingDueDate: new Date(now.getTime() - 3 * DAY) }, null],
    ["DaTraDu_KhongHien", { status: "confirmed", paymentStatus: "paid", paidAmount: 3000000 }, null]
  ])("transferInfo_%s", async (name, extra, amount) => {
    // Act
    const result = await bookingService.transferInfo(base(extra), now);

    // Assert
    if (amount === null) {
      expect(result).toBeNull();
    } else {
      expect(result).toMatchObject({ amount, content: "OD2612120417", bankAccount: "0011001234567" });
    }
  });
});

describe("BookingService.expireHolds – hủy đơn quá hạn giữ chỗ (UC09, SEQ-04)", () => {
  const pending = (code, extra = {}) => {
    const order = new Order({
      code, fullName: "An", phone: "0912345678", email: "an@x.test", agreedTerms: true,
      items: [
        { departureId: new mongoose.Types.ObjectId(), tourName: "Sa Pa", departureDate: new Date(now.getTime() + 20 * DAY), locationFromId: hn._id, quantityAdult: 2, quantityChildren: 1, priceAdult: 1, priceChildren: 1, priceBaby: 1 },
        { departureId: new mongoose.Types.ObjectId(), tourName: "Hà Giang", departureDate: new Date(now.getTime() + 25 * DAY), locationFromId: hn._id, quantityAdult: 1, priceAdult: 1, priceChildren: 1, priceBaby: 1 }
      ],
      subTotal: 4, total: 4, paymentMethod: "vnpay", paymentType: "full", holdExpiresAt: new Date(now.getTime() - 60000), ...extra
    });
    jest.spyOn(order, "expire").mockResolvedValue(true);
    return order;
  };
  let paid;
  beforeEach(() => {
    paid = 0;
    jest.spyOn(Order, "findOne").mockImplementation(() => chain({ paidAmount: paid })); // số đã nhận, đọc trong transaction
  });

  test("expireHolds_HaiDonQuaHan_HuyTrongTransactionTraChoTungDongVaGuiEmail", async () => {
    // Arrange
    const a = pending("OD2612120001");
    const b = pending("OD2612120002");
    const find = jest.spyOn(Order, "find").mockReturnValue(chain([a, b]));

    // Act
    const count = await bookingService.expireHolds(now);

    // Assert: tìm đơn "Chờ thanh toán" đã qua hạn; mỗi đơn một transaction; trả chỗ cả 2 dòng
    expect(count).toBe(2);
    expect(find).toHaveBeenCalledWith({ status: "pending_payment", holdExpiresAt: { $lt: now } });
    expect(withTransaction).toHaveBeenCalledTimes(2);
    expect(a.expire).toHaveBeenCalledWith(expect.anything(), now);
    expect(departureService.release).toHaveBeenCalledTimes(4);
    expect(departureService.release.mock.calls[0][0]).toMatchObject({ quantityAdult: 2, quantityChildren: 1 });
    expect(emailService.send).toHaveBeenCalledWith("an@x.test", "Đơn OD2612120001 đã hết hạn giữ chỗ", expect.stringContaining("OD2612120001"));
  });

  test("expireHolds_DonVuaDuocThanhToan_BoQuaKhongTraCho", async () => {
    // Arrange: luồng 2a – Order.expire không khớp điều kiện
    const a = pending("OD2612120001");
    a.expire.mockResolvedValue(false);
    jest.spyOn(Order, "find").mockReturnValue(chain([a]));

    // Act
    const count = await bookingService.expireHolds(now);

    // Assert
    expect(count).toBe(0);
    expect(departureService.release).not.toHaveBeenCalled();
    expect(emailService.send).not.toHaveBeenCalled();
  });

  test("expireHolds_ChuaNhanTien_KhongTaoYeuCauHoan", async () => {
    // Arrange
    jest.spyOn(Order, "find").mockReturnValue(chain([pending("OD2612120001")]));

    // Act
    await bookingService.expireHolds(now);

    // Assert
    expect(refundService.create).not.toHaveBeenCalled();
  });

  test("expireHolds_DaNhanMotPhanChuaDuCoc_TaoYeuCauHoanTrongCungTransaction", async () => {
    // Arrange: luồng 2b (R16) – kế toán đã ghi nhận 1.000.000, chưa đủ cọc thì đơn hết hạn
    paid = 1000000;
    const a = pending("OD2612120001", { paymentType: "deposit", depositAmount: 3, paidAmount: paid });
    jest.spyOn(Order, "find").mockReturnValue(chain([a]));

    // Act
    const count = await bookingService.expireHolds(now);

    // Assert
    expect(count).toBe(1);
    expect(refundService.create).toHaveBeenCalledWith(a, 1000000, expect.anything(), expect.stringContaining("R16"), now);
    expect(Order.findOne.mock.results[0].value.session).toHaveBeenCalled(); // đọc trong transaction
  });

  test("expireHolds_MotDonLoi_VanXuLyDonKhacVaGhiLog", async () => {
    // Arrange
    const a = pending("OD2612120001");
    const b = pending("OD2612120002");
    a.expire.mockRejectedValue(new Error("mất kết nối"));
    jest.spyOn(Order, "find").mockReturnValue(chain([a, b]));

    // Act
    const count = await bookingService.expireHolds(now);

    // Assert
    expect(count).toBe(1);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("OD2612120001"), "mất kết nối");
  });
});
