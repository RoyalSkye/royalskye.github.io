(() => {
  const slider = document.querySelector('.talk-slider');
  if (!slider) return;

  const list = slider.querySelector('.talk-list');
  const cards = Array.from(list.children);
  if (cards.length < 2) return;

  const previous = slider.querySelector('.talk-prev');
  const next = slider.querySelector('.talk-next');
  const dots = slider.querySelector('.talk-dots');
  const status = slider.querySelector('.talk-status');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible, last, index = 0;

  function label(start) {
    return visible === 1 ? 'Talk ' + (start + 1) : 'Talks ' + (start + 1) + ' to ' + (start + visible);
  }

  function select(start) {
    index = Math.max(0, Math.min(start, last));
    previous.setAttribute('aria-disabled', index === 0);
    next.setAttribute('aria-disabled', index === last);
    Array.from(dots.children).forEach((dot, i) => dot.setAttribute('aria-current', i === index));
    cards.forEach((card, i) => {
      card.inert = i < index || i >= index + visible;
    });
    status.textContent = last ? label(index) + ' of ' + cards.length : '';
  }

  function move(start, animate = true) {
    select(start);
    list.scrollTo({
      left: cards[index].offsetLeft,
      behavior: animate && !reducedMotion.matches ? 'smooth' : 'auto'
    });
  }

  function layout() {
    // CSS chooses the number of cards based on the available content width.
    const count = Number(getComputedStyle(slider).getPropertyValue('--visible'));
    if (!count || count === visible) return;
    visible = count;
    last = Math.max(0, cards.length - visible);
    slider.classList.toggle('is-carousel', last > 0);
    previous.hidden = next.hidden = dots.hidden = !last;
    dots.replaceChildren();
    if (!last) {
      list.removeAttribute('tabindex');
      slider.removeAttribute('aria-roledescription');
      select(0);
      return;
    }

    list.tabIndex = 0;
    slider.setAttribute('aria-roledescription', 'carousel');
    for (let i = 0; i <= last; i++) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('aria-label', label(i));
      dot.setAttribute('aria-controls', list.id);
      dot.addEventListener('click', () => move(i));
      dots.append(dot);
    }
    move(index, false);
  }

  previous.addEventListener('click', () => move(index - 1));
  next.addEventListener('click', () => move(index + 1));
  slider.addEventListener('keydown', event => {
    if (!last || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    if (list.contains(event.target)) list.focus({ preventScroll: true });
    move(index + (event.key === 'ArrowRight' ? 1 : -1));
    if (dots.contains(event.target)) dots.children[index].focus({ preventScroll: true });
  });

  // Native scrolling also covers touch swipes and trackpads.
  function syncScroll() {
    if (!last) return;
    const position = Math.round(list.scrollLeft / cards[1].offsetLeft);
    if (position !== index) select(position);
  }
  if ('onscrollend' in list) {
    list.addEventListener('scrollend', syncScroll);
  } else {
    let timer;
    list.addEventListener('scroll', () => {
      clearTimeout(timer);
      timer = setTimeout(syncScroll, 150);
    });
  }

  layout();
  new ResizeObserver(layout).observe(slider);
})();
