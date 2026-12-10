// Unit test cho menu quản trị lọc theo mã quyền (nhóm quyền lấy theo bản Thiết kế mục 4.3).
const { visibleMenu, firstMenuHref, MAIN_MENU } = require("../../helpers/admin-menu.helper");
const { DEFAULT_ROLES } = require("../../config/permission");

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

describe("firstMenuHref", () => {
  // Kết quả mong đợi lấy đúng UC11 bước 4 của bản Phân tích.
  const expected = {
    "Điều hành": "/admin/category/list",
    "Bán hàng": "/admin/departure/list",
    "Kế toán": "/admin/dashboard",
    "Quản trị": "/admin/dashboard",
    "Giám đốc": "/admin/dashboard"
  };

  test.each(DEFAULT_ROLES.map((role) => [role.name, role.permissions]))(
    "firstMenuHref_Nhom%s_MoDungMucMenuDauTien",
    (name, permissions) => {
      // Act + Assert
      expect(firstMenuHref(permissions)).toBe(expected[name]);
    }
  );

  test("firstMenuHref_KhongCoQuyenNao_VaoThongTinCaNhan", () => {
    // Act + Assert
    expect(firstMenuHref([])).toBe("/admin/profile/edit");
  });
});
