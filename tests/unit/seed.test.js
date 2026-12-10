// Unit test cho script seed: thay các model bằng bản giả, kiểm tra lệnh gửi xuống CSDL.
jest.mock("../../models/city.model", () => ({
  bulkWrite: jest.fn()
}));
jest.mock("../../models/role.model", () => ({
  bulkWrite: jest.fn(),
  findOne: jest.fn()
}));
jest.mock("../../models/account-admin.model", () => ({
  findOne: jest.fn(),
  create: jest.fn()
}));
jest.mock("../../helpers/password.helper", () => ({
  hashPassword: jest.fn(async (raw) => `hash(${raw})`),
  generatePassword: jest.fn(() => "SinhNgauNhien")
}));

const City = require("../../models/city.model");
const Role = require("../../models/role.model");
const AccountAdmin = require("../../models/account-admin.model");
const { DEFAULT_ROLES } = require("../../config/permission");
const {
  CITIES,
  DEMO_ACCOUNTS,
  seedCities,
  seedRoles,
  seedAdminAccount,
  seedDemoAccounts
} = require("../../scripts/seed");

beforeEach(() => {
  jest.clearAllMocks();
});

describe("seedCities", () => {
  test("seedCities_ChayLanDau_UpsertTheoTenChoMoiThanhPho", async () => {
    // Arrange
    City.bulkWrite.mockResolvedValue({ upsertedCount: CITIES.length });

    // Act
    const added = await seedCities();

    // Assert: mỗi thành phố một lệnh upsert, chỉ ghi khi chưa có ($setOnInsert)
    const operations = City.bulkWrite.mock.calls[0][0];
    expect(operations).toHaveLength(CITIES.length);
    expect(operations[0]).toEqual({
      updateOne: {
        filter: { name: "Hà Nội" },
        update: { $setOnInsert: { name: "Hà Nội" } },
        upsert: true
      }
    });
    expect(added).toBe(CITIES.length);
  });

  test("seedCities_ChayLanHai_KhongThemBanGhiNao", async () => {
    // Arrange: mọi thành phố đã có sẵn
    City.bulkWrite.mockResolvedValue({ upsertedCount: 0 });

    // Act
    const added = await seedCities();

    // Assert
    expect(added).toBe(0);
  });

  test("CITIES_DanhSachThanhPho_KhongTrungTen", () => {
    // Assert: tên trùng sẽ vi phạm index unique của City
    expect(new Set(CITIES).size).toBe(CITIES.length);
  });
});

describe("seedRoles", () => {
  test("seedRoles_ChayLanDau_UpsertNamNhomBangSetOnInsert", async () => {
    // Arrange
    Role.bulkWrite.mockResolvedValue({ upsertedCount: 5 });

    // Act
    const added = await seedRoles();

    // Assert: chỉ ghi khi tạo mới → quyền quản trị đã sửa không bị ghi đè
    const operations = Role.bulkWrite.mock.calls[0][0];
    expect(operations).toHaveLength(5);
    expect(operations[1]).toEqual({
      updateOne: {
        filter: { name: "Bán hàng" },
        update: { $setOnInsert: DEFAULT_ROLES[1] },
        upsert: true
      }
    });
    expect(added).toBe(5);
  });
});

describe("seedAdminAccount", () => {
  const adminRole = { _id: "role-quantri", name: "Quản trị" };

  test("seedAdminAccount_ChuaCoVaKhongDatMatKhau_TaoVoiMatKhauSinhNgauNhienDaBam", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(null);
    Role.findOne.mockResolvedValue(adminRole);

    // Act
    const result = await seedAdminAccount({ SEED_ADMIN_EMAIL: " Admin@X.vn " });

    // Assert
    expect(Role.findOne).toHaveBeenCalledWith({ name: "Quản trị" });
    expect(AccountAdmin.create).toHaveBeenCalledWith(expect.objectContaining({
      email: "admin@x.vn",
      password: "hash(SinhNgauNhien)",
      role: "role-quantri",
      status: "active"
    }));
    expect(result).toEqual({ created: true, email: "admin@x.vn", generatedPassword: "SinhNgauNhien" });
  });

  test("seedAdminAccount_CoSeedAdminPassword_DungMatKhauDoVaKhongInRa", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(null);
    Role.findOne.mockResolvedValue(adminRole);

    // Act
    const result = await seedAdminAccount({ SEED_ADMIN_PASSWORD: "TuDat123" });

    // Assert
    expect(AccountAdmin.create.mock.calls[0][0].password).toBe("hash(TuDat123)");
    expect(result.generatedPassword).toBeNull();
  });

  test("seedAdminAccount_EmailDaCo_KhongTaoLaiKhongDoiMatKhau", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue({ email: "quantri@travelxhunter.test" });

    // Act
    const result = await seedAdminAccount({});

    // Assert
    expect(AccountAdmin.create).not.toHaveBeenCalled();
    expect(result).toEqual({ created: false, email: "quantri@travelxhunter.test", generatedPassword: null });
  });

  test("seedAdminAccount_ChuaCoNhomQuanTri_BaoLoiRoRang", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(null);
    Role.findOne.mockResolvedValue(null);

    // Act + Assert
    await expect(seedAdminAccount({})).rejects.toThrow("Quản trị");
  });
});

describe("seedDemoAccounts", () => {
  test("seedDemoAccounts_ChuaCo_TaoDuTaiKhoanMauCoMotTaiKhoanBiKhoa", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(null);
    Role.findOne.mockImplementation(async ({ name }) => ({ _id: `role-${name}`, name }));

    // Act
    const result = await seedDemoAccounts({ SEED_DEMO_PASSWORD: "Demo1234" });

    // Assert
    expect(result).toEqual({ added: DEMO_ACCOUNTS.length, password: "Demo1234" });
    const statuses = AccountAdmin.create.mock.calls.map((call) => call[0].status);
    expect(statuses).toContain("inactive");
  });
});
