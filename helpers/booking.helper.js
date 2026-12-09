// Các quy tắc tính tiền và số chỗ của đơn đặt tour, theo bản Phân tích hệ thống.
// Toàn bộ là hàm thuần (pure function): cùng đầu vào luôn cho cùng kết quả,
// không đọc CSDL, không gọi new Date(). Nhờ vậy viết unit test dễ và ổn định.
// Ngày được truyền vào dưới dạng "số ngày còn lại đến ngày đi" (daysLeft).

// R15: mức đặt cọc 70% tổng tiền.
const DEPOSIT_PERCENT = 70;

// R15: phần còn lại phải trả trước ngày đi 10 ngày, nên lịch đi trong
// 10 ngày tới chỉ được trả đủ, không cho đặt cọc.
const REMAINING_DUE_DAYS = 10;

// R17: phí hủy theo số ngày còn lại đến ngày đi (dưới 3 ngày: 100%).
const CANCEL_FEE_TABLE = [
  { minDays: 15, percent: 10 }, // từ 15 ngày trở lên
  { minDays: 7, percent: 30 },  // từ 7 đến 14 ngày
  { minDays: 3, percent: 50 }   // từ 3 đến 6 ngày
];

// Làm tròn tiền đến hàng nghìn đồng.
const roundThousand = (amount) => Math.round(amount / 1000) * 1000;

// Số khách phải là số nguyên không âm; bỏ trống thì coi là 0.
const checkQuantity = (quantity = 0) => {
  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new Error("Số khách không hợp lệ");
  }
  return quantity;
};

// Thành tiền một dòng của đơn (một lịch khởi hành).
const lineTotal = (item) => {
  return checkQuantity(item.quantityAdult) * item.priceAdult
    + checkQuantity(item.quantityChildren) * item.priceChildren
    + checkQuantity(item.quantityBaby) * item.priceBaby;
};

// Tổng tiền của đơn = tổng thành tiền các dòng.
const orderTotal = (items) => {
  return items.reduce((sum, item) => sum + lineTotal(item), 0);
};

// Số tiền cọc của đơn (R15).
const depositOf = (total) => roundThousand(total * DEPOSIT_PERCENT / 100);

// Có được chọn đặt cọc không (R15).
const canDeposit = (daysLeft) => daysLeft > REMAINING_DUE_DAYS;

// Phần trăm phí hủy (R17).
const cancelFeePercent = (daysLeft) => {
  const row = CANCEL_FEE_TABLE.find((item) => daysLeft >= item.minDays);
  return row ? row.percent : 100;
};

// Phí hủy và số tiền hoàn lại: phần đã trả vượt phí thì được hoàn (R17).
const cancelFee = (total, paidAmount, daysLeft) => {
  const percent = cancelFeePercent(daysLeft);
  const fee = roundThousand(total * percent / 100);
  return {
    percent: percent,
    fee: fee,
    refund: Math.max(0, paidAmount - fee)
  };
};

// Số chỗ một dòng chiếm: người lớn + trẻ em; em bé không chiếm chỗ.
const seatsOf = (item) => {
  return checkQuantity(item.quantityAdult) + checkQuantity(item.quantityChildren);
};

// Lịch khởi hành còn đủ chỗ cho dòng này không.
const hasEnoughSeats = (seatsLeft, item) => seatsOf(item) <= seatsLeft;

module.exports = {
  DEPOSIT_PERCENT,
  REMAINING_DUE_DAYS,
  lineTotal,
  orderTotal,
  depositOf,
  canDeposit,
  cancelFeePercent,
  cancelFee,
  seatsOf,
  hasEnoughSeats
};
