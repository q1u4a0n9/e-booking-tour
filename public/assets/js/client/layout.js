// JS chung của trang khách (chuyển phần xử lý sự kiện trong FE-preview/assets/js/client/layout.js).
// Header, footer đã được server render bằng Pug; file này chỉ gắn hành vi:
// mở/đóng menu trên điện thoại. Giỏ hàng (localStorage), đăng ký nhận tin, popup
// chính sách hủy sẽ thêm ở GĐ4.
(function () {
  const button = document.querySelector(".header .inner-menu-mobile");
  const menu = document.querySelector(".header .inner-menu");
  if (!button || !menu) {
    return;
  }

  button.addEventListener("click", () => menu.classList.add("active"));
  const overlay = menu.querySelector(".inner-overlay");
  if (overlay) {
    overlay.addEventListener("click", () => menu.classList.remove("active"));
  }
})();
