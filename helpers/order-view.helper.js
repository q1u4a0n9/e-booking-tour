// Dữ liệu một đơn để hiện ở trang khách (Đặt tour thành công, Tra cứu đơn): nhãn trạng thái, các dòng tour, số tiền.
// order: kết quả BookingService.lookup (đã populate lịch khởi hành, điểm đón, hành khách). Hàm thuần, có test.
const labels = require("./order-label.helper");
const { legText } = require("./departure-row.helper");
const fmt = require("./format.helper");
const { canPayOf, paymentKindOf } = require("./booking.helper");

// Hai cổng thanh toán online ở khối "Thanh toán" (PaymentPage.pay()); cổng khách chọn lúc đặt đứng đầu.
const GATEWAYS = [
  { key: "vnpay", name: "VNPay", hint: "QR, thẻ ATM, thẻ quốc tế" },
  { key: "zalopay", name: "ZaloPay", hint: "Ví ZaloPay, QR" }
];

// Che bớt số giấy tờ khi khách tra cứu (UC06, L6): chỉ hiện 3 số cuối, ví dụ "*********345".
const maskId = (value) => (value ? `${"*".repeat(Math.max(0, value.length - 3))}${value.slice(-3)}` : "");

module.exports.maskId = maskId;

module.exports.toOrderView = (order, now = new Date()) => {
  const items = order.items.map((item) => {
    const departure = item.departureId && item.departureId.code ? item.departureId : null; // lịch đã bị xóa: chỉ còn bản sao trong đơn
    const tour = departure && departure.tourId && departure.tourId.slug ? departure.tourId : null;
    const returnDate = departure ? departure.returnDate : null;
    return {
      tourName: item.tourName,
      link: tour ? `/tour/detail/${tour.slug}` : null,
      dates: returnDate
        ? `${fmt.weekday(item.departureDate)} ${fmt.date(item.departureDate)} → ${fmt.weekday(returnDate)} ${fmt.date(returnDate)}`
        : `${fmt.weekday(item.departureDate)} ${fmt.date(item.departureDate)}`,
      departureCode: departure ? departure.code : "",
      location: item.locationFromId && item.locationFromId.name ? item.locationFromId.name : "",
      guests: labels.guestText(item),
      total: item.subTotal(),
      legs: departure
        ? [["Chiều đi", departure.outbound, item.departureDate], ["Chiều về", departure.inbound, returnDate]]
          .map(([label, leg, date]) => ({ label, text: legText(leg, date) })).filter((leg) => leg.text)
        : [],
      domestic: tour ? tour.domestic !== false : true,
      departureId: String(departure ? departure._id : item.departureId)
    };
  });
  const domesticOf = new Map(items.map((item) => [item.departureId, item.domestic]));
  const holding = order.status === "pending_payment" && order.holdExpiresAt && order.holdExpiresAt > now;
  const finalDueDate = order.finalDueDate();
  const active = ["pending_confirm", "confirmed"].includes(order.status);
  // R15: đơn đã cọc – "ok" còn trong hạn trả phần còn lại (đi − 10), "late" quá hạn nhưng còn được trả tới hết
  // hạn chót (đi − 9), "over" qua hạn chót (nhân viên sẽ hủy theo R17).
  let dueState = null;
  if (order.paymentStatus === "deposit" && active && order.remainingDueDate) {
    if (now <= order.remainingDueDate) {
      dueState = "ok";
    } else {
      dueState = now <= finalDueDate ? "late" : "over";
    }
  }
  const departed = order.items.some((item) => item.departureDate <= now);
  return {
    code: order.code,
    status: labels.ORDER_STATUS[order.status],
    paymentStatus: labels.PAYMENT_STATUS[order.paymentStatus],
    method: labels.PAYMENT_METHOD[order.paymentMethod],
    type: labels.PAYMENT_TYPE[order.paymentType],
    items,
    total: order.total,
    paid: order.paidAmount,
    remaining: Math.max(0, order.total - order.paidAmount),
    due: order.amountDue(),
    holding,
    holdExpiresAt: order.holdExpiresAt,
    remainingDueDate: order.paymentType === "deposit" ? order.remainingDueDate : null,
    finalDueDate,
    dueState,
    // Nút "Thanh toán" (UC05): còn giữ chỗ, hoặc đã cọc và chưa qua hạn chót (cùng điều kiện PaymentService kiểm).
    canPay: canPayOf(order, now),
    payKind: paymentKindOf(order),
    payKindText: order.paymentStatus === "deposit" ? "Phần còn lại" : labels.PAYMENT_TYPE[order.paymentType],
    payGateways: order.paymentMethod === "zalopay" ? [...GATEWAYS].reverse() : GATEWAYS,
    // Nút hủy (UC07, GĐ7 làm): đơn còn hiệu lực và tour chưa khởi hành.
    cancelKind: (holding || (active && !departed))
      ? (order.paymentStatus === "unpaid" ? "cancel" : "request")
      : null,
    departed,
    // R16: số tiền đã nhận nhưng đơn không giữ được (hết hạn mà hết chỗ, đã hủy), kế toán đang chờ hoàn.
    refundPending: (order.refunds || []).filter((refund) => refund.status === "pending").reduce((sum, refund) => sum + refund.amount, 0),
    passengers: (order.passengers || []).map((p) => ({
      fullName: p.fullName,
      type: labels.PASSENGER_TYPE[p.type],
      gender: labels.GENDER[p.gender],
      birthday: fmt.date(p.birthday),
      // Tour nước ngoài hiện hộ chiếu, trong nước hiện CCCD; luôn che bớt (L6).
      document: domesticOf.get(String(p.departureId)) === false && p.passportNumber
        ? `Hộ chiếu ${maskId(p.passportNumber)}`
        : (p.idNumber ? `CCCD ${maskId(p.idNumber)}` : "–")
    })),
    history: order.history
      .filter((row) => row.kind === "status")
      .map((row) => ({ at: fmt.dateTime(row.createdAt), status: labels.ORDER_STATUS[row.toStatus], note: row.note }))
  };
};
