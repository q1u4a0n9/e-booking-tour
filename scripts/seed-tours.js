// Nạp danh mục, tour, lịch khởi hành MẪU (scripts/sample-tours.data.js) để thử trang khách và để demo.
// Tách khỏi scripts/seed.js: KHÔNG tạo tài khoản nào, nên chạy được trên Atlas của bản live.
//   Trên máy:     yarn seed:tours          (đọc DATABASE trong .env)
//   Trong Docker: docker compose exec app node scripts/seed-tours.js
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
const { seedCities } = require("./seed");
const { departureCode, bookingDeadlineOf } = require("../services/departure.service");
const { slugify } = require("../helpers/string.helper");
const { todayVN, addDays } = require("../helpers/date.helper");
const { CATEGORIES, TOURS } = require("./sample-tours.data");

const image = (file) => `/assets/images/${file}`;

// Danh mục cha đứng trước danh mục con trong CATEGORIES nên luôn tìm thấy id của cha.
// Trả { added, ids: Map(tên → _id) }.
const seedCategories = async () => {
  const ids = new Map();
  let added = 0;
  for (const [index, [name, parent, avatar, description]] of CATEGORIES.entries()) {
    const slug = slugify(name);
    let category = await Category.findOne({ slug: slug, deleted: false });
    if (!category) {
      category = await Category.create({
        name: name, slug: slug, parentId: parent ? ids.get(parent) : null, position: index + 1,
        avatar: image(avatar), description: `<p>${description}</p>`
      });
      added++;
    }
    ids.set(name, category._id);
  }
  return { added, ids };
};

// Nội dung tour mẫu → document Tour (cùng cách sinh slug với CatalogService.saveTour).
const tourFields = (sample, index, categoryIds, cityIds) => ({
  code: sample.code,
  name: sample.name,
  slug: `${slugify(sample.name)}-${sample.code.toLowerCase()}`,
  categoryId: categoryIds.get(sample.category),
  position: index + 1,
  status: "active",
  avatar: image(sample.images[0]),
  images: sample.images.map(image),
  locations: sample.from.map((name) => cityIds.get(name)),
  destination: sample.destination,
  time: sample.time,
  vehicle: sample.vehicle,
  domestic: sample.domestic,
  information: `<p><strong>Điểm nổi bật</strong></p><ul>${sample.highlights.map((text) => `<li>${text}</li>`).join("")}</ul>` +
    "<p><strong>Giá tour bao gồm:</strong> xe hoặc vé máy bay theo chương trình, khách sạn tiêu chuẩn phòng đôi, các bữa ăn theo chương trình, vé tham quan, hướng dẫn viên, bảo hiểm du lịch.</p>" +
    "<p><strong>Không bao gồm:</strong> phụ thu phòng đơn, chi phí cá nhân, tiền tip.</p>",
  schedules: sample.schedules.map(([title, description], day) => ({ day: day + 1, title: title, description: `<p>${description}</p>` }))
});

// Các lịch khởi hành của một tour mẫu, ngày đi tính từ hôm nay (giờ Việt Nam). Vài lịch đắt hơn một chút
// (cao điểm) để thử lọc, sắp xếp theo giá.
const departureDocs = (sample, tour, now) => sample.departures.map(([offset, stock, status], index) => {
  const [adult, saleAdult, children, baby] = sample.price;
  const extra = index % 3 === 2 ? 190000 : 0;
  const departureDate = addDays(todayVN(now), offset);
  return {
    code: departureCode(sample.code, departureDate),
    tourId: tour._id,
    departureDate: departureDate,
    returnDate: addDays(departureDate, sample.days - 1),
    bookingDeadline: bookingDeadlineOf(departureDate, sample.domestic),
    priceAdult: adult + extra,
    priceNewAdult: saleAdult === null ? null : saleAdult + extra,
    priceChildren: children,
    priceBaby: baby,
    seats: sample.seats,
    stock: stock,
    status: status || (stock === 0 ? "full" : "open"),
    outbound: sample.outbound,
    inbound: sample.inbound,
    meetingPoint: sample.meeting[0],
    meetingTime: sample.meeting[1],
    note: sample.note,
    locations: tour.locations
  };
});

// Trả { tours, departures, skipped } (skipped: mã tour đã dùng cho một tour khác hoặc đang trong thùng rác).
const seedTours = async (categoryIds, now = new Date()) => {
  const cities = await City.find();
  const cityIds = new Map(cities.map((city) => [city.name, city._id]));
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
    const docs = departureDocs(sample, tour, now);
    const existing = await Departure.find({ tourId: tour._id, deleted: false }).select("code");
    const taken = new Set(existing.map((departure) => departure.code));
    const missing = docs.filter((doc) => !taken.has(doc.code));
    await Departure.insertMany(missing);
    result.departures += missing.length;
  }
  return result;
};

const run = async () => {
  await database.connect();
  try {
    // In tên máy chủ và CSDL (không in chuỗi kết nối vì có mật khẩu) để biết đang ghi vào đâu.
    console.log(`Ghi vào CSDL "${mongoose.connection.name}" trên ${mongoose.connection.host}`);
    await Promise.all([Category, Tour, Departure].map((model) => model.init())); // đợi tạo xong index unique
    await seedCities();
    const categories = await seedCategories();
    console.log(`Danh mục: thêm ${categories.added}/${CATEGORIES.length}.`);
    const result = await seedTours(categories.ids);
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

module.exports = { seedCategories, seedTours, departureDocs, tourFields };
