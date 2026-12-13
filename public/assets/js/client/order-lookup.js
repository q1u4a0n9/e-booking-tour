// OrderLookupPage (CLS-03, màn hình C10): lookup(code, phone). UC06 bước 1–2.
// Gửi mã đơn + SĐT bằng POST /order/lookup (JSON, SĐT không lên URL – Y20); đúng thì server nhớ đơn trong cookie và
// trả đường dẫn GET /order/lookup?code= để tải trang có đơn. JustValidate báo lỗi dưới ô như form ở footer.
(function () {
  const form = document.querySelector("#lookup-form");
  if (!form) {
    return;
  }
  const { ClientUI } = window;
  const code = form.querySelector("#lk-code");
  const phone = form.querySelector("#lk-phone");
  const button = form.querySelector("button[type=submit]");

  const lookup = async (showError) => {
    button.disabled = true;
    const data = await ClientUI.sendJson("POST", "/order/lookup", { code: code.value.trim(), phone: phone.value.replace(/\s/g, "") });
    button.disabled = false;
    if (data.code === "success") {
      window.location.href = data.redirect;
      return;
    }
    showError(data.message);
  };

  if (window.JustValidate) {
    const validation = new window.JustValidate("#lookup-form", { focusInvalidField: true });
    validation
      .addField("#lk-code", [
        { rule: "required", errorMessage: "Nhập mã đơn" },
        { validator: (value) => /^OD\d{10}$/i.test(value.trim()), errorMessage: "Mã đơn gồm OD và 10 chữ số" }
      ])
      .addField("#lk-phone", [
        { rule: "required", errorMessage: "Nhập số điện thoại đặt tour" },
        { validator: (value) => /^0\d{9}$/.test(value.replace(/\s/g, "")), errorMessage: "Số điện thoại gồm 10 chữ số" }
      ])
      // Luồng 2a: không nói rõ ô nào sai, nên lỗi "không đúng" hiện dưới ô SĐT kèm thông báo nổi.
      .onSuccess(() => lookup((message) => {
        validation.showErrors({ "#lk-phone": message });
        ClientUI.toast(message, "error");
      }));
  } else {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!code.value.trim() || !/^0\d{9}$/.test(phone.value.replace(/\s/g, ""))) {
        ClientUI.toast("Nhập mã đơn và số điện thoại 10 chữ số", "error");
        return;
      }
      lookup((message) => ClientUI.toast(message, "error"));
    });
  }

  // Có mã đơn sẵn (link trong email) thì đưa con trỏ vào ô SĐT.
  if (code.value && !document.querySelector("#lookup-result")) {
    phone.focus();
  }
})();
