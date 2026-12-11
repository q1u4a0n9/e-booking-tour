// OrderAdminController (CLS-05): đơn hàng ở trang quản trị. Phần lớn làm ở GĐ7; GĐ3 có
// exportGroupList: trang "Danh sách đoàn" của một lịch (UC20), hiện khung bảng và "Chưa có hành khách".
const orderService = require("../../services/order.service");

// GET /admin/departure/:id/group-list (departure-view: Điều hành, Bán hàng).
module.exports.exportGroupList = async (req, res) => {
  const data = await orderService.exportGroupList(req.params.id);
  res.render("admin/pages/group-list", {
    pageTitle: `Danh sách đoàn ${data.departure.code}`,
    activeMenu: "departure",
    ...data
  });
};
