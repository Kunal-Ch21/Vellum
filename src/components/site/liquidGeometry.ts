/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
/** A curved front enters from the top-right, then pours down the viewport. */
export function liquidFront(progress: number, width: number, height: number, inverse = false) {
  const lag = Math.min(width * 0.38, 500);
  const travel = height + lag + 180;
  const y = (x: number) =>
    progress * travel -
    lag * (1 - x / width) -
    90 +
    Math.sin((x / width) * Math.PI * 2 + progress * Math.PI * 1.5) *
      64 *
      Math.sin(Math.PI * progress);
  const path = `M -2 ${inverse ? height + 2 : -2} H ${width + 2} V ${y(width)} C ${width * 0.82} ${y(width * 0.82)} ${width * 0.66} ${y(width * 0.66)} ${width * 0.5} ${y(width * 0.5)} S ${width * 0.16} ${y(width * 0.16)} -2 ${y(0)} Z`;
  return `path("${path}")`;
}
