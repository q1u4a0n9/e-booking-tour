// Unit test SettingWebsiteInfo (CLS-02): load(), current() có bộ nhớ tạm 60 giây dùng chung cho trang và email.
const SettingWebsiteInfo = require("../../models/setting-website-info.model");
const database = require("../../config/database");
const websiteDefault = require("../../config/website");

const lean = (value) => ({ lean: jest.fn().mockResolvedValue(value) });
let findOne;
let isConnected;

beforeEach(() => {
  SettingWebsiteInfo.clearCache();
  findOne = jest.spyOn(SettingWebsiteInfo, "findOne");
  isConnected = jest.spyOn(database, "isConnected").mockReturnValue(true);
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe("SettingWebsiteInfo.current", () => {
  test("current_CoBanGhi_GhepLenGiaTriMacDinh", async () => {
    // Arrange
    findOne.mockReturnValue(lean({ websiteName: "Du lịch ABC", bankName: "BIDV" }));

    // Act
    const info = await SettingWebsiteInfo.current();

    // Assert
    expect(info).toMatchObject({ websiteName: "Du lịch ABC", bankName: "BIDV", phone: websiteDefault.phone });
  });

  test("current_GoiHaiLanLienTiep_ChiDocCsdlMotLan", async () => {
    // Arrange
    findOne.mockReturnValue(lean(null));

    // Act
    await SettingWebsiteInfo.current();
    await SettingWebsiteInfo.current();

    // Assert: bộ nhớ tạm (Y12)
    expect(findOne).toHaveBeenCalledTimes(1);
  });

  test("current_QuaSauMuoiGiay_DocLai", async () => {
    // Arrange
    jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate"] });
    findOne.mockReturnValueOnce(lean({ websiteName: "Cũ" })).mockReturnValueOnce(lean({ websiteName: "Mới" }));
    await SettingWebsiteInfo.current();

    // Act
    jest.advanceTimersByTime(60 * 1000 + 1);

    // Assert
    expect((await SettingWebsiteInfo.current()).websiteName).toBe("Mới");
  });

  test("clearCache_QuanTriVuaLuu_LanSauDocLaiNgay", async () => {
    // Arrange
    findOne.mockReturnValueOnce(lean({ websiteName: "Cũ" })).mockReturnValueOnce(lean({ websiteName: "Mới" }));
    await SettingWebsiteInfo.current();

    // Act
    SettingWebsiteInfo.clearCache();

    // Assert
    expect((await SettingWebsiteInfo.current()).websiteName).toBe("Mới");
  });

  test("current_ChuaKetNoiCsdl_TraMacDinhKhongDoc", async () => {
    // Arrange
    isConnected.mockReturnValue(false);

    // Act + Assert
    expect(await SettingWebsiteInfo.current()).toBe(websiteDefault);
    expect(findOne).not.toHaveBeenCalled();
  });

  test("current_CsdlLoi_TraMacDinhKhongNemLoi", async () => {
    // Arrange
    findOne.mockReturnValue({ lean: jest.fn().mockRejectedValue(new Error("mất kết nối")) });

    // Act + Assert: lỗi đọc thông tin không được làm hỏng trang hay chặn gửi OTP
    expect(await SettingWebsiteInfo.current()).toBe(websiteDefault);
  });
});
