import { act, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNow } from "@/lib/timer";

function Clock({ active }: { active: boolean }) {
  return <p data-testid="saat">{useNow(active)}</p>;
}

describe("saniyelik saat", () => {
  let clock = 1_000_000;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    // Her okumada ilerleyen saat: çizimler arasında zaman geçer.
    vi.spyOn(Date, "now").mockImplementation(() => (clock += 1));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it.each([true, false])("çalışıyor: %s, sonsuz çizime girmez", (active) => {
    const { rerender } = render(<StrictMode><Clock active={active} /></StrictMode>);
    rerender(<StrictMode><Clock active={!active} /></StrictMode>);
    rerender(<StrictMode><Clock active={active} /></StrictMode>);
    expect(Number(screen.getByTestId("saat").textContent)).toBeGreaterThan(0);
  });
  it("çalışırken ilerler, durunca ilerlemez; iki saat aynı anı gösterir", () => {
    const read = () => screen.getAllByTestId("saat").map((item) => Number(item.textContent));
    const { rerender } = render(<><Clock active /><Clock active /></>);
    const before = read();
    clock += 5000;
    act(() => vi.advanceTimersByTime(250));
    expect(read()[0]).toBeGreaterThanOrEqual(before[0] + 5000);
    expect(read()[0]).toBe(read()[1]);
    rerender(<><Clock active={false} /><Clock active={false} /></>);
    const stopped = read();
    clock += 5000;
    act(() => vi.advanceTimersByTime(1000));
    expect(read()).toEqual(stopped);
    expect(vi.getTimerCount()).toBe(0);
  });
});
