// Unit test AccountService phần nhóm quyền (UC25): listRoles, getRole, saveRole. Model giả.
jest.mock("../../models/role.model", () => ({ find: jest.fn(), findOne: jest.fn(), create: jest.fn() }));
jest.mock("../../models/account-admin.model", () => ({ aggregate: jest.fn() }));

const Role = require("../../models/role.model");
const AccountAdmin = require("../../models/account-admin.model");
const accountService = require("../../services/account.service");

const actor = { _id: "acc-admin", role: { _id: "role-quantri" } };

// Document nhóm quyền giả có save() trả về chính nó.
const roleDoc = (fields) => ({
  ...fields,
  save: jest.fn(function () {
    return Promise.resolve(this);
  })
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe("AccountService.listRoles", () => {
  beforeEach(() => {
    Role.find.mockReturnValue({
      sort: jest.fn().mockResolvedValue([
        { _id: "r1", name: "Bán hàng", description: "Xác nhận đơn", permissions: ["order-view", "order-confirm"] },
        { _id: "r2", name: "Kế toán", description: "Tiền", permissions: ["payment-record"] }
      ])
    });
    AccountAdmin.aggregate.mockResolvedValue([{ _id: "r1", count: 2 }]);
  });

  test("listRoles_KhongTuKhoa_TraMoiNhomKemSoTaiKhoan", async () => {
    // Act
    const rows = await accountService.listRoles();

    // Assert
    expect(Role.find).toHaveBeenCalledWith({ deleted: false });
    expect(rows.map((r) => [r.role.name, r.accountCount])).toEqual([["Bán hàng", 2], ["Kế toán", 0]]);
  });

  test("listRoles_TuKhoaLaMaQuyen_ChiTraNhomCoMaDo", async () => {
    // Act
    const rows = await accountService.listRoles("PAYMENT");

    // Assert
    expect(rows.map((r) => r.role.name)).toEqual(["Kế toán"]);
  });
});

describe("AccountService.saveRole", () => {
  const data = { name: "Hướng dẫn viên", description: "", permissions: ["departure-view"] };

  test("saveRole_TaoMoi_LuuKemNguoiTao", async () => {
    // Arrange
    Role.findOne.mockResolvedValue(null);
    Role.create.mockImplementation(async (fields) => fields);

    // Act
    const role = await accountService.saveRole(data, actor);

    // Assert
    expect(Role.create).toHaveBeenCalledWith({ ...data, createdBy: "acc-admin", updatedBy: "acc-admin" });
    expect(role.name).toBe("Hướng dẫn viên");
  });

  test("saveRole_TenTrungKhacHoaThuong_Bao409", async () => {
    // Arrange
    Role.findOne.mockResolvedValue({ _id: "r9", name: "hướng dẫn viên" });

    // Act
    const error = await accountService.saveRole(data, actor).catch((e) => e);

    // Assert
    const filter = Role.findOne.mock.calls[0][0];
    expect(filter.name.test("HƯỚNG DẪN VIÊN")).toBe(true); // so không phân biệt hoa thường
    expect(error.status).toBe(409);
    expect(Role.create).not.toHaveBeenCalled();
  });

  test("saveRole_Sua_KiemTrungBoQuaChinhNoVaGhiNguoiSua", async () => {
    // Arrange
    const doc = roleDoc({ _id: "r1", name: "Bán hàng", permissions: ["order-view"] });
    Role.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(doc);

    // Act
    await accountService.saveRole({ ...data, name: "Bán hàng" }, actor, "r1");

    // Assert
    expect(Role.findOne.mock.calls[0][0]._id).toEqual({ $ne: "r1" });
    expect(doc.permissions).toEqual(["departure-view"]);
    expect(doc.updatedBy).toBe("acc-admin");
    expect(doc.save).toHaveBeenCalled();
  });

  test("saveRole_BoRoleManageKhoiNhomCuaMinh_Bao400KhongLuu", async () => {
    // Arrange: quản trị sửa chính nhóm Quản trị (UC25 luồng 2b)
    const doc = roleDoc({ _id: "role-quantri", name: "Quản trị", permissions: ["role-manage", "account-manage"] });
    Role.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(doc);

    // Act
    const error = await accountService.saveRole({ name: "Quản trị", description: "", permissions: ["account-manage"] }, actor, "role-quantri")
      .catch((e) => e);

    // Assert
    expect(error.status).toBe(400);
    expect(error.message).toContain("role-manage");
    expect(doc.save).not.toHaveBeenCalled();
  });

  test("saveRole_SuaNhomCuaMinhVanGiuRoleManage_LuuDuoc", async () => {
    // Arrange
    const doc = roleDoc({ _id: "role-quantri", name: "Quản trị", permissions: ["role-manage"] });
    Role.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(doc);

    // Act
    await accountService.saveRole({ name: "Quản trị", description: "", permissions: ["role-manage", "contact-view"] }, actor, "role-quantri");

    // Assert
    expect(doc.save).toHaveBeenCalled();
  });

  test("saveRole_NhomKhongTonTai_Bao404", async () => {
    // Arrange
    Role.findOne.mockResolvedValue(null);

    // Act + Assert
    await expect(accountService.saveRole(data, actor, "khong-co")).rejects.toMatchObject({ status: 404 });
  });

  test("saveRole_HaiNguoiTaoCungTenCungLuc_IndexUniqueBao409", async () => {
    // Arrange: kiểm trùng cùng lúc đều chưa thấy, index unique chặn người thứ hai
    Role.findOne.mockResolvedValue(null);
    Role.create.mockRejectedValue(Object.assign(new Error("E11000 duplicate key"), { code: 11000 }));

    // Act + Assert
    await expect(accountService.saveRole(data, actor)).rejects.toMatchObject({ status: 409 });
  });
});
