// Unit test cho helpers/category.helper.js: dựng cây, danh sách phẳng theo cây, con cháu.
const { buildCategoryTree, flattenTree, descendantIds } = require("../../helpers/category.helper");

// Cây mẫu: Trong nước (Miền Bắc (Sa Pa), Miền Trung), Nước ngoài
const cat = (id, name, parentId = null, position = 0) => ({ _id: id, name, slug: id, parentId, position });
const CATEGORIES = [
  cat("ngoai", "Tour nước ngoài", null, 2),
  cat("trung", "Miền Trung", "trong", 2),
  cat("sapa", "Sa Pa", "bac", 1),
  cat("trong", "Tour trong nước", null, 1),
  cat("bac", "Miền Bắc", "trong", 1)
];

describe("category.helper", () => {
  test("buildCategoryTree_DanhSachPhang_TraCayLongNhauTheoViTri", () => {
    // Act
    const tree = buildCategoryTree(CATEGORIES);

    // Assert
    expect(tree.map((n) => n.name)).toEqual(["Tour trong nước", "Tour nước ngoài"]);
    expect(tree[0].children.map((n) => n.name)).toEqual(["Miền Bắc", "Miền Trung"]);
    expect(tree[0].children[0].children[0]).toEqual({ id: "sapa", name: "Sa Pa", slug: "sapa", children: [] });
  });

  test("flattenTree_DanhSachPhang_ChaDungTruocConKemDoSau", () => {
    // Act
    const rows = flattenTree(CATEGORIES);

    // Assert
    expect(rows.map((r) => `${r.depth}:${r.category.name}`)).toEqual([
      "0:Tour trong nước", "1:Miền Bắc", "2:Sa Pa", "1:Miền Trung", "0:Tour nước ngoài"
    ]);
  });

  test("flattenTree_ChaKhongCoTrongDanhSach_ConDuocCoiLaGoc", () => {
    // Arrange: bộ lọc chỉ giữ "Sa Pa" (cha "Miền Bắc" bị loại)
    const rows = flattenTree([CATEGORIES[2]]);

    // Assert: không bị mất khỏi bảng
    expect(rows).toEqual([{ category: CATEGORIES[2], depth: 0 }]);
  });

  test("flattenTree_DuLieuLoiCoVong_KhongLapVoHan", () => {
    // Arrange: a là cha b, b là cha a
    const loop = [cat("a", "A", "b"), cat("b", "B", "a"), cat("c", "C")];

    // Act
    const rows = flattenTree(loop);

    // Assert
    expect(rows.map((r) => r.category.name)).toEqual(["C"]);
  });

  test("descendantIds_DanhMucGoc_GomChinhNoVaMoiConChau", () => {
    // Act
    const ids = descendantIds(CATEGORIES, "trong");

    // Assert
    expect([...ids].sort()).toEqual(["bac", "sapa", "trong", "trung"]);
  });

  test("descendantIds_DanhMucLa_ChiCoChinhNo", () => {
    // Act + Assert
    expect([...descendantIds(CATEGORIES, "sapa")]).toEqual(["sapa"]);
  });
});

describe("pathTo – đường dẫn danh mục cho breadcrumb", () => {
  const { pathTo } = require("../../helpers/category.helper");
  const categories = [
    { _id: "c1", name: "Tour trong nước", parentId: null },
    { _id: "c2", name: "Tour miền Bắc", parentId: "c1" }
  ];

  test("pathTo_DanhMucCon_TraTuGocToiNo", () => {
    // Act + Assert
    expect(pathTo(categories, "c2").map((item) => item.name)).toEqual(["Tour trong nước", "Tour miền Bắc"]);
  });

  test("pathTo_DuLieuCoVong_KhongLapVoHan", () => {
    // Arrange
    const loop = [{ _id: "a", parentId: "b" }, { _id: "b", parentId: "a" }];

    // Act + Assert
    expect(pathTo(loop, "a")).toHaveLength(2);
  });

  test("pathTo_KhongTimThay_TraRong", () => {
    // Act + Assert
    expect(pathTo(categories, "x")).toEqual([]);
  });
});
