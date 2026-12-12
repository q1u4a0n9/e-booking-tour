// Test API chi tiết tour (UC02): GET /tour/detail/:slug. Service giả, lịch khởi hành là document Mongoose thật.
jest.mock("../../services/tour.service", () => ({ home: jest.fn(), search: jest.fn(), getDetail: jest.fn() }));
jest.mock("../../services/departure.service", () => ({ listOpen: jest.fn() }));

const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../../app");
const Departure = require("../../models/departure.model");
const AppError = require("../../helpers/app-error.helper");
const tourService = require("../../services/tour.service");
const departureService = require("../../services/departure.service");

const DAY = 86400000;
const HN = new mongoose.Types.ObjectId();
const TOUR = {
  _id: "t1", code: "SP001", name: "Hà Nội – Sa Pa", slug: "ha-noi-sa-pa-sp001", avatar: "/a.jpg", images: ["/a.jpg", "/b.jpg"],
  time: "4 ngày 3 đêm", vehicle: "Xe giường nằm", destination: "Sa Pa", domestic: true, locations: [{ _id: HN, name: "Hà Nội" }],
  information: "<p><strong>Điểm nổi bật</strong></p>", schedules: [{ day: 1, title: "Ngày 1 <i>", description: "<p>Lên xe</p>" }]
};
const departure = (offset, fields = {}) => {
  const date = new Date(Date.now() + offset * DAY);
  const item = new Departure({
    code: `SP001-${offset}`, tourId: new mongoose.Types.ObjectId(), departureDate: date, returnDate: new Date(date.getTime() + 3 * DAY),
    bookingDeadline: new Date(date.getTime() - 3 * DAY), priceAdult: 3900000, priceNewAdult: 3500000, priceChildren: 2200000, priceBaby: 0,
    seats: 20, stock: 16, outbound: { type: "Xe giường nằm", departTime: "21:30", from: "Hà Nội", to: "Sa Pa" }, ...fields
  });
  // populate("locations") trả document City; gán thẳng để không cần CSDL.
  Object.defineProperty(item, "locations", { value: [{ _id: HN, name: "Hà Nội" }] });
  return item;
};

beforeEach(() => {
  jest.clearAllMocks();
  tourService.getDetail.mockResolvedValue({ tour: TOUR, path: [{ name: "Tour trong nước", slug: "tour-trong-nuoc" }] });
});

describe("GET /tour/detail/:slug", () => {
  test("GET_TourCoLich_HienNoiDungLichVaChinhSachHuy", async () => {
    // Arrange
    const open = departure(20);
    departureService.listOpen.mockResolvedValue([open]);

    // Act
    const res = await request(app).get("/tour/detail/ha-noi-sa-pa-sp001");

    // Assert
    expect(res.status).toBe(200);
    expect(tourService.getDetail).toHaveBeenCalledWith("ha-noi-sa-pa-sp001");
    expect(res.text).toContain('href="/category/tour-trong-nuoc"');
    expect(res.text).toContain("<p><strong>Điểm nổi bật</strong></p>"); // HTML đã làm sạch khi lưu
    expect(res.text).toContain("Ngày 1 &lt;i&gt;");                      // tiêu đề là chữ thường: escape
    expect(res.text).toContain("Còn 16 chỗ");
    expect(res.text).toContain(`href="/checkout?departureId=${open.id}"`);
    expect(res.text).toContain("Từ 7 đến 14 ngày");
    expect(res.text).toContain('data-price-adult="3500000"');
    // Ảnh như code mẫu: Swiper ảnh lớn + dải ảnh nhỏ (2 ảnh), Viewer.js phóng to trong tour-detail.js
    expect(res.text).toContain('class="swiper swiper-box-images-main"');
    expect(res.text).toContain('class="swiper swiper-box-images-thumb"');
    // Ảnh nền breadcrumb là ảnh đại diện tour, như code mẫu
    expect(res.text).toMatch(/<div class="box-breadcrumb"><div class="inner-image"><img alt="" src="\/a\.jpg"/);
  });

  test("GET_LichHetChoChotDoanQuaHan_ChiXemKhongCoNutDat", async () => {
    // Arrange (luồng 4a)
    departureService.listOpen.mockResolvedValue([
      departure(2), departure(10, { status: "closed" }), departure(20, { status: "full", stock: 0 })
    ]);

    // Act
    const res = await request(app).get("/tour/detail/ha-noi-sa-pa-sp001");

    // Assert
    expect(res.text).toContain("Hết hạn đặt");
    expect(res.text).toContain("Đã chốt đoàn");
    expect(res.text).toContain("Hết chỗ");
    expect(res.text).not.toContain("/checkout?departureId=");
    expect(res.text).not.toContain("data-toggle");
    expect(res.text).toContain("Hiện không còn lịch nhận đặt");
  });

  test("GET_ChuaCoLich_VanXemDuocLichTrinh", async () => {
    // Arrange (luồng 2a)
    departureService.listOpen.mockResolvedValue([]);

    // Act
    const res = await request(app).get("/tour/detail/ha-noi-sa-pa-sp001");

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain("Chưa có lịch khởi hành");
    expect(res.text).toContain("<p>Lên xe</p>");
  });

  test("GET_CoDepartureId_MoSanLichDo", async () => {
    // Arrange: link từ giỏ hàng
    const later = departure(60);
    departureService.listOpen.mockResolvedValue([departure(20), later]);

    // Act
    const res = await request(app).get(`/tour/detail/ha-noi-sa-pa-sp001?departureId=${later.id}`);

    // Assert
    expect(res.text).toContain(`data-selected="${later.id}"`);
  });

  test("GET_TourNgungBan_Tra404VaGoiYXemTourKhac", async () => {
    // Arrange (luồng 1a)
    tourService.getDetail.mockRejectedValue(new AppError("Không tìm thấy tour, có thể tour đã ngừng bán.", 404));

    // Act
    const res = await request(app).get("/tour/detail/tour-cu");

    // Assert
    expect(res.status).toBe(404);
    expect(res.text).toContain("Không tìm thấy tour");
    expect(res.text).toContain('href="/search"');
  });
});
