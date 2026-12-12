// Test tranh chỗ cuối với MongoDB THẬT (SEQ-02; R13, R14): nhiều khách gửi POST /order/create cùng lúc trên một lịch
// còn ít chỗ. Chỉ chạy khi có biến TEST_MONGO_URL trỏ tới một MongoDB replica set (transaction chỉ có trên replica
// set): CI dựng một container mongo:8.0 --replSet rs0 (.github/workflows/ci.yml); trên máy:
//   docker compose up -d mongo
//   $env:TEST_MONGO_URL="mongodb://localhost:27018/?directConnection=true"; yarn test booking-race
// Mỗi lần chạy dùng một CSDL riêng tên ebt_race_..., xong thì xóa.
jest.mock("../../services/email.service", () => ({ send: jest.fn().mockResolvedValue() }));

const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../../app");
const City = require("../../models/city.model");
const Category = require("../../models/category.model");
const Tour = require("../../models/tour.model");
const Departure = require("../../models/departure.model");
const Order = require("../../models/order.model");
const Passenger = require("../../models/passenger.model");

const URL = process.env.TEST_MONGO_URL;
const DAY = 86400000;
const describeDb = URL ? describe : describe.skip;

jest.setTimeout(120000);

describeDb("Tranh chỗ cuối với MongoDB replica set thật (SEQ-02)", () => {
  let city;
  let tour;

  // Lịch đi sau 30 ngày (còn hạn nhận đặt), seats chỗ, còn stock chỗ.
  const departure = (offset, stock, seats = 20) => {
    const date = new Date(Date.now() + offset * DAY);
    return Departure.create({
      code: `RACE-${offset}`, tourId: tour._id, departureDate: date, returnDate: new Date(date.getTime() + 2 * DAY),
      bookingDeadline: new Date(date.getTime() - 3 * DAY), priceAdult: 3900000, priceChildren: 2200000, priceBaby: 500000,
      seats, stock, locations: [city._id], status: stock > 0 ? "open" : "full"
    });
  };

  // Một khách đặt: mỗi người một số điện thoại để đếm đơn của ai được tạo.
  const book = (index, lines) => request(app).post("/order/create").send({
    fullName: `Khách ${index}`, phone: `09${String(index).padStart(8, "0")}`, email: `khach${index}@race.test`,
    paymentMethod: "vnpay", paymentType: "full", agreedTerms: true, passengerInfoLater: true,
    items: lines.map(([dep, adult, children = 0]) => ({ departureId: String(dep._id), locationFrom: String(city._id), adult, children }))
  });

  beforeAll(async () => {
    await mongoose.connect(URL, { dbName: `ebt_race_${process.pid}_${Date.now()}` });
    await Promise.all([Order.init(), Departure.init(), Passenger.init(), Tour.init()]); // tạo index (code unique...) trước khi chạy
    city = await City.create({ name: "Hà Nội" });
    const category = await Category.create({ name: "Tour thử", slug: "tour-thu" });
    tour = await Tour.create({
      code: "RACE01", name: "Tour tranh chỗ", slug: "tour-tranh-cho-race01", categoryId: category._id,
      locations: [city._id], schedules: [{ day: 1, title: "Ngày 1" }], domestic: true
    });
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  test("20KhachCungDatLichCon5Cho_Dung5DonThanhCong_KhongAmCho", async () => {
    // Arrange
    const dep = await departure(30, 5);

    // Act: 20 request gửi cùng lúc, mỗi request 1 người lớn
    const responses = await Promise.all(Array.from({ length: 20 }, (_, i) => book(i + 1, [[dep, 1]])));

    // Assert
    const ok = responses.filter((res) => res.status === 200);
    const full = responses.filter((res) => res.status === 409);
    expect(ok).toHaveLength(5);
    expect(full).toHaveLength(15);
    expect(full[0].body.message).toContain("hết chỗ");
    const after = await Departure.findById(dep._id);
    expect(after.stock).toBe(0);
    expect(after.status).toBe("full");
    const orders = await Order.find({ "items.departureId": dep._id });
    expect(orders).toHaveLength(5); // đơn thua không được tạo
    expect(orders.map((o) => o.code).sort()).toEqual(ok.map((res) => res.body.order.code).sort());
  });

  test("KhachDat2ChoCungLuc_TongChoDaGiuCongChoConBangSoChoBanDau", async () => {
    // Arrange: còn 7 chỗ, 6 khách mỗi khách 1 người lớn + 1 trẻ em (2 chỗ)
    const dep = await departure(31, 7);

    // Act
    const responses = await Promise.all(Array.from({ length: 6 }, (_, i) => book(100 + i, [[dep, 1, 1]])));

    // Assert: 3 đơn × 2 chỗ = 6, còn 1 chỗ; không đơn nào giữ "một nửa"
    expect(responses.filter((res) => res.status === 200)).toHaveLength(3);
    const after = await Departure.findById(dep._id);
    expect(after.stock).toBe(1);
    expect(after.status).toBe("open");
    const orders = await Order.find({ "items.departureId": dep._id });
    const held = orders.reduce((sum, o) => sum + o.items[0].quantityAdult + o.items[0].quantityChildren, 0);
    expect(held + after.stock).toBe(7);
  });

  test("DonHaiDong_DongSauThieuCho_HuyCaDonTraLaiChoDongDau", async () => {
    // Arrange: lịch A còn 10 chỗ, lịch B còn 1 chỗ; đơn cần 2 chỗ ở A và 2 chỗ ở B
    const a = await departure(32, 10);
    const b = await departure(33, 1);

    // Act
    const res = await book(500, [[a, 2], [b, 2]]);

    // Assert: R14 – không đặt một phần; transaction hủy nên A vẫn còn đủ 10 chỗ
    expect(res.status).toBe(409);
    expect(res.body.message).toContain("chỉ còn 1 chỗ");
    expect((await Departure.findById(a._id)).stock).toBe(10);
    expect((await Departure.findById(b._id)).stock).toBe(1);
    expect(await Order.countDocuments({ phone: "0900000500" })).toBe(0);
  });

  test("HaiDonNhieuDongTranhNhau_KhongBaoGioGiuMotNua", async () => {
    // Arrange: A còn 3 chỗ, B còn 3 chỗ; 4 khách cùng đặt 2 chỗ ở A VÀ 2 chỗ ở B
    const a = await departure(34, 3);
    const b = await departure(35, 3);

    // Act
    const responses = await Promise.all(Array.from({ length: 4 }, (_, i) => book(600 + i, [[a, 2], [b, 2]])));

    // Assert: chỉ 1 đơn trọn vẹn; mỗi lịch bị trừ đúng 2 chỗ (không đơn thua nào giữ lại chỗ ở lịch còn lại)
    expect(responses.filter((res) => res.status === 200)).toHaveLength(1);
    expect((await Departure.findById(a._id)).stock).toBe(1);
    expect((await Departure.findById(b._id)).stock).toBe(1);
  });
});
