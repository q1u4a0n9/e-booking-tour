// Unit test ExpireHoldJob (CLS-04; UC09, SEQ-04): mỗi phút gọi BookingService.expireHolds, không chạy chồng, lỗi không làm dừng.
jest.mock("node-cron", () => ({ schedule: jest.fn(() => ({ stop: jest.fn() })) }));
jest.mock("../../services/booking.service", () => ({ expireHolds: jest.fn() }));

const cron = require("node-cron");
const bookingService = require("../../services/booking.service");
const job = require("../../jobs/expire-hold.job");

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  job.stop();
  jest.restoreAllMocks();
});

describe("ExpireHoldJob", () => {
  test("run_CoDonQuaHan_GoiExpireHoldsVaTraSoDon", async () => {
    // Arrange
    bookingService.expireHolds.mockResolvedValue(3);
    const now = new Date();

    // Act + Assert
    expect(await job.run(now)).toBe(3);
    expect(bookingService.expireHolds).toHaveBeenCalledWith(now);
    expect(console.log).toHaveBeenCalledWith(expect.stringContaining("3 đơn"));
  });

  test("run_LanTruocChuaXong_BoLuotNayKhongChayChong", async () => {
    // Arrange: lần 1 treo tới khi gọi resolve
    let finish;
    bookingService.expireHolds.mockReturnValueOnce(new Promise((resolve) => {
      finish = resolve;
    }));

    // Act
    const first = job.run();
    const second = await job.run();
    finish(1);

    // Assert
    expect(second).toBe(0);
    expect(await first).toBe(1);
    expect(bookingService.expireHolds).toHaveBeenCalledTimes(1);
  });

  test("run_ServiceLoi_GhiLogTra0LanSauVanChay", async () => {
    // Arrange
    bookingService.expireHolds.mockRejectedValueOnce(new Error("mất kết nối")).mockResolvedValueOnce(0);

    // Act + Assert
    expect(await job.run()).toBe(0);
    expect(console.error).toHaveBeenCalledWith("ExpireHoldJob lỗi:", "mất kết nối");
    expect(await job.run()).toBe(0);
    expect(bookingService.expireHolds).toHaveBeenCalledTimes(2);
  });

  test("start_LichMoiPhut_GoiHaiLanCungChiMotLich", () => {
    // Act
    job.start();
    job.start();

    // Assert
    expect(cron.schedule).toHaveBeenCalledTimes(1);
    expect(cron.schedule).toHaveBeenCalledWith("* * * * *", expect.any(Function), { name: "expire-hold" });
  });
});
