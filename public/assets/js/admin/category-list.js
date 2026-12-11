// A4 Danh mục tour (UC14): xóa một danh mục, tích nhiều danh mục để đổi trạng thái hoặc xóa.
(function () {
  const rows = document.getElementById("category-rows");
  if (!rows) {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js

  // Nút Xóa trên từng dòng (xóa mềm).
  rows.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-delete]");
    if (!button) {
      return;
    }
    // UC14 luồng 6a: danh mục đang có tour thì báo số tour trước khi xóa (tour vẫn giữ nguyên).
    const tours = Number(button.dataset.tours || 0);
    const question = `Chuyển danh mục "${button.dataset.name}" vào thùng rác? Có thể khôi phục trong Thùng rác.`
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

  // Tích tất cả / áp dụng hành động cho các dòng đã tích.
  const checkAll = document.getElementById("check-all");
  const apply = document.getElementById("bulk-apply");
  const boxes = () => [...rows.querySelectorAll("input[data-id]")];
  if (checkAll) {
    checkAll.addEventListener("change", () => boxes().forEach((box) => {
      box.checked = checkAll.checked;
    }));
  }
  if (!apply) {
    return;
  }
  apply.addEventListener("click", async () => {
    const action = document.getElementById("bulk-action").value;
    const ids = boxes().filter((box) => box.checked).map((box) => box.dataset.id);
    if (!action || ids.length === 0) {
      ui.toast("Hãy tích danh mục và chọn hành động.", "warning");
      return;
    }
    if (action === "delete" && !window.confirm(`Chuyển ${ids.length} danh mục đã chọn vào thùng rác?`)) {
      return;
    }
    apply.disabled = true;
    const data = await ui.sendJson("PATCH", "/admin/category/change-multi", { action, ids });
    if (data.code === "success") {
      ui.flash(data.message);
      window.location.reload();
      return;
    }
    apply.disabled = false;
    ui.toast(data.message, "error");
  });
})();
