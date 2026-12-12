// Danh mục và tour MẪU cho yarn seed:tours (scripts/seed-tours.js), lấy từ CSDL "btl-dapt" của code mẫu mà Quân
// đã soạn (bản live https://travelxhunter.vercel.app). Quân xuất bằng MongoDB Compass ngày 12/12/2026; Claude chuyển
// sang dạng của dự án này trong scripts/data/sample-tours.json:
//   - giữ tên, ảnh (link Cloudinary), thông tin tour, lịch trình (đã làm sạch bằng cleanHtml), thời gian, phương tiện;
//   - giá: priceX của code mẫu là giá gốc, priceNewX là giá bán; giá gốc bỏ trống (0) thì giá bán thành giá gốc;
//   - code mẫu không có mã tour, điểm đến: mã đặt theo thứ tự (TM001...), điểm đến điền theo tên tour;
//   - trong nước / nước ngoài suy ra từ danh mục gốc; số chỗ = chỗ người lớn + trẻ em (null: dùng mặc định);
//   - lịch khởi hành KHÔNG lấy từ code mẫu (mỗi tour chỉ có một ngày đi): seed-tours.js tạo vài lịch tính từ hôm nay.
// Bỏ các danh mục, tour đã xóa mềm trong CSDL mẫu.
const data = require("./data/sample-tours.json");

// [{ name, parent ("" là gốc), avatar, description, status }], cha đứng trước con.
const CATEGORIES = data.categories;

// [{ code, name, category, domestic, time, days, vehicle, destination, from: [tên thành phố], avatar, images,
//    price: { adult, children, baby, newAdult, newChildren, newBaby }, seats, information, schedules: [{ title, description }] }]
const TOURS = data.tours;

module.exports = { CATEGORIES, TOURS };
