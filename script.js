(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const css = getComputedStyle(document.documentElement);
  const main = $('main');

  /* The wall changes colour as you walk from room to room. */
  const wall = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) document.body.style.backgroundColor = css.getPropertyValue(`--wall-${e.target.dataset.wall}`);
    }
  }, { rootMargin: '-50% 0px -50% 0px' });
  $$('main [data-wall]').forEach((s) => wall.observe(s));

  /* Pictures fade up once. */
  const fade = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('is-in'); fade.unobserve(e.target); }
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  $$('.work__link, .designer__portrait, .studio__photo, .service .frame').forEach((el) => {
    el.classList.add('will-fade');
    fade.observe(el);
  });

  /* Menu */
  const toggle = $('.top__toggle');
  const menu = $('#menu');
  const setMenu = (open) => {
    menu.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open);
    toggle.textContent = open ? 'Close' : 'Menu';
    document.documentElement.style.overflow = open ? 'hidden' : '';
  };
  toggle.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
  });
  matchMedia('(min-width: 760px)').addEventListener('change', () => setMenu(false));

  const links = $$('a', menu);
  const here = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const link = links.find((a) => a.hash === `#${e.target.id}`);
      if (e.isIntersecting) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  }, { rootMargin: '-50% 0px -50% 0px' });
  links.forEach((a) => here.observe($(a.hash)));

  /* Enter the gallery: fade out, move, fade in. */
  $('[data-enter]').addEventListener('click', (e) => {
    if (calm.matches) return;
    e.preventDefault();
    main.classList.add('is-leaving');
    setTimeout(() => {
      history.pushState(null, '', '#designers');
      $('#designers').scrollIntoView();
      main.classList.remove('is-leaving');
    }, 450);
  });

  /* Project sheets. The address follows the open work, so Back closes it. */
  const sheets = $$('.sheet');
  const find = (hash) => sheets.find((d) => `#${d.id}` === hash);
  let opener = null;

  const sync = () => {
    const next = find(location.hash);
    const open = sheets.find((d) => d.open);
    if (open && open !== next) open.close();
    if (next && !next.open) {
      next.showModal();
      next.scrollTop = 0;
      $('.viewer__track', next).scrollLeft = 0;
    }
    if (!next && open && opener) { opener.focus({ preventScroll: true }); opener = null; }
  };
  const go = (hash, replace) => {
    history[replace ? 'replaceState' : 'pushState']({ sheet: !!find(hash) }, '', hash);
    sync();
  };
  const leave = (sheet) => {
    if (history.state && history.state.sheet) history.back();
    else go(`#room-${sheet.dataset.wall}`, true);
  };

  $$('.work__link').forEach((a) => a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    opener = a;
    go(a.hash);
  }));
  addEventListener('popstate', sync);

  sheets.forEach((sheet) => {
    sheet.addEventListener('cancel', (e) => { e.preventDefault(); leave(sheet); });
    $('[data-close]', sheet).addEventListener('click', (e) => { e.preventDefault(); leave(sheet); });
    $('[data-work]', sheet).addEventListener('click', (e) => {
      e.preventDefault();
      opener = $(`.work__link[href="${e.currentTarget.hash}"]`);
      go(e.currentTarget.hash, true);
    });
    $('[data-designer]', sheet).addEventListener('click', (e) => {
      e.preventDefault();
      $('#f-designer').value = e.currentTarget.dataset.designer;
      opener = null;
      go('#contact', true);
      $('#contact').scrollIntoView();
      $('#f-name').focus({ preventScroll: true });
    });

    const track = $('.viewer__track', sheet);
    const slides = $$('.slide', track);
    const [prev, next] = $$('[data-step]', sheet);
    const now = $('[data-now]', sheet);
    const index = () => Math.round(track.scrollLeft / track.clientWidth) || 0;
    const update = () => {
      const i = index();
      if (now.textContent !== String(i + 1)) now.textContent = i + 1;
      prev.disabled = i === 0;
      next.disabled = i === slides.length - 1;
    };
    const step = (n) => {
      const i = Math.max(0, Math.min(slides.length - 1, index() + n));
      track.scrollTo({ left: i * track.clientWidth, behavior: calm.matches ? 'auto' : 'smooth' });
    };
    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    track.addEventListener('scroll', update, { passive: true });
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); }
    });
    update();
  });
  sync();

  /* Demonstration form: checks the fields, sends nothing. */
  const form = $('#enquiry');
  const done = $('#done');
  const messages = {
    name: 'Add your name.',
    email: 'Add an email address, such as name@example.com.',
    type: 'Choose a type of project.',
    budget: 'Choose a budget, or “Not sure yet”.',
  };
  const check = (field) => {
    const bad = !field.checkValidity() || (field.required && !field.value.trim());
    field.setAttribute('aria-invalid', bad);
    $(`#e-${field.name}`).textContent = bad ? messages[field.name] : '';
    return !bad;
  };
  const required = $$('[required]', form);
  required.forEach((f) => f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') check(f); }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    done.textContent = '';
    const wrong = required.filter((f) => !check(f));
    if (wrong.length) { wrong[0].focus(); return; }
    const who = form.designer.value;
    done.textContent = `That works. In a real studio, ${who === 'No preference' ? 'one of the designers' : who} would now reply. This is a demonstration, so nothing was sent or stored.`;
    form.reset();
    done.focus();
  });
})();
