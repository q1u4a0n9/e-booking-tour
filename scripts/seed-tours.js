// Nạp danh mục, tour, lịch khởi hành MẪU (scripts/sample-tours.data.js, lấy từ CSDL code mẫu Quân đã soạn) để
// thử trang khách và để demo. Tách khỏi scripts/seed.js: KHÔNG tạo tài khoản nào, nên chạy được trên Atlas.
//   Trên máy:     yarn seed:tours          (đọc DATABASE trong .env)
//   Trong Docker: docker compose exec app node scripts/seed-tours.js
//   Thêm --xoa-tour-mau-cu: xóa 9 tour mẫu của bản trước (lấy từ FE-preview) cùng lịch khởi hành của chúng.
// Chạy lại không tạo trùng: danh mục tìm theo đường dẫn, tour theo mã, đã có thì giữ nguyên (không ghi đè
// nội dung quản trị đã sửa). Lịch khởi hành: tour mẫu còn lịch nhận đặt thì không thêm; mọi lịch đã
// qua hạn (ví dụ chạy lại sau vài tháng) thì thêm loạt lịch mới tính từ hôm nay.
require("dotenv").config();

const mongoose = require("mongoose");
const database = require("../config/database");
const City = require("../models/city.model");
const Category = require("../models/category.model");
const Tour = require("../models/tour.model");
const Departure = require("../models/departure.model");
const { departureCode, bookingDeadlineOf } = require("../services/departure.service");
const { slugify } = require("../helpers/string.helper");
const { cleanHtml } = require("../helpers/html.helper");
const { todayVN, addDays } = require("../helpers/date.helper");
const { CATEGORIES, TOURS } = require("./sample-tours.data");

const DEFAULT_SEATS = 20;    // CSDL mẫu để số chỗ bằng 0 thì lịch mẫu có 20 chỗ
const WEEKS = 6;             // mỗi tour 6 lịch, cách nhau một tuần
const DEMO_TOUR = "TM006";   // tour Sa Pa: thêm các lịch còn ít chỗ, hết chỗ, đã chốt đoàn, quá hạn đặt để thử UC02

// Đường dẫn của 9 tour mẫu bản trước (dữ liệu FE-preview), chỉ dùng cho --xoa-tour-mau-cu. So cả đường dẫn
// (tên + mã) nên tour Quân tự tạo trùng mã cũng không bị xóa.
const OLD_SAMPLE_SLUGS = [
  "ha-noi-sa-pa-chinh-phuc-noc-nha-dong-duong-3147m-sp001", "tour-mu-cang-chai-3-ngay-2-dem-tu-ha-noi-mcc01",
  "tour-du-lich-hue-3-ngay-2-dem-khoi-hanh-bang-tau-hoa-tu-ha-noi-hue02", "tour-du-lich-dao-nam-du-3-ngay-2-dem-ndu01",
  "ha-noi-ha-long-ngu-dem-tren-du-thuyen-2-ngay-1-dem-hl001", "da-nang-hoi-an-ba-na-hills-4-ngay-3-dem-dn001",
  "singapore-malaysia-5-ngay-4-dem-sgmy01", "phap-thuy-si-y-10-ngay-9-dem-eu001", "uc-sydney-melbourne-7-ngay-6-dem-au001"
];

// Thành phố mà các tour mẫu đón khách. Đã có thì giữ nguyên _id (upsert theo tên). Trả Map(tên → _id).
const seedCityNames = async () => {
  const names = [...new Set(TOURS.flatMap((sample) => sample.from))];
  await City.bulkWrite(names.map((name) => ({
    updateOne: { filter: { name: name }, update: { $setOnInsert: { name: name } }, upsert: true }
  })));
  const cities = await City.find({ name: { $in: names } });
  return new Map(cities.map((city) => [city.name, city._id]));
};

// Danh mục cha đứng trước danh mục con trong CATEGORIES nên luôn tìm thấy id của cha.
// Trả { added, ids: Map(tên → _id) }.
const seedCategories = async () => {
  const ids = new Map();
  let added = 0;
  for (const [index, sample] of CATEGORIES.entries()) {
    const slug = slugify(sample.name);
    let category = await Category.findOne({ slug: slug, deleted: false });
    if (!category) {
      category = await Category.create({
        name: sample.name, slug: slug, parentId: sample.parent ? ids.get(sample.parent) : null, position: index + 1,
        status: sample.status, avatar: sample.avatar, description: cleanHtml(sample.description)
      });
      added++;
    }
    ids.set(sample.name, category._id);
  }
  return { added, ids };
};

// Nội dung tour mẫu → document Tour (cùng cách sinh slug với CatalogService.saveTour). HTML làm sạch lại cho chắc.
const tourFields = (sample, index, categoryIds, cityIds) => ({
  code: sample.code,
  name: sample.name,
  slug: `${slugify(sample.name)}-${sample.code.toLowerCase()}`,
  categoryId: categoryIds.get(sample.category),
  position: index + 1,
  status: "active",
  avatar: sample.avatar || sample.images[0] || "",
  images: sample.images,
  locations: sample.from.map((name) => cityIds.get(name)),
  destination: sample.destination,
  time: sample.time,
  vehicle: sample.vehicle,
  domestic: sample.domestic,
  information: cleanHtml(sample.information),
  schedules: sample.schedules.map((day, number) => ({ day: number + 1, title: day.title, description: cleanHtml(day.description) }))
});

// Ngày đi (số ngày tính từ hôm nay), số chỗ còn, trạng thái của các lịch mẫu. Lịch đầu đi sau hạn nhận đặt (trong
// nước trước 3 ngày, nước ngoài 15 ngày, R07) vài ngày, các tour lệch nhau một chút để thử lọc theo ngày.
// Tour DEMO_TOUR có thêm đủ trường hợp chỉ xem: quá hạn đặt, đã chốt đoàn, hết chỗ, còn ít chỗ.
const departurePlan = (sample, index, seats) => {
  const first = (sample.domestic ? 9 : 20) + (index % 5);
  const plan = Array.from({ length: WEEKS }, (item, week) => [first + week * 7, seats]);
  if (sample.code === DEMO_TOUR) {
    plan[1][1] = Math.min(3, seats);
    plan[2] = [plan[2][0], 0, "full"];
    plan.unshift([2, Math.min(5, seats)], [6, Math.max(0, seats - 4), "closed"]);
  }
  return plan;
};

// Các lịch khởi hành của một tour mẫu, ngày đi tính từ hôm nay (giờ Việt Nam). Giá lấy từ CSDL mẫu; lịch thứ 3,
// thứ 6 đắt hơn một chút (cao điểm) để thử sắp xếp theo giá. Phương tiện chiều đi, về theo phương tiện của tour.
const departureDocs = (sample, tour, now, index = 0) => {
  const seats = sample.seats || DEFAULT_SEATS;
  const { adult, children, baby, newAdult, newChildren, newBaby } = sample.price;
  const startCity = sample.from[0] || "";
  return departurePlan(sample, index, seats).map(([offset, stock, status], number) => {
    const extra = number % 3 === 2 ? 200000 : 0;
    const departureDate = addDays(todayVN(now), offset);
    return {
      code: departureCode(sample.code, departureDate),
      tourId: tour._id,
      departureDate: departureDate,
      returnDate: addDays(departureDate, sample.days - 1),
      bookingDeadline: bookingDeadlineOf(departureDate, sample.domestic),
      priceAdult: adult + extra,
      priceNewAdult: newAdult === null ? null : newAdult + extra,
      priceChildren: children,
      priceNewChildren: newChildren,
      priceBaby: baby,
      priceNewBaby: newBaby,
      seats: seats,
      stock: stock,
      status: status || (stock === 0 ? "full" : "open"),
      outbound: { type: sample.vehicle, from: startCity, to: sample.destination },
      inbound: { type: sample.vehicle, from: sample.destination, to: startCity },
      locations: tour.locations
    };
  });
};

// Trả { tours, departures, skipped } (skipped: mã tour đã dùng cho một tour khác hoặc đang trong thùng rác).
const seedTours = async (categoryIds, cityIds, now = new Date()) => {
  const result = { tours: 0, departures: 0, skipped: [] };
  for (const [index, sample] of TOURS.entries()) {
    const fields = tourFields(sample, index, categoryIds, cityIds);
    let tour = await Tour.findOne({ code: sample.code });
    if (!tour) {
      tour = await Tour.create(fields);
      result.tours++;
    } else if (tour.slug !== fields.slug || tour.deleted) {
      result.skipped.push(sample.code); // tour của người khác tạo: không thêm lịch mẫu vào đó
      continue;
    }
    if (await Departure.exists({ ...Departure.bookableFilter(now), tourId: tour._id })) {
      continue;
    }
    // Ngày nào tour đã có lịch thì bỏ qua (index unique { tourId, departureDate }).
    const docs = departureDocs(sample, tour, now, index);
    const existing = await Departure.find({ tourId: tour._id, deleted: false }).select("code");
    const taken = new Set(existing.map((departure) => departure.code));
    const missing = docs.filter((doc) => !taken.has(doc.code));
    await Departure.insertMany(missing);
    result.departures += missing.length;
  }
  return result;
};

// --xoa-tour-mau-cu: xóa hẳn tour mẫu bản trước và lịch của chúng (chưa có đơn nào vì GĐ5 mới có đặt tour).
// Danh mục cũ để nguyên: có thể Quân đã dùng cho tour khác, muốn bỏ thì xóa ở trang quản trị.
const removeOldSamples = async () => {
  const tours = await Tour.find({ slug: { $in: OLD_SAMPLE_SLUGS } }).select("_id");
  const ids = tours.map((tour) => tour._id);
  const departures = await Departure.deleteMany({ tourId: { $in: ids } });
  await Tour.deleteMany({ _id: { $in: ids } });
  return { tours: ids.length, departures: departures.deletedCount };
};

const run = async () => {
  await database.connect();
  try {
    // In tên máy chủ và CSDL (không in chuỗi kết nối vì có mật khẩu) để biết đang ghi vào đâu.
    console.log(`Ghi vào CSDL "${mongoose.connection.name}" trên ${mongoose.connection.host}`);
    await Promise.all([City, Category, Tour, Departure].map((model) => model.init())); // đợi tạo xong index unique
    if (process.argv.includes("--xoa-tour-mau-cu")) {
      const removed = await removeOldSamples();
      console.log(`Đã xóa ${removed.tours} tour mẫu cũ và ${removed.departures} lịch khởi hành của chúng.`);
    }
    const cityIds = await seedCityNames();
    const categories = await seedCategories();
    console.log(`Danh mục: thêm ${categories.added}/${CATEGORIES.length}.`);
    const result = await seedTours(categories.ids, cityIds);
    console.log(`Tour: thêm ${result.tours}/${TOURS.length}. Lịch khởi hành: thêm ${result.departures}.`);
    if (result.skipped.length) {
      console.log(`Bỏ qua mã đã có tour khác dùng hoặc đang trong thùng rác: ${result.skipped.join(", ")}.`);
    }
  } finally {
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  run().catch((error) => {
    console.error("Nạp tour mẫu thất bại:", error.message);
    process.exit(1);
  });
}

module.exports = { OLD_SAMPLE_SLUGS, seedCityNames, seedCategories, seedTours, departureDocs, departurePlan, tourFields, removeOldSamples };
