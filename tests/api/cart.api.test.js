// Test API giỏ hàng (UC03): GET /cart, POST /cart/detail (Joi, không tin dữ liệu trình duyệt gửi).
jest.mock("../../services/departure.service", () => ({ cartDetail: jest.fn() }));

const request = require("supertest");
const app = require("../../app");
const departureService = require("../../services/departure.service");

const ID = "64b7f0a1c2d3e4f5a6b7ca01";

beforeEach(() => {
  jest.clearAllMocks();
  departureService.cartDetail.mockResolvedValue({ items: [], notices: [] });
});

describe("GET /cart", () => {
  test("GET_GioHang_TraKhungTrangVaTemplateDong", async () => {
    // Act
    const res = await request(app).get("/cart");

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain('id="cart-item-template"');
    expect(res.text).toContain("/assets/js/client/cart.js");
    expect(res.text).toContain("/assets/js/client/cart-store.js"); // mini cart ở mọi trang
  });
});

describe("POST /cart/detail", () => {
  test("POST_GioHopLe_ChiDuaMaLichDiemDonSoKhachChoService", async () => {
    // Act: trình duyệt tự gửi thêm giá, tổng tiền
    const res = await request(app).post("/cart/detail").send({
      items: [{ departureId: ID, adult: 2, children: "1", priceAdult: 1000, total: 1 }]
    });

    // Assert: giá bị bỏ, số khách đã ép kiểu
    expect(res.status).toBe(200);
    expect(res.body.code).toBe("success");
    expect(departureService.cartDetail).toHaveBeenCalledWith(
      [{ departureId: ID, locationFrom: "", adult: 2, children: 1, baby: 0 }],
      expect.any(Date)
    );
  });

  test.each([
    ["MaLichLaObject", { items: [{ departureId: { $ne: null } }] }],
    ["SoKhachQua10", { items: [{ departureId: ID, adult: 11 }] }],
    ["TrungLich", { items: [{ departureId: ID }, { departureId: ID }] }],
    ["KhongCoItems", {}]
  ])("POST_%s_Tra400KhongGoiService", async (name, body) => {
    // Act
    const res = await request(app).post("/cart/detail").send(body);

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("error");
    expect(departureService.cartDetail).not.toHaveBeenCalled();
  });

  test("POST_GioRong_TraDanhSachRong", async () => {
    // Act
    const res = await request(app).post("/cart/detail").send({ items: [] });

    // Assert
    expect(res.body).toMatchObject({ code: "success", items: [], notices: [] });
  });
});
