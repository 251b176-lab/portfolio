/*
  script.js - client-side interactivity
  Behaviors:
  - Theme toggle respecting prefers-color-scheme and persisting to localStorage
  - Accessible hamburger menu (focus trap)
  - Typewriter for tagline (configurable; reads data-tagline attribute)
  - IntersectionObserver animations for skill bars and reveal effects
  - Modal open/close with ESC handling and focus management
  - Smooth scroll with active-section highlight
  - Mock contact form validation & submission (no network send by default)
  - Lazy-load image support (uses loading="lazy" and srcset in HTML)
*/

/* ===== Utilities ===== */
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

/* ===== Theme Toggle ===== */
(function themeInit(){
  const root = document.documentElement;
  const toggle = document.getElementById('theme-toggle');
  const stored = localStorage.getItem('theme'); // 'dark' / 'light'
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;

  const getInitial = () => {
    if(stored) return stored;
    return prefersDark ? 'dark' : 'light';
  };

  const apply = (theme) => {
    if(theme === 'light') root.setAttribute('data-theme','light');
    else root.removeAttribute('data-theme');
    document.body.classList.toggle('theme-dark', theme !== 'light');
    toggle.setAttribute('aria-pressed', theme === 'light' ? 'false' : 'true');
  };

  let current = getInitial();
  apply(current);

  toggle.addEventListener('click', () => {
    current = (current === 'light') ? 'dark' : 'light';
    localStorage.setItem('theme', current);
    apply(current);
  });

  // react to system changes (user may switch OS setting)
  if(window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
      // only apply if user hasn't explicitly chosen (no stored value)
      if(!stored) {
        current = e.matches ? 'dark' : 'light';
        apply(current);
      }
    });
  }
})();

/* ===== Hamburger / mobile nav with focus trap ===== */
(function mobileNav(){
  const hamburger = document.getElementById('hamburger');
  const nav = document.getElementById('primary-nav');
  let focusable = [];
  let firstFocus = null, lastFocus = null;

  function openNav(){
    hamburger.setAttribute('aria-expanded','true');
    nav.style.display = 'block';
    nav.setAttribute('data-open','true');

    // gather focusable elements inside nav
    focusable = Array.from(nav.querySelectorAll('a,button,[tabindex]:not([tabindex="-1"])')).filter(el => !el.hasAttribute('disabled'));
    if(focusable.length){
      firstFocus = focusable[0];
      lastFocus = focusable[focusable.length -1];
      firstFocus.focus();
    }

    // simple key trap
    document.addEventListener('keydown', trap);
  }

  function closeNav(){
    hamburger.setAttribute('aria-expanded','false');
    nav.style.display = '';
    nav.removeAttribute('data-open');
    document.removeEventListener('keydown', trap);
    hamburger.focus();
  }

  function trap(e){
    if(e.key === 'Escape') return closeNav();
    if(e.key !== 'Tab') return;
    if(focusable.length === 0) return;

    if(e.shiftKey && document.activeElement === firstFocus){
      e.preventDefault();
      lastFocus.focus();
    } else if(!e.shiftKey && document.activeElement === lastFocus){
      e.preventDefault();
      firstFocus.focus();
    }
  }

  hamburger.addEventListener('click', () => {
    const open = hamburger.getAttribute('aria-expanded') === 'true';
    if(open) closeNav(); else openNav();
  });

  // ensure nav links close mobile nav when clicked (for single-page nav)
  nav.addEventListener('click', e => {
    if(e.target.tagName === 'A') closeNav();
  });
})();

/* ===== Typewriter Tagline ===== */
(function typewriter(){
  const el = document.getElementById('tagline');
  if(!el) return;
  const raw = el.getAttribute('data-tagline') || el.textContent || '';
  const text = raw.replace(/<!--.*-->/g,'').trim() || 'Welcome — <!-- TODO: add tagline -->';
  const speed = 36; // ms per char
  let idx = 0;
  el.textContent = '';
  el.setAttribute('aria-live','polite');

  function tick(){
    if(idx <= text.length){
      el.textContent = text.slice(0, idx);
      idx++;
      setTimeout(tick, speed);
    }
  }
  // start after small delay for polished feel
  setTimeout(tick, 300);
})();

/* ===== IntersectionObserver: animate skill bars & reveal elements ===== */
(function observeAnimations(){
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if(entry.isIntersecting){
        const el = entry.target;
        if(el.classList.contains('skill')){
          const fill = el.querySelector('.skill-fill');
          const percent = parseInt(el.getAttribute('data-proficiency') || '0', 10);
          fill.style.width = percent + '%';
          fill.setAttribute('aria-valuenow', percent);
        } else {
          el.style.opacity = 1;
          el.style.transform = 'translateY(0)';
        }
        io.unobserve(el);
      }
    });
  }, {threshold: 0.15});

  // observe each skill row
  $$('.skill').forEach(s => {
    const fill = s.querySelector('.skill-fill');
    // initial styles for animation
    s.style.opacity = 0;
    s.style.transform = 'translateY(8px)';
    io.observe(s);
  });

  // reveal other glass panels gracefully
  $$('.glass').forEach(panel => {
    panel.style.opacity = 0;
    panel.style.transform = 'translateY(8px)';
    io.observe(panel);
  });
})();

/* ===== Modal (project details) ===== */
(function projectModal(){
  const modal = document.getElementById('project-modal');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalLive = document.getElementById('modal-live');
  const modalRepo = document.getElementById('modal-repo');
  const closeBtn = modal.querySelector('.modal-close');
  const backdrop = modal.querySelector('.modal-backdrop');
  let lastFocused = null;

  function open(dataEl){
    lastFocused = document.activeElement;
    const title = dataEl.getAttribute('data-title') || 'Project title';
    const desc = dataEl.getAttribute('data-desc') || 'Description not provided. <!-- TODO: add project description -->';
    let links = {};
    try{ links = JSON.parse(dataEl.getAttribute('data-links') || '{}'); } catch(e){}
    modalTitle.textContent = title;
    modalBody.innerHTML = `<p>${desc}</p>`;
    modalLive.href = links.live || '#';
    modalRepo.href = links.repo || '#';
    modal.setAttribute('aria-hidden','false');
    modal.style.display = 'flex';

    // focus management
    closeBtn.focus();
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', escHandler);
  }

  function close(){
    modal.setAttribute('aria-hidden','true');
    modal.style.display = '';
    document.body.style.overflow = '';
    if(lastFocused) lastFocused.focus();
    document.removeEventListener('keydown', escHandler);
  }

  function escHandler(e){
    if(e.key === 'Escape') close();
  }

  // wire open buttons (delegation)
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.open-project');
    if(btn){
      const card = btn.closest('.project-card');
      if(card) open(card);
    }
  });

  // allow keyboard open (Enter) when focusing card itself
  document.addEventListener('keydown', (e) => {
    if(e.key === 'Enter' && document.activeElement && document.activeElement.classList.contains('project-card')){
      open(document.activeElement);
    }
  });

  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', close);
})();

/* ===== Smooth scroll & active section highlighting ===== */
(function navActive(){
  const sections = [ '#home','#about','#projects','#skills','#experience','#contact' ].map(s => document.querySelector(s)).filter(Boolean);
  const navLinks = $$('.nav-link');

  // smooth scroll for navigation anchors
  document.addEventListener('click', (e) => {
    if(e.target.matches('a[href^="#"]')){
      const href = e.target.getAttribute('href');
      if(href.startsWith('#')){
        const target = document.querySelector(href);
        if(target){
          e.preventDefault();
          target.scrollIntoView({behavior:'smooth',block:'start'});
          history.replaceState(null,'',href);
        }
      }
    }
  });

  // IntersectionObserver for active section
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if(entry.isIntersecting){
        const id = entry.target.id;
        navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + id));
      }
    });
  }, {threshold:0.45});

  sections.forEach(s => obs.observe(s));
})();

/* ===== Contact form validation & mock submit ===== */
(function contactForm(){
  const form = document.getElementById('contact-form');
  if(!form) return;
  const status = document.getElementById('form-status');
  const nameEl = document.getElementById('name');
  const emailEl = document.getElementById('email');
  const msgEl = document.getElementById('message');

  const validators = {
    name: v => v && v.trim().length >= 2,
    email: v => /^\S+@\S+\.\S+$/.test(v),
    message: v => v && v.trim().length >= 10
  };

  function showError(el, msg){
    const err = document.getElementById('error-' + el.id);
    if(err) err.textContent = msg;
    el.setAttribute('aria-invalid', 'true');
  }
  function clearError(el){
    const err = document.getElementById('error-' + el.id);
    if(err) err.textContent = '';
    el.removeAttribute('aria-invalid');
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let valid = true;

    if(!validators.name(nameEl.value)) { showError(nameEl, 'Please enter your name (2+ characters).'); valid=false } else clearError(nameEl);
    if(!validators.email(emailEl.value)) { showError(emailEl, 'Please provide a valid email.'); valid=false } else clearError(emailEl);
    if(!validators.message(msgEl.value)) { showError(msgEl, 'Message is too short (10+ chars).'); valid=false } else clearError(msgEl);

    if(!valid){
      status.textContent = 'Please fix validation errors above.';
      return;
    }

    // Mock submit: show success message and reset. No network by default.
    status.textContent = 'Sending...';

    // Example: to send to a server, replace URL below and uncomment fetch call.
    /*
    fetch('https://your-server.example/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: nameEl.value,
        email: emailEl.value,
        message: msgEl.value
      })
    }).then(res => res.json()).then(data => {
      status.textContent = 'Message sent — thank you!';
      form.reset();
    }).catch(err => {
      status.textContent = 'Error sending message. Please try again later.';
    });
    */

    // Simulate network latency for UX
    setTimeout(() => {
      status.textContent = 'Message saved locally (mock send). Thank you!';
      form.reset();
    }, 700);
  });
})();

/* ===== Misc: attach year in footer ===== */
(function footerYear(){
  const y = new Date().getFullYear();
  const el = document.getElementById('year');
  if(el) el.textContent = y;
})();
