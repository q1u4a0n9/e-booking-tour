// Unit test cho menu quản trị lọc theo mã quyền (nhóm quyền lấy theo bản Thiết kế mục 4.3).
const { visibleMenu, MAIN_MENU } = require("../../helpers/admin-menu.helper");

const keysOf = (items) => items.map((item) => item.key);

describe("visibleMenu", () => {
  test("visibleMenu_GiamDoc_ChiThayTongQuanDonHangVaThongTinCaNhan", () => {
    // Arrange: nhóm Giám đốc chỉ có dashboard-view, order-view (chốt 26/11/2026)
    const permissions = ["dashboard-view", "order-view"];

    // Act
    const menu = visibleMenu(permissions);

    // Assert
    expect(keysOf(menu.main)).toEqual(["dashboard", "order"]);
    expect(keysOf(menu.sub)).toEqual(["profile"]);
  });

  test("visibleMenu_KeToan_ThayThuPhanConLaiNhoMotTrongHaiMaQuyen", () => {
    // Arrange: "Thu phần còn lại" cần order-confirm HOẶC payment-record
    const permissions = ["dashboard-view", "order-view", "payment-record", "refund-process"];

    // Act
    const menu = visibleMenu(permissions);

    // Assert
    expect(keysOf(menu.main)).toEqual(["dashboard", "order", "receivable", "payment", "refund"]);
  });

  test("visibleMenu_KhongCoQuyenNao_ChiConThongTinCaNhan", () => {
    // Act
    const menu = visibleMenu([]);

    // Assert
    expect(menu.main).toEqual([]);
    expect(keysOf(menu.sub)).toEqual(["profile"]);
  });

  test("MAIN_MENU_MoiMuc_CoDuongDanBatDauBangAdmin", () => {
    // Assert: mọi đường dẫn quản trị có tiền tố /admin (bản Thiết kế mục 4.2)
    MAIN_MENU.forEach((item) => expect(item.href.startsWith("/admin/")).toBe(true));
  });
});
