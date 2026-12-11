// A4 Danh mục tour (UC14): nút Xóa (xóa mềm) hỏi lại rồi gửi PATCH.
(function () {
  const rows = document.getElementById("category-rows");
  if (!rows) {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js

  rows.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-delete]");
    if (!button) {
      return;
    }
    // UC14 luồng 6a: danh mục đang có tour thì báo số tour trước khi xóa (tour vẫn giữ nguyên).
    const tours = Number(button.dataset.tours || 0);
    const question = `Xóa danh mục "${button.dataset.name}"? Danh mục được xóa mềm, vẫn lưu người xóa.`
      + (tours ? `\nDanh mục đang có ${tours} tour, các tour vẫn giữ nguyên.` : "");
    if (!window.confirm(question)) {
      return;
    }

    button.disabled = true;
    const data = await ui.sendJson("PATCH", `/admin/category/delete/${button.dataset.delete}`);
    if (data.code === "success") {
      ui.flash(data.message);
      window.location.reload();
      return;
    }
    button.disabled = false;
    ui.toast(data.message, "error");
  });
})();
