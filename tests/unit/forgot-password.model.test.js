// Unit test schema ForgotPassword (CLS-02): TTL tự xóa mã, đếm số lần sai. Không cần MongoDB.
const ForgotPassword = require("../../models/forgot-password.model");

describe("ForgotPassword model", () => {
  test("schema_ExpireAt_CoIndexTtlTuXoaKhiHetHan", () => {
    // Act
    const indexes = ForgotPassword.schema.indexes();

    // Assert
    expect(indexes).toEqual(expect.arrayContaining([[{ expireAt: 1 }, expect.objectContaining({ expireAfterSeconds: 0 })]]));
  });

  test("schema_TaoMoi_AttemptsMacDinh0EmailChuThuong", () => {
    // Act
    const record = new ForgotPassword({ email: " KeToan@TravelxHunter.test ", otp: "hash", expireAt: new Date() });

    // Assert
    expect(record.attempts).toBe(0);
    expect(record.email).toBe("ketoan@travelxhunter.test");
    expect(record.validateSync()).toBeUndefined();
  });

  test("schema_ThieuMaHoacHanDung_KhongHopLe", () => {
    // Act
    const error = new ForgotPassword({ email: "a@b.vn" }).validateSync();

    // Assert
    expect(Object.keys(error.errors)).toEqual(expect.arrayContaining(["otp", "expireAt"]));
  });

  test("model_TenCollection_LaForgotPassword", () => {
    // Assert
    expect(ForgotPassword.collection.collectionName).toBe("forgot-password");
    expect(ForgotPassword.schema.options.timestamps).toBe(true);
  });
});
