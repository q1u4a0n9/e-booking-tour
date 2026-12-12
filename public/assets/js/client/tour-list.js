// Danh sách tour (C2, UC01): mở/đóng bộ lọc trên điện thoại. Lọc, sắp xếp, phân trang do server làm.
(function () {
  const panel = document.querySelector("#filter-panel");
  const button = document.querySelector("#filter-mobile");
  if (!panel || !button) {
    return;
  }
  button.addEventListener("click", () => panel.classList.add("active"));
  panel.querySelector(".inner-overlay").addEventListener("click", () => panel.classList.remove("active"));
})();
