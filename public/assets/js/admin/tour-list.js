// A5 Danh sách tour (UC15): chuyển một tour vào thùng rác, tích nhiều tour để đổi trạng thái hoặc xóa.
(function () {
  const rows = document.getElementById("tour-rows");
  if (!rows) {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js

  rows.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-delete]");
    if (!button) {
      return;
    }
    if (!window.confirm(`Chuyển tour "${button.dataset.name}" vào thùng rác? Có thể khôi phục trong Thùng rác.`)) {
      return;
    }
    button.disabled = true;
    const data = await ui.sendJson("PATCH", `/admin/tour/delete/${button.dataset.delete}`);
    if (data.code === "success") {
      ui.flash(data.message);
      window.location.reload();
      return;
    }
    button.disabled = false;
    ui.toast(data.message, "error");
  });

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
      ui.toast("Hãy tích tour và chọn hành động.", "warning");
      return;
    }
    if (action === "delete" && !window.confirm(`Chuyển ${ids.length} tour vào thùng rác?`)) {
      return;
    }
    apply.disabled = true;
    const data = await ui.sendJson("PATCH", "/admin/tour/change-multi", { action, ids });
    if (data.code === "success") {
      ui.flash(data.message);
      window.location.reload();
      return;
    }
    apply.disabled = false;
    ui.toast(data.message, "error");
  });
})();
