// Unit test RefundService.create (CLS-05: create(order, amount): Refund; R16). Model giả, không cần MongoDB.
const mongoose = require("mongoose");
const Order = require("../../models/order.model");
const Refund = require("../../models/refund.model");
const refundService = require("../../services/refund.service");

afterEach(() => jest.restoreAllMocks());

describe("RefundService.create – tạo yêu cầu hoàn tiền", () => {
  test("create_DonHetHanHetCho_ChoHoanVaGhiLichSuTrongCungSession", async () => {
    // Arrange
    const order = { _id: new mongoose.Types.ObjectId(), code: "OD2612140417" };
    const create = jest.spyOn(Refund, "create").mockImplementation(async (docs) => docs.map((d) => new Refund(d)));
    const updateOne = jest.spyOn(Order, "updateOne").mockResolvedValue({ modifiedCount: 1 });
    const now = new Date("2026-12-14T03:00:00Z");

    // Act
    const refund = await refundService.create(order, 9800000, "phien", "Tiền về khi đơn đã hết hạn: tạo yêu cầu hoàn", now);

    // Assert
    expect(refund).toMatchObject({ amount: 9800000, status: "pending", cancelRequestId: null, transactionCode: null });
    expect(create).toHaveBeenCalledWith([{ orderId: order._id, amount: 9800000, status: "pending" }], { session: "phien" });
    expect(updateOne).toHaveBeenCalledWith(
      { _id: order._id },
      { $push: { history: { kind: "note", note: "Tiền về khi đơn đã hết hạn: tạo yêu cầu hoàn", actorId: null, createdAt: now } } },
      { session: "phien" }
    );
  });
});

describe("Refund – ràng buộc schema (CLS-01)", () => {
  const valid = (extra = {}) => ({ orderId: new mongoose.Types.ObjectId(), amount: 9800000, ...extra });

  test("validate_DuTruong_ChoHoanMacDinh", () => {
    // Act
    const refund = new Refund(valid());

    // Assert: BaseEntity (timestamps), không xóa mềm
    expect(refund.validateSync()).toBeUndefined();
    expect(refund.status).toBe("pending");
    expect(refund.refundedAt).toBeNull();
    expect(refund.handledBy).toBeNull();
    expect(refund.deleted).toBeUndefined();
  });

  test.each([
    ["SoTien0", { amount: 0 }, "amount"],
    ["SoTienLe", { amount: 1.5 }, "amount"],
    ["TrangThaiLa", { status: "approved" }, "status"],
    ["ThieuDon", { orderId: undefined }, "orderId"]
  ])("validate_%s_BaoLoiDungTruong", (name, extra, path) => {
    // Act + Assert
    expect(new Refund(valid(extra)).validateSync().errors[path]).toBeDefined();
  });
});
