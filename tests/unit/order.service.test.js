// Unit test OrderService.exportGroupList (khung UC20 ở GĐ3; GĐ7 nối đơn hàng, hành khách).
jest.mock("../../services/departure.service", () => ({ getDeparture: jest.fn() }));

const departureService = require("../../services/departure.service");
const orderService = require("../../services/order.service");

describe("OrderService.exportGroupList", () => {
  test("exportGroupList_ChuaCoOrder_TraDanhSachRongKemThongTinLich", async () => {
    // Arrange
    const departure = { code: "HG001-201226", populate: jest.fn().mockResolvedValue() };
    departureService.getDeparture.mockResolvedValue(departure);

    // Act
    const data = await orderService.exportGroupList("dep1");

    // Assert
    expect(departureService.getDeparture).toHaveBeenCalledWith("dep1");
    expect(departure.populate).toHaveBeenCalledWith("tourId", "code name domestic");
    expect(data).toEqual({ departure, rows: [], orderCount: 0, missing: [], ready: false });
  });

  test("exportGroupList_KhongCoLich_Bao404", async () => {
    // Arrange
    departureService.getDeparture.mockRejectedValue(Object.assign(new Error("Không tìm thấy lịch khởi hành!"), { status: 404 }));

    // Act + Assert
    await expect(orderService.exportGroupList("x")).rejects.toMatchObject({ status: 404 });
  });
});
