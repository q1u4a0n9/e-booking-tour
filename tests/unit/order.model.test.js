// Unit test model Order + OrderItem + StatusHistory (CLS-01, bản Thiết kế mục 2.3, 2.4). Không cần MongoDB:
// validateSync kiểm tra ràng buộc của schema, phương thức gọi lại công thức ở booking.helper.
const mongoose = require("mongoose");
const Order = require("../../models/order.model");

const vn = (text) => new Date(`${text}+07:00`);
const item = (extra = {}) => ({
  departureId: new mongoose.Types.ObjectId(),
  tourName: "Hà Giang 3N2Đ",
  departureDate: vn("2027-01-20T00:00:00"),
  locationFromId: new mongoose.Types.ObjectId(),
  quantityAdult: 2, quantityChildren: 1, quantityBaby: 1,
  priceAdult: 5000000, priceChildren: 3500000, priceBaby: 500000,
  ...extra
});
const valid = (extra = {}) => ({
  code: "OD2612120417",
  fullName: "Nguyễn Văn An",
  phone: "0912345678",
  email: "An@Example.com",
  items: [item()],
  subTotal: 14000000,
  total: 14000000,
  paymentMethod: "bank",
  paymentType: "deposit",
  depositAmount: 9800000,
  agreedTerms: true,
  ...extra
});

describe("Order – ràng buộc schema", () => {
  test("validate_DuTruong_KhongLoiVaGiaTriMacDinh", () => {
    // Arrange
    const order = new Order(valid());

    // Act
    const error = order.validateSync();

    // Assert: đơn mới "Chờ thanh toán", "Chưa thanh toán" (bản Thiết kế 1.6); email lưu chữ thường
    expect(error).toBeUndefined();
    expect(order.status).toBe("pending_payment");
    expect(order.paymentStatus).toBe("unpaid");
    expect(order.paidAmount).toBe(0);
    expect(order.email).toBe("an@example.com");
    expect(order.passengerInfoLater).toBe(false);
    expect(order.deleted).toBe(false); // AuditableEntity
  });

  test.each([
    ["KhongCoDong", { items: [] }, "items"],
    ["DongKhongCoNguoiLon", { items: [item({ quantityAdult: 0 })] }, "items.0.quantityAdult"],
    ["SoKhachLe", { items: [item({ quantityChildren: 1.5 })] }, "items.0.quantityChildren"],
    ["PhuongThucLa", { paymentMethod: "momo" }, "paymentMethod"],
    ["HinhThucLa", { paymentType: "half" }, "paymentType"],
    ["ChuaDongYDieuKhoan", { agreedTerms: false }, "agreedTerms"],
    ["TrangThaiLa", { status: "paid" }, "status"],
    ["TienAm", { total: -1 }, "total"]
  ])("validate_%s_BaoLoiDungTruong", (name, extra, path) => {
    // Act
    const error = new Order(valid(extra)).validateSync();

    // Assert
    expect(error.errors[path]).toBeDefined();
  });

  test("validate_LichSuTrangThaiLa_BaoLoi", () => {
    // Arrange
    const order = new Order(valid({ history: [{ kind: "status", fromStatus: null, toStatus: "abc" }] }));

    // Act + Assert
    expect(order.validateSync().errors["history.0.toStatus"]).toBeDefined();
  });

  test("index_DungBanThietKe24", () => {
    // Act
    const indexes = Order.schema.indexes();

    // Assert: code unique; { status, holdExpiresAt } cho Bộ hẹn giờ; items.departureId cho lịch
    expect(indexes).toEqual(expect.arrayContaining([
      [{ code: 1 }, expect.objectContaining({ unique: true })],
      [{ status: 1, holdExpiresAt: 1 }, expect.anything()],
      [{ "items.departureId": 1 }, expect.anything()]
    ]));
  });
});

describe("Order – phương thức (CLS-01)", () => {
  test("calcTotal_HaiDong_GhiSubTotalTotalVaTraTong", () => {
    // Arrange: dòng 1: 2×5.000.000 + 1×3.500.000 + 1×500.000 = 14.000.000; dòng 2: 1×3.850.000
    const order = new Order(valid({ items: [item(), item({ quantityAdult: 1, quantityChildren: 0, quantityBaby: 0, priceAdult: 3850000 })], subTotal: 0, total: 0 }));

    // Act
    const total = order.calcTotal();

    // Assert
    expect(total).toBe(17850000);
    expect(order.subTotal).toBe(17850000);
    expect(order.total).toBe(17850000);
    expect(order.items[0].subTotal()).toBe(14000000);
  });

  test("amountDue_DonCocChuaTra_Tra70PhanTram", () => {
    // Act + Assert
    expect(new Order(valid()).amountDue()).toBe(9800000);
    expect(new Order(valid({ paymentType: "full", depositAmount: 0 })).amountDue()).toBe(14000000);
  });

  test("finalDueDate_CoHanTra_HetNgayHomSau", () => {
    // Arrange
    const order = new Order(valid({ remainingDueDate: vn("2027-01-10T23:59:59.999") }));

    // Act + Assert: R15 – hạn chót hết ngày (đi − 9)
    expect(order.finalDueDate()).toEqual(vn("2027-01-11T23:59:59.999"));
    expect(new Order(valid({ paymentType: "full" })).finalDueDate()).toBeNull();
  });
});

describe("Order.expire – đơn quá hạn giữ chỗ (CLS-01, SEQ-04, UC09)", () => {
  afterEach(() => jest.restoreAllMocks());

  test("expire_VanChoThanhToan_LenhCoDieuKienGhiLichSuTraTrue", async () => {
    // Arrange
    const updateOne = jest.spyOn(Order, "updateOne").mockResolvedValue({ modifiedCount: 1 });
    const order = new Order(valid({ holdExpiresAt: new Date("2026-12-12T03:00:00Z") }));
    const now = new Date("2026-12-12T03:01:00Z");

    // Act
    const ok = await order.expire("phien", now);

    // Assert: điều kiện status = pending_payment nằm trong lệnh ghi (đơn vừa thanh toán thì không khớp)
    expect(ok).toBe(true);
    const [filter, update, options] = updateOne.mock.calls[0];
    expect(filter).toEqual({ _id: order._id, status: "pending_payment", holdExpiresAt: { $lte: now } });
    expect(update.$set).toEqual({ status: "expired" });
    expect(update.$push.history).toMatchObject({ kind: "status", fromStatus: "pending_payment", toStatus: "expired", createdAt: now });
    expect(options).toEqual({ session: "phien" });
    expect(order.status).toBe("expired");
  });

  test("expire_DonVuaDuocThanhToan_TraFalseKhongDoi", async () => {
    // Arrange: luồng 2a
    jest.spyOn(Order, "updateOne").mockResolvedValue({ modifiedCount: 0 });
    const order = new Order(valid());

    // Act + Assert
    expect(await order.expire("phien")).toBe(false);
    expect(order.status).toBe("pending_payment");
  });
});

describe("Order.markPaid – ghi nhận tiền (CLS-01, SEQ-03, UC05 bước 6)", () => {
  afterEach(() => jest.restoreAllMocks());
  const now = new Date("2026-12-14T03:00:00Z");

  test("markPaid_CocLanDau_DaCocChuyenChoXacNhanBoHanGiuCho", async () => {
    // Arrange: đơn cọc 70% của 14.000.000 = 9.800.000
    const updateOne = jest.spyOn(Order, "updateOne").mockResolvedValue({ modifiedCount: 1 });
    const order = new Order(valid({ holdExpiresAt: new Date("2026-12-14T03:10:00Z") }));

    // Act
    const ok = await order.markPaid(9800000, "phien", now, "Thanh toán 9.800.000 ₫ qua VNPay");

    // Assert: lệnh có điều kiện theo trạng thái, trạng thái thanh toán và số đã trả lúc đọc
    expect(ok).toBe(true);
    const [filter, update, options] = updateOne.mock.calls[0];
    expect(filter).toEqual({ _id: order._id, status: "pending_payment", paymentStatus: "unpaid", paidAmount: 0 });
    expect(update.$set).toEqual({ paymentStatus: "deposit", paidAmount: 9800000, status: "pending_confirm", holdExpiresAt: null });
    expect(update.$push.history).toMatchObject({ kind: "status", fromStatus: "pending_payment", toStatus: "pending_confirm", note: "Thanh toán 9.800.000 ₫ qua VNPay", createdAt: now });
    expect(options).toEqual({ session: "phien" });
    expect(order.status).toBe("pending_confirm");
    expect(order.paymentStatus).toBe("deposit");
    expect(order.holdExpiresAt).toBeNull();
  });

  test("markPaid_TraDuLanDau_DaThanhToan", async () => {
    // Arrange
    const updateOne = jest.spyOn(Order, "updateOne").mockResolvedValue({ modifiedCount: 1 });
    const order = new Order(valid({ paymentType: "full", depositAmount: 0 }));

    // Act
    await order.markPaid(14000000, null, now);

    // Assert
    expect(updateOne.mock.calls[0][1].$set).toMatchObject({ paymentStatus: "paid", paidAmount: 14000000, status: "pending_confirm" });
  });

  test("markPaid_PhanConLai_DaThanhToanGiuTrangThaiDon", async () => {
    // Arrange: đơn đã cọc, đã được xác nhận
    const updateOne = jest.spyOn(Order, "updateOne").mockResolvedValue({ modifiedCount: 1 });
    const order = new Order(valid({ status: "confirmed", paymentStatus: "deposit", paidAmount: 9800000 }));

    // Act
    await order.markPaid(4200000, null, now, "Phần còn lại");

    // Assert: không đổi trạng thái đơn, lịch sử loại ghi chú
    const [filter, update] = updateOne.mock.calls[0];
    expect(filter).toMatchObject({ status: "confirmed", paymentStatus: "deposit", paidAmount: 9800000 });
    expect(update.$set).toEqual({ paymentStatus: "paid", paidAmount: 14000000 });
    expect(update.$push.history).toMatchObject({ kind: "note", note: "Phần còn lại" });
    expect(order.status).toBe("confirmed");
  });

  test("markPaid_DonHetHanDaGiuLaiCho_ChuyenChoXacNhan", async () => {
    // Arrange: R16 – tiền về khi đơn đã "Hết hạn" và đã giữ lại được chỗ
    const updateOne = jest.spyOn(Order, "updateOne").mockResolvedValue({ modifiedCount: 1 });
    const order = new Order(valid({ status: "expired" }));

    // Act
    await order.markPaid(9800000, "phien", now);

    // Assert
    const [filter, update] = updateOne.mock.calls[0];
    expect(filter.status).toBe("expired");
    expect(update.$push.history).toMatchObject({ fromStatus: "expired", toStatus: "pending_confirm" });
  });

  test("markPaid_DonVuaBiBoHenGioHuy_TraFalseKhongDoi", async () => {
    // Arrange: ExpireHoldJob ghi trước nên điều kiện status = pending_payment không còn khớp
    jest.spyOn(Order, "updateOne").mockResolvedValue({ modifiedCount: 0 });
    const order = new Order(valid());

    // Act + Assert
    expect(await order.markPaid(9800000, "phien", now)).toBe(false);
    expect(order.status).toBe("pending_payment");
    expect(order.paidAmount).toBe(0);
  });

  test.each([[0], [-1], [1.5]])("markPaid_SoTien%p_NemLoiKhongGhi", async (amount) => {
    // Arrange
    const updateOne = jest.spyOn(Order, "updateOne");

    // Act + Assert
    await expect(new Order(valid()).markPaid(amount)).rejects.toThrow("số nguyên dương");
    expect(updateOne).not.toHaveBeenCalled();
  });
});
