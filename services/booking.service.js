// BookingService (CLS-04): đặt tour và giữ chỗ (UC04, SEQ-01, SEQ-02). Đây là chỗ trả lời câu "hai người cùng đặt
// chỗ cuối thì sao": mọi dòng của đơn được giữ chỗ trong MỘT transaction MongoDB; mỗi dòng trừ chỗ bằng một lệnh
// có điều kiện (Departure.reserve), nên chỉ người được CSDL ghi nhận trước giữ được chỗ (R14); thiếu chỗ ở một dòng
// thì hủy cả transaction, các dòng đã trừ được trả lại, đơn không được tạo (không đặt một phần).
const crypto = require("crypto");
const mongoose = require("mongoose");
const Departure = require("../models/departure.model");
const Order = require("../models/order.model");
const Passenger = require("../models/passenger.model");
const SettingWebsiteInfo = require("../models/setting-website-info.model");
const departureService = require("./departure.service");
const emailService = require("./email.service");
const refundService = require("./refund.service");
const AppError = require("../helpers/app-error.helper");
const { pick } = require("../helpers/object.helper");
const { parseDateVN, toInputDate } = require("../helpers/date.helper");
const { unavailableReason } = require("../helpers/departure-row.helper");
const { renderEmail, siteUrl } = require("../helpers/email-template.helper");
const fmt = require("../helpers/format.helper");
const labels = require("../helpers/order-label.helper");
const { bankTransfer } = require("../helpers/vietqr.helper");
const {
  MAX_GUESTS, priceOf, seatsOf, depositOf, canDeposit, daysLeft, earliestDateOf, remainingDueDateOf,
  holdExpiresAtOf, ageGroupOf, isOnline
} = require("../helpers/booking.helper");

const DUPLICATE_KEY = 11000;
const CODE_ATTEMPTS = 3; // mã đơn ngẫu nhiên trùng (rất hiếm) thì sinh mã khác, thử tối đa 3 lần
const SUGGESTIONS = 4;   // gợi ý tối đa 4 lịch khác của tour khi hết chỗ (UC04 luồng 6a)

// Lịch thiếu chỗ khi giữ chỗ (SEQ-01: SeatNotEnoughError(departure, stock)). errorHandler trả 409 kèm details để trang
// Đặt tour hiện "Lịch … chỉ còn N chỗ" và các lịch khác của tour còn đủ chỗ.
class SeatNotEnoughError extends AppError {
  constructor(departure, stock, details) {
    const date = fmt.date(departure.departureDate);
    const message = stock > 0
      ? `Lịch ${date} của tour "${departure.tourId.name}" chỉ còn ${stock} chỗ, không đủ cho đơn của bạn.`
      : `Lịch ${date} của tour "${departure.tourId.name}" vừa hết chỗ.`;
    super(message, 409, details);
    this.name = "SeatNotEnoughError";
  }
}

// Mã đơn: OD + ngày đặt (yymmdd, giờ Việt Nam) + 4 số ngẫu nhiên, ví dụ OD2612120417. Index unique của orders
// chặn trùng; trùng thì createOrder sinh mã khác. Số ngẫu nhiên (không đếm tăng dần) để không đoán được mã đơn
// của người khác; tra cứu còn cần đúng SĐT (UC06).
const newCode = (now) => `OD${toInputDate(now).slice(2).replace(/-/g, "")}${String(crypto.randomInt(0, 10000)).padStart(4, "0")}`;

// ---------- Kiểm tra (CLS-04: validate(orderData), private) ----------

// Bước 4–5 của UC04: dữ liệu đã qua Joi (validates/order.validate.js); ở đây kiểm các quy tắc cần CSDL.
// departures: Map departureId → lịch (đã populate tour, điểm đón). Ném AppError, không trả gì.
const validate = (orderData, departures, now) => {
  // R11: tối đa 10 khách mỗi đơn (mỗi dòng ít nhất 1 người lớn đã kiểm ở Joi).
  const guests = orderData.items.reduce((sum, item) => sum + item.adult + item.children + item.baby, 0);
  if (guests > MAX_GUESTS) {
    throw new AppError(`Mỗi đơn tối đa ${MAX_GUESTS} khách, đơn này có ${guests} khách.`, 400);
  }

  // Luồng 5a: lịch ngừng bán, đã hủy, quá hạn nhận đặt, tour ngừng bán → từ chối cả đơn.
  orderData.items.forEach((item) => {
    const departure = departures.get(item.departureId.toLowerCase());
    const reason = unavailableReason(departure, now);
    if (reason) {
      const name = departure ? `Lịch ${fmt.date(departure.departureDate)} của tour "${departure.tourId.name}"` : "Một lịch khởi hành";
      throw new AppError(`${name} không đặt được nữa: ${reason}. Vui lòng cập nhật lại giỏ hàng.`, 409);
    }
    const allowed = departure.locations.map((city) => String(city._id || city));
    if (item.locationFrom && !allowed.includes(item.locationFrom.toLowerCase())) {
      throw new AppError(`Điểm khởi hành đã chọn không còn áp dụng cho lịch ${fmt.date(departure.departureDate)}, vui lòng tải lại trang.`, 409);
    }
  });

  // R15: lịch đi trong 10 ngày tới chỉ cho trả đủ (đơn nhiều dòng tính theo lịch đi sớm nhất).
  if (orderData.paymentType === "deposit") {
    const earliest = earliestDateOf([...departures.values()]);
    if (!canDeposit(daysLeft(earliest, now))) {
      throw new AppError("Lịch đi trong 10 ngày tới chỉ nhận trả đủ, vui lòng chọn Trả đủ 100%.", 400);
    }
  }

  if (!orderData.passengerInfoLater) {
    validatePassengers(orderData, departures);
  }
};

// Hành khách khách tự nhập (UC04 bước 4, R06, R12): đủ người từng loại của từng dòng, tuổi vào ngày đi đúng loại,
// tour nước ngoài có hộ chiếu còn hạn đến ngày về.
const validatePassengers = (orderData, departures) => {
  const count = (departureId, type) => orderData.passengers
    .filter((p) => p.departureId.toLowerCase() === departureId.toLowerCase() && p.type === type).length;
  orderData.items.forEach((item) => {
    const wanted = { adult: item.adult, child: item.children, baby: item.baby };
    Object.entries(wanted).forEach(([type, number]) => {
      if (count(item.departureId, type) !== number) {
        throw new AppError("Thông tin hành khách chưa khớp số khách đã chọn. Nhập đủ từng người, hoặc tích ô \"Nhân viên liên hệ lấy thông tin\".", 400);
      }
    });
  });
  orderData.passengers.forEach((p) => {
    const departure = departures.get(p.departureId.toLowerCase());
    if (!departure) {
      throw new AppError("Thông tin hành khách không thuộc lịch nào trong đơn, vui lòng tải lại trang.", 400);
    }
    const birthday = parseDateVN(p.birthday);
    if (!birthday || ageGroupOf(birthday, departure.departureDate) !== p.type) {
      throw new AppError(`Ngày sinh của ${p.fullName} không đúng độ tuổi ${labels.PASSENGER_TYPE[p.type].toLowerCase()} vào ngày đi (người lớn từ 12 tuổi, trẻ em 2–11 tuổi, em bé dưới 2 tuổi).`, 400);
    }
    if (!departure.tourId.domestic) {
      const expiry = parseDateVN(p.passportExpiry);
      if (!p.passportNumber || !expiry) {
        throw new AppError(`Tour nước ngoài cần số hộ chiếu và ngày hết hạn của ${p.fullName}.`, 400);
      }
      if (expiry.getTime() < parseDateVN(toInputDate(departure.returnDate)).getTime()) {
        throw new AppError(`Hộ chiếu của ${p.fullName} phải còn hạn đến ngày về.`, 400);
      }
    }
  });
};

// Lịch khác của cùng tour còn nhận đặt và đủ chỗ (UC04 luồng 6a, SEQ-02 "gợi ý lịch 24/10, 29/10").
const suggestionsFor = async (departure, seats, now) => {
  const others = await Departure.find({
    ...Departure.bookableFilter(now), tourId: departure.tourId._id, _id: { $ne: departure._id }, stock: { $gte: Math.max(1, seats) }
  }).sort({ departureDate: 1 }).limit(SUGGESTIONS);
  return others.map((other) => ({
    departureId: String(other._id),
    date: `${fmt.weekday(other.departureDate)} ${fmt.date(other.departureDate)}`,
    stock: other.stock,
    slug: departure.tourId.slug
  }));
};

// ---------- Tạo đơn (CLS-04: createOrder(orderData); SEQ-01) ----------

// Một lần chạy transaction: giữ chỗ từng dòng rồi tạo đơn, hành khách. Thiếu chỗ thì ném lỗi, MongoDB hủy cả
// transaction nên các dòng đã trừ chỗ được trả lại.
const placeOrder = async (orderData, departures, now) => {
  const session = await mongoose.startSession();
  try {
    let order;
    // withTransaction tự chạy lại hàm khi MongoDB báo lỗi tạm thời (TransientTransactionError), ví dụ hai
    // transaction cùng sửa một lịch (write conflict): lần chạy lại đọc số chỗ mới nhất và kiểm điều kiện lại từ đầu.
    await session.withTransaction(async () => {
      order = buildOrder(orderData, departures, now);
      for (const item of order.items) {
        // SEQ-01: BookingService → DepartureService.reserve(item, session) → Departure.reserve(qty, session)
        if (!(await departureService.reserve(item, session, now))) {
          throw await seatError(item, now); // luồng 6a: hủy transaction, không đặt một phần (R14)
        }
      }
      await order.save({ session });
      if (!orderData.passengerInfoLater && orderData.passengers.length) {
        await Passenger.insertMany(orderData.passengers.map((p) => passengerDoc(p, order)), { session });
      }
    });
    return order;
  } finally {
    await session.endSession();
  }
};

// Lỗi thiếu chỗ kèm số chỗ còn lại (đọc ngoài transaction, sau khi người khác đã giữ) và gợi ý lịch khác.
const seatError = async (item, now) => {
  const departure = await Departure.findOne({ _id: item.departureId }).populate("tourId", "name slug");
  const stock = departure && departure.status === "open" ? departure.stock : 0;
  const suggestions = await suggestionsFor(departure, seatsOf(item), now);
  return new SeatNotEnoughError(departure, stock, { departureId: String(departure._id), stock, suggestions });
};

// Đơn mới (chưa lưu) từ dữ liệu đã kiểm tra. Giá lấy từ lịch LÚC ĐẶT (R09, priceOf: giá giảm nếu có).
const buildOrder = (orderData, departures, now) => {
  const items = orderData.items.map((line) => {
    const departure = departures.get(line.departureId.toLowerCase());
    return {
      departureId: departure._id,
      tourName: departure.tourId.name,
      departureDate: departure.departureDate,
      locationFromId: line.locationFrom || departure.locations[0]._id || departure.locations[0],
      quantityAdult: line.adult,
      quantityChildren: line.children,
      quantityBaby: line.baby,
      priceAdult: priceOf(departure, "Adult").price,
      priceChildren: priceOf(departure, "Children").price,
      priceBaby: priceOf(departure, "Baby").price
    };
  });
  const order = new Order({
    ...pick(orderData, ["fullName", "phone", "email", "address", "note", "paymentMethod", "paymentType", "agreedTerms", "passengerInfoLater"]),
    code: newCode(now),
    items,
    subTotal: 0,
    total: 0,
    status: "pending_payment",
    paymentStatus: "unpaid",
    paidAmount: 0,
    holdExpiresAt: holdExpiresAtOf(orderData.paymentMethod, now) // R13: 15 phút online, 24 giờ chuyển khoản/tiền mặt
  });
  const total = order.calcTotal(); // SEQ-01: Order.calcTotal()
  if (orderData.paymentType === "deposit") {
    order.depositAmount = depositOf(total);                                   // R15: cọc 70%
    order.remainingDueDate = remainingDueDateOf(earliestDateOf(order.items)); // hạn trả phần còn lại: hết ngày (đi − 10)
  }
  const seats = order.items.reduce((sum, item) => sum + seatsOf(item), 0);
  order.history.push({
    kind: "status", fromStatus: null, toStatus: "pending_payment", createdAt: now,
    note: `Khách đặt tour, giữ ${seats} chỗ đến ${fmt.dateTime(order.holdExpiresAt)} (${labels.PAYMENT_METHOD[order.paymentMethod]})`
  });
  return order;
};

const passengerDoc = (p, order) => ({
  orderId: order._id,
  departureId: p.departureId.toLowerCase(),
  fullName: p.fullName,
  gender: p.gender,
  birthday: parseDateVN(p.birthday),
  type: p.type,
  idNumber: p.idNumber,
  passportNumber: p.passportNumber,
  passportExpiry: parseDateVN(p.passportExpiry)
});

// Đặt tour (UC04 bước 4–9). orderData đã qua Joi. Trả đơn đã tạo; lỗi nghiệp vụ ném AppError (SeatNotEnoughError 409).
module.exports.createOrder = async (orderData, now = new Date()) => {
  // Đề xuất #31 (b): Render Free ngủ thì ExpireHoldJob dừng; đơn quá hạn trên CHÍNH các lịch này được hủy trước để
  // chỗ treo không làm khách mới nhận "hết chỗ". Làm trước khi đọc lịch (số chỗ, trạng thái Hết chỗ đổi sau khi trả).
  await module.exports.expireHolds(now, orderData.items.map((item) => item.departureId));
  const found = await Departure.find({ _id: { $in: orderData.items.map((item) => item.departureId) }, deleted: false })
    .populate("tourId", "name slug domestic status deleted")
    .populate("locations", "name");
  const departures = new Map(found.map((departure) => [String(departure._id), departure]));
  validate(orderData, departures, now);

  let order;
  for (let attempt = 1; !order; attempt += 1) {
    try {
      order = await placeOrder(orderData, departures, now);
    } catch (error) {
      const codeTaken = error.code === DUPLICATE_KEY && error.keyPattern && error.keyPattern.code;
      if (!codeTaken || attempt >= CODE_ATTEMPTS) {
        throw error;
      }
    }
  }

  await notifyHold(order); // UC04 bước 9, UC10: gửi SAU khi transaction xong, lỗi gửi thư không hủy đơn
  return order;
};

// Email xác nhận giữ chỗ (UC10). Gửi lỗi (thiếu cấu hình Gmail, mạng...) thì chỉ ghi log: đơn đã tạo, chỗ đã giữ
// (UC10 luồng 4a). Gửi được thì ghi một dòng lịch sử loại "email".
const notifyHold = async (order) => {
  try {
    const website = await SettingWebsiteInfo.current();
    const html = renderEmail("order-hold", { title: `Xác nhận giữ chỗ đơn ${order.code}`, order, website, labels, fmt, lookupUrl: `${siteUrl()}/order/lookup?code=${order.code}`, isOnline: isOnline(order.paymentMethod) });
    await emailService.send(order.email, `Xác nhận giữ chỗ đơn ${order.code}`, html);
    await Order.updateOne({ _id: order._id }, { $push: { history: { kind: "email", note: "Đã gửi email xác nhận giữ chỗ", createdAt: new Date() } } });
  } catch (error) {
    console.error(`Không gửi được email giữ chỗ đơn ${order.code}:`, error.message);
  }
};

// ---------- Xem đơn: trang đặt thành công, tra cứu đơn (CLS-04: lookup(code, phone); UC06) ----------

// Mã đơn "OD" + 10 số, SĐT 10 số bắt đầu bằng 0. Ép kiểu chuỗi trước khi đưa vào câu truy vấn (Y4: không để object
// như { "$ne": "" } lọt vào filter Mongo).
const normalizeCode = (code) => (typeof code === "string" ? code.trim().toUpperCase() : "");
const normalizePhone = (phone) => (typeof phone === "string" ? phone.replace(/\s/g, "") : "");
const CODE_PATTERN = /^OD\d{10}$/;
const PHONE_PATTERN = /^0\d{9}$/;

// Đơn khớp CẢ mã đơn và SĐT đã dùng khi đặt (UC06 bước 2), kèm lịch khởi hành (mã lịch, phương tiện, tour), điểm đón
// và hành khách; không khớp thì null (luồng 2a: không nói rõ thông tin nào sai).
const findForCustomer = (code, phone) => Order.findOne({ code, phone })
  .populate({ path: "items.departureId", select: "code departureDate returnDate outbound inbound meetingPoint meetingTime tourId", populate: { path: "tourId", select: "name slug domestic" } })
  .populate("items.locationFromId", "name")
  .populate({ path: "passengers", options: { sort: { createdAt: 1 } } })
  .populate("refunds"); // R16: tiền về khi đơn đã hết hạn mà hết chỗ thì trang tra cứu báo khoản sẽ được hoàn

module.exports.lookup = async (code, phone, now = new Date()) => {
  const cleanCode = normalizeCode(code);
  const cleanPhone = normalizePhone(phone);
  if (!CODE_PATTERN.test(cleanCode) || !PHONE_PATTERN.test(cleanPhone)) {
    return null;
  }
  const order = await findForCustomer(cleanCode, cleanPhone);
  // Đề xuất #31 (c): đơn đã quá hạn giữ chỗ mà Bộ hẹn giờ chưa kịp hủy (server vừa thức) thì hủy luôn rồi đọc lại,
  // để khách thấy đúng "Hết hạn" và chỗ được trả ngay.
  if (order && order.status === "pending_payment" && order.holdExpiresAt && order.holdExpiresAt < now) {
    if (await expireOne(order, now)) {
      await notifyExpired(order);
    }
    return findForCustomer(cleanCode, cleanPhone);
  }
  return order;
};

// Thông tin chuyển khoản cho khoản khách cần trả (R19, UC06 bước 3, UC04 bước 10): đơn chuyển khoản đang "Chờ thanh
// toán", hoặc đơn "Đã cọc" chưa quá hạn chót trả phần còn lại. Số tài khoản lấy từ cài đặt website (UC26), kèm mã
// VietQR có sẵn số tiền và nội dung = mã đơn. Không thuộc các trường hợp đó, hoặc chưa cấu hình ngân hàng: null.
module.exports.transferInfo = async (order, now = new Date()) => {
  const waitingTransfer = order.status === "pending_payment" && order.paymentMethod === "bank" && order.holdExpiresAt > now;
  const finalDue = order.finalDueDate();
  const depositOpen = order.paymentStatus === "deposit" && ["pending_confirm", "confirmed"].includes(order.status) && finalDue && finalDue > now;
  const amount = order.amountDue();
  if ((!waitingTransfer && !depositOpen) || amount <= 0) {
    return null;
  }
  return bankTransfer(await SettingWebsiteInfo.current(), amount, order.code);
};

// ---------- Hủy đơn quá hạn giữ chỗ (CLS-04: expireHolds(): Number; UC09, SEQ-04) ----------

const EXPIRE_BATCH = 200; // mỗi lần chạy xử lý tối đa 200 đơn (một phút một lần là đủ cho một công ty nhỏ)

// Một đơn: đổi "Hết hạn" và trả chỗ từng dòng trong MỘT transaction (SEQ-04, Thiết kế 2.5). Đơn không còn "Chờ thanh
// toán" (vừa được thanh toán) thì Order.expire trả false: bỏ qua, không trả chỗ (luồng 2a).
// Luồng 2b (R16): đơn đã được ghi nhận một phần tiền chưa đủ mức cọc (kế toán ghi nhận, UC21 luồng 2a) thì tạo yêu
// cầu hoàn số đã nhận trong cùng transaction. Số đã nhận đọc lại TRONG transaction để đúng với lúc hết hạn.
const expireOne = async (order, now) => {
  const session = await mongoose.startSession();
  try {
    let expired = false;
    await session.withTransaction(async () => {
      expired = await order.expire(session, now);
      if (expired) {
        for (const item of order.items) {
          await departureService.release(item, session); // cộng trả chỗ; lịch "Hết chỗ" có chỗ lại thì về "Mở bán"
        }
        const { paidAmount } = await Order.findOne({ _id: order._id }).select("paidAmount").session(session);
        if (paidAmount > 0) {
          await refundService.create(order, paidAmount, session, `Đơn hết hạn khi mới nhận ${fmt.money(paidAmount)}, chưa đủ mức cọc: tạo yêu cầu hoàn số đã nhận (R16)`, now);
        }
      }
    });
    return expired;
  } finally {
    await session.endSession();
  }
};

// Bộ hẹn giờ gọi mỗi phút (ExpireHoldJob.run). Tìm đơn "Chờ thanh toán" đã qua hạn giữ chỗ (index { status,
// holdExpiresAt }), hủy từng đơn rồi gửi email báo hết hạn (UC10). Một đơn lỗi không làm dừng các đơn khác.
// Trả số đơn đã chuyển "Hết hạn".
// Luồng 2b (đơn đã được ghi nhận một phần tiền dưới mức cọc thì tạo yêu cầu hoàn, R16): ở expireOne (GĐ6).
// departureIds (tùy chọn, đề xuất #31 b): chỉ hủy đơn quá hạn có dòng thuộc các lịch này.
module.exports.expireHolds = async (now = new Date(), departureIds = null) => {
  const filter = { status: "pending_payment", holdExpiresAt: { $lt: now } };
  if (departureIds) {
    filter["items.departureId"] = { $in: departureIds };
  }
  const orders = await Order.find(filter)
    .sort({ holdExpiresAt: 1 })
    .limit(EXPIRE_BATCH);
  let count = 0;
  for (const order of orders) {
    try {
      if (await expireOne(order, now)) {
        count += 1;
        await notifyExpired(order);
      }
    } catch (error) {
      console.error(`Không hủy được đơn quá hạn ${order.code}:`, error.message);
    }
  }
  return count;
};

// Email báo đơn hết hạn (UC09 bước 4, UC10). Lỗi gửi chỉ ghi log.
const notifyExpired = async (order) => {
  try {
    const website = await SettingWebsiteInfo.current();
    const html = renderEmail("order-expired", { title: `Đơn ${order.code} đã hết hạn giữ chỗ`, order, website, labels, fmt, searchUrl: `${siteUrl()}/search` });
    await emailService.send(order.email, `Đơn ${order.code} đã hết hạn giữ chỗ`, html);
    await Order.updateOne({ _id: order._id }, { $push: { history: { kind: "email", note: "Đã gửi email báo đơn hết hạn", createdAt: new Date() } } });
  } catch (error) {
    console.error(`Không gửi được email hết hạn đơn ${order.code}:`, error.message);
  }
};

module.exports.SeatNotEnoughError = SeatNotEnoughError;
module.exports.newCode = newCode;
