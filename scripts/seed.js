// Nạp dữ liệu ban đầu vào CSDL. Chạy được nhiều lần mà không tạo bản ghi trùng
// (upsert theo tên/email: có rồi thì bỏ qua, chưa có thì thêm).
//   Trên máy:        yarn seed            (đọc DATABASE trong .env)
//                    yarn seed --demo     (thêm tài khoản mẫu cho từng nhóm, CHỈ dùng ở máy)
//   Trong Docker:    docker compose exec app node scripts/seed.js [--demo]
// Nạp: thành phố (GĐ1), 5 nhóm quyền và tài khoản quản trị đầu tiên (GĐ2).
require("dotenv").config();

const mongoose = require("mongoose");
const database = require("../config/database");
const City = require("../models/city.model");
const Role = require("../models/role.model");
const AccountAdmin = require("../models/account-admin.model");
const { DEFAULT_ROLES, ADMIN_ROLE_NAME } = require("../config/permission");
const { hashPassword, generatePassword } = require("../helpers/password.helper");

// Điểm khởi hành, lấy theo dữ liệu mẫu của bản FE-preview đã duyệt.
const CITIES = [
  "Hà Nội",
  "TP. Hồ Chí Minh",
  "Đà Nẵng",
  "Hải Phòng",
  "Lào Cai",
  "Yên Bái",
  "Kiên Giang",
  "Huế"
];

// Tài khoản mẫu cho từng nhóm (yarn seed --demo) để thử phân quyền bằng tay.
// Có một tài khoản bị khóa để thử luồng "Tài khoản không hoạt động" (UC11 luồng 2b).
const DEMO_ACCOUNTS = [
  { fullName: "Nguyễn Hoàng Nam", email: "dieuhanh@travelxhunter.test", roleName: "Điều hành", status: "active" },
  { fullName: "Lê Thu Hà", email: "banhang@travelxhunter.test", roleName: "Bán hàng", status: "active" },
  { fullName: "Phạm Thị Hương", email: "ketoan@travelxhunter.test", roleName: "Kế toán", status: "active" },
  { fullName: "Vũ Quốc Bảo", email: "giamdoc@travelxhunter.test", roleName: "Giám đốc", status: "active" },
  { fullName: "Đỗ Minh Khôi", email: "banhang2@travelxhunter.test", roleName: "Bán hàng", status: "inactive" }
];

// Một lệnh bulkWrite gồm nhiều updateOne có upsert: $setOnInsert chỉ ghi khi
// tạo mới, nên thành phố đã có giữ nguyên _id (tour, lịch đang tham chiếu không bị hỏng).
// Trả về số thành phố vừa thêm.
const seedCities = async () => {
  const operations = CITIES.map((name) => ({
    updateOne: {
      filter: { name: name },
      update: { $setOnInsert: { name: name } },
      upsert: true
    }
  }));

  const result = await City.bulkWrite(operations);
  return result.upsertedCount;
};

// 5 nhóm quyền mặc định. Cũng dùng $setOnInsert: nhóm đã có thì KHÔNG ghi đè,
// để quyền mà quản trị đã sửa trên trang Nhóm quyền (UC25) không bị seed trả về như cũ.
const seedRoles = async () => {
  const operations = DEFAULT_ROLES.map((role) => ({
    updateOne: {
      filter: { name: role.name },
      update: { $setOnInsert: role },
      upsert: true
    }
  }));

  const result = await Role.bulkWrite(operations);
  return result.upsertedCount;
};

// Tạo một tài khoản nếu email chưa có. Trả về true nếu vừa tạo.
const createAccountIfMissing = async ({ fullName, email, password, roleName, status }) => {
  const exist = await AccountAdmin.findOne({ email: email });
  if (exist) {
    return false;
  }

  const role = await Role.findOne({ name: roleName });
  if (!role) {
    throw new Error(`Chưa có nhóm quyền "${roleName}", hãy chạy seedRoles trước.`);
  }

  await AccountAdmin.create({
    fullName: fullName,
    email: email,
    password: await hashPassword(password),
    role: role._id,
    status: status
  });
  return true;
};

// Tài khoản quản trị đầu tiên (thiếu trong code mẫu: admin đầu phải chèn tay vào DB).
// Email, mật khẩu lấy từ biến môi trường; không đặt mật khẩu thì sinh ngẫu nhiên và
// chỉ in ra MỘT lần lúc seed. Không có mật khẩu mặc định viết cứng trong code.
// Trả về { created, email, generatedPassword }.
const seedAdminAccount = async (env = process.env) => {
  const email = (env.SEED_ADMIN_EMAIL || "quantri@travelxhunter.test").trim().toLowerCase();
  const generatedPassword = env.SEED_ADMIN_PASSWORD ? null : generatePassword();

  const created = await createAccountIfMissing({
    fullName: env.SEED_ADMIN_NAME || "Quản trị hệ thống",
    email: email,
    password: env.SEED_ADMIN_PASSWORD || generatedPassword,
    roleName: ADMIN_ROLE_NAME,
    status: "active"
  });

  return { created, email, generatedPassword: created ? generatedPassword : null };
};

// Tài khoản mẫu (--demo): cùng một mật khẩu, lấy từ SEED_DEMO_PASSWORD hoặc sinh ngẫu nhiên.
// Trả về { added, password }.
const seedDemoAccounts = async (env = process.env) => {
  const password = env.SEED_DEMO_PASSWORD || generatePassword();
  let added = 0;
  for (const account of DEMO_ACCOUNTS) {
    if (await createAccountIfMissing({ ...account, password })) {
      added++;
    }
  }
  return { added, password: added > 0 ? password : null };
};

const run = async () => {
  const withDemo = process.argv.includes("--demo");
  await database.connect();
  try {
    const cities = await seedCities();
    console.log(`Thành phố: thêm ${cities}, đã có sẵn ${CITIES.length - cities}.`);

    const roles = await seedRoles();
    console.log(`Nhóm quyền: thêm ${roles}, đã có sẵn ${DEFAULT_ROLES.length - roles}.`);

    const admin = await seedAdminAccount();
    if (!admin.created) {
      console.log(`Tài khoản quản trị ${admin.email}: đã có sẵn, không đổi.`);
    } else if (admin.generatedPassword) {
      console.log(`Tài khoản quản trị: ${admin.email} / mật khẩu ${admin.generatedPassword}`);
      console.log("  (mật khẩu chỉ hiện lần này, hãy chép lại và đổi sau khi đăng nhập)");
    } else {
      console.log(`Tài khoản quản trị: ${admin.email} (mật khẩu lấy từ SEED_ADMIN_PASSWORD)`);
    }

    if (withDemo) {
      const demo = await seedDemoAccounts();
      console.log(`Tài khoản mẫu: thêm ${demo.added}/${DEMO_ACCOUNTS.length}.`);
      if (demo.password) {
        console.log(`  Mật khẩu chung của các tài khoản vừa thêm: ${demo.password}`);
      }
      DEMO_ACCOUNTS.forEach((a) => console.log(`  ${a.email} (${a.roleName}${a.status === "inactive" ? ", đã khóa" : ""})`));
    }
  } finally {
    await mongoose.disconnect();
  }
};

// Chỉ chạy khi gọi trực tiếp "node scripts/seed.js"; khi test require file này thì không chạy.
if (require.main === module) {
  run().catch((error) => {
    console.error("Seed thất bại:", error.message);
    process.exit(1);
  });
}

module.exports = { CITIES, DEMO_ACCOUNTS, seedCities, seedRoles, seedAdminAccount, seedDemoAccounts };
