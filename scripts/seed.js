// Nạp dữ liệu ban đầu vào CSDL. Chạy được nhiều lần mà không tạo bản ghi trùng
// (upsert theo tên: có rồi thì bỏ qua, chưa có thì thêm).
//   Trên máy:        yarn seed            (đọc DATABASE trong .env)
//   Trong Docker:    docker compose exec app node scripts/seed.js
// GĐ1 nạp danh sách thành phố; GĐ2 thêm 5 nhóm quyền và tài khoản quản trị đầu tiên.
require("dotenv").config();

const mongoose = require("mongoose");
const database = require("../config/database");
const City = require("../models/city.model");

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

const run = async () => {
  await database.connect();
  try {
    const added = await seedCities();
    console.log(`Thành phố: thêm ${added}, đã có sẵn ${CITIES.length - added}.`);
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

module.exports = { CITIES, seedCities };
