// JS chung của trang quản trị (chuyển phần xử lý sự kiện trong FE-preview/assets/js/admin/layout.js).
// Header, sider đã được server render bằng Pug; file này mở/đóng menu trên điện thoại và đăng xuất.

// Đăng xuất (UC11 bước 5): POST để server xóa cookie, rồi về trang đăng nhập.
// Dùng POST chứ không dùng link GET để trang web khác không lừa trình duyệt đăng xuất được.
(function () {
  const logout = document.querySelector("[data-logout]");
  if (!logout) {
    return;
  }
  logout.addEventListener("click", async (event) => {
    event.preventDefault();
    try {
      await fetch("/admin/account/logout", { method: "POST" });
    } finally {
      window.location.href = "/admin/account/login";
    }
  });
})();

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
