// Unit test AccountService phần tài khoản (UC24): listAccounts, saveAccount. Model giả.
jest.mock("../../models/account-admin.model", () => ({ find: jest.fn(), findOne: jest.fn(), create: jest.fn() }));
jest.mock("../../models/role.model", () => ({ find: jest.fn(), findOne: jest.fn() }));
jest.mock("../../helpers/password.helper", () => ({ hashPassword: jest.fn(async (raw) => `hash(${raw})`) }));

const AccountAdmin = require("../../models/account-admin.model");
const Role = require("../../models/role.model");
const accountService = require("../../services/account.service");
const uploadService = require("../../services/upload.service");

const ROLE_SALE = "6b1a7005b4c6817fe7c85a02";
const ROLE_ADMIN = "6b1a7005b4c6817fe7c85a04";
const actor = { _id: "acc-admin", role: { _id: ROLE_ADMIN } };

const accountDoc = (fields) => ({
  status: "active",
  ...fields,
  save: jest.fn(function () {
    return Promise.resolve(this);
  })
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe("AccountService.listAccounts", () => {
  beforeEach(() => {
    AccountAdmin.find.mockReturnValue({ populate: jest.fn().mockReturnValue({ sort: jest.fn().mockResolvedValue([]) }) });
  });

  test("listAccounts_TuKhoaCoKyTuDacBiet_ThoatRegexVaTimTrenBaTruong", async () => {
    // Act
    await accountService.listAccounts({ keyword: " (hà ", role: ROLE_SALE, status: "inactive" });

    // Assert
    const filter = AccountAdmin.find.mock.calls[0][0];
    expect(filter.deleted).toBe(false);
    expect(filter.$or.map((c) => Object.keys(c)[0])).toEqual(["fullName", "email", "phone"]);
    expect(filter.$or[0].fullName.source).toBe("\\(hà");
    expect(filter.role).toBe(ROLE_SALE);
    expect(filter.status).toBe("inactive");
  });

  test("listAccounts_ThamSoLaObjectHoacGiaTriLa_BoQua", async () => {
    // Act: ?role[$ne]=x&status=abc
    await accountService.listAccounts({ keyword: { $gt: "" }, role: { $ne: "x" }, status: "abc" });

    // Assert: không có toán tử Mongo nào lọt vào filter (Y4)
    expect(AccountAdmin.find.mock.calls[0][0]).toEqual({ deleted: false });
  });
});

describe("AccountService.saveAccount – tạo", () => {
  const data = { fullName: "Lê Thu Hà", email: "ha@x.test", phone: "", password: "abc123", role: ROLE_SALE, status: "active" };

  test("saveAccount_TaoHopLe_BamMatKhauVaGhiNguoiTao", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(null);
    Role.findOne.mockResolvedValue({ _id: ROLE_SALE });
    AccountAdmin.create.mockImplementation(async (fields) => fields);

    // Act
    await accountService.saveAccount(data, actor);

    // Assert
    expect(AccountAdmin.create).toHaveBeenCalledWith({
      fullName: "Lê Thu Hà", email: "ha@x.test", phone: "", password: "hash(abc123)",
      role: ROLE_SALE, status: "active", avatar: "", createdBy: "acc-admin", updatedBy: "acc-admin"
    });
  });

  test("saveAccount_EmailDaCo_Bao409", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue({ _id: "khac" });

    // Act + Assert
    await expect(accountService.saveAccount(data, actor)).rejects.toMatchObject({ status: 409 });
    expect(AccountAdmin.create).not.toHaveBeenCalled();
  });

  test("saveAccount_NhomQuyenKhongTonTai_Bao400", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(null);
    Role.findOne.mockResolvedValue(null);

    // Act + Assert
    await expect(accountService.saveAccount(data, actor)).rejects.toMatchObject({ status: 400, message: "Nhóm quyền không tồn tại!" });
  });

  test("saveAccount_HaiNguoiTaoCungEmail_IndexUniqueBao409", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(null);
    Role.findOne.mockResolvedValue({ _id: ROLE_SALE });
    AccountAdmin.create.mockRejectedValue(Object.assign(new Error("E11000"), { code: 11000 }));

    // Act + Assert
    await expect(accountService.saveAccount(data, actor)).rejects.toMatchObject({ status: 409 });
  });
});

describe("AccountService.saveAccount – sửa, khóa", () => {
  test("saveAccount_TuDoiNhomQuyenCuaMinh_Bao400KhongLuu", async () => {
    // Arrange
    const me = accountDoc({ _id: "acc-admin", email: "admin@x.test", role: ROLE_ADMIN });
    AccountAdmin.findOne.mockResolvedValue(me);

    // Act
    const error = await accountService.saveAccount({ role: ROLE_SALE }, actor, "acc-admin").catch((e) => e);

    // Assert (UC24 luồng 4a)
    expect(error.status).toBe(400);
    expect(error.message).toBe("Không tự đổi nhóm quyền của chính mình!");
    expect(me.save).not.toHaveBeenCalled();
  });

  test("saveAccount_TuKhoaChinhMinh_Bao400", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(accountDoc({ _id: "acc-admin", role: ROLE_ADMIN }));

    // Act + Assert
    await expect(accountService.saveAccount({ status: "inactive" }, actor, "acc-admin"))
      .rejects.toMatchObject({ status: 400, message: "Không tự khóa tài khoản của chính mình!" });
  });

  test("saveAccount_TuSuaHoTenCuaMinh_LuuDuoc", async () => {
    // Arrange
    const me = accountDoc({ _id: "acc-admin", fullName: "Cũ", email: "admin@x.test", role: ROLE_ADMIN });
    AccountAdmin.findOne.mockResolvedValue(me);

    // Act: gửi lại đúng nhóm quyền hiện tại cũng không bị chặn
    await accountService.saveAccount({ fullName: "Mới", role: ROLE_ADMIN }, actor, "acc-admin");

    // Assert
    expect(me.fullName).toBe("Mới");
    expect(me.updatedBy).toBe("acc-admin");
    expect(me.save).toHaveBeenCalled();
  });

  test("saveAccount_KhoaTaiKhoanNguoiKhac_ChiDoiTrangThai", async () => {
    // Arrange
    const other = accountDoc({ _id: "acc-sale", fullName: "Hà", email: "ha@x.test", role: ROLE_SALE });
    AccountAdmin.findOne.mockResolvedValue(other);

    // Act
    await accountService.saveAccount({ status: "inactive" }, actor, "acc-sale");

    // Assert
    expect(other.status).toBe("inactive");
    expect(other.fullName).toBe("Hà");
    expect(other.save).toHaveBeenCalled();
  });

  test("saveAccount_DoiEmailTrungNguoiKhac_Bao409", async () => {
    // Arrange: lần 1 tìm tài khoản cần sửa, lần 2 kiểm email
    AccountAdmin.findOne
      .mockResolvedValueOnce(accountDoc({ _id: "acc-sale", email: "ha@x.test", role: ROLE_SALE }))
      .mockResolvedValueOnce({ _id: "acc-khac" });

    // Act + Assert
    await expect(accountService.saveAccount({ email: "trung@x.test" }, actor, "acc-sale")).rejects.toMatchObject({ status: 409 });
    expect(AccountAdmin.findOne.mock.calls[1][0]).toEqual({ email: "trung@x.test", _id: { $ne: "acc-sale" } });
  });

  test("saveAccount_TaiKhoanKhongTonTai_Bao404", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(null);

    // Act + Assert
    await expect(accountService.saveAccount({ status: "inactive" }, actor, "khong-co")).rejects.toMatchObject({ status: 404 });
  });
});

describe("AccountService.saveAccount – ảnh đại diện (UC24 bước 2)", () => {
  const file = { originalname: "a.png" };
  const NEW = "https://res.cloudinary.com/demo/moi.png";
  const OLD = "https://res.cloudinary.com/demo/cu.png";
  const data = { fullName: "Lê Thu Hà", email: "ha@x.test", phone: "", password: "abc123", role: ROLE_SALE, status: "active" };
  let upload;

  beforeEach(() => {
    upload = jest.spyOn(uploadService, "upload").mockResolvedValue(NEW);
  });
  afterEach(() => upload.mockRestore());

  test("saveAccount_TaoKemAnh_LuuDuongDanCloudinary", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(null);
    Role.findOne.mockResolvedValue({ _id: ROLE_SALE });
    AccountAdmin.create.mockImplementation(async (fields) => fields);

    // Act
    const account = await accountService.saveAccount(data, actor, null, file);

    // Assert
    expect(upload).toHaveBeenCalledWith(file, "avatars");
    expect(account.avatar).toBe(NEW);
  });

  test("saveAccount_TrungEmailKemAnh_Bao409KhongTaiAnh", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue({ _id: "khac" });

    // Act + Assert: kiểm tra xong mới tải nên không để lại ảnh rác
    await expect(accountService.saveAccount(data, actor, null, file)).rejects.toMatchObject({ status: 409 });
    expect(upload).not.toHaveBeenCalled();
  });

  test.each([
    ["ChiKhoaTaiKhoan_GiuAnhCu", { status: "inactive" }, undefined, OLD],
    ["BoAnh_XoaAnh", { avatar: "" }, undefined, ""],
    ["ChonAnhMoi_ThayAnh", { avatar: "" }, file, NEW]
  ])("saveAccount_Sua_%s", async (name, changes, newFile, expected) => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(accountDoc({ _id: "acc-ha", email: "ha@x.test", role: ROLE_SALE, avatar: OLD }));

    // Act
    const account = await accountService.saveAccount(changes, actor, "acc-ha", newFile);

    // Assert
    expect(account.avatar).toBe(expected);
  });
});
