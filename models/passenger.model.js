// Hành khách (lớp Passenger trong CLS-01, collection passengers – bản Thiết kế mục 2.2, 2.3). Chỉ kế thừa
// BaseEntity ({ timestamps: true }). Tách khỏi đơn vì chứa CCCD, hộ chiếu (xem riêng, che bớt khi tra cứu L6)
// và để xuất danh sách đoàn theo lịch khởi hành (UC20). Khách nhập khi đặt (UC04) hoặc nhân viên nhập sau (UC17).
const mongoose = require("mongoose");
const { GENDER, PASSENGER_TYPE } = require("../config/enum");
const { ageGroupOf } = require("../helpers/booking.helper");

const { ObjectId } = mongoose.Schema.Types;
const text = { type: String, trim: true, default: "" };

const schema = new mongoose.Schema({
  orderId: { type: ObjectId, ref: "Order", required: true },
  departureId: { type: ObjectId, ref: "Departure", required: true }, // hành khách đi theo dòng (lịch) nào của đơn
  fullName: { type: String, required: true, trim: true },
  gender: { type: String, enum: GENDER, required: true },
  birthday: { type: Date, required: true },
  type: { type: String, enum: PASSENGER_TYPE, required: true },     // tính từ ngày sinh và ngày đi (R06)
  idNumber: text,                                                   // CCCD, không bắt buộc
  passportNumber: text,                                             // bắt buộc với tour nước ngoài (R12)
  passportExpiry: { type: Date, default: null },
  nationality: { type: String, trim: true, default: "Việt Nam" }
}, { timestamps: true });

// Bản Thiết kế mục 2.4: xuất danh sách đoàn theo lịch, xem hành khách của đơn.
schema.index({ departureId: 1 });
schema.index({ orderId: 1 });

// Loại khách theo tuổi vào ngày đi (CLS-01: ageGroup(departureDate); R06): "adult" | "child" | "baby".
schema.methods.ageGroup = function (departureDate) {
  return ageGroupOf(this.birthday, departureDate);
};

module.exports = mongoose.model("Passenger", schema, "passengers");
