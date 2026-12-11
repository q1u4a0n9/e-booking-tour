// Giỏ hàng lưu ở trình duyệt của khách (localStorage, UC03 bước 3) và số lịch trong giỏ trên header (mini cart).
// Mỗi dòng: { departureId, locationFrom, adult, children, baby, checked }. Không lưu giá: giá lấy lại từ
// server mỗi lần mở giỏ (POST /cart/detail).
window.CartStore = (function () {
  const KEY = "ebt_cart";

  const count = (value) => (Number.isInteger(value) && value >= 0 && value <= 10 ? value : 0);

  // Dữ liệu trong localStorage có thể cũ hoặc bị sửa tay: bỏ dòng hỏng, đưa số khách về số hợp lệ, để một
  // dòng lỗi không làm server từ chối cả giỏ.
  const clean = (lines) => {
    const seen = new Set();
    return (Array.isArray(lines) ? lines : [])
      .filter((line) => line && /^[a-f\d]{24}$/i.test(line.departureId) && !seen.has(line.departureId) && seen.add(line.departureId))
      .map((line) => ({
        departureId: line.departureId,
        locationFrom: /^[a-f\d]{24}$/i.test(line.locationFrom) ? line.locationFrom : "",
        adult: Math.max(1, count(line.adult)),
        children: count(line.children),
        baby: count(line.baby),
        checked: line.checked !== false
      }));
  };

  const get = () => {
    try {
      return clean(JSON.parse(localStorage.getItem(KEY)));
    } catch {
      return []; // chưa có giỏ, dữ liệu hỏng, hoặc trình duyệt chặn localStorage
    }
  };

  const showCount = () => {
    const total = get().length;
    document.querySelectorAll("[data-mini-cart]").forEach((badge) => {
      badge.textContent = total;
    });
  };

  const set = (lines) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(clean(lines)));
    } catch {
      // trình duyệt chặn localStorage (chế độ riêng tư): giỏ chỉ dùng được trong trang hiện tại
    }
    showCount();
  };

  // Thêm một lịch; đã có trong giỏ thì cập nhật số khách, điểm đón. Trả true nếu là cập nhật.
  const add = (line) => {
    const lines = get();
    const index = lines.findIndex((item) => item.departureId === line.departureId);
    if (index >= 0) {
      lines[index] = { ...line, checked: true };
    } else {
      lines.push({ ...line, checked: true });
    }
    set(lines);
    return index >= 0;
  };

  showCount();
  // Thêm, xóa ở tab khác thì số trên header của tab này cũng đổi; pageshow: bấm Quay lại.
  window.addEventListener("storage", showCount);
  window.addEventListener("pageshow", showCount);

  return { get, set, add };
})();
