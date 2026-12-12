// Xử lý cây danh mục trong bộ nhớ (hàm thuần, có test). Số danh mục ít (vài chục) nên
// lấy hết một lần rồi dựng cây, không hỏi CSDL theo từng cấp.
// buildCategoryTree chép ý từ helpers/category.helper.js của code mẫu, đổi parent → parentId.

const idOf = (value) => (value ? String(value._id || value) : "");

// Sắp xếp anh em theo vị trí, cùng vị trí thì theo tên.
const byPosition = (a, b) => (a.position || 0) - (b.position || 0) || String(a.name).localeCompare(String(b.name), "vi");

// Cây lồng nhau [{ id, name, slug, children: [...] }] cho menu trang khách (GĐ4).
const buildCategoryTree = (categories, parentId = "") => {
  return categories
    .filter((item) => idOf(item.parentId) === parentId)
    .sort(byPosition)
    .map((item) => ({
      id: idOf(item._id),
      name: item.name,
      slug: item.slug,
      children: buildCategoryTree(categories, idOf(item._id))
    }));
};

// Danh sách phẳng theo thứ tự cây (cha rồi tới các con), kèm độ sâu để thụt lề:
// [{ category, depth }]. Danh mục có cha không nằm trong danh sách (cha đã xóa, hoặc bị bộ lọc
// loại ra) được coi như gốc, nên không bao giờ bị mất khỏi bảng.
const flattenTree = (categories) => {
  const ids = new Set(categories.map((item) => idOf(item._id)));
  const rows = [];
  const visited = new Set(); // phòng dữ liệu lỗi có vòng: không lặp vô hạn
  const visit = (parentId, depth) => {
    categories
      .filter((item) => (parentId === "" ? !ids.has(idOf(item.parentId)) : idOf(item.parentId) === parentId))
      .filter((item) => !visited.has(idOf(item._id)))
      .sort(byPosition)
      .forEach((item) => {
        visited.add(idOf(item._id));
        rows.push({ category: item, depth: depth });
        visit(idOf(item._id), depth + 1);
      });
  };
  visit("", 0);
  return rows;
};

// id của danh mục và mọi con cháu của nó (UC14 luồng 3a: không chọn được làm danh mục cha;
// GĐ4: lọc tour theo danh mục gồm cả danh mục con).
const descendantIds = (categories, rootId) => {
  const result = new Set([idOf(rootId)]);
  let added = true;
  while (added) {
    added = false;
    categories.forEach((item) => {
      if (!result.has(idOf(item._id)) && result.has(idOf(item.parentId))) {
        result.add(idOf(item._id));
        added = true;
      }
    });
  }
  return result;
};

// Đường đi từ danh mục gốc tới danh mục id (gồm cả nó), cho breadcrumb: [Tour trong nước, Tour miền Bắc].
const pathTo = (categories, id) => {
  const byId = new Map(categories.map((item) => [idOf(item._id), item]));
  const path = [];
  let current = byId.get(idOf(id));
  while (current && !path.includes(current)) { // path.includes: dữ liệu lỗi có vòng thì dừng
    path.unshift(current);
    current = byId.get(idOf(current.parentId));
  }
  return path;
};

module.exports = { buildCategoryTree, flattenTree, descendantIds, pathTo };
