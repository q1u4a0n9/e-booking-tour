// A15 Danh sách tài khoản (UC24): nút Khóa / Mở khóa gửi PATCH chỉ có trạng thái.
(function () {
  const rows = document.getElementById("account-rows");
  if (!rows) {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js

  rows.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-lock]");
    if (!button) {
      return;
    }
    const lock = button.dataset.status === "inactive";
    const question = lock
      ? `Khóa tài khoản ${button.dataset.name}? Nhân viên sẽ không đăng nhập được, phiên đang mở cũng bị đăng xuất.`
      : `Mở khóa tài khoản ${button.dataset.name}?`;
    if (!window.confirm(question)) {
      return;
    }

    button.disabled = true;
    const data = await ui.sendJson("PATCH", `/admin/setting/account-admin/edit/${button.dataset.lock}`, {
      status: button.dataset.status
    });
    if (data.code === "success") {
      ui.flash(data.message);
      window.location.reload();
      return;
    }
    button.disabled = false;
    ui.toast(data.message, "error");
  });
})();
