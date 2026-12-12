// JS chung của trang khách (chuyển phần xử lý sự kiện trong FE-preview/assets/js/client/layout.js).
// Header, footer đã được server render bằng Pug; file này chỉ gắn hành vi.

// Menu trên điện thoại: nút ba gạch mở, bấm ra ngoài thì đóng; mũi tên cạnh danh mục mở danh mục con
// (trên máy tính danh mục con hiện khi rê chuột, bằng CSS).
(function () {
  const button = document.querySelector(".header .inner-menu-mobile");
  const menu = document.querySelector(".header .inner-menu");
  if (!button || !menu) {
    return;
  }

  button.addEventListener("click", () => menu.classList.add("active"));
  menu.addEventListener("click", (event) => {
    if (event.target.closest(".inner-overlay")) {
      menu.classList.remove("active");
    }
    const caret = event.target.closest(".fa-caret-down");
    if (caret) {
      caret.closest("li").classList.toggle("active");
    }
  });
})();

// Form tìm kiếm, bộ lọc (method GET, thuộc tính data-skip-empty): không gửi ô để trống, để địa chỉ kết quả
// gọn (/search?to=Sa+Pa thay vì /search?from=&to=Sa+Pa&guests=&date=).
document.querySelectorAll("form[data-skip-empty]").forEach((form) => {
  const fields = [...form.querySelectorAll("input, select")];
  form.addEventListener("submit", () => {
    fields.forEach((field) => {
      field.disabled = field.value.trim() === "";
    });
  });
  // Bấm Quay lại thì trình duyệt lấy trang từ bộ nhớ: mở lại các ô vừa khóa.
  window.addEventListener("pageshow", () => fields.forEach((field) => {
    field.disabled = false;
  }));
});
