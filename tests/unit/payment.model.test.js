// Unit test model Payment (CLS-01, bản Thiết kế mục 2.3, 2.4). Không cần MongoDB: validateSync kiểm ràng buộc schema.
const mongoose = require("mongoose");
const Payment = require("../../models/payment.model");

const valid = (extra = {}) => ({
  orderId: new mongoose.Types.ObjectId(), gateway: "vnpay", transactionCode: "OD2612140417-1765700000000",
  kind: "deposit", amount: 9800000, status: "success", paidAt: new Date(), ...extra
});

describe("Payment – ràng buộc schema", () => {
  test("validate_DuTruong_KhongLoiVaGiaTriMacDinh", () => {
    // Act
    const payment = new Payment(valid({ paidAt: undefined }));

    // Assert: BaseEntity (timestamps), không có trường xóa mềm; online thì không có người ghi nhận
    expect(payment.validateSync()).toBeUndefined();
    expect(payment.recordedBy).toBeNull();
    expect(payment.paidAt).toBeNull();
    expect(payment.deleted).toBeUndefined();
  });

  test("validate_KindTransfer_HopLe", () => {
    // Act + Assert: số chuyển từ đơn cũ khi bớt khách (UC29, quyết định 12/12)
    expect(new Payment(valid({ kind: "transfer", gateway: "cash", transactionCode: null })).validateSync()).toBeUndefined();
  });

  test.each([
    ["CongLa", { gateway: "momo" }, "gateway"],
    ["KhoanLa", { kind: "half" }, "kind"],
    ["TrangThaiLa", { status: "pending" }, "status"],
    ["SoTien0", { amount: 0 }, "amount"],
    ["SoTienLe", { amount: 1000.5 }, "amount"],
    ["ThieuDon", { orderId: undefined }, "orderId"]
  ])("validate_%s_BaoLoiDungTruong", (name, extra, path) => {
    // Act
    const error = new Payment(valid(extra)).validateSync();

    // Assert
    expect(error.errors[path]).toBeDefined();
  });

  test("index_MaGiaoDichUnique_ChiTinhGiaoDichCoMa", () => {
    // Act
    const index = Payment.schema.indexes().find(([fields]) => fields.transactionCode === 1);

    // Assert: cổng gửi lặp cùng mã thì CSDL chặn ghi lần hai (UC05 luồng 5c); tiền mặt không mã thì không tính
    expect(index[1]).toMatchObject({ unique: true, partialFilterExpression: { transactionCode: { $type: "string" } } });
  });
});
