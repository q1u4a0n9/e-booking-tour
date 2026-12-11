// Số khách của một dòng lịch khởi hành (trang chi tiết tour, giỏ hàng): giới hạn, tạm tính, chữ hiển thị.
// Chỉ để giao diện phản hồi ngay; khi đặt, server kiểm tra và tính lại toàn bộ (helpers/booking.helper.js).
window.Quantity = (function () {
  const MAX_GUESTS = 10; // R11: tối đa 10 khách mỗi đơn, mỗi dòng ít nhất 1 người lớn
  const KEYS = ["adult", "children", "baby"];
  const LABELS = { adult: "người lớn", children: "trẻ em", baby: "em bé" };

  // Số nhỏ nhất, lớn nhất của từng loại khi hai loại kia giữ nguyên. Người lớn + trẻ em không vượt số chỗ
  // còn (R06: em bé không chiếm chỗ), cả ba loại không vượt 10.
  const limits = (stock, { adult, children, baby }) => ({
    adult: [1, Math.max(1, Math.min(stock - children, MAX_GUESTS - children - baby))],
    children: [0, Math.max(0, Math.min(stock - adult, MAX_GUESTS - adult - baby))],
    baby: [0, Math.max(0, MAX_GUESTS - adult - children)]
  });

  // prices: { adult, children, baby } giá đang bán do server trả.
  const total = (prices, quantity) => KEYS.reduce((sum, key) => sum + prices[key] * quantity[key], 0);

  // "2 người lớn, 1 trẻ em"
  const text = (quantity) => KEYS
    .filter((key) => quantity[key] > 0)
    .map((key) => `${quantity[key]} ${LABELS[key]}`)
    .join(", ");

  const money = (value) => `${Number(value || 0).toLocaleString("vi-VN")} ₫`;

  // Ghi số khách vào các bộ chọn .qty-stepper trong root, khóa nút +/- khi chạm giới hạn.
  const render = (root, stock, quantity) => {
    const range = limits(stock, quantity);
    KEYS.forEach((key) => {
      const stepper = root.querySelector(`.qty-stepper[data-key="${key}"]`);
      stepper.querySelector("[data-value]").textContent = quantity[key];
      stepper.querySelector('[data-step="-1"]').disabled = quantity[key] <= range[key][0];
      stepper.querySelector('[data-step="1"]').disabled = quantity[key] >= range[key][1];
    });
  };

  return { MAX_GUESTS, KEYS, LABELS, limits, total, text, money, render };
})();
