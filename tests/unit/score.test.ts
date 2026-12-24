import { describe, expect, it } from "vitest";
import {
  diplomaBonus, estimate, examScore, FORMULAS, isScoreValid, netImpact, RANK_LIMITS, rankOf, rankRange, scoreForRank, type RankTable, type ScoreType,
} from "@/lib/yks/score";
import { EXAM_2026, PLACEMENT_2025, PLACEMENT_2026 } from "@/lib/yks/tables";
import { answersFor, getSection, nearestNet, netOf, possibleNets, SECTIONS } from "@/lib/yks/sections";

const TYPES = Object.keys(FORMULAS) as ScoreType[];
const TABLES: RankTable[] = ["exam2026", "placement2026", "placement2025"];
const fullNets = Object.fromEntries(SECTIONS.map((section) => [section.key, section.max]));

describe("net", () => {
  it.each([[40, 0, 40], [30, 8, 28], [10, 3, 9.25], [0, 4, -1]])("%i doğru %i yanlış = %f", (correct, wrong, net) => {
    expect(netOf(correct, wrong)).toBe(net);
  });
});

describe("puan", () => {
  it.each(TYPES)("%s: bütün sorular doğruysa 500'e ulaşır, 500'ü geçmez", (type) => {
    const score = examScore(type, fullNets)!;
    expect(score).toBeGreaterThan(494);
    expect(score).toBeLessThanOrEqual(500);
  });
  it.each(TYPES)("%s: katsayılar gerçek testlere bağlı", (type) => {
    for (const key of Object.keys(FORMULAS[type].perNet)) expect(getSection(key), key).toBeDefined();
  });
  it("Türkçe veya matematikte 0,5 net yoksa puan oluşmaz", () => {
    expect(examScore("TYT", { sosyal: 20, fen: 20 })).toBeNull();
    expect(examScore("TYT", { turkce: 0.25 })).toBeNull();
    expect(examScore("TYT", { turkce: 0.5 })).not.toBeNull();
  });
  it("alan puanı için alandan da net gerekir", () => {
    expect(isScoreValid("SAY", { turkce: 30, tyt_matematik: 30 })).toBe(false);
    expect(isScoreValid("SAY", { turkce: 30, edebiyat: 20 })).toBe(false);
    expect(isScoreValid("SAY", { turkce: 30, fizik: 1 })).toBe(true);
    expect(isScoreValid("DIL", { turkce: 30, ydt: 1 })).toBe(true);
  });
  it("puan 100'ün altına inmez", () => {
    expect(examScore("TYT", { turkce: 0.5, sosyal: -5, fen: -40 })).toBe(100);
  });
});

describe("diploma", () => {
  it("en çok 60 puan, geçen yıl yerleşene yarısı", () => {
    expect(diplomaBonus(100)).toBe(60);
    expect(diplomaBonus(100, true)).toBe(30);
    expect(diplomaBonus(80)).toBe(48);
  });
  it("girilmemiş not sıfır, 50 altı 50 sayılır", () => {
    expect(diplomaBonus(null)).toBe(0);
    expect(diplomaBonus(NaN)).toBe(0);
    expect(diplomaBonus(20)).toBe(30);
  });
});

describe("sıralama tabloları", () => {
  it.each([["sınav 2026", EXAM_2026], ["yerleştirme 2026", PLACEMENT_2026], ["yerleştirme 2025", PLACEMENT_2025]])(
    "%s: puan azalır, aday sayısı azalmaz", (_, table) => {
      for (let row = 1; row < table.length; row += 1) {
        expect(table[row][0]).toBeLessThan(table[row - 1][0]);
        for (let column = 1; column <= 5; column += 1) expect(table[row][column]).toBeGreaterThanOrEqual(table[row - 1][column]);
      }
    },
  );
  it("tablodaki puan tam o sırayı verir", () => {
    expect(rankOf("TYT", 400, "exam2026")).toBe(67_394);
    expect(rankOf("SAY", 440, "exam2026")).toBe(22_370);
  });
  it.each(TYPES.flatMap((type) => TABLES.map((table) => [type, table] as const)))("%s %s: puan arttıkça sıra kötüleşmez", (type, table) => {
    let previous = Infinity;
    for (let score = 100; score <= 560; score += 2.5) {
      const rank = rankOf(type, score, table);
      expect(rank).toBeGreaterThanOrEqual(1);
      expect(rank).toBeLessThanOrEqual(previous);
      previous = rank;
    }
  });
  it.each(TYPES)("%s: sıradan puana, puandan sıraya aynı yere döner", (type) => {
    for (const rank of [2_000, 10_000, 50_000]) {
      const back = rankOf(type, scoreForRank(type, rank, "placement2026"), "placement2026");
      expect(Math.abs(back - rank) / rank).toBeLessThan(0.01);
    }
  });
});

describe("tahmin", () => {
  const nets = { turkce: 30, sosyal: 12, tyt_matematik: 28, fen: 14, ayt_matematik: 25, fizik: 8, kimya: 8, biyoloji: 8 };
  it("diploma varsa yerleştirme, yoksa sınav tablosunu kullanır", () => {
    const without = estimate("SAY", nets, null)!;
    const withDiploma = estimate("SAY", nets, 85)!;
    expect(without.rank).toBe(rankOf("SAY", without.exam, "exam2026"));
    expect(without.rank2025).toBeNull();
    expect(withDiploma.placement).toBeCloseTo(withDiploma.exam + 51, 2);
    expect(withDiploma.rank).toBe(rankOf("SAY", withDiploma.placement, "placement2026"));
  });
  it("net etkisi: dolu test önerilmez, sıra iyileşir, büyükten küçüğe", () => {
    const list = netImpact("SAY", { ...nets, turkce: 40 }, Object.fromEntries(SECTIONS.map((item) => [item.key, item.max])), 85);
    expect(list.some((item) => item.key === "turkce")).toBe(false);
    expect(list.every((item) => item.places > 0)).toBe(true);
    expect(list.map((item) => item.points)).toEqual(list.map((item) => item.points).sort((a, b) => b - a));
  });
});

describe("olası netler", () => {
  const sizes = [...new Set(SECTIONS.flatMap((section) => [section.max, ...(section.parts ?? []).map((part) => part.max)]))];
  it("6 soruda 5,25 net olmaz; 5 yazılır", () => {
    expect(possibleNets(6)).not.toContain(5.25);
    expect(possibleNets(6).slice(-5)).toEqual([3.75, 4, 4.75, 5, 6]);
    expect(nearestNet(5.25, 6)).toBe(5);
    expect(nearestNet(5.6, 6)).toBe(6);
  });
  it.each(sizes)("%i soru: her net gerçek bir doğru ve yanlış sayısına karşılık gelir", (questions) => {
    const brute = new Set<number>();
    for (let correct = 0; correct <= questions; correct += 1) {
      for (let wrong = 0; correct + wrong <= questions; wrong += 1) if (correct - wrong / 4 >= 0) brute.add(correct - wrong / 4);
    }
    expect(possibleNets(questions)).toEqual([...brute].sort((a, b) => a - b));
    for (const net of possibleNets(questions)) {
      const { correct, wrong } = answersFor(net);
      expect(correct + wrong, String(net)).toBeLessThanOrEqual(questions);
      expect(netOf(correct, wrong)).toBe(net);
      expect(nearestNet(net, questions)).toBe(net);
    }
    // Yazılabilecek her değer olası bir nete iner.
    for (let value = 0; value <= questions; value += 0.07) expect(possibleNets(questions)).toContain(nearestNet(value, questions));
  });
  it("eksi net korunur, çeyreğe yuvarlanır ve en çok yanlışı aşmaz", () => {
    expect(nearestNet(-1.1, 40)).toBe(-1);
    expect(nearestNet(-9, 6)).toBe(-1.5);
    expect(answersFor(-1.25)).toEqual({ correct: 0, wrong: 5 });
  });
});

describe("katsayı tutarlılığı", () => {
  const keys = ["turkce", "sosyal", "tyt_matematik", "fen"];
  it.each(TYPES)("%s: TYT testlerinin birbirine oranı TYT puanındakiyle aynı", (type) => {
    const ratios = keys.map((key) => FORMULAS[type].perNet[key] / FORMULAS.TYT.perNet[key]);
    expect(Math.max(...ratios) - Math.min(...ratios)).toBeLessThan(0.006);
  });
  it("EA ve sözelde ortak testlerin oranı aynı", () => {
    const ratios = ["edebiyat", "tarih", "cografya"].map((key) => FORMULAS.SOZ.perNet[key] / FORMULAS.EA.perNet[key]);
    expect(Math.max(...ratios) - Math.min(...ratios)).toBeLessThan(0.002);
  });
  it.each(TYPES)("%s: sıfıra yakın net 100 ile 155 arasında kalır", (type) => {
    const score = examScore(type, { turkce: 0.5, ayt_matematik: 0.5, edebiyat: 0.5, ydt: 0.5 })!;
    expect(score).toBeGreaterThan(100);
    expect(score).toBeLessThan(155);
  });
});

describe("sıra aralığı ve net etkisi", () => {
  const max = Object.fromEntries(SECTIONS.map((item) => [item.key, item.max]));
  it.each(TYPES.flatMap((type) => [null, 70, 100].map((diploma) => [type, diploma] as const)))("%s, diploma %s: aralık tahmini içerir", (type, diploma) => {
    for (const share of [0.05, 0.3, 0.6, 0.9, 1]) {
      const nets = Object.fromEntries(SECTIONS.map((item) => [item.key, nearestNet(item.max * share, item.max)]));
      const result = estimate(type, nets, diploma)!;
      const [best, worst] = rankRange(result);
      expect(best).toBeLessThanOrEqual(result.rank);
      expect(worst).toBeGreaterThanOrEqual(result.rank);
      expect(best).toBeGreaterThanOrEqual(1);
    }
  });
  it("yalnızca ulaşılabilir netler önerilir", () => {
    const nets = { turkce: 30, tyt_matematik: 30, ayt_matematik: 20, edebiyat: 12, tarih: 5, cografya: 4.75 };
    const suggests = (cografya: number) => netImpact("EA", { ...nets, cografya }, max, null).some((item) => item.key === "cografya");
    expect([4.75, 4, -0.25].map(suggests)).toEqual([false, true, true]);
  });
  it("puan tavandayken fazladan net değer göstermez", () => {
    expect(netImpact("EA", { ...fullNets, tarih: 9 }, max, 90)).toEqual([]);
  });
  it("öğretmenlik şartı dört puan türünde de var", () => {
    expect(RANK_LIMITS.filter((item) => item.name === "Öğretmenlik").map((item) => item.type).sort()).toEqual(["DIL", "EA", "SAY", "SOZ"]);
  });
});
