export const reduced = matchMedia('(prefers-reduced-motion: reduce)')
export const motion = {
  ease: 'power3.inOut',
  quick: 'power2.out',
  camera: 0.62,
  focus: 0.94,
  return: 0.74,
  color: 0.35,
}
export const duration = (time: number) => (reduced.matches ? 0 : time)
