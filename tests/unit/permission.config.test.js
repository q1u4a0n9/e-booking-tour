// Unit test cho danh sách mã quyền (config/permission.js) đối chiếu bản Thiết kế mục 4.3.
const {
  PERMISSION_GROUPS,
  PERMISSION_CODES,
  DEFAULT_ROLES,
  ADMIN_ROLE_NAME
} = require("../../config/permission");
const { MAIN_MENU, SUB_MENU } = require("../../helpers/admin-menu.helper");

describe("config/permission", () => {
  test("PERMISSION_CODES_TheoThietKe43_Du24MaKhongTrung", () => {
    // Assert
    expect(PERMISSION_CODES).toHaveLength(24);
    expect(new Set(PERMISSION_CODES).size).toBe(24);
  });

  test("PERMISSION_CODES_MaCuCuaCodeMau_DaBo", () => {
    // Assert: các mã code mẫu có nhưng thiết kế bỏ hoặc đổi tên
    ["order-edit", "user-view", "upload", "profile-edit", "account-admin-manage"].forEach((code) => {
      expect(PERMISSION_CODES).not.toContain(code);
    });
  });

  test("PERMISSION_GROUPS_MoiMuc_CoNhanTiengViet", () => {
    // Assert: form Nhóm quyền vẽ ô tích từ nhãn này
    PERMISSION_GROUPS.forEach((group) => {
      expect(group.group).toBeTruthy();
      group.items.forEach((item) => expect(item.label).toBeTruthy());
    });
  });

  test("DEFAULT_ROLES_NamNhom_TenDungR03VaChiDungMaHopLe", () => {
    // Assert
    expect(DEFAULT_ROLES.map((r) => r.name)).toEqual(["Điều hành", "Bán hàng", "Kế toán", "Quản trị", "Giám đốc"]);
    DEFAULT_ROLES.forEach((role) => {
      role.permissions.forEach((code) => expect(PERMISSION_CODES).toContain(code));
    });
  });

  test("DEFAULT_ROLES_GiamDoc_ChiXemTongQuanVaDonHang", () => {
    // Arrange
    const director = DEFAULT_ROLES.find((r) => r.name === "Giám đốc");

    // Assert: nhóm Giám đốc chỉ xem, không thao tác (chốt 26/11/2026)
    expect(director.permissions).toEqual(["dashboard-view", "order-view"]);
  });

  test("DEFAULT_ROLES_NhomQuanTri_CoQuyenQuanLyTaiKhoanVaNhomQuyen", () => {
    // Arrange
    const admin = DEFAULT_ROLES.find((r) => r.name === ADMIN_ROLE_NAME);

    // Assert: tài khoản quản trị đầu phải tự tạo được tài khoản và nhóm quyền khác
    expect(admin.permissions).toEqual(expect.arrayContaining(["account-manage", "role-manage"]));
  });

  test("menuQuanTri_MoiMaQuyenTrongMenu_DeuCoTrongDanhSach", () => {
    // Assert: menu không được dùng mã quyền gõ sai
    [...MAIN_MENU, ...SUB_MENU].forEach((item) => {
      item.permissions.forEach((code) => expect(PERMISSION_CODES).toContain(code));
    });
  });
});
