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

// Hàm dùng chung cho JS từng trang quản trị (chuyển từ U.toast, L.flash của FE-preview).
// Lỗi từng ô do JustValidate báo (addField khi kiểm ở trình duyệt, showErrors khi server trả lỗi của một ô).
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

  // Gửi request, trả về { code, message, ... }. Hết phiên đăng nhập (401) thì về trang đăng nhập.
  const send = async (method, url, options) => {
    try {
      const response = await fetch(url, { method: method, ...options });
      const data = await response.json();
      if (response.status === 401 && data.redirect) {
        window.location.href = data.redirect;
      }
      return data;
    } catch {
      return { code: "error", message: "Không kết nối được máy chủ, vui lòng thử lại." };
    }
  };

  // Gửi JSON (form không có ảnh).
  const sendJson = (method, url, body) => send(method, url, {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {})
  });

  // Gửi form có ảnh: FormData gồm các file và ô "payload" là JSON của các trường còn lại
  // (server đọc lại bằng parsePayload trong middlewares/upload.middleware.js).
  // Không tự đặt Content-Type: trình duyệt tự ghi multipart/form-data kèm boundary.
  const sendForm = (method, url, body, appendFiles) => {
    const formData = new FormData();
    formData.append("payload", JSON.stringify(body || {}));
    if (appendFiles) {
      appendFiles(formData);
    }
    return send(method, url, { body: formData });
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

  return { toast, flash, sendJson, sendForm };
})();

// Bộ lọc trên thanh công cụ: chọn xong là lọc luôn (gửi form GET), không cần bấm nút.
document.querySelectorAll("form.toolbar [data-auto-submit]").forEach((select) => {
  select.addEventListener("change", () => select.form.submit());
});
