// Danh mục, tour, lịch khởi hành mẫu, lấy từ dữ liệu của bản FE-preview đã duyệt (assets/js/data.js).
// Dùng bởi scripts/seed-tours.js. Ảnh là file có sẵn trong public/assets/images nên không cần Cloudinary.

// [tên, tên danh mục cha ("" là gốc), ảnh, mô tả]. Đường dẫn (slug) sinh từ tên như CatalogService.
const CATEGORIES = [
  ["Tour trong nước", "", "banner-8.jpg", "Các tour khám phá ba miền Bắc, Trung, Nam."],
  ["Tour miền Bắc", "Tour trong nước", "banner-13.jpg", "Sa Pa, Hà Giang, Hạ Long, Ninh Bình."],
  ["Tour miền Trung", "Tour trong nước", "blog-3.jpg", "Huế, Đà Nẵng, Hội An, Quảng Bình."],
  ["Tour miền Nam", "Tour trong nước", "blog-4.jpg", "Sài Gòn, miền Tây, Phú Quốc, Nam Du."],
  ["Tour nước ngoài", "", "product-1.jpg", "Tour châu Á, châu Âu, châu Úc trọn gói visa."],
  ["Tour Châu Á", "Tour nước ngoài", "blog-2.jpg", "Singapore, Malaysia, Thái Lan, Hàn Quốc, Nhật Bản."],
  ["Tour Châu Âu", "Tour nước ngoài", "product-3.jpg", "Pháp, Thụy Sĩ, Ý, Đức."],
  ["Tour Châu Úc", "Tour nước ngoài", "product-2.jpg", "Sydney, Melbourne, Gold Coast."]
];

// price: [người lớn, giá bán người lớn khi giảm (null: không giảm), trẻ em, em bé].
// departures: [số ngày tính từ hôm nay, số chỗ còn, trạng thái nếu khác "open"]. Đủ các trường hợp để thử:
// còn ít chỗ, hết chỗ (0), đã chốt đoàn, quá hạn nhận đặt (trong nước dưới 3 ngày, nước ngoài dưới 15 ngày).
const TOURS = [
  {
    code: "SP001", name: "Hà Nội – Sa Pa – Chinh phục nóc nhà Đông Dương 3147m", category: "Tour miền Bắc",
    time: "4 ngày 3 đêm", days: 4, vehicle: "Xe giường nằm", destination: "Sa Pa", from: ["Hà Nội", "Lào Cai"], domestic: true,
    images: ["banner-13.jpg", "background-1.jpg", "blog-5.jpg", "blog-1.jpg"],
    price: [3900000, 3500000, 2200000, 1800000], seats: 20,
    departures: [[2, 5], [6, 4, "closed"], [10, 16], [17, 12], [24, 0], [31, 3], [38, 18], [45, 20], [52, 15], [59, 20]],
    outbound: { type: "Xe giường nằm", code: "", departTime: "21:30", arriveTime: "05:30", from: "Hà Nội", to: "Sa Pa" },
    inbound: { type: "Xe giường nằm", code: "", departTime: "13:00", arriveTime: "20:00", from: "Sa Pa", to: "Hà Nội" },
    meeting: ["Nhà hát Lớn Hà Nội, số 1 Tràng Tiền", "21:00"],
    note: "Tự túc bữa trưa ngày 3. Phòng đơn phụ thu 900.000đ, ghi vào \"Yêu cầu thêm\" khi đặt.",
    highlights: ["Chinh phục đỉnh Fansipan bằng cáp treo Sun World", "Bản Cát Cát, núi Hàm Rồng, bản Tả Van", "Ngủ khách sạn 3 sao trung tâm thị trấn Sa Pa"],
    schedules: [
      ["Ngày 1: Hà Nội – Sa Pa", "Tối xe giường nằm đón khách tại phố cổ, khởi hành đi Sa Pa."],
      ["Ngày 2: Bản Cát Cát – Fansipan", "Sáng tới Sa Pa, ăn sáng, thăm bản Cát Cát. Chiều đi cáp treo lên đỉnh Fansipan."],
      ["Ngày 3: Hàm Rồng – Tả Van", "Leo núi Hàm Rồng, chiều đi bộ qua thung lũng Mường Hoa tới bản Tả Van."],
      ["Ngày 4: Sa Pa – Hà Nội", "Tự do chợ Sa Pa, 13:00 xe đưa đoàn về Hà Nội."]
    ]
  },
  {
    code: "MCC01", name: "Tour Mù Cang Chải 3 ngày 2 đêm từ Hà Nội", category: "Tour miền Bắc",
    time: "3 ngày 2 đêm", days: 3, vehicle: "Xe limousine", destination: "Mù Cang Chải", from: ["Hà Nội", "Yên Bái"], domestic: true,
    images: ["background-1.jpg", "blog-5.jpg", "blog-1.jpg"],
    price: [3200000, 3000000, 2100000, 900000], seats: 18,
    departures: [[12, 8], [19, 10], [26, 14], [33, 18], [40, 18], [47, 18]],
    outbound: { type: "Xe limousine", code: "", departTime: "06:30", arriveTime: "12:30", from: "Hà Nội", to: "Mù Cang Chải" },
    inbound: { type: "Xe limousine", code: "", departTime: "13:30", arriveTime: "19:30", from: "Mù Cang Chải", to: "Hà Nội" },
    meeting: ["Nhà hát Lớn Hà Nội, số 1 Tràng Tiền", "06:15"],
    note: "Mang giày đi bộ, áo khoác mỏng buổi tối.",
    highlights: ["Ruộng bậc thang La Pán Tẩn, Chế Cu Nha", "Đèo Khau Phạ, một trong tứ đại đỉnh đèo", "Homestay người Mông"],
    schedules: [
      ["Ngày 1: Hà Nội – Tú Lệ", "Xe đón khách, đi qua Nghĩa Lộ, nghỉ đêm Tú Lệ."],
      ["Ngày 2: Khau Phạ – Mù Cang Chải", "Vượt đèo Khau Phạ, chụp ảnh đồi Mâm Xôi, nghỉ homestay."],
      ["Ngày 3: Mù Cang Chải – Hà Nội", "Sáng tham quan La Pán Tẩn, chiều về Hà Nội."]
    ]
  },
  {
    code: "HUE02", name: "Tour du lịch Huế 3 ngày 2 đêm khởi hành bằng tàu hỏa từ Hà Nội", category: "Tour miền Trung",
    time: "3 ngày 2 đêm", days: 3, vehicle: "Tàu hỏa", destination: "Huế", from: ["Hà Nội"], domestic: true,
    images: ["blog-3.jpg", "banner-9.jpg", "banner-15.jpg"],
    price: [5000000, 4500000, 3150000, 900000], seats: 16,
    departures: [[9, 7], [25, 2], [39, 16], [53, 16]],
    outbound: { type: "Tàu hỏa", code: "SE1", departTime: "19:30", arriveTime: "08:45", from: "Hà Nội", to: "Huế" },
    inbound: { type: "Tàu hỏa", code: "SE2", departTime: "18:00", arriveTime: "07:30", from: "Huế", to: "Hà Nội" },
    meeting: ["Ga Hà Nội, 120 Lê Duẩn, cửa chính", "18:45"],
    note: "Khoang 4 giường nằm điều hòa. Trẻ em dưới 6 tuổi nằm chung giường với bố mẹ.",
    highlights: ["Đại Nội, lăng Khải Định, chùa Thiên Mụ", "Nghe ca Huế trên sông Hương", "Đi tàu hỏa đêm ngắm cảnh đèo Hải Vân"],
    schedules: [
      ["Ngày 1: Hà Nội – Huế", "Tối lên tàu SE1 tại ga Hà Nội."],
      ["Ngày 2: Đại Nội – Thiên Mụ", "Tham quan Đại Nội, chùa Thiên Mụ, tối nghe ca Huế."],
      ["Ngày 3: Lăng Khải Định – Hà Nội", "Thăm lăng Khải Định, chợ Đông Ba, tối lên tàu SE2 về Hà Nội."]
    ]
  },
  {
    code: "NDU01", name: "Tour du lịch đảo Nam Du 3 ngày 2 đêm", category: "Tour miền Nam",
    time: "3 ngày 2 đêm", days: 3, vehicle: "Xe giường nằm + tàu cao tốc", destination: "Nam Du", from: ["TP. Hồ Chí Minh", "Kiên Giang"], domestic: true,
    images: ["blog-4.jpg", "banner-4.jpg"],
    price: [2700000, null, 1890000, 500000], seats: 20,
    departures: [[11, 6], [18, 20], [25, 13], [32, 20], [46, 20]],
    outbound: { type: "Xe giường nằm", code: "", departTime: "22:00", arriveTime: "05:00", from: "TP. Hồ Chí Minh", to: "Rạch Giá" },
    inbound: { type: "Tàu cao tốc", code: "Superdong", departTime: "13:00", arriveTime: "15:30", from: "Nam Du", to: "Rạch Giá" },
    meeting: ["Bến xe Miền Tây, cổng số 1", "21:30"],
    note: "Lịch tàu có thể đổi khi biển động, hướng dẫn viên báo trước 1 ngày.",
    highlights: ["Bãi Cây Mến, bãi Ngự, hải đăng Nam Du", "Lặn ngắm san hô hòn Mấu", "Hải sản tươi tại làng chài"],
    schedules: [
      ["Ngày 1: TP.HCM – Rạch Giá – Nam Du", "Sáng tới Rạch Giá, lên tàu cao tốc ra đảo."],
      ["Ngày 2: Khám phá các hòn", "Đi cano tham quan hòn Mấu, hòn Dầu, lặn ngắm san hô."],
      ["Ngày 3: Nam Du – TP.HCM", "Tự do tắm biển, 13:00 tàu về Rạch Giá, xe về TP.HCM."]
    ]
  },
  {
    code: "HL001", name: "Hà Nội – Hạ Long – Ngủ đêm trên du thuyền 2 ngày 1 đêm", category: "Tour miền Bắc",
    time: "2 ngày 1 đêm", days: 2, vehicle: "Xe limousine + du thuyền", destination: "Hạ Long", from: ["Hà Nội", "Hải Phòng"], domestic: true,
    images: ["banner-10.jpg", "banner-8.jpg", "banner-11.jpg", "banner-12.jpg"],
    price: [3800000, 3500000, 2450000, 700000], seats: 24,
    departures: [[12, 16], [19, 20], [26, 8], [33, 24], [40, 24]],
    outbound: { type: "Xe limousine", code: "", departTime: "07:30", arriveTime: "10:30", from: "Hà Nội", to: "Tuần Châu" },
    inbound: { type: "Xe limousine", code: "", departTime: "13:30", arriveTime: "16:30", from: "Tuần Châu", to: "Hà Nội" },
    meeting: ["Nhà hát Lớn Hà Nội, số 1 Tràng Tiền", "07:15"],
    note: "Du thuyền 5 sao, phòng có ban công nhìn ra vịnh.",
    highlights: ["Ngủ đêm trên du thuyền giữa vịnh", "Chèo kayak hang Luồn, động Thiên Cung", "Lớp học nấu ăn trên du thuyền"],
    schedules: [
      ["Ngày 1: Hà Nội – Hạ Long", "Lên du thuyền tại Tuần Châu, ăn trưa, chèo kayak, ngắm hoàng hôn."],
      ["Ngày 2: Hạ Long – Hà Nội", "Tập thái cực quyền trên boong, thăm động Thiên Cung, về Hà Nội."]
    ]
  },
  {
    code: "DN001", name: "Đà Nẵng – Hội An – Bà Nà Hills 4 ngày 3 đêm", category: "Tour miền Trung",
    time: "4 ngày 3 đêm", days: 4, vehicle: "Máy bay", destination: "Đà Nẵng – Hội An", from: ["Hà Nội", "TP. Hồ Chí Minh"], domestic: true,
    images: ["banner-16.jpg", "blog-3.jpg", "banner-14.jpg"],
    price: [4200000, 3500000, 2450000, 1000000], seats: 25,
    departures: [[11, 10], [15, 0], [22, 12], [29, 25], [36, 25], [43, 25]],
    outbound: { type: "Máy bay", code: "VN157", departTime: "07:00", arriveTime: "08:20", from: "Hà Nội", to: "Đà Nẵng" },
    inbound: { type: "Máy bay", code: "VN166", departTime: "19:30", arriveTime: "20:50", from: "Đà Nẵng", to: "Hà Nội" },
    meeting: ["Sân bay Nội Bài, ga quốc nội T1", "05:30"],
    note: "Giá đã gồm 20kg hành lý ký gửi.",
    highlights: ["Cầu Vàng và làng Pháp trên Bà Nà Hills", "Phố cổ Hội An về đêm", "Bán đảo Sơn Trà, chùa Linh Ứng"],
    schedules: [
      ["Ngày 1: Hà Nội – Đà Nẵng", "Bay tới Đà Nẵng, chiều tắm biển Mỹ Khê."],
      ["Ngày 2: Bà Nà Hills", "Cáp treo lên Bà Nà, Cầu Vàng, làng Pháp."],
      ["Ngày 3: Hội An", "Phố cổ Hội An, chùa Cầu, thả đèn hoa đăng."],
      ["Ngày 4: Sơn Trà – Hà Nội", "Chùa Linh Ứng, mua sắm, bay về Hà Nội."]
    ]
  },
  {
    code: "SGMY01", name: "Singapore – Malaysia 5 ngày 4 đêm", category: "Tour Châu Á",
    time: "5 ngày 4 đêm", days: 5, vehicle: "Máy bay", destination: "Singapore – Malaysia", from: ["Hà Nội", "TP. Hồ Chí Minh"], domestic: false,
    images: ["blog-2.jpg", "banner-8.jpg"],
    price: [13990000, 12990000, 10990000, 3500000], seats: 20,
    departures: [[20, 11], [39, 14], [53, 20], [67, 20]],
    outbound: { type: "Máy bay", code: "VN651", departTime: "09:00", arriveTime: "13:20", from: "Hà Nội", to: "Singapore" },
    inbound: { type: "Máy bay", code: "MH752", departTime: "15:10", arriveTime: "17:00", from: "Kuala Lumpur", to: "Hà Nội" },
    meeting: ["Sân bay Nội Bài, ga quốc tế T2", "06:00"],
    note: "Hộ chiếu còn hạn ít nhất 6 tháng tính từ ngày về.",
    highlights: ["Gardens by the Bay, Marina Bay Sands", "Tháp đôi Petronas, cao nguyên Genting", "Thành phố cổ Malacca"],
    schedules: [
      ["Ngày 1: Hà Nội – Singapore", "Bay tới Singapore, tham quan Merlion, Marina Bay."],
      ["Ngày 2: Sentosa", "Đảo Sentosa, Gardens by the Bay."],
      ["Ngày 3: Singapore – Malacca", "Xe qua Malaysia, phố cổ Malacca."],
      ["Ngày 4: Kuala Lumpur – Genting", "Tháp đôi Petronas, cao nguyên Genting."],
      ["Ngày 5: Kuala Lumpur – Hà Nội", "Mua sắm, bay về Hà Nội."]
    ]
  },
  {
    code: "EU001", name: "Pháp – Thụy Sĩ – Ý 10 ngày 9 đêm", category: "Tour Châu Âu",
    time: "10 ngày 9 đêm", days: 10, vehicle: "Máy bay", destination: "Pháp – Thụy Sĩ – Ý", from: ["Hà Nội"], domestic: false,
    images: ["product-3.jpg", "product-2.jpg", "banner-5.jpg"],
    price: [69900000, 64900000, 52900000, 15000000], seats: 18,
    departures: [[30, 6], [58, 15], [86, 18]],
    outbound: { type: "Máy bay", code: "VN19", departTime: "23:45", arriveTime: "06:50", from: "Hà Nội", to: "Paris" },
    inbound: { type: "Máy bay", code: "VN36", departTime: "13:30", arriveTime: "06:10", from: "Rome", to: "Hà Nội" },
    meeting: ["Sân bay Nội Bài, ga quốc tế T2", "20:45"],
    note: "Giá chưa gồm phí visa Schengen (công ty hỗ trợ làm hồ sơ).",
    highlights: ["Tháp Eiffel, bảo tàng Louvre, sông Seine", "Núi Titlis, hồ Lucerne", "Đấu trường La Mã, Vatican, Venice"],
    schedules: [
      ["Ngày 1–3: Paris", "Tháp Eiffel, Louvre, du thuyền sông Seine."],
      ["Ngày 4–5: Thụy Sĩ", "Núi Titlis, hồ Lucerne."],
      ["Ngày 6–9: Ý", "Milan, Venice, Florence, Rome, Vatican."],
      ["Ngày 10: Rome – Hà Nội", "Bay về Hà Nội."]
    ]
  },
  {
    code: "AU001", name: "Úc: Sydney – Melbourne 7 ngày 6 đêm", category: "Tour Châu Úc",
    time: "7 ngày 6 đêm", days: 7, vehicle: "Máy bay", destination: "Sydney – Melbourne", from: ["TP. Hồ Chí Minh", "Hà Nội"], domestic: false,
    images: ["product-1.jpg", "banner-12.jpg"],
    price: [45900000, null, 36900000, 9000000], seats: 20,
    departures: [[8, 10], [25, 13], [46, 20], [74, 20]],
    outbound: { type: "Máy bay", code: "VN773", departTime: "21:00", arriveTime: "09:30", from: "TP. Hồ Chí Minh", to: "Sydney" },
    inbound: { type: "Máy bay", code: "VN780", departTime: "10:00", arriveTime: "16:30", from: "Melbourne", to: "TP. Hồ Chí Minh" },
    meeting: ["Sân bay Tân Sơn Nhất, ga quốc tế", "18:00"],
    note: "Giá đã gồm phí visa du lịch Úc.",
    highlights: ["Nhà hát Opera Sydney, cầu cảng Sydney", "Con đường Great Ocean Road", "Vườn thú Featherdale, chụp ảnh với kangaroo"],
    schedules: [
      ["Ngày 1–3: Sydney", "Nhà hát Opera, Blue Mountains, vườn thú Featherdale."],
      ["Ngày 4–6: Melbourne", "Great Ocean Road, đảo Phillip xem chim cánh cụt."],
      ["Ngày 7: Melbourne – TP.HCM", "Mua sắm, bay về."]
    ]
  }
];

module.exports = { CATEGORIES, TOURS };
