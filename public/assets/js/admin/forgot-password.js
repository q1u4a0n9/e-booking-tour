// A2 Quên mật khẩu bằng mã OTP (UC12): một form, 3 bước.
// Bước 1 gửi email → bước 2 gửi mã OTP → bước 3 gửi mật khẩu mới (kèm cookie phiên tạm do server đặt).
// Kiểm tra ở trình duyệt chỉ để báo lỗi nhanh; server vẫn kiểm tra lại bằng Joi.
(function () {
  const form = document.getElementById("fp-form");
  if (!form) {
    return;
  }
  const errorBox = document.getElementById("fp-error");
  const infoBox = document.getElementById("fp-info");
  const button = document.getElementById("fp-button");
  const minutes = form.dataset.otpMinutes;
  const texts = {
    1: ["Quên mật khẩu", `Nhập email tài khoản, hệ thống gửi mã OTP 6 số (hết hạn sau ${minutes} phút)`, "Gửi mã OTP"],
    2: ["Nhập mã OTP", "Mã đã gửi tới email của bạn", "Xác nhận"],
    3: ["Đặt mật khẩu mới", "Mật khẩu ít nhất 6 ký tự", "Đổi mật khẩu"]
  };
  let step = 1;
  let email = "";

  const show = (n) => {
    step = n;
    form.querySelectorAll("[data-show]").forEach((el) => {
      el.hidden = Number(el.dataset.show) !== n;
    });
    document.querySelectorAll(".inner-steps span").forEach((el) => {
      el.classList.toggle("active", Number(el.dataset.step) <= n);
    });
    document.getElementById("fp-title").textContent = texts[n][0];
    document.getElementById("fp-desc").textContent = texts[n][1];
    button.textContent = texts[n][2];
    errorBox.hidden = true;
  };
  const fail = (message) => {
    errorBox.textContent = message;
    errorBox.hidden = false;
  };
  const info = (message) => {
    infoBox.textContent = message;
    infoBox.hidden = !message;
  };

  // Gửi JSON, trả { status, data }. Lỗi mạng thì data rỗng kèm câu báo chung.
  const post = async (url, body) => {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      return { status: response.status, data: await response.json() };
    } catch {
      return { status: 0, data: { code: "error", message: "Không kết nối được máy chủ, vui lòng thử lại." } };
    }
  };

  const sendOtp = async () => {
    const result = await post("/admin/account/forgot-password", { email });
    if (result.data.code !== "success") {
      fail(result.data.message);
      return false;
    }
    info(result.data.message);
    return true;
  };

  const steps = {
    1: async () => {
      email = form.elements.email.value.trim().toLowerCase();
      if (!email) {
        return fail("Vui lòng nhập email!");
      }
      if (await sendOtp()) {
        show(2);
        form.elements.otp.focus();
      }
    },
    2: async () => {
      const otp = form.elements.otp.value.trim();
      if (!/^\d{6}$/.test(otp)) {
        return fail("Mã OTP gồm 6 chữ số!");
      }
      const result = await post("/admin/account/otp-password", { email, otp });
      if (result.data.code !== "success") {
        return fail(result.data.message);
      }
      info("");
      show(3);
      form.elements.password.focus();
    },
    3: async () => {
      const password = form.elements.password.value;
      const confirmPassword = form.elements.confirmPassword.value;
      if (password.length < 6) {
        return fail("Mật khẩu ít nhất 6 ký tự!");
      }
      if (password !== confirmPassword) {
        return fail("Hai mật khẩu chưa khớp!");
      }
      const result = await post("/admin/account/reset-password", { password, confirmPassword });
      if (result.data.code === "success") {
        window.location.href = result.data.redirect;
        return;
      }
      // 401: phiên tạm hết hạn (quá 10 phút) → quay lại bước 1 để gửi mã mới.
      if (result.status === 401) {
        show(1);
      }
      fail(result.data.message);
    }
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    errorBox.hidden = true;
    button.disabled = true;
    await steps[step]();
    button.disabled = false;
  });

  document.getElementById("fp-resend").addEventListener("click", async (event) => {
    event.preventDefault();
    errorBox.hidden = true;
    await sendOtp();
  });
})();
