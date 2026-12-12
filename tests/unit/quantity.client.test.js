// Unit test JS trình duyệt public/assets/js/client/quantity.js: giới hạn số khách R06, R11 và tạm tính.
// File chạy bằng thẻ <script> nên nạp vào một "window" giả bằng module vm, không cần trình duyệt.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const source = fs.readFileSync(path.join(__dirname, "../../public/assets/js/client/quantity.js"), "utf8");
const window = {};
vm.runInNewContext(source, { window });
const { Quantity } = window;

describe("Quantity.limits", () => {
  test("limits_ConNhieuCho_ToiDa10KhachMotDon", () => {
    // Act
    const range = Quantity.limits(20, { adult: 2, children: 1, baby: 1 });

    // Assert
    expect([...range.adult]).toEqual([1, 8]);
    expect([...range.children]).toEqual([0, 7]);
    expect([...range.baby]).toEqual([0, 7]);
  });

  test("limits_ConBaCho_NguoiLonVaTreEmKhongVuotChoConEmBeKhongTinh", () => {
    // Act
    const range = Quantity.limits(3, { adult: 2, children: 1, baby: 0 });

    // Assert: đã dùng đủ 3 chỗ; em bé không chiếm chỗ nên vẫn thêm được
    expect(range.adult[1]).toBe(2);
    expect(range.children[1]).toBe(1);
    expect(range.baby[1]).toBe(7);
  });

  test("limits_NguoiLon_LuonItNhatMot", () => {
    // Act + Assert: R11
    expect(Quantity.limits(5, { adult: 1, children: 0, baby: 0 }).adult[0]).toBe(1);
  });
});

describe("Quantity.total, text", () => {
  test("total_BaLoaiKhach_CongDungGia", () => {
    // Act
    const total = Quantity.total({ adult: 3690000, children: 2200000, baby: 1800000 }, { adult: 2, children: 1, baby: 1 });

    // Assert
    expect(total).toBe(11380000);
    expect(Quantity.money(total)).toBe("11.380.000 ₫");
  });

  test("text_BoQuaLoaiKhachBang0", () => {
    // Act + Assert
    expect(Quantity.text({ adult: 2, children: 0, baby: 1 })).toBe("2 người lớn, 1 em bé");
  });
});
