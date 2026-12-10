// A2 Quên mật khẩu bằng mã OTP (UC12): 3 form trên một trang (như code mẫu), JS ẩn/hiện theo bước.
// Bước 1 gửi email → bước 2 gửi mã OTP → bước 3 gửi mật khẩu mới (kèm cookie phiên tạm do server đặt).
// JustValidate kiểm từng ô ở trình duyệt chỉ để báo lỗi nhanh; server vẫn kiểm tra lại bằng Joi.
(function () {
  const page = document.getElementById("forgot-password");
  if (!page) {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js
  const forms = page.querySelectorAll("form[data-step]");
  const minutes = page.dataset.otpMinutes;
  const texts = {
    1: ["Quên mật khẩu", `Nhập email tài khoản, hệ thống gửi mã OTP 6 số (hết hạn sau ${minutes} phút)`],
    2: ["Nhập mã OTP", "Mã đã gửi tới email của bạn"],
    3: ["Đặt mật khẩu mới", "Mật khẩu ít nhất 6 ký tự"]
  };
  let email = "";

  // Hiện form của bước n; message (nếu có) thay dòng mô tả dưới tiêu đề.
  const show = (n, message) => {
    forms.forEach((form) => {
      form.hidden = Number(form.dataset.step) !== n;
    });
    page.querySelectorAll(".inner-steps span").forEach((el) => {
      el.classList.toggle("active", Number(el.dataset.step) <= n);
    });
    document.getElementById("fp-title").textContent = texts[n][0];
    document.getElementById("fp-desc").textContent = message || texts[n][1];
  };

  // Gửi JSON, trả { status, data }; khóa nút của form trong lúc chờ. Lỗi mạng thì trả câu báo chung.
  const post = async (form, url, body) => {
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      return { status: response.status, data: await response.json() };
    } catch {
      return { status: 0, data: { code: "error", message: "Không kết nối được máy chủ, vui lòng thử lại." } };
    } finally {
      button.disabled = false;
    }
  };

  // Bước 1: gửi email. Lỗi của server (không có tài khoản, chờ 60 giây...) báo ngay dưới ô email.
  const emailForm = document.getElementById("forgot-password-form");
  const emailValidation = new JustValidate("#forgot-password-form");
  emailValidation
    .addField("#fp-email", [
      { rule: "required", errorMessage: "Vui lòng nhập email!" },
      { rule: "email", errorMessage: "Email không đúng định dạng!" }
    ])
    .onSuccess(async () => {
      email = emailForm.elements.email.value.trim().toLowerCase();
      const result = await post(emailForm, "/admin/account/forgot-password", { email });
      if (result.data.code !== "success") {
        emailValidation.showErrors({ "#fp-email": result.data.message });
        return;
      }
      show(2, result.data.message);
      document.getElementById("fp-otp").focus();
    });

  // Bước 2: gửi mã OTP. Sai mã, hết hạn, sai 5 lần: báo dưới ô OTP.
  const otpForm = document.getElementById("otp-password-form");
  const otpValidation = new JustValidate("#otp-password-form");
  otpValidation
    .addField("#fp-otp", [
      { rule: "required", errorMessage: "Vui lòng nhập mã OTP!" },
      { rule: "customRegexp", value: /^\d{6}$/, errorMessage: "Mã OTP gồm 6 chữ số!" }
    ])
    .onSuccess(async () => {
      const result = await post(otpForm, "/admin/account/otp-password", { email, otp: otpForm.elements.otp.value.trim() });
      if (result.data.code !== "success") {
        otpValidation.showErrors({ "#fp-otp": result.data.message });
        return;
      }
      show(3);
      document.getElementById("fp-pass").focus();
    });

  // Gửi lại mã: không thuộc ô nào nên báo bằng thông báo nổi.
  document.getElementById("fp-resend").addEventListener("click", async (event) => {
    event.preventDefault();
    const result = await post(otpForm, "/admin/account/forgot-password", { email });
    if (result.data.code !== "success") {
      ui.toast(result.data.message, "error");
      return;
    }
    show(2, result.data.message);
    ui.toast(result.data.message);
  });

  // Bước 3: đặt mật khẩu mới.
  const resetForm = document.getElementById("reset-password-form");
  new JustValidate("#reset-password-form")
    .addField("#fp-pass", [
      { rule: "required", errorMessage: "Vui lòng nhập mật khẩu mới!" },
      { rule: "minLength", value: 6, errorMessage: "Mật khẩu ít nhất 6 ký tự!" }
    ])
    .addField("#fp-pass2", [
      { rule: "required", errorMessage: "Vui lòng nhập lại mật khẩu!" },
      {
        validator: (value, fields) => value === fields["#fp-pass"].elem.value,
        errorMessage: "Hai mật khẩu chưa khớp!"
      }
    ])
    .onSuccess(async () => {
      const result = await post(resetForm, "/admin/account/reset-password", {
        password: resetForm.elements.password.value,
        confirmPassword: resetForm.elements.confirmPassword.value
      });
      if (result.data.code === "success") {
        window.location.href = result.data.redirect;
        return;
      }
      // 401: phiên tạm hết hạn (quá 10 phút) → quay lại bước 1 để gửi mã mới.
      if (result.status === 401) {
        show(1);
      }
      ui.toast(result.data.message, "error");
    });
})();
