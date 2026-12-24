/** Apple'ın kaydırma yavaşlaması: hareketin kendiliğinden duracağı uzaklık. */
export function project(velocity: number, rate = 0.998) {
  return ((velocity / 1000) * rate) / (1 - rate);
}

/** Sınırın ötesine çekildikçe artan direnç. */
export function rubberband(overshoot: number, dimension: number, constant = 0.55) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

/**
 * Kritik sönümlü yay. Parmağın bıraktığı hızla başlar ve istenen anda
 * durdurulabilir; durdurunca son konumdan devam edilir.
 */
export function spring({
  from, to, velocity = 0, response = 0.32, onFrame, onDone,
}: {
  from: number;
  to: number;
  /** px/sn */
  velocity?: number;
  response?: number;
  onFrame: (value: number) => void;
  onDone?: () => void;
}) {
  const omega = (2 * Math.PI) / response;
  const offset = from - to;
  const slope = velocity + omega * offset;
  const begin = performance.now();
  let frame = requestAnimationFrame(function tick(now) {
    const t = Math.max(0, now - begin) / 1000;
    const value = (offset + slope * t) * Math.exp(-omega * t);
    if (t > response * 0.6 && Math.abs(value) < 0.5) {
      onFrame(to);
      onDone?.();
      return;
    }
    onFrame(to + value);
    frame = requestAnimationFrame(tick);
  });
  return () => cancelAnimationFrame(frame);
}
