// JS chung của trang Đặt tour thành công và Tra cứu đơn: đồng hồ đếm ngược hạn giữ chỗ (R13).
// Phần tử <span data-countdown="2026-12-13T03:00:00.000Z">; hết giờ thì ghi "đã hết hạn" (đơn được Bộ hẹn giờ
// chuyển "Hết hạn", tải lại trang để thấy). Chỉ là hiển thị: hạn thật do server giữ.
(function () {
  const pad = (number) => String(number).padStart(2, "0");
  document.querySelectorAll("[data-countdown]").forEach((node) => {
    const deadline = new Date(node.dataset.countdown).getTime();
    if (Number.isNaN(deadline)) {
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
      const hours = Math.floor(left / 3600);
      const minutes = Math.floor((left % 3600) / 60);
      node.textContent = hours > 0 ? `${hours}:${pad(minutes)}:${pad(left % 60)}` : `${pad(minutes)}:${pad(left % 60)}`;
      if (left === 0) {
        clearInterval(timer);
        node.textContent = "00:00 – đã hết hạn giữ chỗ";
      }
    };
    const timer = setInterval(tick, 1000);
    tick();
  });
})();

// Khối "Thanh toán" (PaymentPage.pay()): form gửi sang /order/payment-vnpay hoặc /order/payment-zalopay theo cổng khách
// chọn. Chỉ đổi đường dẫn; số tiền do server tính.
(function () {
  document.querySelectorAll("form[data-pay-form]").forEach((form) => {
    const update = () => {
      const checked = form.querySelector("input[name=gateway]:checked");
      if (checked) {
        form.action = `/order/payment-${checked.value}`;
      }
    };
    form.addEventListener("change", update);
    update();
  });
})();
