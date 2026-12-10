// Unit test cho helpers/date.helper.js: ngày theo giờ Việt Nam (UTC+7).
const { parseDateVN, toInputDate, endOfDayVN, todayVN, addDays, daysBetween } = require("../../helpers/date.helper");

describe("date.helper", () => {
  test("parseDateVN_ChuoiNgay_LaDauNgayGioVietNam", () => {
    // Act
    const date = parseDateVN("2026-12-20");

    // Assert: 00:00 ngày 20 giờ Việt Nam = 17:00 ngày 19 giờ UTC
    expect(date.toISOString()).toBe("2026-12-19T17:00:00.000Z");
  });

  test.each([["2026-02-31"], ["20/12/2026"], [""], [undefined], [{ $gt: "" }], ["2026-13-01"]])(
    "parseDateVN_ChuoiSai %p_TraNull", (text) => {
      // Act + Assert
      expect(parseDateVN(text)).toBeNull();
    }
  );

  test("toInputDate_LucGanNuaDemUtc_TraNgayTheoGioVietNam", () => {
    // Act + Assert: 18:00 UTC ngày 19 là 01:00 ngày 20 ở Việt Nam
    expect(toInputDate(new Date("2026-12-19T18:00:00Z"))).toBe("2026-12-20");
  });

  test("endOfDayVN_MotLucTrongNgay_Tra235959GioVietNam", () => {
    // Act + Assert
    expect(endOfDayVN(new Date("2026-12-20T03:00:00Z")).toISOString()).toBe("2026-12-20T16:59:59.999Z");
  });

  test("todayVN_SangSomGioVietNam_VanLaHomNay", () => {
    // Act + Assert: 23:30 UTC ngày 9 = 06:30 ngày 10 giờ Việt Nam
    expect(toInputDate(todayVN(new Date("2026-12-09T23:30:00Z")))).toBe("2026-12-10");
  });

  test("addDays_daysBetween_TinhDungSoNgay", () => {
    // Arrange
    const a = parseDateVN("2026-12-20");

    // Act + Assert
    expect(toInputDate(addDays(a, -3))).toBe("2026-12-17");
    expect(daysBetween(a, parseDateVN("2027-01-03"))).toBe(14);
  });
});
