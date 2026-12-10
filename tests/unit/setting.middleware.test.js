// Unit test middlewares/setting.middleware.js: nạp thông tin website, bộ nhớ tạm 60 giây.
jest.mock("../../models/setting-website-info.model", () => ({ findOne: jest.fn() }));

const SettingWebsiteInfo = require("../../models/setting-website-info.model");
const settingMiddleware = require("../../middlewares/setting.middleware");
const websiteDefault = require("../../config/website");

const lean = (value) => ({ lean: jest.fn().mockResolvedValue(value) });
const run = async () => {
  const res = { locals: {} };
  const next = jest.fn();
  await settingMiddleware.websiteInfo({}, res, next);
  return { res, next };
};

let readyState;
beforeEach(() => {
  jest.clearAllMocks();
  settingMiddleware.clearCache();
  readyState = jest.spyOn(settingMiddleware, "isConnected").mockReturnValue(true);
});
afterEach(() => readyState.mockRestore());

describe("setting.middleware.websiteInfo", () => {
  test("websiteInfo_CoBanGhi_GhepLenMacDinhVaoResLocals", async () => {
    // Arrange
    SettingWebsiteInfo.findOne.mockReturnValue(lean({ websiteName: "Du lịch ABC", bankName: "BIDV" }));

    // Act
    const { res, next } = await run();

    // Assert
    expect(res.locals.settingWebsiteInfo).toMatchObject({ websiteName: "Du lịch ABC", bankName: "BIDV", phone: websiteDefault.phone });
    expect(next).toHaveBeenCalled();
  });

  test("websiteInfo_HaiRequestLienTiep_ChiDocCsdlMotLan", async () => {
    // Arrange
    SettingWebsiteInfo.findOne.mockReturnValue(lean(null));

    // Act
    await run();
    await run();

    // Assert: bộ nhớ tạm (Y12)
    expect(SettingWebsiteInfo.findOne).toHaveBeenCalledTimes(1);
  });

  test("clearCache_SauKhiLuu_RequestSauDocLai", async () => {
    // Arrange
    SettingWebsiteInfo.findOne.mockReturnValueOnce(lean({ websiteName: "Cũ" })).mockReturnValueOnce(lean({ websiteName: "Mới" }));
    await run();

    // Act
    settingMiddleware.clearCache();
    const { res } = await run();

    // Assert
    expect(res.locals.settingWebsiteInfo.websiteName).toBe("Mới");
  });

  test("websiteInfo_ChuaKetNoiCsdl_KhongDocDungMacDinh", async () => {
    // Arrange
    readyState.mockReturnValue(false);

    // Act
    const { res, next } = await run();

    // Assert
    expect(SettingWebsiteInfo.findOne).not.toHaveBeenCalled();
    expect(res.locals.settingWebsiteInfo).toBeUndefined();
    expect(next).toHaveBeenCalled();
  });

  test("websiteInfo_CsdlLoi_VanChayTiep", async () => {
    // Arrange
    jest.spyOn(console, "error").mockImplementation(() => {});
    SettingWebsiteInfo.findOne.mockReturnValue({ lean: jest.fn().mockRejectedValue(new Error("mất kết nối")) });

    // Act
    const { next } = await run();

    // Assert: lỗi đọc CSDL không làm hỏng mọi trang
    expect(next).toHaveBeenCalled();
    console.error.mockRestore();
  });
});
