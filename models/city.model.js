// Thành phố, dùng làm điểm khởi hành của tour và điểm đón của lịch khởi hành
// (lớp City trong CLS-01: chỉ có id, name, không kế thừa BaseEntity/AuditableEntity).
// Không có màn hình quản lý: dữ liệu nạp bằng script seed (yarn seed).
const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, unique: true }
});

module.exports = mongoose.model("City", schema, "cities");
