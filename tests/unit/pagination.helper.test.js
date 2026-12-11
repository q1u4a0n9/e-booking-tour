// Unit test cho helpers/pagination.helper.js.
const { paginate, queryString } = require("../../helpers/pagination.helper");

describe("paginate", () => {
  test("paginate_Trang2Moi10_TraSkipVaKhoangHienThi", () => {
    // Act + Assert
    expect(paginate(25, "2", 10)).toEqual({ page: 2, totalPage: 3, total: 25, limit: 10, skip: 10, from: 11, to: 20 });
  });

  test("paginate_TrangCuoi_DenDungTongSo", () => {
    // Act + Assert
    expect(paginate(25, 3, 10)).toMatchObject({ from: 21, to: 25 });
  });

  test.each([["999", 3], ["0", 1], ["-5", 1], ["abc", 1], [undefined, 1], [{ $gt: 1 }, 1]])(
    "paginate_TrangSai %p_EpVeTrongKhoang %i", (input, expected) => {
      // Act + Assert: tham số lấy từ req.query, gõ gì cũng không lỗi
      expect(paginate(25, input, 10).page).toBe(expected);
    }
  );

  test("paginate_KhongCoBanGhi_MotTrangHienThi0", () => {
    // Act + Assert
    expect(paginate(0, "1", 10)).toEqual({ page: 1, totalPage: 1, total: 0, limit: 10, skip: 0, from: 0, to: 0 });
  });
});

describe("queryString", () => {
  test("queryString_BoOTrongVaPage_GiuBoLocKhac", () => {
    // Act + Assert
    expect(queryString({ keyword: "sa pa", status: "", page: "2", createdBy: "abc" })).toBe("keyword=sa+pa&createdBy=abc");
  });
});
