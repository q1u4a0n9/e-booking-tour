// Trang chủ (C1): ô tìm kiếm (UC01) và đồng hồ "Ưu đãi giờ chót".
// Danh sách tour do server render sẵn (views/client/pages/home.pug).

// Không gửi ô để trống: địa chỉ kết quả gọn (/search?to=Sa+Pa thay vì /search?from=&to=Sa+Pa&guests=&date=).
(function () {
  const form = document.querySelector("#search-form");
  if (!form) {
    return;
  }
  const fields = [...form.querySelectorAll("input, select")];
  form.addEventListener("submit", () => {
    fields.forEach((field) => {
      field.disabled = field.value.trim() === "";
    });
  });
  // Bấm nút Quay lại của trình duyệt thì trang được lấy từ bộ nhớ, ô vừa khóa phải mở ra.
  window.addEventListener("pageshow", () => fields.forEach((field) => {
    field.disabled = false;
  }));
})();

// Đếm ngược tới thời điểm server ghi trong data-end (hết tháng theo giờ Việt Nam).
(function () {
  const clock = document.querySelector("#deal-clock");
  if (!clock) {
    return;
  }
  const end = new Date(clock.dataset.end).getTime();
  const numbers = clock.querySelectorAll(".inner-number");
  const tick = () => {
    const seconds = Math.max(0, Math.floor((end - Date.now()) / 1000));
    [
      Math.floor(seconds / 86400),
      Math.floor(seconds % 86400 / 3600),
      Math.floor(seconds % 3600 / 60),
      seconds % 60
    ].forEach((value, index) => {
      numbers[index].textContent = String(value).padStart(2, "0");
    });
  };
  tick();
  setInterval(tick, 1000);
})();
