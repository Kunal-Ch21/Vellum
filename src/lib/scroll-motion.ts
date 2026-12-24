/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
/** One animation per scroller. Repeated keys extend the destination instead of
 * restarting CSS smooth-scroll animations from an increasingly stale offset. */
const motions = new WeakMap<
  HTMLElement,
  {
    target: number;
    frame: number;
    lastTime: number;
    lastTop: number;
    maxVelocity: number;
    previousBehavior: string;
  }
>();
export function cancelScrollMotion(element: HTMLElement) {
  const motion = motions.get(element);
  if (!motion) return;
  cancelAnimationFrame(motion.frame);
  element.style.scrollBehavior = motion.previousBehavior;
  motions.delete(element);
}
export function moveScroll(
  element: HTMLElement,
  value: number,
  relative = false,
  immediate = false,
) {
  const max = Math.max(0, element.scrollHeight - element.clientHeight);
  const pending = motions.get(element);
  const reversing =
    relative && pending && Math.sign(value) !== Math.sign(pending.target - element.scrollTop);
  let target = Math.max(
    0,
    Math.min(
      max,
      value +
        (relative ? (reversing ? element.scrollTop : (pending?.target ?? element.scrollTop)) : 0),
    ),
  );
  if (relative && !immediate) {
    const ahead = Math.max(120, element.clientHeight * 1.25);
    target = Math.max(element.scrollTop - ahead, Math.min(element.scrollTop + ahead, target));
  }
  const maxVelocity = relative ? Math.max(1000, element.clientHeight * 3.5) : Infinity;
  if (
    immediate ||
    document.documentElement.dataset["reduceMotion"] === "true" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    cancelScrollMotion(element);
    const before = element.style.scrollBehavior;
    element.style.scrollBehavior = "auto";
    element.scrollTop = target;
    element.style.scrollBehavior = before;
    return;
  }
  if (pending) {
    pending.target = target;
    pending.maxVelocity = maxVelocity;
    return;
  }
  const motion = {
    target,
    frame: 0,
    lastTime: performance.now(),
    lastTop: element.scrollTop,
    maxVelocity,
    previousBehavior: element.style.scrollBehavior,
  };
  motions.set(element, motion);
  element.style.scrollBehavior = "auto";
  const tick = (now: number) => {
    if (!element.isConnected || Math.abs(element.scrollTop - motion.lastTop) > 2) {
      cancelScrollMotion(element);
      return;
    }
    const dt = Math.max(1, Math.min(48, now - motion.lastTime));
    motion.lastTime = now;
    const distance = motion.target - element.scrollTop;
    const eased = distance * (1 - Math.exp(-dt / 65));
    const step = Math.sign(eased) * Math.min(Math.abs(eased), (motion.maxVelocity * dt) / 1000);
    const next = Math.abs(distance) < 0.75 ? motion.target : element.scrollTop + step;
    element.scrollTop = next;
    motion.lastTop = element.scrollTop;
    if (Math.abs(motion.target - element.scrollTop) < 0.75) {
      element.scrollTop = motion.target;
      cancelScrollMotion(element);
      return;
    }
    motion.frame = requestAnimationFrame(tick);
  };
  motion.frame = requestAnimationFrame(tick);
}
