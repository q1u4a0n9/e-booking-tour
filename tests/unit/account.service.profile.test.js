// Unit test hồ sơ cá nhân, đổi mật khẩu trong AccountService (UC13). Model AccountAdmin là bản giả.
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn() }));
jest.mock("../../models/role.model", () => ({ findOne: jest.fn() }));

const bcrypt = require("bcryptjs");
const AccountAdmin = require("../../models/account-admin.model");
const accountService = require("../../services/account.service");
const { PASSWORD, makeAccount } = require("../helpers/admin-fixtures");

let me;

beforeEach(() => {
  jest.clearAllMocks();
  me = makeAccount("Bán hàng");
  me.save = jest.fn().mockResolvedValue(me);
  AccountAdmin.findOne.mockResolvedValue(me);
});

describe("AccountService.updateProfile", () => {
  test("updateProfile_GuiKemNhomQuyenTrangThaiEmail_ChiLuuHoTenVaSoDienThoai", async () => {
    // Arrange
    const roleBefore = me.role;
    const data = { fullName: "Lê Thu Hà", phone: "0912345678", role: "64b7f0a1c2d3e4f5a6b7c8d9", status: "inactive", email: "khac@x.vn" };

    // Act
    await accountService.updateProfile(me._id, data);

    // Assert
    expect(AccountAdmin.findOne).toHaveBeenCalledWith({ _id: me._id, deleted: false });
    expect(me.fullName).toBe("Lê Thu Hà");
    expect(me.phone).toBe("0912345678");
    expect(me.role).toBe(roleBefore);
    expect(me.status).toBe("active");
    expect(me.email).toBe("banhang@travelxhunter.test");
    expect(me.updatedBy).toEqual(me._id);
    expect(me.save).toHaveBeenCalled();
  });

  test("updateProfile_KhongTimThayTaiKhoan_Bao404", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(null);

    // Act + Assert
    await expect(accountService.updateProfile(me._id, { fullName: "A B", phone: "" })).rejects.toMatchObject({ status: 404 });
  });
});

describe("AccountService.changePassword", () => {
  test("changePassword_DungMatKhauHienTai_LuuMatKhauMoiDaBam", async () => {
    // Act
    await accountService.changePassword(me._id, PASSWORD, "MatKhauMoi1");

    // Assert
    expect(me.password).toMatch(/^\$2[ab]\$10\$/);
    expect(await bcrypt.compare("MatKhauMoi1", me.password)).toBe(true);
    expect(me.updatedBy).toEqual(me._id);
    expect(me.save).toHaveBeenCalled();
  });

  test("changePassword_SaiMatKhauHienTai_Bao400KhongLuu", async () => {
    // Arrange
    const before = me.password;

    // Act + Assert
    await expect(accountService.changePassword(me._id, "sai-roi", "MatKhauMoi1"))
      .rejects.toMatchObject({ status: 400, message: "Mật khẩu hiện tại không đúng" });
    expect(me.password).toBe(before);
    expect(me.save).not.toHaveBeenCalled();
  });
});
