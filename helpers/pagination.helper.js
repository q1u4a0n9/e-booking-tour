// Phân trang (chép ý phần phân trang của code mẫu, gom về một hàm thuần có test).
// page lấy từ req.query nên có thể là chuỗi bất kỳ: ép về số nguyên trong khoảng 1..totalPage.
// Kết quả dùng cho mixin pager (views/admin/mixins/list.pug) và cho skip/limit của Mongo.
module.exports.paginate = (total, pageInput, limit = 10) => {
  const totalPage = Math.max(1, Math.ceil(total / limit));
  const asked = Number.parseInt(String(pageInput || "1"), 10);
  const page = Number.isInteger(asked) ? Math.min(Math.max(asked, 1), totalPage) : 1;
  const skip = (page - 1) * limit;
  return {
    page,
    totalPage,
    total,
    limit,
    skip,
    from: total === 0 ? 0 : skip + 1,
    to: Math.min(skip + limit, total)
  };
};

// Chuỗi query giữ nguyên bộ lọc khi bấm sang trang khác (bỏ ô trống và chính "page").
module.exports.queryString = (filter) => {
  const params = new URLSearchParams();
  Object.entries(filter).forEach(([key, value]) => {
    if (key !== "page" && value !== undefined && value !== null && String(value) !== "") {
      params.append(key, String(value));
    }
  });
  return params.toString();
};
