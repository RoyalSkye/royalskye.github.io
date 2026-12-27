(() => {
  'use strict';

  // Keep the full Markdown news list readable when JavaScript is disabled.
  const heading = document.querySelector('#news');
  const news = document.querySelector('#news + ul');
  const limit = 6;
  if (news && news.children.length > limit) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    news.id = 'news-items';
    toggle.setAttribute('aria-controls', news.id);
    heading.append(toggle);
    const older = Array.from(news.children).slice(limit);
    function expand(open) {
      older.forEach(item => { item.hidden = !open; });
      toggle.setAttribute('aria-expanded', open);
      toggle.textContent = open ? 'Show less' : 'Show all';
    }
    toggle.onclick = () => expand(toggle.getAttribute('aria-expanded') !== 'true');
    expand(false);
  }

  const library = document.querySelector('.papers');
  const filters = library.querySelector('.papers__filters');
  if (filters) {
    const params = new URLSearchParams(location.search);
    const views = document.querySelector('.papers__views');
    const defaultView = library.dataset.view;
    if (views) {
      const buttons = Array.from(views.querySelectorAll('[data-view]'));
      function selectView(view) {
        library.dataset.view = view;
        buttons.forEach(button => button.setAttribute('aria-pressed', button.dataset.view === view));
      }
      const requested = buttons.find(button => button.dataset.view === params.get('view'));
      selectView(requested ? requested.dataset.view : defaultView);
      buttons.forEach(button => {
        button.onclick = () => {
          selectView(button.dataset.view);
          render();
        };
      });
      views.hidden = false;
    }
    const topics = Array.from(filters.querySelectorAll('[data-topic]'));
    const query = filters.querySelector('input');
    const year = filters.querySelector('[name=year]');
    const type = filters.querySelector('[name=type]');
    const reset = filters.querySelector('.papers__summary button');
    const status = filters.querySelector('[role=status]');
    const entries = Array.from(library.querySelectorAll('.paper'), paper => {
      const topic = topics.find(item => item.dataset.topic === paper.dataset.topic);
      const text = ['h3', '.paper__authors', '.paper__badge'].map(selector =>
        paper.querySelector(selector)?.textContent || '');
      text.push(paper.dataset.venue, topic?.textContent, topic?.dataset.keywords);
      return { paper, search: text.join(' ').toLowerCase() };
    });
    const reviewTotal = entries.filter(({ paper }) => paper.dataset.type === 'review').length;

    let active = topics.find(item => item.dataset.topic === params.get('topic')) || topics[0];
    query.value = params.get('q') || '';
    for (const select of [year, type]) {
      select.value = params.get(select.name) || '';
      if (select.selectedIndex < 0) select.selectedIndex = 0;
      select.onchange = render;
    }

    function render() {
      topics.forEach(button => button.setAttribute('aria-pressed', button === active));
      // Unpublished manuscripts have no publication year.
      const reviewing = type.value === 'review';
      if (reviewing) year.value = '';
      year.disabled = reviewing;
      const topic = active.dataset.topic;
      const q = query.value.trim();
      const words = q.toLowerCase().split(/\s+/);
      let matches = 0;
      let previousYear;
      for (const { paper, search } of entries) {
        const data = paper.dataset;
        paper.hidden = !((!topic || topic === data.topic) &&
          (!year.value || year.value === data.year) &&
          (type.value ? type.value === data.type : data.type !== 'review') &&
          words.every(word => search.includes(word)));
        // Filtering may change which paper introduces a year on the timeline.
        paper.toggleAttribute('data-year-start', !paper.hidden && !!data.year && data.year !== previousYear);
        if (!paper.hidden) {
          matches++;
          previousYear = data.year;
        }
      }
      for (const group of library.querySelectorAll('section')) {
        group.hidden = !group.querySelector('.paper:not([hidden])');
      }
      const total = reviewing ? reviewTotal : entries.length - reviewTotal;
      const filtered = Boolean(topic || year.value || q || (type.value && !reviewing));
      const noun = reviewing ? 'manuscript' : 'publication';
      if (matches) {
        const count = document.createElement('strong');
        count.textContent = matches;
        const suffix = total === 1 ? noun : noun + 's';
        status.replaceChildren(count, filtered ? ` of ${total} ${suffix}` : ` ${suffix}`);
      } else {
        status.textContent = `No matching ${noun}s`;
      }
      reset.hidden = !(filtered || reviewing);
      const url = new URL(location.href);
      const view = library.dataset.view === defaultView ? '' : library.dataset.view;
      for (const [key, value] of Object.entries({ topic, year: year.value, type: type.value, q, view })) {
        if (value) url.searchParams.set(key, value);
        else url.searchParams.delete(key);
      }
      if (url.href !== location.href) history.replaceState(null, '', url);
    }

    query.oninput = render;
    topics.forEach(button => {
      button.onclick = () => { active = button; render(); };
    });
    reset.onclick = () => {
      active = topics[0];
      query.value = year.value = type.value = '';
      render();
      active.focus();
    };
    render();
    filters.hidden = false;
  }

  const dialog = library.querySelector('dialog');
  if (!dialog.showModal) return;
  const figure = dialog.querySelector('figure');
  const bib = dialog.querySelector('.papers__citation');
  const copy = bib.querySelector('button');
  const download = bib.querySelector('a');
  const pre = bib.querySelector('pre');
  function openDialog(title, showFigure) {
    dialog.querySelector('strong').textContent = title;
    if (figure) figure.hidden = !showFigure;
    bib.hidden = showFigure;
    dialog.showModal();
  }
  dialog.querySelector('header button').onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };

  for (const link of library.querySelectorAll('.paper__figure')) {
    link.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      const image = link.querySelector('img');
      figure.querySelector('img').src = link.href;
      figure.querySelector('img').alt = image.alt;
      figure.querySelector('figcaption').textContent = image.alt;
      openDialog(link.closest('.paper').querySelector('h3').textContent, true);
    };
  }

  for (const button of library.querySelectorAll('.paper__links button')) {
    button.hidden = false;
    button.onclick = () => {
      const paper = button.closest('.paper');
      const { type, venue, arxiv, arxivClass } = paper.dataset;
      // The YYMM prefix dates the preprint without adding a publication year to the filters.
      const year = arxiv ? '20' + arxiv.slice(0, 2) : paper.dataset.year;
      const title = paper.querySelector('h3').textContent;
      const authors = paper.querySelector('.paper__authors').textContent.replace(/[*†]/g, '').split(', ');
      const key = (authors[0].split(' ').pop() + year + title.split(/\W/)[0]).toLowerCase();
      const journal = type === 'journal';
      const entryType = arxiv ? 'misc' : journal ? 'article' : 'inproceedings';
      const fields = [
        '  title = {{' + title + '}}',
        '  author = {' + authors.join(' and ') + '}',
        '  year = {' + year + '}'
      ];
      if (arxiv) {
        fields.push('  eprint = {' + arxiv + '}', '  archivePrefix = {arXiv}');
        if (arxivClass) fields.push('  primaryClass = {' + arxivClass + '}');
        fields.push('  url = {https://arxiv.org/abs/' + arxiv + '}');
      } else {
        fields.push('  ' + (journal ? 'journal' : 'booktitle') + ' = {' + venue.replace(/&/g, '\\&') + '}');
        const pdf = paper.querySelector('.paper__pdf');
        if (pdf) fields.push('  url = {' + pdf.href + '}');
      }
      pre.textContent = '@' + entryType + '{' + key + ',\n' + fields.join(',\n') + '\n}';
      download.href = 'data:application/x-bibtex;charset=utf-8,' + encodeURIComponent(pre.textContent + '\n');
      download.download = key + '.bib';
      copy.textContent = 'Copy BibTeX';
      openDialog('BibTeX', false);
    };
  }
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(pre.textContent);
      copy.textContent = 'Copied!';
    } catch {
      window.getSelection().selectAllChildren(pre);
      copy.textContent = 'Text selected';
    }
  };
})();
