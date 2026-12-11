// A7 Thùng rác tour (UC15 bước 7): khôi phục, xóa vĩnh viễn. Tour đã có đơn thì server từ chối
// xóa vĩnh viễn (R08, mã 409) và trang gợi ý khôi phục rồi chuyển sang Dừng hoạt động.
(function () {
  const rows = document.getElementById("trash-rows");
  if (!rows) {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js

  const done = (data) => {
    ui.flash(data.message);
    window.location.reload();
  };
  const restore = (id, body) => ui.sendJson("PATCH", `/admin/tour/undo/${id}`, body);

  rows.addEventListener("click", async (event) => {
    const undo = event.target.closest("[data-undo]");
    const destroy = event.target.closest("[data-destroy]");
    if (undo) {
      undo.disabled = true;
      const data = await restore(undo.dataset.undo, {});
      if (data.code === "success") {
        done(data);
        return;
      }
      undo.disabled = false;
      ui.toast(data.message, "error");
    }
    if (destroy) {
      const name = destroy.dataset.name;
      if (!window.confirm(`Xóa hẳn tour "${name}" và các lịch khởi hành của tour? Không khôi phục được.`)) {
        return;
      }
      destroy.disabled = true;
      const data = await ui.sendJson("PATCH", `/admin/tour/delete-destroy/${destroy.dataset.destroy}`);
      if (data.code === "success") {
        done(data);
        return;
      }
      destroy.disabled = false;
      // R08: tour đã có đơn → hỏi có muốn khôi phục và dừng hoạt động không.
      if (/R08/.test(data.message) && window.confirm(`${data.message}\n\nKhôi phục tour "${name}" và chuyển sang Dừng hoạt động ngay?`)) {
        const restored = await restore(destroy.dataset.destroy, { status: "inactive" });
        if (restored.code === "success") {
          done(restored);
          return;
        }
        ui.toast(restored.message, "error");
        return;
      }
      ui.toast(data.message, "error");
    }
  });
})();
