// JS chung của trang quản trị (chuyển phần xử lý sự kiện trong FE-preview/assets/js/admin/layout.js).
// Header, sider đã được server render bằng Pug; file này chỉ mở/đóng menu trên điện thoại.
// Nút Đăng xuất (POST /admin/account/logout) gắn ở GĐ2.
(function () {
  const button = document.querySelector(".header .inner-button-menu");
  const sider = document.querySelector(".sider");
  const overlay = document.querySelector(".sider-overlay");
  if (!button || !sider || !overlay) {
    return;
  }

  button.addEventListener("click", () => {
    sider.classList.add("active");
    overlay.classList.add("active");
  });
  overlay.addEventListener("click", () => {
    sider.classList.remove("active");
    overlay.classList.remove("active");
  });
})();
