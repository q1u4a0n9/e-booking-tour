// A15 Thêm / sửa tài khoản nhân viên (UC24): kiểm nhanh ở trình duyệt rồi gửi bằng fetch.
// Server kiểm lại bằng Joi và AccountService (email trùng, nhóm quyền tồn tại, không tự đổi nhóm).
(function () {
  const form = document.getElementById("account-form");
  if (!form) {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js
  const button = form.querySelector("button[type=submit]");
  const isCreate = form.dataset.method === "POST";
  const isSelf = form.dataset.self === "1";
  const field = (name) => form.elements[name];
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // Trả về lỗi của từng ô (rỗng là hợp lệ), cùng quy tắc với validates/account.validate.js.
  const check = () => {
    const errors = {
      fullName: field("fullName").value.trim().length >= 2 ? "" : "Vui lòng nhập họ tên (ít nhất 2 ký tự)!",
      email: EMAIL.test(field("email").value.trim()) ? "" : "Email không đúng định dạng!",
      phone: /^(0\d{9})?$/.test(field("phone").value.trim()) ? "" : "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0!",
      role: isSelf || field("role").value ? "" : "Vui lòng chọn nhóm quyền!"
    };
    if (isCreate) {
      errors.password = field("password").value.length >= 6 ? "" : "Mật khẩu phải có ít nhất 6 ký tự!";
    }
    Object.entries(errors).forEach(([name, message]) => ui.fieldError(field(name), message));
    return Object.values(errors).every((message) => !message);
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!check()) {
      return;
    }

    const body = {
      fullName: field("fullName").value.trim(),
      email: field("email").value.trim(),
      phone: field("phone").value.trim()
    };
    // Sửa chính mình: không gửi nhóm quyền, trạng thái (ô bị khóa, server cũng chặn).
    if (!isSelf) {
      body.role = field("role").value;
      body.status = field("status").value;
    }
    if (isCreate) {
      body.password = field("password").value;
    }

    button.disabled = true;
    const data = await ui.sendJson(form.dataset.method, form.dataset.action, body);
    button.disabled = false;

    if (data.code === "success") {
      ui.flash(data.message);
      window.location.href = data.redirect;
      return;
    }
    // Lỗi email trùng báo ngay dưới ô email, lỗi khác hiện thông báo.
    if (/Email/i.test(data.message)) {
      ui.fieldError(field("email"), data.message);
    } else {
      ui.toast(data.message, "error");
    }
  });
})();
