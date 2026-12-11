// Unit test cho helpers/string.helper.js.
const { escapeRegex, exactInsensitive, slugify } = require("../../helpers/string.helper");

describe("string.helper", () => {
  test("escapeRegex_KyTuDacBiet_DuocThoat", () => {
    // Act
    const escaped = escapeRegex("a.b*(c)");

    // Assert: dùng trong RegExp không lỗi và chỉ khớp đúng chuỗi gốc
    expect(escaped).toBe("a\\.b\\*\\(c\\)");
    expect(new RegExp(escaped).test("a.b*(c)")).toBe(true);
    expect(new RegExp(escaped).test("axb")).toBe(false);
  });

  test("escapeRegex_DauNgoacMo_KhongLamRegExpLoi", () => {
    // Act + Assert: code mẫu sập khi tìm "(" (Y1)
    expect(() => new RegExp(escapeRegex("("))).not.toThrow();
  });

  test("exactInsensitive_KhacHoaThuong_VanKhop", () => {
    // Act + Assert
    expect(exactInsensitive("Bán hàng").test("BÁN HÀNG")).toBe(true);
    expect(exactInsensitive("Bán hàng").test("Bán hàng 2")).toBe(false);
    expect(exactInsensitive(".*").test("Kế toán")).toBe(false);
  });

  test.each([
    ["Tour miền Bắc – Sa Pa", "tour-mien-bac-sa-pa"],
    ["Đà Nẵng 4N3Đ", "da-nang-4n3d"],
    ["  HẠ LONG!!  ", "ha-long"],
    ["Tour nước ngoài / Châu Á", "tour-nuoc-ngoai-chau-a"]
  ])("slugify_%s_Tra %s", (text, expected) => {
    // Act + Assert
    expect(slugify(text)).toBe(expected);
  });

  test("slugify_ChiCoKyHieu_TraChuoiRong", () => {
    // Act + Assert: CatalogService báo lỗi khi tên không sinh được đường dẫn
    expect(slugify("!!! ---")).toBe("");
  });
});
