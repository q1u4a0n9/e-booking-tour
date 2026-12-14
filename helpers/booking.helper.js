// Các quy tắc tính tiền và số chỗ của đơn đặt tour, theo bản Phân tích hệ thống.
// Toàn bộ là hàm thuần (pure function): cùng đầu vào luôn cho cùng kết quả,
// không đọc CSDL, không gọi new Date(). Nhờ vậy viết unit test dễ và ổn định.
// Ngày được truyền vào dưới dạng "số ngày còn lại đến ngày đi" (daysLeft).
//
// Đối chiếu với thiết kế (10/12/2026): quy tắc khớp bản Phân tích R11, R15, R17 và
// ví dụ trong UC19 (đơn 17.850.000 đ, cọc 12.495.000 đ, hủy còn 7–14 ngày: phí 5.355.000 đ,
// hoàn 7.140.000 đ). Sơ đồ lớp đặt các phép tính này thành phương thức của Entity;
// GĐ5 viết các phương thức đó trong schema và GỌI LẠI hàm ở đây, không viết lại công thức:
//   OrderItem.subTotal()                  → lineTotal(this)
//   Order.calcTotal()          (SEQ-01)   → orderTotal(this.items)
//   Departure.reserve(qty)                → số chỗ trừ = seatsOf(item) (em bé không chiếm chỗ)
//   BookingService.validate()             → canDeposit(daysLeft) khi khách chọn cọc
//   Order.depositAmount                   → depositOf(total)
//   CancelRequest.calcFee(now, departureDate), CancelService.calcFee(order, now) (SEQ-06)
//                                         → cancelFee(total, paidAmount, daysLeft)
//   Order.amountDue()          (SEQ-03)   → amountDue(this)
//   Order.finalDueDate()                  → finalDueDateOf(this.remainingDueDate)
//   Passenger.ageGroup(departureDate)     → ageGroupOf(birthday, departureDate)
// GĐ5 thêm: daysLeft (số ngày còn lại theo giờ Việt Nam), hạn giữ chỗ R13, hạn trả phần còn lại R15.
// Hai hàm daysLeft, ageGroupOf dùng helpers/date.helper.js (cũng là hàm thuần, ngày theo giờ Việt Nam).

const { parseDateVN, toInputDate, todayVN, endOfDayVN, addDays, daysBetween } = require("./date.helper");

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

// Giá của một loại khách ("Adult" | "Children" | "Baby") trên một lịch khởi hành (R04): có giá bán khi
// giảm (priceNew…) thì bán theo giá đó, không thì theo giá gốc. oldPrice: giá gốc để gạch ngang, null nếu không giảm.
const priceOf = (departure, type) => {
  const original = departure[`price${type}`];
  const sale = departure[`priceNew${type}`];
  const onSale = Number.isInteger(sale) && sale < original;
  return { price: onSale ? sale : original, oldPrice: onSale ? original : null };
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

// Bảng phí hủy để hiện cho khách (chi tiết tour, popup ở footer): sinh từ chính CANCEL_FEE_TABLE dùng để
// tính phí, nên chữ trên trang không bao giờ lệch với số tiền bị trừ. [{ label, percent }]
const cancelPolicyRows = () => {
  const rows = CANCEL_FEE_TABLE.map((row, index) => ({
    label: index === 0 ? `Từ ${row.minDays} ngày trở lên` : `Từ ${row.minDays} đến ${CANCEL_FEE_TABLE[index - 1].minDays - 1} ngày`,
    percent: row.percent
  }));
  rows.push({ label: `Dưới ${CANCEL_FEE_TABLE[CANCEL_FEE_TABLE.length - 1].minDays} ngày`, percent: 100 });
  return rows;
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

// Số khách tối đa của một đơn (R11).
const MAX_GUESTS = 10;

// Giảm số khách của một dòng trong giỏ cho vừa số chỗ còn (UC03 luồng 5b). Thiếu chỗ thì bớt trẻ em trước,
// rồi tới người lớn, luôn giữ ít nhất 1 người lớn (R11); em bé không chiếm chỗ (R06) nên không bị bớt vì
// thiếu chỗ. Sau đó cả ba loại không quá 10 khách. stock phải từ 1 trở lên (lịch còn nhận đặt).
const fitQuantity = ({ adult, children, baby }, stock) => {
  const result = { adult: Math.max(1, checkQuantity(adult)), children: checkQuantity(children), baby: checkQuantity(baby) };
  const cut = (key, over, min = 0) => {
    const amount = Math.min(Math.max(0, over), result[key] - min);
    result[key] -= amount;
    return over - amount;
  };
  cut("adult", cut("children", result.adult + result.children - stock), 1);
  cut("adult", cut("children", cut("baby", result.adult + result.children + result.baby - MAX_GUESTS)), 1);
  return result;
};

// Lịch khởi hành còn đủ chỗ cho dòng này không.
const hasEnoughSeats = (seatsLeft, item) => seatsOf(item) <= seatsLeft;

// ---------- Thêm ở GĐ5 (đặt tour) ----------

// R13: giữ chỗ 15 phút khi trả online (VNPay, ZaloPay), 24 giờ khi chuyển khoản hoặc tiền mặt.
const ONLINE_METHODS = ["vnpay", "zalopay"];
const HOLD_MINUTES_ONLINE = 15;
const HOLD_MINUTES_OFFLINE = 24 * 60;
const isOnline = (paymentMethod) => ONLINE_METHODS.includes(paymentMethod);
const holdExpiresAtOf = (paymentMethod, now) => new Date(now.getTime()
  + (isOnline(paymentMethod) ? HOLD_MINUTES_ONLINE : HOLD_MINUTES_OFFLINE) * 60 * 1000);

// Số ngày còn lại từ hôm nay tới ngày đi, đếm theo NGÀY giờ Việt Nam (đi 20/12, hôm nay 10/12 lúc 23:00 → 10).
const daysLeft = (departureDate, now) => daysBetween(todayVN(now), parseDateVN(toInputDate(departureDate)));

// Ngày đi sớm nhất của các dòng đơn: đơn nhiều dòng tính hạn trả, quyền đặt cọc theo lịch này. items: [{ departureDate }].
const earliestDateOf = (items) => items.reduce((min, item) => (!min || item.departureDate < min ? item.departureDate : min), null);

// R15: hạn trả phần còn lại = hết ngày (đi − 10); quá hạn vẫn được trả đến hết ngày (đi − 9) là hạn chót,
// sau đó nhân viên hủy đơn theo R17. Đơn nhiều dòng tính theo lịch đi sớm nhất.
const remainingDueDateOf = (departureDate) => endOfDayVN(addDays(departureDate, -REMAINING_DUE_DAYS));
const finalDueDateOf = (remainingDueDate) => (remainingDueDate ? endOfDayVN(addDays(remainingDueDate, 1)) : null);

// Số tiền khách cần trả LẦN TỚI (SEQ-03, Order.amountDue()): chưa trả thì 70% (cọc) hoặc 100% (trả đủ) trừ số
// đã ghi nhận (kế toán có thể ghi một phần, UC21 luồng 2a); đã cọc thì phần còn lại; đã trả đủ, hết hạn, đã hủy: 0.
const amountDue = ({ status, paymentStatus, paymentType, total, depositAmount, paidAmount = 0 }) => {
  if (status === "expired" || status === "cancelled") {
    return 0;
  }
  if (paymentStatus === "unpaid") {
    return Math.max(0, (paymentType === "deposit" ? depositAmount : total) - paidAmount);
  }
  if (paymentStatus === "deposit") {
    return Math.max(0, total - paidAmount);
  }
  return 0;
};

// ---------- Thêm ở GĐ6 (thanh toán) ----------

// Khoản tiền lần này là gì (PaymentKind của Payment): đơn đã cọc thì trả phần còn lại; chưa trả thì cọc hoặc trả đủ
// theo hình thức khách chọn khi đặt.
const paymentKindOf = ({ paymentStatus, paymentType }) => {
  if (paymentStatus === "deposit") {
    return "remaining";
  }
  return paymentType === "deposit" ? "deposit" : "full";
};

// Trạng thái thanh toán khi đơn đã nhận tổng cộng `paid` đồng (Order.markPaid): đủ tổng tiền là "Đã thanh toán";
// đơn cọc mà đủ 70% là "Đã cọc"; chưa tới mức đó (kế toán ghi nhận một phần, UC21 luồng 2a) vẫn "Chưa thanh toán".
const paymentStatusOf = ({ paymentType, total, depositAmount }, paid) => {
  if (paid >= total) {
    return "paid";
  }
  if (paymentType === "deposit" && paid >= depositAmount) {
    return "deposit";
  }
  return "unpaid";
};

// Còn thanh toán online được không (điều kiện tiên quyết của UC05, R15): đơn "Chờ thanh toán" còn hạn giữ chỗ, hoặc đơn
// "Đã cọc" còn hiệu lực chưa qua hạn chót trả phần còn lại (hết ngày đi − 9). Trang khách (nút "Thanh toán") và
// PaymentService (trước khi tạo yêu cầu thanh toán) cùng dùng hàm này.
const canPayOf = ({ status, paymentStatus, holdExpiresAt, remainingDueDate }, now) => {
  if (status === "pending_payment") {
    return Boolean(holdExpiresAt) && holdExpiresAt > now;
  }
  const finalDue = finalDueDateOf(remainingDueDate);
  return paymentStatus === "deposit" && ["pending_confirm", "confirmed"].includes(status) && Boolean(finalDue) && now <= finalDue;
};

// R06: loại khách theo tuổi VÀO NGÀY ĐI: người lớn từ 12 tuổi, trẻ em 2–11 tuổi, em bé dưới 2 tuổi.
// Trả "adult" | "child" | "baby" (enum PassengerType), hoặc null khi ngày sinh sai hay sau ngày đi.
const ageAt = (birthday, date) => {
  const [by, bm, bd] = toInputDate(birthday).split("-").map(Number);
  const [y, m, d] = toInputDate(date).split("-").map(Number);
  if (!by || !y) {
    return null;
  }
  const age = y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
  return age >= 0 ? age : null;
};
const ageGroupOf = (birthday, departureDate) => {
  const age = ageAt(birthday, departureDate);
  if (age === null) {
    return null;
  }
  if (age >= 12) {
    return "adult";
  }
  return age >= 2 ? "child" : "baby";
};

module.exports = {
  DEPOSIT_PERCENT,
  REMAINING_DUE_DAYS,
  MAX_GUESTS,
  priceOf,
  fitQuantity,
  lineTotal,
  orderTotal,
  depositOf,
  canDeposit,
  cancelFeePercent,
  cancelPolicyRows,
  cancelFee,
  seatsOf,
  hasEnoughSeats,
  ONLINE_METHODS,
  HOLD_MINUTES_ONLINE,
  HOLD_MINUTES_OFFLINE,
  isOnline,
  holdExpiresAtOf,
  daysLeft,
  earliestDateOf,
  remainingDueDateOf,
  finalDueDateOf,
  amountDue,
  paymentKindOf,
  paymentStatusOf,
  canPayOf,
  ageAt,
  ageGroupOf
};
