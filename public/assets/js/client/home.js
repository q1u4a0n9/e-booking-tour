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

// Swiper như code mẫu: Section 2 (thẻ tour ưu đãi) và Section 3 (banner) tự trượt mỗi 4 giây.
// rewind thay cho loop: trượt hết thì quay về đầu, không cần nhân bản slide khi chỉ có ít tour.
(function () {
  if (!window.Swiper) {
    return; // không tải được Swiper: các slide hiện thành danh sách thường
  }
  const autoplay = { delay: 4000, disableOnInteraction: false, pauseOnMouseEnter: true };
  if (document.querySelector(".swiper-section-2")) {
    new window.Swiper(".swiper-section-2", {
      slidesPerView: 1,
      spaceBetween: 20,
      rewind: true,
      autoplay,
      breakpoints: { 992: { slidesPerView: 2 }, 1200: { slidesPerView: 3 } }
    });
  }
  if (document.querySelector(".swiper-section-3")) {
    new window.Swiper(".swiper-section-3", {
      slidesPerView: 1,
      spaceBetween: 20,
      rewind: true,
      autoplay,
      pagination: { el: ".swiper-section-3 .swiper-pagination", clickable: true },
      breakpoints: { 576: { slidesPerView: 2 }, 992: { slidesPerView: 3 } }
    });
  }
})();
