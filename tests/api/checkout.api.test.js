// Test API trang Đặt tour (UC04 bước 1–3, luồng 1a): GET /checkout trả khung trang; danh sách lịch do checkout.js
// lấy qua POST /cart/detail (đã có test ở cart.api.test.js).
const request = require("supertest");
const app = require("../../app");

describe("GET /checkout", () => {
  test("GET_TrangDatTour_CoFormMauHanhKhachVaQuyTacTuServer", async () => {
    // Act
    const res = await request(app).get("/checkout?departureId=64b7f0a1c2d3e4f5a6b7ca01&adult=2");

    // Assert: hạn giữ chỗ, mức cọc lấy từ booking.helper (R13, R15), không viết cứng trong view
    expect(res.status).toBe(200);
    expect(res.text).toContain('id="booking-form"');
    expect(res.text).toContain('id="pax-template"');
    expect(res.text).toContain('data-deposit-percent="70"');
    expect(res.text).toContain("Giữ chỗ 15 phút");
    expect(res.text).toContain("Giữ chỗ 24 giờ");
    expect(res.text).toContain("Nhân viên liên hệ lấy thông tin");
    expect(res.text).toContain("Muốn nhân viên gọi tư vấn trước khi trả tiền?");
    expect(res.text).toContain("/assets/js/client/checkout.js");
  });
});
