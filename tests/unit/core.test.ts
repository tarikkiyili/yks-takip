import { describe, expect, it } from "vitest";
import { addDays, addMonths, diffDays, isDay, monthGrid, relativeDay, weekdayOf, weekStart } from "@/lib/dates";
import { formatClock, formatMinutes, formatNet, formatRank, percent, signed } from "@/lib/format";
import { project, rubberband } from "@/lib/spring";
import { emptyData } from "@/lib/store/defaults";
import { ACCENTS, accentTokens, contrast } from "@/lib/theme";
import { cleared, endText, focusMs, IDLE, isPhaseOver, nextPhase, pause, shownMs, start, studyDay } from "@/lib/timer";
import { niceScale } from "@/components/ui/charts";

describe("tarih", () => {
  it("ay, yıl ve artık yıl geçişleri", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(diffDays("2026-12-23", "2027-06-19")).toBe(178);
  });
  it("hafta pazartesi başlar", () => {
    expect(weekdayOf("2026-12-21")).toBe(0);
    expect(weekStart("2026-12-27")).toBe("2026-12-21");
  });
  it("ay ızgarası tam haftalardan oluşur ve ayın her gününü içerir", () => {
    for (let index = 0; index < 24; index += 1) {
      const month = addMonths("2026-01", index);
      const days = monthGrid(month).flat();
      expect(days.length % 7).toBe(0);
      expect(weekdayOf(days[0])).toBe(0);
      const length = diffDays(`${month}-01`, `${addMonths(month, 1)}-01`);
      expect(days.filter((day) => day.startsWith(month))).toHaveLength(length);
    }
  });
  it("olmayan günü tanımaz", () => {
    expect(isDay("2026-02-30")).toBe(false);
    expect(isDay("2026-2-3")).toBe(false);
    expect(isDay(null)).toBe(false);
  });
  it("yakın günleri adıyla yazar", () => {
    expect(["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-26"].map((day) => relativeDay(day, "2026-12-23"))).toEqual(["Dün", "Bugün", "Yarın", "Cumartesi"]);
  });
});

describe("biçim", () => {
  it("Türkçe sayı ve süre", () => {
    expect(formatNet(78.25)).toBe("78,25");
    expect(formatMinutes(45)).toBe("45 dk");
    expect(formatMinutes(120)).toBe("2 sa");
    expect(formatMinutes(95)).toBe("1 sa 35 dk");
    expect(formatClock(3725)).toBe("1:02:05");
    expect(formatClock(1500)).toBe("25:00");
    expect(signed(2.5)).toBe("+2,5");
    expect(signed(-2)).toBe("−2");
    expect(percent(1, 0)).toBe(0);
  });
  it("tahmini sırayı yuvarlar", () => {
    expect(formatRank(812)).toBe("812");
    expect(formatRank(48_231)).toBe("48.200");
    expect(formatRank(312_480)).toBe("312.000");
  });
});

describe("tema: seçilen her renk okunur kalır", () => {
  const colors = [...ACCENTS.map((item) => item.value), "#ffff00", "#000000", "#ffffff", "#7f7f7f", "#00ff99", "#ff0000"];
  it.each(colors.flatMap((color) => [[color, false], [color, true]] as const))("%s, koyu: %s", (color, dark) => {
    const tokens = accentTokens(color, dark);
    const card = dark ? "#1c1c1e" : "#ffffff";
    expect(contrast(tokens["--accent"], card)).toBeGreaterThanOrEqual(3);
    expect(contrast(tokens["--accent-ink"], card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens["--accent-ink"], tokens["--accent-soft"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens["--on-accent"], tokens["--accent"])).toBeGreaterThanOrEqual(4.5);
  });
  it("geçersiz renk varsayılana döner", () => {
    expect(accentTokens("url(x)", false)["--accent"]).toBe(ACCENTS[0].value);
  });
});

describe("sayaç", () => {
  const { settings } = emptyData();
  const minute = 60_000;
  it("sekme uykudayken de doğru sayar, duraklatınca durur", () => {
    const running = start(IDLE, 1000);
    expect(focusMs(running, 1000 + 10 * minute)).toBe(10 * minute);
    const paused = pause(running, 1000 + 10 * minute);
    expect(focusMs(paused, 1000 + 99 * minute)).toBe(10 * minute);
  });
  it("uzun süre açık unutulursa odak süresinden fazlası yazılmaz", () => {
    const running = start(IDLE, 0);
    expect(isPhaseOver(running, settings, 500 * minute)).toBe(true);
    expect(nextPhase(running, settings, 500 * minute)).toMatchObject({ phase: "short", pending: 25 * minute, round: 1, startedAt: null });
  });
  it("dördüncü odaktan sonra uzun mola gelir, molalar süreye katılmaz", () => {
    let state = IDLE;
    for (let round = 1; round <= 4; round += 1) {
      state = nextPhase(start(state, 0), settings, 25 * minute);
      expect(state.phase).toBe(round === 4 ? "long" : "short");
      state = nextPhase(start(state, 0), settings, 5 * minute);
    }
    expect(focusMs(state, 0)).toBe(100 * minute);
  });
  it("kronometre kendiliğinden bitmez", () => {
    expect(isPhaseOver(start({ ...IDLE, mode: "stopwatch" }, 0), settings, 900 * minute)).toBe(false);
  });
});

describe("hareket ve grafik", () => {
  it("fırlatma ileriye taşır, direnç sınırı aşmaz", () => {
    expect(project(1000)).toBeCloseTo(499, 0);
    expect(rubberband(1000, 200)).toBeLessThan(200);
    expect(rubberband(20, 200)).toBeLessThan(20);
  });
  it.each([[0, 1], [40, 95.5], [78, 78], [-3, 12]])("eksen %f ile %f arasını kapsar", (min, max) => {
    const ticks = niceScale(min, max);
    expect(ticks[0]).toBeLessThanOrEqual(min);
    expect(ticks.at(-1)!).toBeGreaterThanOrEqual(max);
    expect(ticks.length).toBeGreaterThanOrEqual(2);
    expect(ticks.length).toBeLessThanOrEqual(7);
  });
});

describe("sayaç: atlama, gece yarısı ve deneme", () => {
  const { settings } = emptyData();
  const minute = 60_000;
  it("yarısı çalışılmadan atlanan odak tamamlanmış sayılmaz ama süresi yazılır", () => {
    expect(nextPhase(start(IDLE, 0), settings, 5 * minute)).toMatchObject({ phase: "short", round: 0, pending: 5 * minute });
    expect(nextPhase(start(IDLE, 0), settings, 13 * minute)).toMatchObject({ round: 1 });
    expect(nextPhase(start({ ...IDLE, round: 4 }, 0), settings, minute).phase).toBe("short");
  });
  it("gece yarısını geçen çalışma, çoğunun geçtiği güne yazılır", () => {
    const at = (text: string) => new Date(text).getTime();
    const watch = { ...IDLE, mode: "stopwatch" as const };
    expect(studyDay(start(watch, at("2026-12-23T23:00")), at("2026-12-24T00:30"))).toBe("2026-12-23");
    expect(studyDay(start(watch, at("2026-12-23T23:50")), at("2026-12-24T01:20"))).toBe("2026-12-24");
    // Akşam duraklatılıp ertesi gün kaydedilen çalışma akşama aittir.
    expect(studyDay(pause(start(watch, at("2026-12-23T20:00")), at("2026-12-23T21:00")), at("2026-12-24T09:00"))).toBe("2026-12-23");
  });
  it.each([["TYT", 165], ["AYT", 180], ["YDT", 120]] as const)("%s denemesi %i dakikada durur, süreyi aşmaz", (exam, minutes) => {
    const running = start({ ...IDLE, mode: "exam", exam }, 0);
    expect(isPhaseOver(running, settings, minutes * minute - 1)).toBe(false);
    expect(shownMs(running, settings, 10 * minute)).toBe((minutes - 10) * minute);
    const over = nextPhase(running, settings, 900 * minute);
    expect(over).toMatchObject({ mode: "exam", startedAt: null, elapsed: minutes * minute, pending: 0 });
    expect(shownMs(over, settings, 900 * minute)).toBe(0);
    expect(isPhaseOver(over, settings, 900 * minute)).toBe(false);
    expect(endText(running)).toContain(exam);
    expect(cleared(over)).toMatchObject({ mode: "exam", exam, elapsed: 0 });
  });
});
