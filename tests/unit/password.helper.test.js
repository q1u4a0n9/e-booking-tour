// Unit test cho helpers/password.helper.js.
const bcrypt = require("bcryptjs");
const { hashPassword, generatePassword } = require("../../helpers/password.helper");

describe("password.helper", () => {
  test("hashPassword_MatKhau_KhongLuuNguyenVaSoKhopDuoc", async () => {
    // Act
    const hash = await hashPassword("Matkhau123");

    // Assert
    expect(hash).not.toBe("Matkhau123");
    expect(hash).toMatch(/^\$2[aby]\$10\$/); // chuỗi bcrypt, 10 vòng
    expect(await bcrypt.compare("Matkhau123", hash)).toBe(true);
  });

  test("hashPassword_BamHaiLan_RaHaiChuoiKhacNhau", async () => {
    // Act: mỗi lần băm có salt ngẫu nhiên riêng
    const [a, b] = await Promise.all([hashPassword("abc123"), hashPassword("abc123")]);

    // Assert
    expect(a).not.toBe(b);
  });

  test("generatePassword_MacDinh_Du12KyTuKhongCoKyTuDeNham", () => {
    // Act
    const password = generatePassword();

    // Assert
    expect(password).toHaveLength(12);
    expect(password).not.toMatch(/[0O1lI]/);
  });

  test("generatePassword_GoiNhieuLan_KhongLapLai", () => {
    // Act
    const set = new Set(Array.from({ length: 20 }, () => generatePassword()));

    // Assert
    expect(set.size).toBe(20);
  });
});
