const guide = document.querySelector('.studio-guide');
document.querySelector('.studio-help').onclick = () => guide.showModal();
guide.addEventListener('click', event => {
  const rect = guide.getBoundingClientRect();
  if (event.target !== guide) return;
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) guide.close();
});
window.addEventListener('keydown', event => {
  if (event.key === '?' && !event.target.matches('input, textarea, [contenteditable]')) {
    event.preventDefault();
    guide.open ? guide.close() : guide.showModal();
  }
});
