// Unit test cho model AccountAdmin (CLS-02): checkPassword và can(permission).
// Không cần MongoDB: document tạo trong bộ nhớ; role gán bằng document Role đã "populate".
const bcrypt = require("bcryptjs");
const AccountAdmin = require("../../models/account-admin.model");
const Role = require("../../models/role.model");

const makeAccount = (overrides = {}) => new AccountAdmin({
  fullName: "Lê Thu Hà",
  email: "BanHang@TravelxHunter.test",
  password: "chua-bam",
  role: new Role({ name: "Bán hàng", permissions: ["order-view", "order-confirm"] }),
  ...overrides
});

describe("AccountAdmin.checkPassword", () => {
  test("checkPassword_MatKhauDung_TraVeTrue", async () => {
    // Arrange
    const account = makeAccount({ password: await bcrypt.hash("Matkhau123", 4) });

    // Act
    const ok = await account.checkPassword("Matkhau123");

    // Assert
    expect(ok).toBe(true);
  });

  test("checkPassword_MatKhauSai_TraVeFalse", async () => {
    // Arrange
    const account = makeAccount({ password: await bcrypt.hash("Matkhau123", 4) });

    // Act
    const ok = await account.checkPassword("matkhau123");

    // Assert
    expect(ok).toBe(false);
  });

  test("checkPassword_KhongPhaiChuoi_TraVeFalse", async () => {
    // Arrange: body JSON có thể gửi object thay cho chuỗi
    const account = makeAccount({ password: await bcrypt.hash("Matkhau123", 4) });

    // Act
    const ok = await account.checkPassword({ $ne: "" });

    // Assert
    expect(ok).toBe(false);
  });
});

describe("AccountAdmin.can", () => {
  test("can_NhomCoQuyen_TraVeTrue", () => {
    // Arrange
    const account = makeAccount();

    // Act + Assert
    expect(account.can("order-confirm")).toBe(true);
  });

  test("can_NhomKhongCoQuyen_TraVeFalse", () => {
    // Arrange
    const account = makeAccount();

    // Act + Assert
    expect(account.can("account-manage")).toBe(false);
  });

  test("can_TaiKhoanBiKhoa_TraVeFalseDuNhomCoQuyen", () => {
    // Arrange
    const account = makeAccount({ status: "inactive" });

    // Act + Assert
    expect(account.can("order-view")).toBe(false);
  });

  test("can_RoleChuaPopulate_TraVeFalse", () => {
    // Arrange: role chỉ là ObjectId, chưa nạp nhóm quyền
    const account = makeAccount({ role: new Role({ name: "x" })._id });

    // Act + Assert
    expect(account.can("order-view")).toBe(false);
  });
});

describe("AccountAdmin schema", () => {
  test("email_ChuHoa_DuocDoiSangChuThuong", () => {
    // Act
    const account = makeAccount();

    // Assert: đăng nhập bằng "banhang@..." vẫn tìm thấy
    expect(account.email).toBe("banhang@travelxhunter.test");
  });

  test("status_MacDinh_Active", () => {
    // Act
    const account = makeAccount();

    // Assert
    expect(account.status).toBe("active");
  });

  test("validate_TrangThaiLa_BaoLoi", () => {
    // Arrange
    const account = makeAccount({ status: "initial" });

    // Act
    const error = account.validateSync();

    // Assert: chỉ nhận active, inactive (enum AccountStatus, CLS-06)
    expect(error.errors.status).toBeDefined();
  });

  test("validate_ThieuNhomQuyen_BaoLoi", () => {
    // Arrange
    const account = makeAccount({ role: undefined });

    // Act
    const error = account.validateSync();

    // Assert: mỗi tài khoản thuộc đúng một nhóm quyền
    expect(error.errors.role).toBeDefined();
  });
});
