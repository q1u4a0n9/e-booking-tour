// Unit test JS trình duyệt public/assets/js/client/cart-store.js: giỏ ở localStorage và mini cart.
// Chạy file trong "window" giả (module vm) với localStorage, document tối giản.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const source = fs.readFileSync(path.join(__dirname, "../../public/assets/js/client/cart-store.js"), "utf8");
const ID = "64b7f0a1c2d3e4f5a6b7ca01";
const ID2 = "64b7f0a1c2d3e4f5a6b7ca02";

const load = (saved) => {
  const data = new Map(saved === undefined ? [] : [["ebt_cart", saved]]);
  const badge = { textContent: "" };
  const window = { addEventListener: jest.fn() };
  vm.runInNewContext(source, {
    window,
    localStorage: { getItem: (key) => data.get(key) || null, setItem: (key, value) => data.set(key, value) },
    document: { querySelectorAll: () => [badge] }
  });
  return { CartStore: window.CartStore, data, badge };
};

describe("CartStore", () => {
  test("get_DuLieuHong_TraGioRong", () => {
    // Act + Assert
    expect(load("{khong phai json").CartStore.get()).toEqual([]);
  });

  test("get_DongSaiDang_BoDongHongVaEpSoKhach", () => {
    // Arrange: một dòng bị sửa tay, một dòng mã lịch sai, một dòng trùng
    const saved = JSON.stringify([
      { departureId: ID, adult: 0, children: 99, baby: "2", locationFrom: "x" },
      { departureId: "abc", adult: 1 },
      { departureId: ID, adult: 3 }
    ]);

    // Act
    const lines = load(saved).CartStore.get();

    // Assert
    expect(JSON.parse(JSON.stringify(lines))).toEqual([{ departureId: ID, locationFrom: "", adult: 1, children: 0, baby: 0, checked: true }]);
  });

  test("add_LichMoiRoiLichDaCo_ThemRoiCapNhatVaDemTrenHeader", () => {
    // Arrange
    const { CartStore, badge } = load();

    // Act
    const first = CartStore.add({ departureId: ID, locationFrom: "", adult: 1, children: 0, baby: 0 });
    CartStore.add({ departureId: ID2, locationFrom: "", adult: 1, children: 0, baby: 0 });
    const second = CartStore.add({ departureId: ID, locationFrom: "", adult: 4, children: 1, baby: 0 });

    // Assert: UC03 bước 3 – lịch đã có thì cập nhật số khách
    expect(first).toBe(false);
    expect(second).toBe(true);
    expect(CartStore.get()).toHaveLength(2);
    expect(CartStore.get()[0].adult).toBe(4);
    expect(badge.textContent).toBe(2);
  });
});
