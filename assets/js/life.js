(() => {
  const grid = document.getElementById('albums');
  const base = grid.dataset.base;
  const byFolder = new Map();
  const order = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

  // Jekyll supplies raw paths. Encode segments separately so #, + and spaces stay in filenames.
  for (const path of JSON.parse(grid.dataset.paths)) {
    const match = path.match(/^\/_travel_photo\/(([^/]+)_(\d{4}))\/([^/]+\.(?:jpe?g|png|webp|avif|gif))$/i);
    if (!match) continue;
    const [, folder, place, year, filename] = match;
    if (!byFolder.has(folder)) {
      byFolder.set(folder, { location: place.replace(/_/g, ' '), year, photos: [] });
    }
    byFolder.get(folder).photos.push({
      filename,
      url: base + path.split('/').map(encodeURIComponent).join('/'),
      cover: /^cover\.[^.]+$/i.test(filename),
      caption: filename.replace(/\.[^.]+$/, '').split('--').slice(1).join('--').trim()
    });
  }

  const albums = [...byFolder.values()].sort((a, b) =>
    b.year - a.year || order.compare(a.location, b.location)
  );
  for (const album of albums) {
    album.photos.sort((a, b) => b.cover - a.cover || order.compare(a.filename, b.filename));
  }
  if (!albums.length) {
    document.getElementById('sample-albums').hidden = false;
    albums.push(...JSON.parse(grid.dataset.samples));
  }

  const source = photo => photo.url || base + '/images/life/samples/' + photo.id + '.jpg';
  const viewer = document.querySelector('.album-viewer');
  const image = viewer.querySelector('.viewer-photo');
  const controls = viewer.querySelector('.viewer-controls');
  const credit = viewer.querySelector('.photo-credit');
  const caption = viewer.querySelector('.photo-caption');
  let current;
  let index;

  function showPhoto(n) {
    const photos = current.photos;
    index = (n + photos.length) % photos.length;
    const photo = photos[index];
    const position = (index + 1) + ' / ' + photos.length;
    viewer.querySelector('.photo-position').textContent = position;
    image.alt = photo.caption || current.location + ' · ' + position;
    image.src = source(photo);
    caption.textContent = photo.caption || '';
    credit.hidden = !photo.id;
    if (photo.id) {
      credit.href = 'https://unsplash.com/photos/' + photo.id;
      credit.textContent = 'Photo by @' + photo.by + ' on Unsplash ↗';
    }
  }

  function openAlbum(album) {
    current = album;
    viewer.querySelector('#album-title').textContent = album.location + ' · ' + album.year;
    controls.hidden = album.photos.length === 1;
    showPhoto(0);
    viewer.showModal();
  }

  const template = document.getElementById('album-card');
  const more = document.getElementById('all-albums');
  const initial = 4;
  albums.forEach((album, i) => {
    const card = template.content.firstElementChild.cloneNode(true);
    const count = album.photos.length;
    const cover = album.photos[0];
    const thumbnail = card.querySelector('img');
    thumbnail.src = source(cover);
    if (cover.focus) thumbnail.style.objectPosition = cover.focus;
    card.querySelector('.album-label span').textContent = album.location;
    card.querySelector('time').textContent = '’' + String(album.year).slice(-2);
    card.querySelector('time').dateTime = album.year;
    card.querySelector('.album-count span').textContent = count;
    card.setAttribute('aria-label', album.location + ', ' + album.year + ' · ' + count +
      (count === 1 ? ' photo' : ' photos'));
    card.hidden = i >= initial;
    card.addEventListener('click', () => openAlbum(album));
    grid.appendChild(card);
  });

  if (albums.length > initial) {
    const label = 'All albums (' + albums.length + ') →';
    more.hidden = false;
    more.textContent = label;
    more.addEventListener('click', () => {
      const expand = more.getAttribute('aria-expanded') === 'false';
      more.setAttribute('aria-expanded', expand);
      more.textContent = expand ? 'Show less −' : label;
      [...grid.children].slice(initial).forEach(card => { card.hidden = !expand; });
    });
  }

  controls.firstElementChild.addEventListener('click', () => showPhoto(index - 1));
  controls.lastElementChild.addEventListener('click', () => showPhoto(index + 1));
  viewer.querySelector('.viewer-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') showPhoto(index - 1);
    if (event.key === 'ArrowRight') showPhoto(index + 1);
  });

  let start;
  image.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  image.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(end.clientY - start.clientY)) {
      showPhoto(index + (dx < 0 ? 1 : -1));
    }
    start = null;
  });
})();
