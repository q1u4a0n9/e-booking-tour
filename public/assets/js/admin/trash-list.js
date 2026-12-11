// Thùng rác danh mục, lịch khởi hành: nút có data-patch là gửi PATCH tới đường dẫn đó, có data-confirm
// thì hỏi lại trước. (Thùng rác tour có thêm bước gợi ý "Dừng hoạt động" của R08 nên dùng tour-trash.js.)
(function () {
  const rows = document.getElementById("trash-rows");
  if (!rows) {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js

  rows.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-patch]");
    if (!button || (button.dataset.confirm && !window.confirm(button.dataset.confirm))) {
      return;
    }
    button.disabled = true;
    const data = await ui.sendJson("PATCH", button.dataset.patch);
    if (data.code === "success") {
      ui.flash(data.message);
      window.location.reload();
      return;
    }
    button.disabled = false;
    ui.toast(data.message, "error");
  });
})();
