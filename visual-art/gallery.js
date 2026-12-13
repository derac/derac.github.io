const sky = document.querySelector('.sky');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let pointer;
function move() {
  const {clientX:x,clientY:y,target} = pointer;
  pointer = null;
  sky.style.setProperty('--sky-x', (0.5 - x / innerWidth) * 5 + '%');
  sky.style.setProperty('--sky-y', (0.5 - y / innerHeight) * 5 + '%');
  const card = target.closest('.card,.business');
  if (!card) return;
  const rect = card.getBoundingClientRect();
  card.style.setProperty('--rx', (0.5 - (y - rect.top) / rect.height) * 12 + 'deg');
  card.style.setProperty('--ry', ((x - rect.left) / rect.width - 0.5) * 14 + 'deg');
}
window.addEventListener('pointermove',event => {
  if (motion.matches) return;
  if (!pointer) requestAnimationFrame(move);
  pointer = event;
},{passive:true});
