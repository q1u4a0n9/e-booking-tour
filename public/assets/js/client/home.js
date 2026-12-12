// Trang chủ (C1): đồng hồ "Ưu đãi giờ chót".
// Danh sách tour do server render sẵn (views/client/pages/home.pug).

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
