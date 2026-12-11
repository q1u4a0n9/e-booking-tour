// Trang tạm cho chức năng phía khách chưa làm, để link trên header, nút "Đặt ngay"... không bị 404.
// Khi làm chức năng thật thì thay bằng route thật trong routes/client/index.route.js.
module.exports.show = ({ title, menu = "" }) => (req, res) => {
  res.render("client/pages/coming-soon", { pageTitle: title, activeMenu: menu });
};
