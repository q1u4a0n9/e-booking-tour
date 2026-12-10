// Trang tạm cho các mục menu quản trị chưa làm (GĐ3–GĐ7): menu bấm vào không bị 404,
// và mỗi đường dẫn đã có route để gắn kiểm tra quyền ngay từ GĐ2.
// Khi làm chức năng thật, route thật đăng ký TRƯỚC sẽ thay trang này.
module.exports.show = (item) => (req, res) => {
  res.render("admin/pages/coming-soon", {
    pageTitle: item.label,
    activeMenu: item.key,
    stage: item.stage
  });
};
