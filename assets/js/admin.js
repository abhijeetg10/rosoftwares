// RO SOFTWARES - Admin Portal Controller

document.addEventListener('DOMContentLoaded', () => {
  // 1. Dual Theme Switcher (shared with main website)
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const root = document.documentElement;
  const moonSvg = '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  const sunSvg = '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';

  function applyTheme(theme) {
    const isDark = theme === 'dark';
    root.setAttribute('data-theme', isDark ? 'dark' : 'light');
    try { localStorage.setItem('ro_theme', isDark ? 'dark' : 'light'); } catch {}
    if (themeToggleBtn) {
      themeToggleBtn.setAttribute('aria-pressed', String(isDark));
      themeToggleBtn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      themeToggleBtn.innerHTML = isDark ? sunSvg : moonSvg;
    }
  }

  let initialTheme = 'light';
  try { initialTheme = localStorage.getItem('ro_theme') || 'light'; } catch {}
  applyTheme(initialTheme);
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const current = root.getAttribute('data-theme') || 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });
  }

  // Elements
  const loginSection = document.getElementById('loginSection');
  const dashboardSection = document.getElementById('dashboardSection');
  const logoutBtn = document.getElementById('logoutBtn');
  const adminUserLabel = document.getElementById('adminUserLabel');

  const loginForm = document.getElementById('adminLoginForm');
  const loginSubmitBtn = document.getElementById('loginSubmitBtn');
  const loginError = document.getElementById('loginError');
  const loginErrorText = document.getElementById('loginErrorText');

  const statTotalReg = document.getElementById('statTotalReg');
  const statGenai = document.getElementById('statGenai');
  const statInternship = document.getElementById('statInternship');
  const statPending = document.getElementById('statPending');
  const statInquiries = document.getElementById('statInquiries');
  const tabRegCount = document.getElementById('tabRegCount');
  const tabInqCount = document.getElementById('tabInqCount');

  const tabBtns = document.querySelectorAll('.admin-tab-btn');
  const registrationsPanel = document.getElementById('registrationsPanel');
  const inquiriesPanel = document.getElementById('inquiriesPanel');

  const regSearchInput = document.getElementById('regSearchInput');
  const regProgramFilter = document.getElementById('regProgramFilter');
  const regStatusFilter = document.getElementById('regStatusFilter');
  const refreshRegBtn = document.getElementById('refreshRegBtn');
  const exportCsvBtn = document.getElementById('exportCsvBtn');
  const registrationsTableBody = document.getElementById('registrationsTableBody');

  const inqSearchInput = document.getElementById('inqSearchInput');
  const inqStatusFilter = document.getElementById('inqStatusFilter');
  const refreshInqBtn = document.getElementById('refreshInqBtn');
  const inquiriesTableBody = document.getElementById('inquiriesTableBody');

  // Detail Modal Elements
  const regDetailModal = document.getElementById('regDetailModal');
  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalCloseBtn = document.getElementById('modalCloseBtn');
  const modalCancelBtn = document.getElementById('modalCancelBtn');
  const modalRegCode = document.getElementById('modalRegCode');
  const modalApplicantName = document.getElementById('modalApplicantName');
  const modalDetailGrid = document.getElementById('modalDetailGrid');
  const modalStatusSelect = document.getElementById('modalStatusSelect');
  const modalAdminNotes = document.getElementById('modalAdminNotes');
  const modalSaveBtn = document.getElementById('modalSaveBtn');
  const modalDeleteBtn = document.getElementById('modalDeleteBtn');

  let currentRegistrations = [];
  let currentInquiries = [];
  let activeRegistration = null;
  let lastModalTrigger = null;

  function formatDate(isoStr) {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function showAuthView(authenticated, user) {
    if (authenticated) {
      loginSection.classList.add('hidden');
      dashboardSection.classList.remove('hidden');
      logoutBtn.classList.remove('hidden');
      const displayUser = user?.email || user?.username;
      if (adminUserLabel && displayUser) {
        const span = adminUserLabel.querySelector('span');
        if (span) span.textContent = `Signed in as ${displayUser}`;
      }
      loadAllDashboardData();
    } else {
      dashboardSection.classList.add('hidden');
      logoutBtn.classList.add('hidden');
      loginSection.classList.remove('hidden');
    }
  }

  async function apiFetch(url, options = {}) {
    const res = await fetch(url, options);
    const data = await res.json().catch(() => ({ ok: false, error: 'Invalid server response' }));
    if (res.status === 401 && url !== '/api/admin/login') {
      showAuthView(false);
      throw new Error('Session expired. Please sign in again.');
    }
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Request failed');
    }
    return data;
  }

  async function checkSession() {
    try {
      const res = await fetch('/api/admin/me');
      const data = await res.json();
      showAuthView(Boolean(data.authenticated), data.user);
    } catch {
      showAuthView(false);
    }
  }

  async function loadStats() {
    try {
      const data = await apiFetch('/api/admin/stats');
      const s = data.stats;
      statTotalReg.textContent = s.total_registrations;
      statGenai.textContent = s.genai_count;
      statInternship.textContent = s.internship_count;
      statPending.textContent = s.pending_count;
      statInquiries.textContent = s.total_inquiries;
      tabRegCount.textContent = s.total_registrations;
      tabInqCount.textContent = s.total_inquiries;

      const storageBanner = document.getElementById('storageWarningBanner');
      if (storageBanner) {
        const isTmp = s.storage_mode === 'tmp-sqlite' || s.storage_mode === 'tmp-json';
        storageBanner.classList.toggle('hidden', !isTmp);
      }
    } catch {
      // Handled by apiFetch
    }
  }

  function buildRegQueryParams() {
    const params = new URLSearchParams();
    if (regProgramFilter.value !== 'all') params.set('program', regProgramFilter.value);
    if (regStatusFilter.value !== 'all') params.set('status', regStatusFilter.value);
    if (regSearchInput.value.trim()) params.set('search', regSearchInput.value.trim());
    return params.toString();
  }

  async function loadRegistrations() {
    const qs = buildRegQueryParams();
    const url = qs ? `/api/admin/registrations?${qs}` : '/api/admin/registrations';
    try {
      const data = await apiFetch(url);
      currentRegistrations = data.registrations || [];
      renderRegistrationsTable(currentRegistrations);
    } catch (err) {
      registrationsTableBody.innerHTML = '';
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 7;
      td.className = 'table-empty';
      td.textContent = err.message;
      tr.appendChild(td);
      registrationsTableBody.appendChild(tr);
    }
  }

  function createTextEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    el.textContent = text;
    return el;
  }

  function renderRegistrationsTable(rows) {
    registrationsTableBody.innerHTML = '';
    if (!rows.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 7;
      td.className = 'table-empty';
      td.textContent = 'No registrations match the current filters.';
      tr.appendChild(td);
      registrationsTableBody.appendChild(tr);
      return;
    }

    for (const reg of rows) {
      const tr = document.createElement('tr');

      // 1. Reg Code
      const tdCode = document.createElement('td');
      tdCode.appendChild(createTextEl('span', 'reg-code-chip', reg.reg_code));
      tr.appendChild(tdCode);

      // 2. Applicant
      const tdApplicant = document.createElement('td');
      tdApplicant.appendChild(createTextEl('div', 'cell-primary', reg.full_name));
      tdApplicant.appendChild(createTextEl('div', 'cell-sub', reg.email));
      tdApplicant.appendChild(createTextEl('div', 'cell-sub', reg.phone));
      tr.appendChild(tdApplicant);

      // 3. Program & Tier
      const tdProg = document.createElement('td');
      const isGenai = reg.program === 'genai-2027';
      const badge = createTextEl(
        'span',
        `prog-badge ${isGenai ? 'cyan' : 'purple'}`,
        isGenai ? 'GenAI 2027 Course' : '6-Month Internship'
      );
      tdProg.appendChild(badge);
      tdProg.appendChild(createTextEl('div', 'cell-sub', reg.fee_label || ''));
      if (reg.is_jdbc_batch) {
        tdProg.appendChild(
          createTextEl('div', 'cell-sub', `JDBC: ${reg.jdbc_batch_name} • Roll: ${reg.jdbc_roll_no}`)
        );
      }
      tr.appendChild(tdProg);

      // 4. College & Degree
      const tdCollege = document.createElement('td');
      tdCollege.appendChild(createTextEl('div', 'cell-primary', reg.college));
      const metaText = reg.city ? `${reg.qualification} • ${reg.city}` : reg.qualification;
      tdCollege.appendChild(createTextEl('div', 'cell-sub', metaText));
      tr.appendChild(tdCollege);

      // 5. Status quick select
      const tdStatus = document.createElement('td');
      const statusSel = document.createElement('select');
      statusSel.className = `status-select status-${reg.status}`;
      for (const st of ['pending', 'contacted', 'confirmed', 'cancelled']) {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = st.charAt(0).toUpperCase() + st.slice(1);
        if (reg.status === st) opt.selected = true;
        statusSel.appendChild(opt);
      }
      statusSel.addEventListener('change', async () => {
        try {
          await apiFetch(`/api/admin/registrations/${reg.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: statusSel.value })
          });
          statusSel.className = `status-select status-${statusSel.value}`;
          reg.status = statusSel.value;
          loadStats();
        } catch (err) {
          alert(err.message);
          statusSel.value = reg.status;
        }
      });
      tdStatus.appendChild(statusSel);
      tr.appendChild(tdStatus);

      // 6. Date
      const tdDate = document.createElement('td');
      tdDate.appendChild(createTextEl('div', 'cell-sub', formatDate(reg.created_at)));
      tr.appendChild(tdDate);

      // 7. Actions
      const tdActions = document.createElement('td');
      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'table-actions';

      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'icon-action-btn';
      viewBtn.title = 'View details & notes';
      viewBtn.setAttribute('aria-label', `View ${reg.full_name}`);
      viewBtn.innerHTML =
        '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
      viewBtn.addEventListener('click', () => openRegistrationModal(reg));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-action-btn danger';
      delBtn.title = 'Delete registration';
      delBtn.setAttribute('aria-label', `Delete ${reg.full_name}`);
      delBtn.innerHTML =
        '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
      delBtn.addEventListener('click', () => handleDeleteRegistration(reg));

      actionsWrap.appendChild(viewBtn);
      actionsWrap.appendChild(delBtn);
      tdActions.appendChild(actionsWrap);
      tr.appendChild(tdActions);

      registrationsTableBody.appendChild(tr);
    }
  }

  async function loadInquiries() {
    const params = new URLSearchParams();
    if (inqStatusFilter.value !== 'all') params.set('status', inqStatusFilter.value);
    if (inqSearchInput.value.trim()) params.set('search', inqSearchInput.value.trim());
    const qs = params.toString();
    const url = qs ? `/api/admin/inquiries?${qs}` : '/api/admin/inquiries';

    try {
      const data = await apiFetch(url);
      currentInquiries = data.inquiries || [];
      renderInquiriesTable(currentInquiries);
    } catch (err) {
      inquiriesTableBody.innerHTML = '';
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.className = 'table-empty';
      td.textContent = err.message;
      tr.appendChild(td);
      inquiriesTableBody.appendChild(tr);
    }
  }

  function renderInquiriesTable(rows) {
    inquiriesTableBody.innerHTML = '';
    if (!rows.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.className = 'table-empty';
      td.textContent = 'No inquiries found.';
      tr.appendChild(td);
      inquiriesTableBody.appendChild(tr);
      return;
    }

    for (const inq of rows) {
      const tr = document.createElement('tr');

      const tdClient = document.createElement('td');
      tdClient.appendChild(createTextEl('div', 'cell-primary', inq.name));
      tdClient.appendChild(createTextEl('div', 'cell-sub', inq.email));
      if (inq.phone) tdClient.appendChild(createTextEl('div', 'cell-sub', inq.phone));
      tr.appendChild(tdClient);

      const tdCat = document.createElement('td');
      tdCat.appendChild(createTextEl('span', 'prog-badge cyan', inq.project_type));
      tr.appendChild(tdCat);

      const tdMsg = document.createElement('td');
      tdMsg.appendChild(createTextEl('div', 'cell-message', inq.message));
      tr.appendChild(tdMsg);

      const tdStatus = document.createElement('td');
      const statusSel = document.createElement('select');
      statusSel.className = `status-select status-${inq.status}`;
      for (const st of ['new', 'reviewed', 'replied']) {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = st.charAt(0).toUpperCase() + st.slice(1);
        if (inq.status === st) opt.selected = true;
        statusSel.appendChild(opt);
      }
      statusSel.addEventListener('change', async () => {
        try {
          await apiFetch(`/api/admin/inquiries/${inq.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: statusSel.value })
          });
          statusSel.className = `status-select status-${statusSel.value}`;
          inq.status = statusSel.value;
          loadStats();
        } catch (err) {
          alert(err.message);
          statusSel.value = inq.status;
        }
      });
      tdStatus.appendChild(statusSel);
      tr.appendChild(tdStatus);

      const tdDate = document.createElement('td');
      tdDate.appendChild(createTextEl('div', 'cell-sub', formatDate(inq.created_at)));
      tr.appendChild(tdDate);

      const tdActions = document.createElement('td');
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-action-btn danger';
      delBtn.title = 'Delete inquiry';
      delBtn.setAttribute('aria-label', `Delete inquiry from ${inq.name}`);
      delBtn.innerHTML =
        '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
      delBtn.addEventListener('click', async () => {
        if (!confirm(`Delete inquiry from ${inq.name}?`)) return;
        try {
          await apiFetch(`/api/admin/inquiries/${inq.id}`, { method: 'DELETE' });
          await loadAllDashboardData();
        } catch (err) {
          alert(err.message);
        }
      });
      tdActions.appendChild(delBtn);
      tr.appendChild(tdActions);

      inquiriesTableBody.appendChild(tr);
    }
  }

  function openRegistrationModal(reg) {
    lastModalTrigger = document.activeElement;
    activeRegistration = reg;
    modalRegCode.textContent = reg.reg_code;
    modalApplicantName.textContent = reg.full_name;
    modalStatusSelect.value = reg.status;
    modalAdminNotes.value = reg.admin_notes || '';

    modalDetailGrid.innerHTML = '';
    const fields = [
      ['Program', reg.program_title],
      ['Fee / Track', reg.fee_label || reg.enrollment_type],
      ...(reg.is_jdbc_batch ? [
        ['JDBC Batch Name', reg.jdbc_batch_name || '—'],
        ['JDBC Roll Number', reg.jdbc_roll_no || '—']
      ] : []),
      ['Email', reg.email],
      ['WhatsApp / Phone', reg.phone],
      ['College / Organization', reg.college],
      ['Degree / Status', reg.qualification],
      ['Location', reg.city || 'Remote Location'],
      ['Submitted At', formatDate(reg.created_at)],
      ['Applicant Notes', reg.notes || 'None']
    ];

    for (const [label, value] of fields) {
      const item = document.createElement('div');
      item.className = 'modal-detail-item';
      item.appendChild(createTextEl('span', 'mdl-label', label));
      item.appendChild(createTextEl('div', 'mdl-value', value));
      modalDetailGrid.appendChild(item);
    }

    regDetailModal.classList.remove('hidden');
    regDetailModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    if (modalCloseBtn) modalCloseBtn.focus();
  }

  function closeRegistrationModal() {
    activeRegistration = null;
    regDetailModal.classList.add('hidden');
    regDetailModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    if (lastModalTrigger && typeof lastModalTrigger.focus === 'function') {
      lastModalTrigger.focus();
    }
  }

  async function handleDeleteRegistration(reg) {
    if (!confirm(`Delete registration ${reg.reg_code} (${reg.full_name})?`)) return;
    try {
      await apiFetch(`/api/admin/registrations/${reg.id}`, { method: 'DELETE' });
      closeRegistrationModal();
      await loadAllDashboardData();
    } catch (err) {
      alert(err.message);
    }
  }

  async function loadAllDashboardData() {
    await Promise.all([loadStats(), loadRegistrations(), loadInquiries()]);
  }

  // Event Listeners
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      loginError.classList.add('hidden');

      loginSubmitBtn.disabled = true;
      loginSubmitBtn.textContent = 'Signing in...';

      try {
        const data = await apiFetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: document.getElementById('loginEmail').value.trim(),
            password: document.getElementById('loginPassword').value
          })
        });
        loginForm.reset();
        showAuthView(true, data.user);
      } catch (err) {
        loginErrorText.textContent = err.message;
        loginError.classList.remove('hidden');
      } finally {
        loginSubmitBtn.disabled = false;
        loginSubmitBtn.textContent = 'Sign In to Dashboard';
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await fetch('/api/admin/logout', { method: 'POST' });
      showAuthView(false);
    });
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-tab');
      tabBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      registrationsPanel.classList.toggle('hidden', target !== 'registrations');
      inquiriesPanel.classList.toggle('hidden', target !== 'inquiries');
    });
  });

  let regDebounce = null;
  if (regSearchInput) {
    regSearchInput.addEventListener('input', () => {
      clearTimeout(regDebounce);
      regDebounce = setTimeout(loadRegistrations, 250);
    });
  }
  if (regProgramFilter) regProgramFilter.addEventListener('change', loadRegistrations);
  if (regStatusFilter) regStatusFilter.addEventListener('change', loadRegistrations);
  if (refreshRegBtn) refreshRegBtn.addEventListener('click', loadAllDashboardData);

  if (exportCsvBtn) {
    exportCsvBtn.addEventListener('click', () => {
      const qs = buildRegQueryParams();
      window.location.href = qs
        ? `/api/admin/registrations/export?${qs}`
        : '/api/admin/registrations/export';
    });
  }

  let inqDebounce = null;
  if (inqSearchInput) {
    inqSearchInput.addEventListener('input', () => {
      clearTimeout(inqDebounce);
      inqDebounce = setTimeout(loadInquiries, 250);
    });
  }
  if (inqStatusFilter) inqStatusFilter.addEventListener('change', loadInquiries);
  if (refreshInqBtn) refreshInqBtn.addEventListener('click', loadAllDashboardData);

  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeRegistrationModal);
  if (modalCancelBtn) modalCancelBtn.addEventListener('click', closeRegistrationModal);
  if (modalBackdrop) modalBackdrop.addEventListener('click', closeRegistrationModal);

  if (modalSaveBtn) {
    modalSaveBtn.addEventListener('click', async () => {
      if (!activeRegistration) return;
      modalSaveBtn.disabled = true;
      try {
        await apiFetch(`/api/admin/registrations/${activeRegistration.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: modalStatusSelect.value,
            admin_notes: modalAdminNotes.value.trim()
          })
        });
        closeRegistrationModal();
        await loadAllDashboardData();
      } catch (err) {
        alert(err.message);
      } finally {
        modalSaveBtn.disabled = false;
      }
    });
  }

  if (modalDeleteBtn) {
    modalDeleteBtn.addEventListener('click', () => {
      if (activeRegistration) handleDeleteRegistration(activeRegistration);
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !regDetailModal.classList.contains('hidden')) {
      closeRegistrationModal();
    }
  });

  checkSession();
});
