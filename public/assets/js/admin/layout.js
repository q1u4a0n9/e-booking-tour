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

// Hàm dùng chung cho JS từng trang quản trị (chuyển từ U.toast, U.fieldError, L.flash của FE-preview).
window.AdminUI = (function () {
  const FLASH_KEY = "ebt_flash";

  // Thông báo nhỏ góc màn hình, tự ẩn sau 3,5 giây. Dùng textContent nên không chèn được HTML.
  const toast = (message, type = "success") => {
    let box = document.querySelector(".toast-box");
    if (!box) {
      box = document.createElement("div");
      box.className = "toast-box";
      box.setAttribute("role", "status");
      document.body.appendChild(box);
    }
    const icons = { success: "fa-circle-check", error: "fa-circle-exclamation", warning: "fa-triangle-exclamation" };
    const item = document.createElement("div");
    item.className = `toast toast-${type}`;
    const icon = document.createElement("i");
    icon.className = `fa-solid ${icons[type] || icons.success}`;
    const text = document.createElement("span");
    text.textContent = message;
    item.append(icon, text);
    box.appendChild(item);
    setTimeout(() => {
      item.classList.add("is-hide");
      setTimeout(() => item.remove(), 300);
    }, 3500);
  };

  // Lưu thông báo để hiện ở trang kế tiếp (sau khi lưu xong thì chuyển trang).
  const flash = (message) => {
    try {
      sessionStorage.setItem(FLASH_KEY, message);
    } catch {
      // trình duyệt chặn sessionStorage: bỏ qua thông báo
    }
  };

  // Báo lỗi ngay dưới ô nhập; message rỗng thì xóa lỗi.
  const fieldError = (input, message) => {
    const group = input.closest(".form-group") || input.parentNode;
    let error = group.querySelector(".form-error");
    input.classList.toggle("is-invalid", Boolean(message));
    if (!message) {
      if (error) {
        error.remove();
      }
      return;
    }
    if (!error) {
      error = document.createElement("div");
      error.className = "form-error";
      group.appendChild(error);
    }
    error.textContent = message;
  };

  // Gửi JSON tới server, trả về { code, message, ... }. Hết phiên đăng nhập (401) thì về trang đăng nhập.
  const sendJson = async (method, url, body) => {
    try {
      const response = await fetch(url, {
        method: method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {})
      });
      const data = await response.json();
      if (response.status === 401 && data.redirect) {
        window.location.href = data.redirect;
      }
      return data;
    } catch {
      return { code: "error", message: "Không kết nối được máy chủ, vui lòng thử lại." };
    }
  };

  // Hiện thông báo của trang trước (nếu có).
  try {
    const message = sessionStorage.getItem(FLASH_KEY);
    if (message) {
      sessionStorage.removeItem(FLASH_KEY);
      setTimeout(() => toast(message), 50);
    }
  } catch {
    // bỏ qua
  }

  return { toast, flash, fieldError, sendJson };
})();

// Bộ lọc trên thanh công cụ: chọn xong là lọc luôn (gửi form GET), không cần bấm nút.
document.querySelectorAll("form.toolbar [data-auto-submit]").forEach((select) => {
  select.addEventListener("change", () => select.form.submit());
});
