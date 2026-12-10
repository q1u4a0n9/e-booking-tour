// Unit test cho plugin audit (BaseEntity + AuditableEntity, CLS-01/02).
// Không cần MongoDB: chỉ kiểm tra schema và phương thức trên document tạo trong bộ nhớ,
// còn hàm save() (ghi xuống CSDL) được thay bằng hàm giả.
const mongoose = require("mongoose");
const auditPlugin = require("../../models/plugins/audit.plugin");

// Một model thử, kế thừa AuditableEntity giống Tour, Category...
const schema = new mongoose.Schema({ name: String });
schema.plugin(auditPlugin);
const AuditDemo = mongoose.model("AuditDemo", schema);

describe("auditPlugin – schema", () => {
  test("auditPlugin_GanVaoSchema_CoCreatedAtUpdatedAtCuaBaseEntity", () => {
    // Assert: timestamps bật thì Mongoose thêm hai trường này
    expect(schema.path("createdAt")).toBeDefined();
    expect(schema.path("updatedAt")).toBeDefined();
  });

  test.each(["createdBy", "updatedBy", "deletedBy"])(
    "auditPlugin_TruongNguoiThucHien_%s_LaObjectIdThamChieuAccountAdmin",
    (field) => {
      // Arrange
      const path = schema.path(field);

      // Assert
      expect(path.instance).toBe("ObjectId");
      expect(path.options.ref).toBe("AccountAdmin");
    }
  );

  test("auditPlugin_TaoDocumentMoi_DeletedMacDinhFalse", () => {
    // Act
    const doc = new AuditDemo({ name: "Tour Sa Pa" });

    // Assert
    expect(doc.deleted).toBe(false);
    expect(doc.deletedAt).toBeUndefined();
  });
});

describe("auditPlugin – softDelete, restore", () => {
  test("softDelete_CoNguoiXoa_DanhDauXoaVaGhiNguoiXoaThoiDiem", async () => {
    // Arrange
    const doc = new AuditDemo({ name: "Tour Sa Pa" });
    const save = jest.spyOn(doc, "save").mockResolvedValue(doc);
    const staffId = new mongoose.Types.ObjectId();

    // Act
    await doc.softDelete(staffId);

    // Assert
    expect(doc.deleted).toBe(true);
    expect(doc.deletedBy.equals(staffId)).toBe(true);
    expect(doc.deletedAt).toBeInstanceOf(Date);
    expect(save).toHaveBeenCalledTimes(1);
  });

  test("restore_DocumentDaXoaMem_XoaDauVetXoaVaLuuLai", async () => {
    // Arrange: document đang nằm trong thùng rác
    const doc = new AuditDemo({ name: "Tour Sa Pa" });
    const save = jest.spyOn(doc, "save").mockResolvedValue(doc);
    await doc.softDelete(new mongoose.Types.ObjectId());
    save.mockClear();

    // Act
    await doc.restore();

    // Assert
    expect(doc.deleted).toBe(false);
    expect(doc.deletedBy).toBeUndefined();
    expect(doc.deletedAt).toBeUndefined();
    expect(save).toHaveBeenCalledTimes(1);
  });
});
