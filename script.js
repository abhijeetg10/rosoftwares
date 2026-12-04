// RO SOFTWARES - Clean, Lightweight Interactions & Theme Management

document.addEventListener('DOMContentLoaded', () => {

  // 1. Dual Theme Switcher (Dark & White / Light)
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeIcon = document.getElementById('themeIcon');
  const root = document.documentElement;

  // Retrieve saved preference or default to dark
  const currentTheme = localStorage.getItem('ro_theme') || 'dark';
  applyTheme(currentTheme);

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    localStorage.setItem('ro_theme', theme);

    if (themeIcon) {
      if (theme === 'light') {
        themeIcon.classList.remove('fa-moon');
        themeIcon.classList.add('fa-sun');
      } else {
        themeIcon.classList.remove('fa-sun');
        themeIcon.classList.add('fa-moon');
      }
    }
  }

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const active = root.getAttribute('data-theme') || 'dark';
      const target = active === 'dark' ? 'light' : 'dark';
      applyTheme(target);
    });
  }

  // 2. Mobile Menu Toggle & Backdrop
  const mobileBtn = document.getElementById('mobileMenuBtn');
  const navLinks = document.getElementById('navLinks');
  const navBackdrop = document.getElementById('navBackdrop');

  function closeMobileMenu() {
    if (navLinks) navLinks.classList.remove('open');
    if (navBackdrop) navBackdrop.classList.remove('active');
    if (mobileBtn) {
      mobileBtn.setAttribute('aria-expanded', 'false');
      const icon = mobileBtn.querySelector('i');
      if (icon) {
        icon.classList.add('fa-bars');
        icon.classList.remove('fa-xmark');
      }
    }
    document.body.classList.remove('menu-open');
  }

  function openMobileMenu() {
    if (navLinks) navLinks.classList.add('open');
    if (navBackdrop) navBackdrop.classList.add('active');
    if (mobileBtn) {
      mobileBtn.setAttribute('aria-expanded', 'true');
      const icon = mobileBtn.querySelector('i');
      if (icon) {
        icon.classList.remove('fa-bars');
        icon.classList.add('fa-xmark');
      }
    }
    document.body.classList.add('menu-open');
  }

  if (mobileBtn && navLinks) {
    mobileBtn.addEventListener('click', () => {
      const isOpen = navLinks.classList.contains('open');
      if (isOpen) {
        closeMobileMenu();
      } else {
        openMobileMenu();
      }
    });

    if (navBackdrop) {
      navBackdrop.addEventListener('click', closeMobileMenu);
    }

    // Close on link click inside drawer
    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', closeMobileMenu);
    });
  }

  // 3. Contact Form Submission (Saved to SQLite via /api/inquiries)
  const contactForm = document.getElementById('contactForm');
  const submitBtn = document.getElementById('formSubmitBtn');
  const feedback = document.getElementById('formFeedback');
  const contactError = document.getElementById('formError');
  const contactErrorText = document.getElementById('formErrorText');

  if (contactForm && submitBtn) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (feedback) feedback.classList.add('hidden');
      if (contactError) contactError.classList.add('hidden');

      const originalText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending Message...';

      const payload = {
        name: document.getElementById('name')?.value.trim() || '',
        email: document.getElementById('email')?.value.trim() || '',
        phone: document.getElementById('phone')?.value.trim() || '',
        project_type: document.getElementById('projectType')?.value || 'custom',
        message: document.getElementById('message')?.value.trim() || ''
      };

      try {
        const res = await fetch('/api/inquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Unable to send your message right now.');
        }

        if (feedback) feedback.classList.remove('hidden');
        contactForm.reset();

        setTimeout(() => {
          if (feedback) feedback.classList.add('hidden');
        }, 7000);
      } catch (err) {
        if (contactError && contactErrorText) {
          contactErrorText.textContent = err.message || 'Network error. Please try again.';
          contactError.classList.remove('hidden');
        }
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
      }
    });
  }

  // 3B. Course & Internship Registration Form (/api/registrations)
  const regForm = document.getElementById('registrationForm');
  const regSubmitBtn = document.getElementById('regSubmitBtn');
  const regFeedback = document.getElementById('regFeedback');
  const regFeedbackText = document.getElementById('regFeedbackText');
  const regError = document.getElementById('regError');
  const regErrorText = document.getElementById('regErrorText');
  const enrollmentTypeGroup = document.getElementById('enrollmentTypeGroup');
  const programRadios = document.querySelectorAll('input[name="program"]');
  const selectProgramBtns = document.querySelectorAll('.select-program-btn');

  function syncProgramFields() {
    const checked = document.querySelector('input[name="program"]:checked');
    const selectedProgram = checked ? checked.value : 'genai-2027';
    if (enrollmentTypeGroup) {
      enrollmentTypeGroup.classList.toggle('hidden', selectedProgram !== 'genai-2027');
    }
  }

  programRadios.forEach((radio) => {
    radio.addEventListener('change', syncProgramFields);
  });
  syncProgramFields();

  selectProgramBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetProgram = btn.getAttribute('data-program');
      const targetRadio = document.querySelector(`input[name="program"][value="${targetProgram}"]`);
      if (targetRadio) {
        targetRadio.checked = true;
        syncProgramFields();
      }
      const registerSection = document.getElementById('register');
      if (registerSection) {
        registerSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      const nameInput = document.getElementById('regFullName');
      if (nameInput) {
        setTimeout(() => nameInput.focus({ preventScroll: true }), 450);
      }
    });
  });

  if (regForm && regSubmitBtn) {
    regForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (regFeedback) regFeedback.classList.add('hidden');
      if (regError) regError.classList.add('hidden');

      const checkedProgram = document.querySelector('input[name="program"]:checked');
      const selectedProgram = checkedProgram ? checkedProgram.value : 'genai-2027';

      const payload = {
        program: selectedProgram,
        enrollment_type: selectedProgram === 'genai-2027'
          ? (document.getElementById('regEnrollmentType')?.value || 'individual')
          : 'standard',
        full_name: document.getElementById('regFullName')?.value.trim() || '',
        phone: document.getElementById('regPhone')?.value.trim() || '',
        email: document.getElementById('regEmail')?.value.trim() || '',
        city: document.getElementById('regCity')?.value.trim() || '',
        college: document.getElementById('regCollege')?.value.trim() || '',
        qualification: document.getElementById('regQualification')?.value || '',
        notes: document.getElementById('regNotes')?.value.trim() || ''
      };

      const originalText = regSubmitBtn.innerHTML;
      regSubmitBtn.disabled = true;
      regSubmitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Submitting Registration...';

      try {
        const res = await fetch('/api/registrations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Registration failed. Please check your details.');
        }

        const reg = data.registration;
        if (regFeedback && regFeedbackText) {
          regFeedbackText.innerHTML = '';
          const titleLine = document.createElement('strong');
          titleLine.textContent = `Registration Confirmed! ID: ${reg.reg_code}`;
          const detailLine = document.createElement('div');
          detailLine.textContent = `You are registered for ${reg.program_title} (${reg.fee_label}). Our team will contact you shortly on ${reg.phone}.`;
          regFeedbackText.appendChild(titleLine);
          regFeedbackText.appendChild(detailLine);
          regFeedback.classList.remove('hidden');
        }

        regForm.reset();
        const restoreRadio = document.querySelector(`input[name="program"][value="${selectedProgram}"]`);
        if (restoreRadio) restoreRadio.checked = true;
        syncProgramFields();
      } catch (err) {
        if (regError && regErrorText) {
          regErrorText.textContent = err.message || 'Network error. Please try again.';
          regError.classList.remove('hidden');
        }
      } finally {
        regSubmitBtn.disabled = false;
        regSubmitBtn.innerHTML = originalText;
      }
    });
  }

  // 4. Dynamic Year
  const yearEl = document.getElementById('currentYear');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // 5. Interactive Project Screenshot Switchers & Lightbox Modal (Gym & Team Tameer)
  const screensWrappers = document.querySelectorAll('.project-screens-wrapper');
  const lightbox = document.getElementById('imageLightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxCaption = document.getElementById('lightboxCaption');
  const lightboxClose = document.getElementById('lightboxCloseBtn');
  const lightboxBackdrop = document.getElementById('lightboxBackdrop');

  function openLightbox(src, caption) {
    if (lightbox && lightboxImg) {
      lightboxImg.src = src;
      if (lightboxCaption) lightboxCaption.textContent = caption || 'Project Screenshot';
      lightbox.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeLightbox() {
    if (lightbox) {
      lightbox.classList.remove('active');
      document.body.style.overflow = '';
    }
  }

  screensWrappers.forEach(wrapper => {
    const mainImg = wrapper.querySelector('.active-preview-img');
    const displayBox = wrapper.querySelector('.screen-display');
    const tabs = wrapper.querySelectorAll('.thumb-tab');

    let currentCaption = tabs[0] ? tabs[0].getAttribute('data-caption') : 'Project Screenshot';

    tabs.forEach(tab => {
      tab.addEventListener('click', (e) => {
        e.stopPropagation();
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        const newSrc = tab.getAttribute('data-src');
        currentCaption = tab.getAttribute('data-caption') || 'Project Screenshot';

        if (mainImg) {
          mainImg.style.opacity = '0.35';
          setTimeout(() => {
            mainImg.src = newSrc;
            mainImg.style.opacity = '1';
          }, 150);
        }
      });
    });

    if (displayBox && mainImg) {
      displayBox.addEventListener('click', () => {
        openLightbox(mainImg.src, currentCaption);
      });
    }
  });

  if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
  if (lightboxBackdrop) lightboxBackdrop.addEventListener('click', closeLightbox);

  // 5B. Interactive Program Card Tabs (GenAI & Internship Cards)
  document.querySelectorAll('[data-card-tabs]').forEach((wrap) => {
    const tabBtns = wrap.querySelectorAll('.program-tab-btn');
    const tabPanes = wrap.querySelectorAll('.program-tab-pane');

    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-tab-target');
        tabBtns.forEach((b) => b.classList.remove('active'));
        tabPanes.forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        const targetPane = targetId ? wrap.querySelector(`#${targetId}`) : null;
        if (targetPane) targetPane.classList.add('active');
      });
    });
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
  });

  // 6. Interactive Team Category Filter Tabs
  const teamFilterBtns = document.querySelectorAll('.team-filter-btn');
  const teamCards = document.querySelectorAll('.team-card-compact');

  if (teamFilterBtns.length > 0 && teamCards.length > 0) {
    teamFilterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const targetFilter = btn.getAttribute('data-filter');

        // Update active tab state
        teamFilterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        // Filter team cards with smooth animation
        teamCards.forEach(card => {
          const cat = card.getAttribute('data-category');
          if (targetFilter === 'all' || targetFilter === cat) {
            card.classList.remove('is-hidden');
            card.style.opacity = '0';
            card.style.transform = 'translateY(6px)';
            setTimeout(() => {
              card.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
              card.style.opacity = '1';
              card.style.transform = 'translateY(0)';
            }, 20);
          } else {
            card.classList.add('is-hidden');
          }
        });
      });
    });
  }
});
