// Unit test middlewares/setting.middleware.js: đưa thông tin website vào res.locals cho mọi trang.
const SettingWebsiteInfo = require("../../models/setting-website-info.model");
const settingMiddleware = require("../../middlewares/setting.middleware");

describe("setting.middleware.websiteInfo", () => {
  test("websiteInfo_MoiRequest_GanThongTinVaoResLocalsRoiDiTiep", async () => {
    // Arrange
    const current = jest.spyOn(SettingWebsiteInfo, "current").mockResolvedValue({ websiteName: "Du lịch ABC" });
    const res = { locals: {} };
    const next = jest.fn();

    // Act
    await settingMiddleware.websiteInfo({}, res, next);

    // Assert
    expect(res.locals.settingWebsiteInfo).toEqual({ websiteName: "Du lịch ABC" });
    expect(next).toHaveBeenCalledWith();
    current.mockRestore();
  });
});
