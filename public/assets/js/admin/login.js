// A1 Đăng nhập (UC11): JustValidate (như code mẫu) kiểm tra từng ô, hợp lệ thì gửi bằng fetch,
// server kiểm tra và đặt cookie. Kiểm tra ở trình duyệt chỉ để báo lỗi nhanh; server vẫn kiểm lại bằng Joi.
(function () {
  const form = document.getElementById("login-form");
  if (!form) {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js
  const button = form.querySelector("button[type=submit]");

  const validation = new JustValidate("#login-form");
  validation
    .addField("#email", [
      { rule: "required", errorMessage: "Vui lòng nhập email!" },
      { rule: "email", errorMessage: "Email không đúng định dạng!" }
    ])
    .addField("#password", [
      { rule: "required", errorMessage: "Vui lòng nhập mật khẩu!" }
    ])
    .onSuccess(async () => {
      button.disabled = true;
      const data = await ui.sendJson("POST", "/admin/account/login", {
        email: form.elements.email.value.trim(),
        password: form.elements.password.value,
        rememberPassword: form.elements.rememberPassword.checked,
        next: form.elements.next.value
      });
      if (data.code === "success") {
        window.location.href = data.redirect;
        return;
      }
      button.disabled = false;
      // Sai email hoặc mật khẩu, tài khoản bị khóa...: không nói rõ ô nào sai (tránh dò email) nên hiện thông báo nổi.
      ui.toast(data.message, "error");
    });
})();
