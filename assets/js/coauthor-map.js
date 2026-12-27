(() => {
  'use strict';

  const root = document.getElementById('coi');
  const area = root.querySelector('.atlas');
  const details = root.querySelector('.details');
  const directory = JSON.parse(root.dataset.directory);
  const year = Number(new Intl.DateTimeFormat('en', {
    year: 'numeric', timeZone: 'Asia/Singapore'
  }).format(new Date()));

  // Read the entire archive, including papers hidden by the current view or filters.
  function collect(papers, endYear) {
    const authors = new Set();
    const institutions = new Map();
    const unmapped = new Set();
    for (const paper of papers) {
      const { type, abbreviation, preprint } = paper.dataset;
      const published = Number(paper.dataset.year) ||
        (type === 'review' && /^\d{4}\./.test(preprint) ? 2000 + Number(preprint.slice(0, 2)) : 0);
      if (published <= endYear - 5 || published > endYear) continue;

      const work = {
        title: paper.querySelector('h3').textContent.trim(),
        venue: (abbreviation || 'arXiv') + ' ' + published,
        url: paper.querySelector('.paper__pdf')?.href
      };
      const byline = paper.querySelector('.paper__authors').textContent.replace(/[*†]/g, '');
      for (const raw of byline.split(',')) {
        const name = directory.aliases[raw.trim()] || raw.trim();
        if (!name || name === root.dataset.owner) continue;
        authors.add(name);
        const keys = directory.overrides[preprint]?.[name] || directory.authors[name] || [];
        if (!keys.length) unmapped.add(name);
        for (const key of keys) {
          if (!directory.institutions[key]) {
            unmapped.add(name);
            continue;
          }
          if (!institutions.has(key)) {
            institutions.set(key, { key, ...directory.institutions[key], authors: new Set(), papers: new Set() });
          }
          const item = institutions.get(key);
          item.authors.add(name);
          item.papers.add(work);
        }
      }
    }
    return { authors, institutions, unmapped };
  }

  const { authors, institutions, unmapped } = collect(document.querySelectorAll('.papers .paper'), year);
  if (!authors.size) return;
  const home = directory.institutions[directory.home];
  const counts = root.querySelector('.counts');
  counts.append((year - 4) + '–' + year);
  for (const [count, label] of [[authors.size, 'coauthor'], [institutions.size, 'institution']]) {
    const span = document.createElement('span');
    append(span, 'b', count);
    span.append(' ' + label + (count === 1 ? '' : 's'));
    counts.append(span);
  }
  if (unmapped.size) {
    const missing = root.querySelector('details');
    missing.hidden = false;
    append(missing, 'div', [...unmapped].sort().join(' · '));
  }

  function append(parent, tag, text, className = '') {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    if (tag === 'button') el.type = 'button';
    parent.append(el);
    return el;
  }

  function svg(parent, tag, attributes) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    parent.append(el);
    return el;
  }

  // Use one projection for the world, the graticule and the affiliation coordinates.
  function project([lon, lat]) {
    const p = (lat * Math.PI / 180) ** 2;
    return [0.5 + lon * (1 - 0.137 * p - 0.008 * p * p) / 366,
      0.258 - lat * (1 - 0.035 * p) / 318];
  }

  // Decode the local world-atlas 2.0.2 countries-110m topology once, at a fixed scale.
  function drawWorld(data) {
    const { scale, translate } = data.transform;
    const arcs = data.arcs.map(arc => {
      let x = 0, y = 0;
      return arc.map(([dx, dy]) => [(x += dx) * scale[0] + translate[0], (y += dy) * scale[1] + translate[1]]);
    });
    const world = svg(area, 'svg', { 'aria-hidden': true, viewBox: '0 0 1000 500', class: 'world' });
    const path = points => 'M' + points.map(p => project(p).map(v => +(v * 1000).toFixed(2)).join(',')).join('L');
    const grid = svg(world, 'g', { fill: 'none', stroke: 'var(--leader)', opacity: 0.125 });
    for (let x = -150; x <= 150; x += 30) {
      svg(grid, 'path', { d: path(Array.from({ length: 69 }, (_, i) => [x, i * 2 - 56])) });
    }
    for (let y = -40; y <= 65; y += 20) {
      svg(grid, 'path', { d: path([[-175, y], [175, y]]) });
    }

    const highlighted = new Set([...institutions.values()].map(item => item.country));
    const land = svg(world, 'g', { stroke: 'var(--stroke)', 'fill-rule': 'evenodd' });
    for (const country of data.objects.countries.geometries) {
      if (country.id === '010') continue; // Antarctica lies below the map.
      const polygons = country.type === 'Polygon' ? [country.arcs] : country.arcs;
      const rings = polygons.flatMap(polygon => polygon.map(indices =>
        indices.flatMap(i => i < 0 ? arcs[~i].slice().reverse() : arcs[i])));
      // Split stitched rings at the date line so they don't cross the whole map.
      const pieces = rings.flatMap(ring => {
        const seams = ring.flatMap(([x], i) => x === -180 ? [i] : []);
        if (seams.length < 2 || !ring.some(([x]) => x > 178 && x < 180)) return [ring];
        const [start, end] = seams;
        const east = [...ring.slice(end), ...ring.slice(0, start + 1)];
        return [ring.slice(start, end + 1), east.map(([x, y]) => [x === -180 ? 180 : x, y])];
      });
      svg(land, 'path', {
        d: pieces.map(ring => path(ring) + 'Z').join(''),
        fill: highlighted.has(country.id) ? 'var(--land-active)' : 'var(--land)'
      });
    }
    return world;
  }

  // Label anchors as fractions of the desktop map, then narrow x and y in pixels
  // from the top (+) or bottom (-). Unlisted institutions show their label on click.
  const labels = {
    MIT: [0.302, 0.432, 0.32, 0],
    'ETH Zürich': [0.431, 0.473, 0.33, 0],
    Peking: [0.711, 0.205, 0.675, 62],
    'U. Sydney': [0.844, 0.935, 0.864, -20],
    Tsinghua: [0.711, 0.110, 0.63, 18],
    'U. Tokyo': [0.938, 0.22, 0.887, 86],
    KAIST: [0.843, 0.084, 0.875, 18],
    CityUHK: [0.928, 0.420, 0.903, 0],
    UIUC: [0.167, 0.286, 0.123, 0],
    UZH: [0.568, 0.457, 0.447, 0],
    'TU/e': [0.46, 0.065, 0.49, 79],
    HKBU: [0.928, 0.522, 0.912, 0]
  };
  // These campuses are less than a pixel apart. Anchor their labels to Singapore.
  function singaporeLabels(narrow) {
    return narrow
      ? { NTU: [-55, 5], NUS: [-51, 49], SMU: [-9, 49] }
      : { NTU: [-96, 4], NUS: [-70, 45], SMU: [-16, 45] };
  }

  // Group nearby campuses at the current scale. Preserve every name in the picker.
  function locations(point, narrow, singapore) {
    const groups = [];
    const keys = Object.keys(directory.institutions).filter(key => institutions.has(key));
    for (const key of keys) {
      const [x, y] = point(institutions.get(key));
      const named = !!(labels[key] || singapore[key]);
      const distance = named ? (narrow ? 18 : 11) : 9;
      const group = groups.find(g => g.keys.length < 5 && g.named === named &&
        Math.max(Math.abs(g.x - x), Math.abs(g.y - y)) < distance);
      if (group) group.keys.push(key);
      else groups.push({ x, y, named, keys: [key] });
    }
    return groups.sort((a, b) => b.named - a.named);
  }

  function showDetails(item, keys) {
    details.replaceChildren();
    details.hidden = !item;
    if (!item) return;
    const close = append(details, 'button', '×', 'close-details');
    close.setAttribute('aria-label', 'Close details');
    close.onclick = dismiss;
    if (keys.length > 1) {
      const choices = append(details, 'div', '', 'choices');
      for (const key of keys) {
        const choice = append(choices, 'button', institutions.get(key).name);
        choice.setAttribute('aria-pressed', key === item.key);
        choice.onclick = () => {
          select(key);
          details.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
        };
      }
    }
    append(details, 'div', item.city, 'city');
    append(details, 'h3', item.name);
    append(details, 'div', [...item.authors].join(' · '));
    const links = append(details, 'div', '', 'works');
    const papers = [...item.papers];
    for (const paper of papers) {
      const repeated = papers.filter(p => p.venue === paper.venue).length > 1;
      const shortTitle = paper.title.split(':')[0];
      const suffix = shortTitle.length < 16 ? shortTitle : paper.title.split(' ').slice(0, 4).join(' ') + '…';
      const text = paper.venue + (repeated ? ' · ' + suffix : '');
      const link = append(links, paper.url ? 'a' : 'span', text + (paper.url ? ' ↗' : ''));
      if (paper.url) {
        link.href = paper.url;
        link.setAttribute('aria-label', paper.title + ' (PDF)');
        link.target = '_blank';
        link.rel = 'noopener';
      }
    }
  }

  let active = null;
  const pins = new Map();
  const tags = new Map();
  const connectors = new Map();

  function dismiss() {
    const trigger = tags.get(active) || pins.get(active)?.button;
    select(null);
    trigger?.focus({ preventScroll: true });
  }
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && active) dismiss();
  });

  function select(key, reveal = true) {
    active = key;
    const pin = pins.get(key);
    for (const p of new Set(pins.values())) {
      p.button.setAttribute('aria-expanded', p === pin);
      p.route?.classList.toggle('active', p === pin);
    }
    for (const [name, button] of tags) button.setAttribute('aria-expanded', name === key);
    for (const [name, line] of connectors) line.classList.toggle('active', name === key);
    area.classList.toggle('selected', !!pin);
    area.querySelector('.revealed')?.remove();
    if (pin && !tags.has(key)) {
      const label = mapButton(key, 'tag revealed', institutions.get(key).name, dismiss);
      label.setAttribute('aria-expanded', true);
      const point = freeSpace(pin.x, pin.y, label.offsetWidth / 2, label.offsetHeight / 2, occupied);
      if (point) place(label, ...point);
      else label.remove();
    }
    showDetails(institutions.get(key), pin?.keys);
    if (key && reveal) {
      // Keep the selected pin in view when a long paper list extends below the fold.
      const rect = details.getBoundingClientRect();
      const end = Math.min(rect.bottom, rect.top + window.innerHeight * 0.45);
      if (end > window.innerHeight) window.scrollBy(0, end - window.innerHeight);
    }
  }

  function mapButton(text, className, name, action) {
    const button = append(area, 'button', text, className);
    button.setAttribute('aria-label', name);
    button.setAttribute('aria-controls', details.id);
    button.onclick = action;
    return button;
  }

  function place(button, x, y) {
    button.style.left = x + 'px';
    button.style.top = y + 'px';
  }

  // Move densely packed markers just far enough to leave other controls clickable.
  let width, height, occupied;
  function freeSpace(x, y, rx, ry, obstacles) {
    for (let radius = 0; radius < width; radius += 3) {
      for (let step = 0; step < 24; step++) {
        const angle = step * Math.PI / 12;
        const u = x + radius * Math.cos(angle), v = y + radius * Math.sin(angle);
        if (u < rx + 2 || v < ry + 2 || u > width - rx - 2 || v > height - ry - 2) continue;
        if (obstacles.every(o => Math.abs(o.x - u) >= o.rx + rx || Math.abs(o.y - v) >= o.ry + ry)) return [u, v];
      }
    }
  }

  function layout(world) {
    const narrow = width < 590;
    const singapore = singaporeLabels(narrow);
    height = Math.round(narrow ? width * 0.48 + 178 : width * 0.487 + 15);
    const top = narrow ? 88 : 13;
    area.style.height = height + 'px';
    world.style.top = top + 'px';
    const point = item => {
      const [x, y] = project(item.coordinates);
      return [x * width, top + y * width];
    };
    const [hx, hy] = point(home);
    const focus = [...tags, ...pins].find(([, el]) => (el.button || el) === document.activeElement);
    area.replaceChildren(world);
    occupied = [];
    pins.clear();
    tags.clear();
    connectors.clear();
    const scene = svg(area, 'svg', { width, height, 'aria-hidden': true, fill: 'none' });
    const routes = svg(scene, 'g', { class: 'routes' });
    const leaders = svg(scene, 'g', { class: 'leaders' });
    const leader = (x, y, u, v, color = 'var(--leader)') =>
      svg(leaders, 'line', { x1: x, y1: y, x2: u, y2: v, stroke: color });

    // On narrow maps Sydney's marker sits between the two Hong Kong labels.
    const offsets = { MIT: 12, 'ETH Zürich': 68, CityUHK: 10, UIUC: -16, UZH: 35, HKBU: width * 0.11 + 28 };
    const bends = { MIT: 0.214, 'ETH Zürich': 0.053, Peking: 0.034, 'U. Sydney': 0.093,
      'U. Tokyo': 0.065, 'TU/e': 0.099, KAIST: 0.045, CityUHK: 0.021, UIUC: 0.253 };

    function labelPosition(key) {
      if (singapore[key]) {
        const [dx, dy] = singapore[key];
        return [hx + dx, hy + dy];
      }
      const [dx, dy, sx, sy] = labels[key];
      if (!narrow) return [dx * width, dy * height];
      return [sx * width, sy ? (sy < 0 ? height + sy : sy) : hy + offsets[key]];
    }

    function addLabel(key, x, y) {
      const item = institutions.get(key), isHome = key === directory.home;
      const tag = mapButton(isHome && !narrow ? key + ' · ' + item.city : key, 'tag', item.name,
        () => select(active === key ? null : key));
      tag.classList.toggle('home', isHome);
      tags.set(key, tag);
      const [left, v] = labelPosition(key);
      const rx = tag.offsetWidth / 2, ry = tag.offsetHeight / 2;
      const u = Math.min(width - rx - 4, Math.max(rx + 4, left));
      place(tag, u, v);
      occupied.push({ x: u, y: v, rx, ry });
      const r = Math.min(rx / Math.abs(u - x), ry / Math.abs(v - y), 1);
      const color = isHome ? 'var(--hot)' : 'var(--leader)';
      connectors.set(key, leader(x, y, u - (u - x) * r, v - (v - y) * r, color));
      // Keep the additional Singapore affiliations from covering a campus connector.
      if (singapore[key]) {
        occupied.push({ x: (x + u) / 2, y: (y + v) / 2, rx: 1, ry: 1 });
      }
    }

    const groups = locations(point, narrow, singapore);
    for (const group of groups) {
      if (group.keys.includes(directory.home)) {
        group.keys = [directory.home, ...group.keys.filter(key => key !== directory.home)];
        group.x = hx;
        group.y = hy;
      }
      if (group.named) for (const key of group.keys) addLabel(key, group.x, group.y);
    }
    for (const { keys, named, x: cx, y: cy } of groups) {
      const first = keys[0], isHome = keys.includes(directory.home);
      const [x, y] = named ? [cx, cy] : freeSpace(cx, cy, 10, 10, occupied) || [cx, cy];
      if (Math.hypot(x - cx, y - cy) > 6) leader(cx, cy, x, y);
      const name = keys.map(key => institutions.get(key).name).join(', ');
      const button = mapButton('', 'location', name + ' • ' + keys.length + (keys.length === 1 ? ' affiliation' : ' affiliations'),
        () => select(keys.includes(active) ? null : first));
      button.classList.toggle('home', isHome);
      place(button, x, y);
      occupied.push({ x, y, rx: 10, ry: 10 });
      const pin = { keys, x, y, button };
      for (const key of keys) pins.set(key, pin);
      if (isHome) continue;
      const rise = bends[first] ?? Math.max(0.012, Math.abs(hx - x) / width * 0.36 + (pins.size % 4 - 1.5) * 0.018);
      const u = (hx + x) / 2 + (x > hx ? -0.019 : 0.012) * width;
      const v = Math.min(hy, y) - width * rise;
      pin.route = svg(routes, 'path', { d: 'M' + hx + ',' + hy + ' Q' + u + ',' + v + ' ' + x + ',' + y });
    }
    select(active, false);
    if (focus) (focus[1].button ? pins.get(focus[0]).button : tags.get(focus[0])).focus({ preventScroll: true });
  }

  const toggle = root.querySelector('.coi-head');
  const action = toggle.querySelector('.coi-action');
  const panel = root.querySelector('#coi-map');
  let world;

  function resize() {
    root.classList.toggle('narrow', root.clientWidth < 590);
    if (panel.hidden || !world || !area.clientWidth) return;
    width = area.clientWidth;
    layout(world);
  }

  // Load the geography only on the first expansion. Keep it for subsequent visits.
  toggle.addEventListener('click', async () => {
    const open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', open);
    action.textContent = open ? 'Hide map' : 'Show map';
    if (!open) {
      if (active) select(null);
      return;
    }
    if (!world && !area.hasAttribute('aria-busy')) {
      area.setAttribute('aria-busy', 'true');
      area.textContent = 'Loading map…';
      try {
        const response = await fetch(root.dataset.world);
        if (!response.ok) throw new Error('Map data unavailable');
        world = drawWorld(await response.json());
      } catch (error) {
        area.textContent = 'Map unavailable. Close and reopen to retry.';
        console.warn('Could not display the coauthor map', error);
        return;
      } finally {
        area.removeAttribute('aria-busy');
      }
    }
    if (panel.hidden || !world) return;
    resize();
    root.scrollIntoView({ block: 'nearest' });
  });

  root.hidden = false;
  resize();
  if (location.hash === '#coi') root.scrollIntoView({ block: 'center' });
  new ResizeObserver(() => {
    if (root.clientWidth !== width) resize();
  }).observe(root);
  document.fonts.ready.then(resize);
})();
