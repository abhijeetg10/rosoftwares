// RO SOFTWARES — Client Interactions, Forms & Accessible UI

document.addEventListener('DOMContentLoaded', () => {
  // 0. Preserve old Home anchor links (#programs, #register) -> /programs.html
  if (window.location.pathname === '/' || window.location.pathname === '/index.html') {
    if (window.location.hash === '#programs') {
      window.location.replace('/programs.html');
      return;
    }
    if (window.location.hash === '#register') {
      window.location.replace('/programs.html#register');
      return;
    }
  }

  // 0B. Light / Dark Theme Switcher
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const rootEl = document.documentElement;
  const moonSvg = '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  const sunSvg = '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';

  function applyTheme(theme) {
    const isDark = theme === 'dark';
    rootEl.setAttribute('data-theme', isDark ? 'dark' : 'light');
    try { localStorage.setItem('ro_theme', isDark ? 'dark' : 'light'); } catch {}
    if (themeToggleBtn) {
      themeToggleBtn.setAttribute('aria-pressed', String(isDark));
      themeToggleBtn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      themeToggleBtn.innerHTML = isDark ? sunSvg : moonSvg;
    }
  }

  let savedTheme = 'light';
  try { savedTheme = localStorage.getItem('ro_theme') || 'light'; } catch {}
  applyTheme(savedTheme);

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const next = rootEl.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });
  }

  // 1. Mobile Menu Toggle & Backdrop
  const mobileBtn = document.getElementById('mobileMenuBtn');
  const navLinks = document.getElementById('navLinks');
  const navBackdrop = document.getElementById('navBackdrop');

  const menuIconSvg =
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>';
  const closeIconSvg =
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

  function closeMobileMenu({ returnFocus = false } = {}) {
    if (navLinks) navLinks.classList.remove('open');
    if (navBackdrop) navBackdrop.classList.remove('active');
    if (mobileBtn) {
      mobileBtn.setAttribute('aria-expanded', 'false');
      mobileBtn.setAttribute('aria-label', 'Open menu');
      mobileBtn.innerHTML = menuIconSvg;
      if (returnFocus) mobileBtn.focus();
    }
    document.body.classList.remove('menu-open');
  }

  function openMobileMenu() {
    if (navLinks) navLinks.classList.add('open');
    if (navBackdrop) navBackdrop.classList.add('active');
    if (mobileBtn) {
      mobileBtn.setAttribute('aria-expanded', 'true');
      mobileBtn.setAttribute('aria-label', 'Close menu');
      mobileBtn.innerHTML = closeIconSvg;
    }
    document.body.classList.add('menu-open');
  }

  if (mobileBtn && navLinks) {
    mobileBtn.addEventListener('click', () => {
      if (navLinks.classList.contains('open')) {
        closeMobileMenu();
      } else {
        openMobileMenu();
      }
    });

    if (navBackdrop) {
      navBackdrop.addEventListener('click', () => closeMobileMenu());
    }

    navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => closeMobileMenu());
    });
  }

  // 2. Dynamic Past-Date Guard for Program Start Dates
  const todayIso = new Date().toISOString().slice(0, 10);
  document.querySelectorAll('[data-start-date]').forEach((el) => {
    const startIso = el.getAttribute('data-start-date');
    if (startIso && startIso < todayIso) {
      if (el.classList.contains('program-status')) {
        el.textContent = 'Next batch dates announced soon';
      } else if (el.classList.contains('spec-val')) {
        el.textContent = 'Next batch opening soon';
      } else if (el.classList.contains('pro-sub')) {
        el.textContent = '10 Days • Live Online • ₹999 / ₹799';
      } else {
        el.textContent = 'Next cohort • 1.5 hrs/day';
      }
    }
  });

  // Helper: Inline Field Validation
  function setFieldError(inputEl, hasErr) {
    if (!inputEl) return;
    const group = inputEl.closest('.form-group');
    if (group) group.classList.toggle('has-error', hasErr);
  }

  function isValidEmail(val) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  }

  function isValidPhone(val) {
    const digits = val.replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15;
  }

  // 3. Contact Form Submission (/api/inquiries)
  const contactForm = document.getElementById('contactForm');
  const submitBtn = document.getElementById('formSubmitBtn');
  const feedback = document.getElementById('formFeedback');
  const contactError = document.getElementById('formError');
  const contactErrorText = document.getElementById('formErrorText');

  if (contactForm && submitBtn) {
    const nameInput = document.getElementById('name');
    const emailInput = document.getElementById('email');
    const msgInput = document.getElementById('message');

    [nameInput, emailInput, msgInput].forEach((el) => {
      if (el) {
        el.addEventListener('input', () => setFieldError(el, false));
      }
    });

    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (feedback) feedback.classList.add('hidden');
      if (contactError) contactError.classList.add('hidden');

      const nameVal = nameInput?.value.trim() || '';
      const emailVal = emailInput?.value.trim() || '';
      const phoneVal = document.getElementById('phone')?.value.trim() || '';
      const projectTypeVal = document.getElementById('projectType')?.value || 'custom';
      const msgVal = msgInput?.value.trim() || '';

      let invalid = false;
      if (nameVal.length < 2) {
        setFieldError(nameInput, true);
        invalid = true;
      }
      if (!isValidEmail(emailVal)) {
        setFieldError(emailInput, true);
        invalid = true;
      }
      if (msgVal.length < 3) {
        setFieldError(msgInput, true);
        invalid = true;
      }
      if (invalid) return;

      const originalHtml = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending Message...';

      try {
        const res = await fetch('/api/inquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: nameVal,
            email: emailVal,
            phone: phoneVal,
            project_type: projectTypeVal,
            message: msgVal
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Unable to send your message right now.');
        }

        if (feedback) feedback.classList.remove('hidden');
        contactForm.reset();
      } catch (err) {
        if (contactError && contactErrorText) {
          contactErrorText.textContent = err.message || 'Network error. Please try again.';
          contactError.classList.remove('hidden');
        }
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHtml;
      }
    });
  }

  // 4. Course & Internship Registration Form (/api/registrations)
  const regForm = document.getElementById('registrationForm');
  const regSubmitBtn = document.getElementById('regSubmitBtn');
  const regFeedback = document.getElementById('regFeedback');
  const regFeedbackText = document.getElementById('regFeedbackText');
  const regError = document.getElementById('regError');
  const regErrorText = document.getElementById('regErrorText');
  const enrollmentTypeGroup = document.getElementById('enrollmentTypeGroup');
  const internshipBatchGroup = document.getElementById('internshipBatchGroup');
  const isJdbcCheckbox = document.getElementById('regIsJdbcBatch');
  const jdbcFieldsGroup = document.getElementById('jdbcFieldsGroup');
  const jdbcBatchNameInput = document.getElementById('regJdbcBatchName');
  const jdbcRollNoInput = document.getElementById('regJdbcRollNo');
  const jdbcDiscountAmount = document.getElementById('jdbcDiscountAmount');
  const internshipFinalFee = document.getElementById('internshipFinalFee');
  const regEnrollmentType = document.getElementById('regEnrollmentType');
  const genaiFinalFee = document.getElementById('genaiFinalFee');
  const programRadios = document.querySelectorAll('input[name="program"]');
  const selectProgramBtns = document.querySelectorAll('.select-program-btn');
  const openRegisterBtns = document.querySelectorAll('[data-open-register]');
  const registerModal = document.getElementById('registerModal');
  const registerModalBody = document.getElementById('registerModalBody');
  const registerModalBackdrop = document.getElementById('registerModalBackdrop');
  const registerModalCloseBtn = document.getElementById('registerModalCloseBtn');
  const registerModalTitle = document.getElementById('registerModalTitle');
  const registerModalSub = document.getElementById('registerModalSub');
  const regInlineMount = document.getElementById('regInlineMount');
  const regFormCard = document.getElementById('regFormCard');
  let lastRegTriggerEl = null;

  function syncGenaiFee() {
    if (!genaiFinalFee || !regEnrollmentType) return;
    genaiFinalFee.textContent = regEnrollmentType.value === 'group_10_plus' ? '₹799 / student' : '₹999';
  }

  function syncModalHeading(selectedProgram) {
    if (!registerModalTitle || !registerModalSub) return;
    if (selectedProgram === 'internship-java-fullstack') {
      registerModalTitle.textContent = 'Register for 6-Month Internship';
      registerModalSub.textContent = 'RecPro Java Full Stack Industrial Internship (₹7,500 • ₹6,375 JDBC Batch)';
    } else {
      registerModalTitle.textContent = 'Register for GenAI 2027';
      registerModalSub.textContent = '10-day live online Generative AI Crash Course (₹999 Individual • ₹799 Group)';
    }
  }

  function syncJdbcDiscount() {
    const isInternship = !internshipBatchGroup?.classList.contains('hidden');
    const isJdbc = Boolean(isJdbcCheckbox && isJdbcCheckbox.checked);
    if (jdbcFieldsGroup) jdbcFieldsGroup.classList.toggle('hidden', !isJdbc);
    if (jdbcBatchNameInput) jdbcBatchNameInput.required = isInternship && isJdbc;
    if (jdbcRollNoInput) jdbcRollNoInput.required = isInternship && isJdbc;
    if (jdbcDiscountAmount) jdbcDiscountAmount.textContent = isJdbc ? '- ₹1,125' : '- ₹0';
    if (internshipFinalFee) internshipFinalFee.textContent = isJdbc ? '₹6,375' : '₹7,500';
    if (!isJdbc) {
      setFieldError(jdbcBatchNameInput, false);
      setFieldError(jdbcRollNoInput, false);
    }
  }

  function syncProgramFields() {
    const checked = document.querySelector('input[name="program"]:checked');
    const selectedProgram = checked ? checked.value : 'genai-2027';
    if (enrollmentTypeGroup) {
      enrollmentTypeGroup.classList.toggle('hidden', selectedProgram !== 'genai-2027');
    }
    if (internshipBatchGroup) {
      internshipBatchGroup.classList.toggle('hidden', selectedProgram !== 'internship-java-fullstack');
    }
    syncGenaiFee();
    syncJdbcDiscount();
    syncModalHeading(selectedProgram);
  }

  function openRegisterModal(targetProgram, triggerEl) {
    if (targetProgram) {
      const targetRadio = document.querySelector(`input[name="program"][value="${targetProgram}"]`);
      if (targetRadio) targetRadio.checked = true;
    }
    syncProgramFields();

    if (!registerModal || !registerModalBody || !regFormCard) {
      const registerSection = document.getElementById('register');
      if (registerSection) {
        registerSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    lastRegTriggerEl = triggerEl || document.activeElement;
    if (!registerModalBody.contains(regFormCard)) {
      registerModalBody.appendChild(regFormCard);
    }
    registerModalBody.scrollTop = 0;
    registerModal.classList.add('active');
    registerModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');

    const nameInput = document.getElementById('regFullName');
    if (nameInput) {
      setTimeout(() => nameInput.focus({ preventScroll: true }), 180);
    } else if (registerModalCloseBtn) {
      registerModalCloseBtn.focus();
    }
  }

  function closeRegisterModal() {
    if (!registerModal || !registerModal.classList.contains('active')) return;
    registerModal.classList.remove('active');
    registerModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');

    if (regInlineMount && regFormCard && !regInlineMount.contains(regFormCard)) {
      regInlineMount.appendChild(regFormCard);
    }
    if (lastRegTriggerEl && typeof lastRegTriggerEl.focus === 'function') {
      lastRegTriggerEl.focus();
    }
  }

  if (regEnrollmentType) {
    regEnrollmentType.addEventListener('change', syncGenaiFee);
  }

  if (isJdbcCheckbox) {
    isJdbcCheckbox.addEventListener('change', syncJdbcDiscount);
  }

  programRadios.forEach((radio) => {
    radio.addEventListener('change', syncProgramFields);
  });

  // Preselect program from URL query (?program=internship-java-fullstack) if provided
  const urlParams = new URLSearchParams(window.location.search);
  const queryProgram = urlParams.get('program');
  if (queryProgram) {
    const matchingRadio = document.querySelector(`input[name="program"][value="${queryProgram}"]`);
    if (matchingRadio) matchingRadio.checked = true;
  }
  syncProgramFields();

  selectProgramBtns.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openRegisterModal(btn.getAttribute('data-program'), btn);
    });
  });

  openRegisterBtns.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openRegisterModal(btn.getAttribute('data-open-register'), btn);
    });
  });

  if (registerModalCloseBtn) registerModalCloseBtn.addEventListener('click', closeRegisterModal);
  if (registerModalBackdrop) registerModalBackdrop.addEventListener('click', closeRegisterModal);

  if (regForm && regSubmitBtn) {
    const regFullName = document.getElementById('regFullName');
    const regPhone = document.getElementById('regPhone');
    const regEmail = document.getElementById('regEmail');
    const regCollege = document.getElementById('regCollege');
    const regQualification = document.getElementById('regQualification');

    [regFullName, regPhone, regEmail, regCollege, regQualification, jdbcBatchNameInput, jdbcRollNoInput].forEach((el) => {
      if (el) {
        el.addEventListener('input', () => setFieldError(el, false));
        el.addEventListener('change', () => setFieldError(el, false));
      }
    });

    regForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (regFeedback) regFeedback.classList.add('hidden');
      if (regError) regError.classList.add('hidden');

      const checkedProgram = document.querySelector('input[name="program"]:checked');
      const selectedProgram = checkedProgram ? checkedProgram.value : 'genai-2027';
      const isJdbc = selectedProgram === 'internship-java-fullstack' && Boolean(isJdbcCheckbox?.checked);

      const fullName = regFullName?.value.trim() || '';
      const phone = regPhone?.value.trim() || '';
      const email = regEmail?.value.trim() || '';
      const college = regCollege?.value.trim() || '';
      const qualification = regQualification?.value || '';
      const jdbcBatchName = isJdbc ? (jdbcBatchNameInput?.value.trim() || '') : '';
      const jdbcRollNo = isJdbc ? (jdbcRollNoInput?.value.trim() || '') : '';

      let invalid = false;
      if (fullName.length < 2) {
        setFieldError(regFullName, true);
        invalid = true;
      }
      if (!isValidPhone(phone)) {
        setFieldError(regPhone, true);
        invalid = true;
      }
      if (!isValidEmail(email)) {
        setFieldError(regEmail, true);
        invalid = true;
      }
      if (college.length < 2) {
        setFieldError(regCollege, true);
        invalid = true;
      }
      if (qualification.length < 2) {
        setFieldError(regQualification, true);
        invalid = true;
      }
      if (isJdbc && jdbcBatchName.length < 2) {
        setFieldError(jdbcBatchNameInput, true);
        invalid = true;
      }
      if (isJdbc && jdbcRollNo.length < 1) {
        setFieldError(jdbcRollNoInput, true);
        invalid = true;
      }
      if (invalid) return;

      const payload = {
        program: selectedProgram,
        enrollment_type: selectedProgram === 'genai-2027'
          ? (document.getElementById('regEnrollmentType')?.value || 'individual')
          : (isJdbc ? 'jdbc_batch' : 'standard'),
        is_jdbc_batch: isJdbc,
        jdbc_batch_name: jdbcBatchName,
        jdbc_roll_no: jdbcRollNo,
        full_name: fullName,
        phone,
        email,
        city: document.getElementById('regCity')?.value.trim() || 'Remote Location',
        college,
        qualification,
        notes: document.getElementById('regNotes')?.value.trim() || ''
      };

      const originalHtml = regSubmitBtn.innerHTML;
      regSubmitBtn.disabled = true;
      regSubmitBtn.textContent = 'Submitting Registration...';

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
          titleLine.textContent = `Registration confirmed. ID: ${reg.reg_code}`;
          const detailLine = document.createElement('div');
          detailLine.textContent = `Registered for ${reg.program_title} (${reg.fee_label}). We will contact you on ${reg.phone}.`;
          regFeedbackText.appendChild(titleLine);
          regFeedbackText.appendChild(detailLine);
          regFeedback.classList.remove('hidden');
        }

        regForm.reset();
        const cityField = document.getElementById('regCity');
        if (cityField) cityField.value = 'Remote Location';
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
        regSubmitBtn.innerHTML = originalHtml;
      }
    });
  }

  // 5. Dynamic Year & Back-to-Top on Programs page
  const yearEl = document.getElementById('currentYear');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  const backToTopLink = document.getElementById('backToTopLink');
  if (backToTopLink) {
    backToTopLink.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // 6. Project Screenshot Switchers & Keyboard-Friendly Lightbox
  const screensWrappers = document.querySelectorAll('.project-screens-wrapper');
  const lightbox = document.getElementById('imageLightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxCaption = document.getElementById('lightboxCaption');
  const lightboxClose = document.getElementById('lightboxCloseBtn');
  const lightboxPrev = document.getElementById('lightboxPrevBtn');
  const lightboxNext = document.getElementById('lightboxNextBtn');
  const lightboxBackdrop = document.getElementById('lightboxBackdrop');

  let activeSlides = [];
  let activeSlideIndex = 0;
  let lastTriggerEl = null;

  function renderLightboxSlide() {
    if (!activeSlides.length || !lightboxImg) return;
    const slide = activeSlides[activeSlideIndex];
    lightboxImg.src = slide.src;
    lightboxImg.alt = slide.caption;
    if (lightboxCaption) lightboxCaption.textContent = slide.caption;
  }

  function openLightbox(slides, startIndex, triggerEl) {
    if (!lightbox || !slides.length) return;
    activeSlides = slides;
    activeSlideIndex = startIndex;
    lastTriggerEl = triggerEl || document.activeElement;
    renderLightboxSlide();
    lightbox.classList.add('active');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lightbox-open');
    if (lightboxClose) lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox || !lightbox.classList.contains('active')) return;
    lightbox.classList.remove('active');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lightbox-open');
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
  }

  function stepLightbox(delta) {
    if (!activeSlides.length) return;
    activeSlideIndex = (activeSlideIndex + delta + activeSlides.length) % activeSlides.length;
    renderLightboxSlide();
  }

  screensWrappers.forEach((wrapper) => {
    const mainImg = wrapper.querySelector('.active-preview-img');
    const displayBtn = wrapper.querySelector('.screen-display');
    const tabs = Array.from(wrapper.querySelectorAll('.thumb-tab'));
    const slides = tabs.map((tab) => ({
      src: tab.getAttribute('data-src'),
      caption: tab.getAttribute('data-caption') || 'Project Screenshot'
    }));
    let selectedIdx = 0;

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => {
        tabs.forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        selectedIdx = idx;
        if (mainImg && slides[idx]?.src) {
          mainImg.style.opacity = '0.45';
          setTimeout(() => {
            mainImg.src = slides[idx].src;
            mainImg.style.opacity = '1';
          }, 120);
        }
      });
    });

    if (displayBtn) {
      displayBtn.addEventListener('click', () => {
        openLightbox(slides, selectedIdx, displayBtn);
      });
    }
  });

  if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
  if (lightboxBackdrop) lightboxBackdrop.addEventListener('click', closeLightbox);
  if (lightboxPrev) lightboxPrev.addEventListener('click', () => stepLightbox(-1));
  if (lightboxNext) lightboxNext.addEventListener('click', () => stepLightbox(1));

  window.addEventListener('keydown', (e) => {
    if (registerModal && registerModal.classList.contains('active')) {
      if (e.key === 'Escape') {
        closeRegisterModal();
      }
      return;
    }

    if (lightbox && lightbox.classList.contains('active')) {
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === 'ArrowLeft') {
        stepLightbox(-1);
      } else if (e.key === 'ArrowRight') {
        stepLightbox(1);
      }
      return;
    }

    if (e.key === 'Escape' && navLinks && navLinks.classList.contains('open')) {
      closeMobileMenu({ returnFocus: true });
    }
  });

  // 7. Navbar Scrolled Elevation & Gentle Scroll Reveal
  const navbarEl = document.getElementById('navbar');
  if (navbarEl) {
    const syncNavScroll = () => navbarEl.classList.toggle('scrolled', window.scrollY > 12);
    window.addEventListener('scroll', syncNavScroll, { passive: true });
    syncNavScroll();
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealTargets = document.querySelectorAll('.reveal');
  if (!reduceMotion && 'IntersectionObserver' in window && revealTargets.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    revealTargets.forEach((el) => observer.observe(el));
  } else {
    revealTargets.forEach((el) => el.classList.add('is-visible'));
  }
});
