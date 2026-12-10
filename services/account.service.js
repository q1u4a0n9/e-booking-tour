// AccountService (CLS-05): nghiệp vụ nhóm quyền (UC25) và tài khoản nhân viên (UC24).
// Controller chỉ nhận request, gọi các hàm ở đây, trả JSON hoặc trang.
const Role = require("../models/role.model");
const AccountAdmin = require("../models/account-admin.model");
const AppError = require("../helpers/app-error.helper");
const { exactInsensitive } = require("../helpers/string.helper");

const DUPLICATE_KEY = 11000; // mã lỗi MongoDB khi vi phạm index unique

const sameId = (a, b) => Boolean(a && b) && String(a) === String(b);

// ---------- Nhóm quyền (UC25) ----------

// Danh sách nhóm quyền kèm số tài khoản trong mỗi nhóm, lọc theo từ khóa
// (tên, mô tả hoặc mã quyền). Số nhóm ít (vài chục) nên lọc trong bộ nhớ.
module.exports.listRoles = async (keyword = "") => {
  const [roles, counts] = await Promise.all([
    Role.find({ deleted: false }).sort({ createdAt: 1 }),
    AccountAdmin.aggregate([
      { $match: { deleted: false } },
      { $group: { _id: "$role", count: { $sum: 1 } } }
    ])
  ]);

  const countOf = new Map(counts.map((c) => [String(c._id), c.count]));
  const q = String(keyword).trim().toLowerCase();

  return roles
    .filter((role) => !q || [role.name, role.description, ...role.permissions].join(" ").toLowerCase().includes(q))
    .map((role) => ({ role, accountCount: countOf.get(String(role._id)) || 0 }));
};

// Nhóm quyền theo id (chưa xóa), không có thì báo 404.
module.exports.getRole = async (id) => {
  const role = await Role.findOne({ _id: id, deleted: false });
  if (!role) {
    throw new AppError("Không tìm thấy nhóm quyền!", 404);
  }
  return role;
};

// Tạo (không có id) hoặc sửa (có id) nhóm quyền (CLS-05: saveRole(data)).
// data đã qua Joi (validates/role.validate.js); actor là tài khoản đang thao tác.
module.exports.saveRole = async (data, actor, id = null) => {
  // UC25 luồng 2a: tên nhóm không trùng, không phân biệt hoa thường.
  const duplicateFilter = { name: exactInsensitive(data.name), deleted: false };
  if (id) {
    duplicateFilter._id = { $ne: id };
  }
  if (await Role.findOne(duplicateFilter)) {
    throw new AppError("Tên nhóm đã có, vui lòng chọn tên khác!", 409);
  }

  const fields = { name: data.name, description: data.description, permissions: data.permissions };

  try {
    if (!id) {
      return await Role.create({ ...fields, createdBy: actor._id, updatedBy: actor._id });
    }

    const role = await module.exports.getRole(id);
    // UC25 luồng 2b: không bỏ role-manage khỏi nhóm của chính mình, để luôn còn
    // người quản lý được nhóm quyền (không ai bị khóa ngoài hệ thống).
    if (sameId(role._id, actor.role && actor.role._id) && !fields.permissions.includes("role-manage")) {
      throw new AppError("Không bỏ quyền \"Nhóm quyền\" (role-manage) khỏi nhóm của chính bạn!", 400);
    }

    Object.assign(role, fields, { updatedBy: actor._id });
    return await role.save();
  } catch (error) {
    // Hai người tạo cùng tên đúng một lúc: index unique chặn, báo như trùng tên.
    if (error.code === DUPLICATE_KEY) {
      throw new AppError("Tên nhóm đã có, vui lòng chọn tên khác!", 409);
    }
    throw error;
  }
};
