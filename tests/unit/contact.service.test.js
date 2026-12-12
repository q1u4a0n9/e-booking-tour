// Unit test ContactService (CLS-04, UC08): đăng ký, trùng, khôi phục email đã bị xóa. Model giả.
jest.mock("../../models/contact.model", () => ({ findOne: jest.fn(), findById: jest.fn(), create: jest.fn(), updateOne: jest.fn() }));

const Contact = require("../../models/contact.model");
const contactService = require("../../services/contact.service");

beforeEach(() => {
  jest.clearAllMocks();
  Contact.create.mockImplementation(async (fields) => ({ _id: "moi", ...fields }));
});

describe("ContactService.subscribe", () => {
  test("subscribe_EmailMoi_LuuEmail", async () => {
    // Arrange
    Contact.findOne.mockResolvedValue(null);

    // Act
    const { contact, restored } = await contactService.subscribe("khach@gmail.com");

    // Assert (bước 4)
    expect(Contact.create).toHaveBeenCalledWith({ email: "khach@gmail.com" });
    expect(contact.email).toBe("khach@gmail.com");
    expect(restored).toBe(false);
  });

  test("subscribe_EmailDangCo_Bao409KhongLuuTrung", async () => {
    // Arrange (luồng 3a)
    Contact.findOne.mockResolvedValue({ _id: "c1", email: "khach@gmail.com", deleted: false });

    // Act
    const error = await contactService.subscribe("khach@gmail.com").catch((e) => e);

    // Assert
    expect(error.status).toBe(409);
    expect(error.message).toBe("Email này đã đăng ký nhận tin");
    expect(Contact.create).not.toHaveBeenCalled();
  });

  test("subscribe_EmailDaBiXoa_KhoiPhucVoiThoiDiemDangKyMoi", async () => {
    // Arrange (luồng 3b)
    Contact.findOne.mockResolvedValue({ _id: "c1", email: "khach@gmail.com", deleted: true });
    Contact.updateOne.mockResolvedValue({ modifiedCount: 1 });
    Contact.findById.mockResolvedValue({ _id: "c1", deleted: false });

    // Act
    const { restored } = await contactService.subscribe("khach@gmail.com");

    // Assert: lệnh có điều kiện deleted: true, ghi lại createdAt (immutable nên cần overwriteImmutable)
    const [filter, update, options] = Contact.updateOne.mock.calls[0];
    expect(filter).toEqual({ _id: "c1", deleted: true });
    expect(update.$set).toMatchObject({ deleted: false, createdAt: expect.any(Date) });
    expect(update.$unset).toEqual({ deletedBy: 1, deletedAt: 1 });
    expect(options).toEqual({ overwriteImmutable: true });
    expect(restored).toBe(true);
    expect(Contact.create).not.toHaveBeenCalled();
  });

  test("subscribe_HaiLanKhoiPhucCungLuc_LanSauBao409", async () => {
    // Arrange: lần kia vừa khôi phục xong nên điều kiện deleted: true không còn khớp
    Contact.findOne.mockResolvedValue({ _id: "c1", deleted: true });
    Contact.updateOne.mockResolvedValue({ modifiedCount: 0 });

    // Act + Assert
    await expect(contactService.subscribe("khach@gmail.com")).rejects.toMatchObject({ status: 409 });
  });

  test("subscribe_HaiLanTaoCungLuc_IndexUniqueChan_Bao409", async () => {
    // Arrange
    Contact.findOne.mockResolvedValue(null);
    Contact.create.mockRejectedValue(Object.assign(new Error("E11000"), { code: 11000 }));

    // Act + Assert
    await expect(contactService.subscribe("khach@gmail.com")).rejects.toMatchObject({ status: 409 });
  });
});

describe("Contact model", () => {
  const RealContact = jest.requireActual("../../models/contact.model");

  test("schema_Email_UniqueChuThuongVaKeThuaAuditable", () => {
    // Act
    const contact = new RealContact({ email: " Khach@Gmail.COM " });

    // Assert
    expect(contact.email).toBe("khach@gmail.com");
    expect(contact.deleted).toBe(false);
    expect(RealContact.schema.path("email").options.unique).toBe(true);
  });
});
