// AccountService (CLS-05): nghiệp vụ nhóm quyền (UC25), tài khoản nhân viên (UC24)
// và hồ sơ cá nhân, đổi mật khẩu (UC13).
// Controller chỉ nhận request, gọi các hàm ở đây, trả JSON hoặc trang.
const Role = require("../models/role.model");
const AccountAdmin = require("../models/account-admin.model");
const uploadService = require("./upload.service");
const AppError = require("../helpers/app-error.helper");
const { exactInsensitive, escapeRegex } = require("../helpers/string.helper");
const { hashPassword } = require("../helpers/password.helper");
const { ACCOUNT_STATUS } = require("../config/enum");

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

// ---------- Tài khoản nhân viên (UC24) ----------

// Danh sách nhóm quyền cho ô chọn trong form tài khoản và bộ lọc.
module.exports.listRoleOptions = () => Role.find({ deleted: false }).sort({ createdAt: 1 });

// Danh sách tài khoản, tìm theo họ tên, email, SĐT và lọc theo nhóm quyền, trạng thái
// (UC24 bước 1). Tham số từ req.query nên ép về chuỗi và chỉ nhận giá trị hợp lệ (Y4).
module.exports.listAccounts = async ({ keyword, role, status } = {}) => {
  const filter = { deleted: false };

  const q = typeof keyword === "string" ? keyword.trim() : "";
  if (q) {
    const regex = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ fullName: regex }, { email: regex }, { phone: regex }];
  }
  if (typeof role === "string" && /^[a-f\d]{24}$/i.test(role)) {
    filter.role = role;
  }
  if (ACCOUNT_STATUS.includes(status)) {
    filter.status = status;
  }

  return AccountAdmin.find(filter).populate("role").sort({ createdAt: 1 });
};

// Tài khoản theo id (chưa xóa), không có thì báo 404.
module.exports.getAccount = async (id) => {
  const account = await AccountAdmin.findOne({ _id: id, deleted: false });
  if (!account) {
    throw new AppError("Không tìm thấy tài khoản!", 404);
  }
  return account;
};

const ensureEmailFree = async (email, exceptId) => {
  const filter = { email: email };
  if (exceptId) {
    filter._id = { $ne: exceptId };
  }
  if (await AccountAdmin.findOne(filter)) {
    throw new AppError("Email đã được dùng cho tài khoản khác!", 409);
  }
};

const ensureRoleExists = async (roleId) => {
  if (!(await Role.findOne({ _id: roleId, deleted: false }))) {
    throw new AppError("Nhóm quyền không tồn tại!", 400);
  }
};

// Tạo (không có id) hoặc sửa (có id) tài khoản (CLS-05: saveAccount(data)).
// data đã qua Joi (validates/account.validate.js); actor là tài khoản đang thao tác; file là ảnh đại
// diện mới, chỉ tải lên Cloudinary sau khi kiểm tra email, nhóm quyền xong (không để lại ảnh rác).
module.exports.saveAccount = async (data, actor, id = null, file = undefined) => {
  try {
    if (!id) {
      await ensureEmailFree(data.email);
      await ensureRoleExists(data.role);
      // Băm mật khẩu trước khi lưu, không bao giờ lưu mật khẩu thật (UC24 bước 3).
      return await AccountAdmin.create({
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        password: await hashPassword(data.password),
        role: data.role,
        status: data.status,
        avatar: await uploadService.resolveImage(file, data.avatar, "", "avatars"),
        createdBy: actor._id,
        updatedBy: actor._id
      });
    }

    const account = await module.exports.getAccount(id);

    // UC24 luồng 4a: tự sửa tài khoản của mình thì không được đổi nhóm quyền, không tự khóa,
    // để không ai tự nâng quyền cho mình hay tự khóa mình khỏi hệ thống.
    if (sameId(account._id, actor._id)) {
      if (data.role !== undefined && !sameId(data.role, account.role)) {
        throw new AppError("Không tự đổi nhóm quyền của chính mình!", 400);
      }
      if (data.status !== undefined && data.status !== account.status) {
        throw new AppError("Không tự khóa tài khoản của chính mình!", 400);
      }
    }
    if (data.email !== undefined && data.email !== account.email) {
      await ensureEmailFree(data.email, account._id);
    }
    if (data.role !== undefined && !sameId(data.role, account.role)) {
      await ensureRoleExists(data.role);
    }

    // Chỉ chép các trường được phép sửa (Joi đã bỏ trường lạ như password, createdBy).
    ["fullName", "email", "phone", "role", "status"].forEach((key) => {
      if (data[key] !== undefined) {
        account[key] = data[key];
      }
    });
    account.avatar = await uploadService.resolveImage(file, data.avatar, account.avatar, "avatars");
    account.updatedBy = actor._id;
    return await account.save();
  } catch (error) {
    if (error.code === DUPLICATE_KEY) {
      throw new AppError("Email đã được dùng cho tài khoản khác!", 409);
    }
    throw error;
  }
};

// ---------- Hồ sơ cá nhân, đổi mật khẩu (UC13) ----------

// Sửa hồ sơ của chính mình (CLS-05: updateProfile(id, data)). Chỉ chép họ tên, số điện thoại
// và ảnh đại diện (đường dẫn Cloudinary do controller lấy qua UploadService): nhóm quyền,
// trạng thái, email gửi kèm cũng bị bỏ qua (UC13 luồng 3b; Joi đã lọc một lần).
module.exports.updateProfile = async (id, data) => {
  const account = await module.exports.getAccount(id);
  account.fullName = data.fullName;
  account.phone = data.phone;
  if (data.avatar !== undefined) {
    account.avatar = data.avatar;
  }
  account.updatedBy = account._id;
  return account.save();
};

// Đổi mật khẩu của chính mình: phải đúng mật khẩu hiện tại (UC13 bước 5, luồng 5a),
// để người khác ngồi vào máy đang đăng nhập sẵn cũng không đổi được mật khẩu.
module.exports.changePassword = async (id, currentPassword, newPassword) => {
  const account = await module.exports.getAccount(id);
  if (!(await account.checkPassword(currentPassword))) {
    throw new AppError("Mật khẩu hiện tại không đúng", 400);
  }
  account.password = await hashPassword(newPassword);
  account.updatedBy = account._id;
  return account.save();
};
