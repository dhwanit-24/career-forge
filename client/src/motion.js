// One motion language for the whole product: same easing, same durations, same entrance.
export const ease = [0.22, 1, 0.36, 1];
export const spring = { type: 'spring', stiffness: 380, damping: 34 };
export const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.5, ease, delay },
});
export const page = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0 }, transition: { duration: 0.25, ease } };
