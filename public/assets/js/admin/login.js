// A1 Đăng nhập (UC11): gửi email, mật khẩu bằng fetch, server kiểm tra và đặt cookie.
// Kiểm tra ở trình duyệt chỉ để báo lỗi nhanh; server vẫn kiểm tra lại bằng Joi.
(function () {
  const form = document.getElementById("login-form");
  const errorBox = document.getElementById("login-error");
  if (!form || !errorBox) {
    return;
  }
  const button = form.querySelector("button[type=submit]");

  const showError = (message) => {
    errorBox.textContent = message;
    errorBox.hidden = false;
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    errorBox.hidden = true;

    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;
    if (!email) {
      return showError("Vui lòng nhập email!");
    }
    if (!password) {
      return showError("Vui lòng nhập mật khẩu!");
    }

    button.disabled = true;
    try {
      const response = await fetch("/admin/account/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email,
          password: password,
          rememberPassword: form.elements.rememberPassword.checked,
          next: form.elements.next.value
        })
      });
      const data = await response.json();
      if (data.code === "success") {
        window.location.href = data.redirect;
        return;
      }
      showError(data.message);
    } catch {
      showError("Không kết nối được máy chủ, vui lòng thử lại.");
    }
    button.disabled = false;
  });
})();
