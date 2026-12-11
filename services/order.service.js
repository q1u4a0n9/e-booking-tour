// OrderService (CLS-05): nghiệp vụ đơn hàng của trang quản trị. Phần lớn làm ở GĐ7
// (xác nhận đơn, hành khách, đổi lịch, nhắc trả...). GĐ3 chỉ dựng KHUNG exportGroupList cho
// trang "Danh sách đoàn" (UC20) ngay sau khi chốt đoàn.
const departureService = require("./departure.service");

// Danh sách đoàn của một lịch (CLS-05: exportGroupList(departureId); UC20 bước 1–3).
// GĐ7 NỐI DỮ LIỆU: lấy các đơn "Chờ xác nhận", "Đã xác nhận" có dòng thuộc lịch này, nạp Passenger
// theo departureId, trả rows (STT, họ tên, loại khách, giới tính, ngày sinh, CCCD/hộ chiếu, mã đơn,
// SĐT liên hệ, điểm đón) và missing (đơn chưa đủ hành khách, ví dụ "OD2611250012 (0/3)"),
// rồi tạo file Excel khi bấm "Tải Excel". GĐ3 chưa có Order/Passenger nên trả danh sách rỗng.
module.exports.exportGroupList = async (departureId) => {
  const departure = await departureService.getDeparture(departureId);
  await departure.populate("tourId", "code name domestic");
  return { departure, rows: [], orderCount: 0, missing: [], ready: false };
};
