/**
 * Main Frontend Application Controller for Student Management System
 */

// State Cache
let state = {
  currentUser: null,
  departments: [],
  courses: [],
  periods: [],
  students: [],
  rankings: [],
  grades: []
};

// Utilities
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function escapeHTML(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

function getLetterFromMark(mark) {
  if (mark >= 90) return 'A+';
  if (mark >= 85) return 'A';
  if (mark >= 80) return 'A-';
  if (mark >= 75) return 'B+';
  if (mark >= 70) return 'B';
  if (mark >= 65) return 'B-';
  if (mark >= 50) return 'C';
  return 'F';
}

function getGradeBadgeClass(letter) {
  const s = String(letter || '');
  if (s.startsWith('A')) return 'grade-a';
  if (s.startsWith('B')) return 'grade-b';
  if (s.startsWith('C')) return 'grade-c';
  return 'grade-f';
}

let listenersInitialized = false;

const SECTION_TARGET_MAP = {
  dashboard: 'dashboardStats',
  records: 'sectionRecords',
  rankings: 'sectionRankings',
  announcements: 'sectionAnnouncements',
  grades: 'sectionGrades',
  reports: 'sectionReports',
  users: 'sectionUsers',
  transcript: 'sectionTranscript',
  about: 'sectionAbout'
};

function navigateToSection(sectionKey) {
  const nav = document.getElementById('mainNav');
  const toggleBtn = document.getElementById('navToggleBtn');

  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.toggle('active', link.dataset.section === sectionKey);
  });

  if (sectionKey === 'dashboard') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    const targetId = SECTION_TARGET_MAP[sectionKey];
    const targetEl = targetId ? document.getElementById(targetId) : null;
    if (targetEl && getComputedStyle(targetEl).display !== 'none') {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  if (nav && nav.classList.contains('open')) {
    nav.classList.remove('open');
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
  }
}

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.body.classList.toggle('dark-theme', isDark);
  const btn = document.getElementById('themeToggleBtn');
  if (btn) btn.textContent = isDark ? '☀️ Light' : '🌙 Dark';
}

// -------------------------------------------------------------
// App Initialization & Role Setup
// -------------------------------------------------------------
async function initApp() {
  applyTheme(localStorage.getItem('sms_theme') || 'light');
  setupEventListeners();

  try {
    // Probe SMS backend first; if unavailable, immediately enter Offline Demo Mode
    try {
      await API.checkHealth(1500);
      API.setOfflineDemo(false);
    } catch {
      API.setOfflineDemo(true);
    }

    // If not logged in (or stale demo token on live backend), authenticate cleanly
    let token = API.getToken();
    if (!token || (!API.isOfflineDemo && token.startsWith('demo-jwt-'))) {
      await API.login('admin@sms.edu', 'password123');
    }

    state.currentUser = API.getCurrentUser();
    if (!state.currentUser) {
      const profile = await API.getProfile();
      state.currentUser = profile.user;
      API.setCurrentUser(profile.user);
    }

    updateUIForCurrentRole();
    await loadInitialData();
    await renderAllViews();
  } catch (err) {
    console.error('Initialization error:', err);
    showToast('Failed to initialize application: ' + err.message, 'error');
  }
}

function updateUIForCurrentRole() {
  const user = state.currentUser;
  if (!user) return;

  document.getElementById('currentUserName').textContent = user.full_name;
  const roleBadge = document.getElementById('currentUserRoleBadge');
  roleBadge.textContent = user.role;
  roleBadge.className = `role-badge ${user.role.toLowerCase().replace(/\s+/g, '-')}`;

  document.getElementById('currentUserDept').textContent = user.department_name ? `(${user.department_name})` : '';

  // Select dropdown matching email
  const selector = document.getElementById('demoRoleSelect');
  if (selector) {
    selector.value = user.email;
  }

  // Adjust role visibility
  const role = user.role;
  document.querySelectorAll('.role-only').forEach(el => el.style.display = 'none');

  if (role === 'Admin') {
    document.querySelectorAll('.admin-only, .registrar-admin, .teacher-admin, .admin-head').forEach(el => el.style.display = '');
  } else if (role === 'Registrar') {
    document.querySelectorAll('.registrar-admin').forEach(el => el.style.display = '');
  } else if (role === 'Teacher') {
    document.querySelectorAll('.teacher-admin').forEach(el => el.style.display = '');
  } else if (role === 'Department Head') {
    document.querySelectorAll('.admin-head').forEach(el => el.style.display = '');
  } else if (role === 'Student') {
    document.querySelectorAll('.student-only').forEach(el => el.style.display = '');
  }

  // Hero custom wording
  const heroTag = document.getElementById('heroPortalTag');
  const heroTitle = document.getElementById('heroTitle');
  if (role === 'Student') {
    heroTag.textContent = 'STUDENT SELF-SERVICE PORTAL';
    heroTitle.textContent = `Welcome back, ${user.full_name.split(' ')[0]}`;
  } else if (role === 'Teacher') {
    heroTag.textContent = 'FACULTY GRADING PORTAL';
    heroTitle.textContent = 'Manage Course Grades & Rosters';
  } else if (role === 'Department Head') {
    heroTag.textContent = `${user.department_name?.toUpperCase() || 'DEPARTMENT'} OVERSIGHT`;
    heroTitle.textContent = 'Department Performance & Rankings';
  } else {
    heroTag.textContent = 'STUDENT INFORMATION PORTAL';
    heroTitle.textContent = 'Manage Students Smarter';
  }
}

async function loadInitialData() {
  try {
    const [deptRes, courseRes, periodRes] = await Promise.all([
      API.getDepartments(),
      API.getCourses(),
      API.getAcademicPeriods()
    ]);

    state.departments = deptRes.departments || [];
    state.courses = courseRes.courses || [];
    state.periods = periodRes.academic_periods || [];

    // Populate dropdowns
    populateSelect('departmentFilter', state.departments, 'id', 'name', 'All Departments');
    populateSelect('rankingDeptFilter', state.departments, 'id', 'name', 'All Departments');
    populateSelect('modalDepartment', state.departments, 'id', 'name', 'Select department');
    populateSelect('userDeptSelect', state.departments, 'id', 'name', 'None / Institution-wide');
    populateSelect('announcementDept', state.departments, 'id', 'name', 'All Departments (Institution-Wide)');
    populateSelect('gradeCourseSelect', state.courses, 'id', (c) => `${c.code} - ${c.title}`, 'Select course');
    populateSelect('gradePeriodSelect', state.periods, 'id', 'name', 'Select semester');
  } catch (err) {
    console.error('Error loading initial data:', err);
  }
}

function populateSelect(elementId, items, valueKey, labelKey, defaultLabel) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.innerHTML = defaultLabel ? `<option value="">${defaultLabel}</option>` : '';
  items.forEach(item => {
    const label = typeof labelKey === 'function' ? labelKey(item) : item[labelKey];
    el.innerHTML += `<option value="${item[valueKey]}">${escapeHTML(label)}</option>`;
  });
}

// -------------------------------------------------------------
// View Renderers
// -------------------------------------------------------------
async function renderAllViews() {
  await Promise.all([
    renderDashboardStats(),
    renderAnnouncements(),
    renderStudents(),
    renderRankings(),
    renderGrades(),
    renderReports(),
    renderUsers(),
    renderStudentTranscript()
  ]);
}

async function renderAnnouncements() {
  const container = document.getElementById('announcementsGrid');
  if (!container) return;

  try {
    const res = await API.getAnnouncements();
    const list = res.announcements || [];

    if (!list.length) {
      container.innerHTML = `<p style="color:#64748b; grid-column: 1 / -1;">No active campus notices.</p>`;
      return;
    }

    const user = state.currentUser;
    const canManage = user.role === 'Admin' || user.role === 'Department Head';

    container.innerHTML = list.map(a => {
      const isUrgent = a.priority === 'Urgent';
      const isAcademic = a.priority === 'Academic';
      const badgeStyle = isUrgent ? 'background:#fee2e2; color:#991b1b; border:1px solid #f87171;'
                       : isAcademic ? 'background:#e0f2fe; color:#0369a1; border:1px solid #7dd3fc;'
                       : 'background:#f1f5f9; color:#475569; border:1px solid #cbd5e1;';

      const dateStr = new Date(a.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

      return `
        <div style="background:white; border:1px solid #e2e8f0; border-radius:12px; padding:18px; box-shadow:0 2px 4px rgba(0,0,0,0.04); display:flex; flex-direction:column; justify-content:space-between;">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:10px;">
              <span style="font-size:11px; font-weight:800; text-transform:uppercase; padding:3px 8px; border-radius:6px; ${badgeStyle}">
                ${isUrgent ? '🔴 ' : isAcademic ? '📘 ' : '📌 '}${escapeHTML(a.priority)}
              </span>
              <small style="color:#94a3b8; font-size:12px;">${dateStr}</small>
            </div>
            <h3 style="margin:0 0 8px; font-size:16px; color:var(--primary);">${escapeHTML(a.title)}</h3>
            <p style="margin:0 0 12px; font-size:13.5px; color:#475569; line-height:1.5;">${escapeHTML(a.content)}</p>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid #f1f5f9; padding-top:10px; margin-top:8px;">
            <small style="color:#64748b; font-size:12px;">
              ${a.department_code ? `Dept: <strong>${escapeHTML(a.department_code)}</strong>` : '🌐 All Campus'} • ${escapeHTML(a.posted_by_name || 'Admin')}
            </small>
            ${(canManage && (user.role === 'Admin' || user.id === a.posted_by)) ? `
              <button class="action-btn delete-btn" onclick="deleteAnnouncementRecord(${a.id})" style="font-size:11px; padding:3px 8px;">Delete</button>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    container.innerHTML = `<p style="color:red; grid-column: 1 / -1;">Failed to load announcements: ${escapeHTML(err.message)}</p>`;
  }
}

async function renderDashboardStats() {
  try {
    const res = await API.getSummaryStats();
    const stats = res.overview;
    document.getElementById('statTotalStudents').textContent = stats.total_students || 0;
    document.getElementById('statTotalDepartments').textContent = stats.total_departments || 0;
    document.getElementById('statAverageMark').textContent = stats.average_mark ? Number(stats.average_mark).toFixed(1) : '0.0';

    const passes = parseInt(stats.passing_students, 10) || 0;
    const fails = parseInt(stats.failing_students, 10) || 0;
    const totalWithGrades = passes + fails;
    const passRate = totalWithGrades ? Math.round((passes / totalWithGrades) * 100) : 100;
    document.getElementById('statPassRate').textContent = `${passRate}%`;
  } catch (err) {
    console.error('Stats error:', err);
  }
}

async function renderStudents() {
  const tbody = document.getElementById('studentTableBody');
  const search = document.getElementById('searchInput')?.value || '';
  const deptFilter = document.getElementById('departmentFilter')?.value || '';
  const statusFilter = document.getElementById('statusFilter')?.value || '';
  const includeDeleted = document.getElementById('includeDeletedCheckbox')?.checked || false;

  try {
    const params = {
      search,
      department_id: deptFilter,
      status: statusFilter,
      include_deleted: includeDeleted ? 'true' : 'false'
    };

    const res = await API.getStudents(params);
    state.students = res.students || [];

    // Also populate student grade modal dropdown
    const gradeStudentSelect = document.getElementById('gradeStudentSelect');
    if (gradeStudentSelect) {
      gradeStudentSelect.innerHTML = '<option value="">Select student</option>' +
        state.students.filter(s => s.is_active).map(s => `
          <option value="${s.id}">${escapeHTML(s.student_id)} - ${escapeHTML(s.full_name)} (${escapeHTML(s.department_code || '')})</option>
        `).join('');
    }

    if (!state.students.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#64748b; padding:24px;">No student records found matching filter criteria.</td></tr>`;
      return;
    }

    const user = state.currentUser;
    const canManage = (user.role === 'Admin' || user.role === 'Registrar');

    tbody.innerHTML = state.students.map(s => {
      const isSoftDeleted = !s.is_active;
      const statusClass = isSoftDeleted ? 'soft-deleted' : s.status.toLowerCase();

      return `
        <tr class="${isSoftDeleted ? 'soft-deleted' : ''}">
          <td><strong>${escapeHTML(s.student_id)}</strong></td>
          <td>${escapeHTML(s.full_name)}</td>
          <td><span style="font-weight:600;">${escapeHTML(s.department_name)}</span> <small>(${escapeHTML(s.department_code)})</small></td>
          <td>${escapeHTML(s.academic_year)}</td>
          <td><strong>${Number(s.average_mark || 0).toFixed(1)}</strong></td>
          <td><span class="status-pill ${statusClass}">${isSoftDeleted ? 'Archived (Deleted)' : escapeHTML(s.status)}</span></td>
          <td>
            ${!isSoftDeleted ? `<button class="action-btn view-btn" onclick="openStudentProfileModal(${s.id})">View</button>` : ''}
            ${canManage ? (
              isSoftDeleted ? `
                <button class="action-btn restore-btn" onclick="restoreStudentRecord(${s.id})">Restore</button>
              ` : `
                <button class="action-btn edit-btn" onclick="openStudentModal(${s.id})">Edit</button>
                <button class="action-btn delete-btn" onclick="softDeleteStudentRecord(${s.id})">Delete</button>
              `
            ) : (isSoftDeleted ? `<span style="color:#94a3b8; font-size:12px;">Archived</span>` : '')}
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" style="color:red; text-align:center;">Failed to load records: ${escapeHTML(err.message)}</td></tr>`;
  }
}

async function renderRankings() {
  const tbody = document.getElementById('rankingTableBody');
  const deptFilter = document.getElementById('rankingDeptFilter')?.value || '';

  try {
    const res = await API.getRankings({ department_id: deptFilter });
    state.rankings = res.rankings || [];

    if (!state.rankings.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#64748b; padding:24px;">No ranked students in this category.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.rankings.map(r => {
      const rank = parseInt(r.department_rank, 10);
      const badgeClass = rank === 1 ? 'rank-1' : rank === 2 ? 'rank-2' : rank === 3 ? 'rank-3' : 'rank-other';
      const mark = Number(r.average_mark);

      const performance = mark >= 90 ? '🌟 High Distinction (A+)'
                        : mark >= 85 ? '✨ Distinction (A)'
                        : mark >= 75 ? 'Very Good (B+)'
                        : mark >= 70 ? 'Good (B)'
                        : mark >= 50 ? 'Satisfactory Pass (C)'
                        : 'Needs Academic Support';

      return `
        <tr>
          <td><span class="rank-badge ${badgeClass}">#${rank}</span></td>
          <td><strong>${escapeHTML(r.student_id)}</strong></td>
          <td>${escapeHTML(r.full_name)}</td>
          <td>${escapeHTML(r.department_name)}</td>
          <td>${r.courses_graded}</td>
          <td><strong style="color:var(--primary-light); font-size:15px;">${mark.toFixed(1)}</strong></td>
          <td>${performance}</td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" style="color:red; text-align:center;">Failed to load rankings: ${escapeHTML(err.message)}</td></tr>`;
  }
}

async function renderGrades() {
  const tbody = document.getElementById('gradesTableBody');
  if (!tbody) return;

  try {
    const res = await API.getGrades();
    state.grades = res.grades || [];

    if (!state.grades.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:#64748b; padding:24px;">No grade records available.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.grades.map(g => {
      const mark = Number(g.mark);
      const gradeLetter = g.letter_grade || getLetterFromMark(mark);
      const letterClass = getGradeBadgeClass(gradeLetter);

      return `
        <tr>
          <td><strong>${escapeHTML(g.student_name)}</strong> <small>(${escapeHTML(g.student_id)})</small></td>
          <td>${escapeHTML(g.course_code)} - ${escapeHTML(g.course_title)}</td>
          <td>${g.credits}</td>
          <td>${escapeHTML(g.academic_period_name)}</td>
          <td><strong>${mark.toFixed(1)}</strong></td>
          <td><span class="grade-badge ${letterClass}">${gradeLetter}</span></td>
          <td>${escapeHTML(g.entered_by_name || 'Faculty')}</td>
          <td>
            <button class="action-btn edit-btn" onclick="openGradeModalForEdit(${g.student_pk}, ${g.course_id}, ${g.academic_period_id}, ${g.mark})">Update</button>
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8" style="color:red; text-align:center;">Failed to load grades: ${escapeHTML(err.message)}</td></tr>`;
  }
}

async function renderReports() {
  const tbody = document.getElementById('departmentPerformanceBody');
  const chartContainer = document.getElementById('departmentChartContainer');
  if (!tbody) return;

  try {
    const res = await API.getSummaryStats();
    const depts = res.departments || [];

    if (chartContainer) {
      chartContainer.innerHTML = depts.map(d => {
        const avg = Math.min(100, Math.max(0, Number(d.dept_average_mark || 0)));
        return `
          <div class="dept-chart-card">
            <div class="dept-chart-head">
              <strong>${escapeHTML(d.department_code)} — ${escapeHTML(d.department_name)}</strong>
              <span style="font-weight:800; color:var(--primary-light);">${avg.toFixed(1)}%</span>
            </div>
            <div class="dept-bar-track">
              <div class="dept-bar-fill" style="width:${avg}%;"></div>
            </div>
            <div class="dept-chart-meta">
              <span>${d.total_students || 0} active students</span>
              <span>✅ ${d.total_passes || 0} Pass / ❌ ${d.total_failures || 0} Fail</span>
            </div>
          </div>
        `;
      }).join('');
    }

    tbody.innerHTML = depts.map(d => `
      <tr>
        <td><strong>${escapeHTML(d.department_code)}</strong></td>
        <td>${escapeHTML(d.department_name)}</td>
        <td>${d.total_students || 0}</td>
        <td><strong>${Number(d.dept_average_mark || 0).toFixed(1)}</strong></td>
        <td><span style="color:var(--success); font-weight:700;">${d.total_passes || 0}</span></td>
        <td><span style="color:var(--danger); font-weight:700;">${d.total_failures || 0}</span></td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Reports error:', err);
  }
}

async function renderUsers() {
  const tbody = document.getElementById('usersTableBody');
  if (!tbody || state.currentUser?.role !== 'Admin') return;

  try {
    const res = await API.getUsers();
    const users = res.users || [];

    tbody.innerHTML = users.map(u => `
      <tr>
        <td><strong>${escapeHTML(u.full_name)}</strong></td>
        <td>${escapeHTML(u.email)}</td>
        <td><span class="role-badge ${u.role.toLowerCase().replace(/\s+/g, '-')}">${u.role}</span></td>
        <td>${escapeHTML(u.department_name || 'All Institutional')}</td>
        <td><span class="status-pill ${u.is_active ? 'active' : 'inactive'}">${u.is_active ? 'Active' : 'Disabled'}</span></td>
        <td>
          <button class="action-btn ${u.is_active ? 'delete-btn' : 'restore-btn'}" onclick="toggleUserStatus(${u.id})">
            ${u.is_active ? 'Disable' : 'Enable'}
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Users error:', err);
  }
}

async function renderStudentTranscript() {
  if (state.currentUser?.role !== 'Student') return;

  const user = state.currentUser;
  try {
    const res = await API.getStudentTranscript(user.student_pk || user.student_id);
    const transcript = res.transcript;

    document.getElementById('transcriptStudentName').textContent = transcript.student.full_name;
    document.getElementById('transcriptStudentMeta').textContent = 
      `Student ID: ${transcript.student.student_id} | Department: ${transcript.student.department_name} | Year: ${transcript.student.academic_year}`;

    document.getElementById('transcriptCredits').textContent = transcript.totalCredits;
    document.getElementById('transcriptAverage').textContent = transcript.averageMark;

    // Check rank
    const rankRes = await API.getRankings();
    const myRank = rankRes.rankings.find(r => r.student_id === transcript.student.student_id);
    if (myRank) {
      document.getElementById('transcriptStudentRank').textContent = `#${myRank.department_rank}`;
    }

    const tbody = document.getElementById('transcriptTableBody');
    tbody.innerHTML = transcript.courses.map(c => `
      <tr>
        <td><strong>${escapeHTML(c.course_code)}</strong></td>
        <td>${escapeHTML(c.course_title)}</td>
        <td>${c.credits}</td>
        <td>${escapeHTML(c.academic_period)}</td>
        <td><strong>${Number(c.mark).toFixed(1)}</strong></td>
        <td><span class="grade-badge ${getGradeBadgeClass(c.letter_grade)}">${escapeHTML(c.letter_grade)}</span></td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Transcript error:', err);
  }
}

// -------------------------------------------------------------
// Actions & Handlers
// -------------------------------------------------------------
async function softDeleteStudentRecord(id) {
  const student = state.students.find(s => s.id === id);
  const name = student ? student.full_name : `#${id}`;
  if (!confirm(`Are you sure you want to delete student "${name}"?\n(BR-03: The record will be soft-deleted to preserve academic audit history.)`)) {
    return;
  }

  try {
    const res = await API.softDeleteStudent(id);
    showToast(res.message, 'success');
    await renderAllViews();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function restoreStudentRecord(id) {
  try {
    const res = await API.restoreStudent(id);
    showToast(res.message, 'success');
    await renderAllViews();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function toggleUserStatus(userId) {
  try {
    const res = await API.toggleUserStatus(userId);
    showToast(res.message, 'success');
    await renderUsers();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Modal management
function openStudentModal(id = null) {
  const modal = document.getElementById('studentModal');
  const title = document.getElementById('studentModalTitle');
  const form = document.getElementById('studentForm');
  form.reset();
  document.getElementById('studentEditId').value = '';
  document.getElementById('initialMarkGroup').style.display = id ? 'none' : 'block';

  if (id) {
    title.textContent = 'Edit Student Information';
    const student = state.students.find(s => s.id === id);
    if (student) {
      document.getElementById('studentEditId').value = student.id;
      document.getElementById('modalStudentId').value = student.student_id;
      document.getElementById('modalStudentId').disabled = true; // Protect primary business key
      document.getElementById('modalFullName').value = student.full_name;
      document.getElementById('modalDepartment').value = student.department_id;
      document.getElementById('modalAcademicYear').value = student.academic_year;
      document.getElementById('modalEmail').value = student.email || '';
      document.getElementById('modalPhone').value = student.phone || '';
      document.getElementById('modalStatus').value = student.status || 'Active';
    }
  } else {
    title.textContent = 'Register New Student';
    document.getElementById('modalStudentId').disabled = false;
  }

  modal.classList.add('open');
}

function closeStudentModal() {
  document.getElementById('studentModal').classList.remove('open');
}

function updateGradePreview() {
  const input = document.getElementById('gradeMarkInput');
  const badge = document.getElementById('gradePreviewBadge');
  if (!input || !badge) return;

  const raw = input.value.trim();
  if (!raw) {
    badge.textContent = '--';
    badge.className = 'grade-badge grade-preview-empty';
    return;
  }

  const mark = parseFloat(raw);
  if (isNaN(mark) || mark < 0 || mark > 100) {
    badge.textContent = 'Invalid';
    badge.className = 'grade-badge grade-f';
    return;
  }

  const letter = getLetterFromMark(mark);
  badge.textContent = letter;
  badge.className = `grade-badge ${getGradeBadgeClass(letter)}`;
}

function openGradeModal() {
  document.getElementById('gradeForm').reset();
  updateGradePreview();
  document.getElementById('gradeModal').classList.add('open');
}

function openGradeModalForEdit(studentId, courseId, periodId, mark) {
  openGradeModal();
  document.getElementById('gradeStudentSelect').value = studentId;
  document.getElementById('gradeCourseSelect').value = courseId;
  document.getElementById('gradePeriodSelect').value = periodId;
  document.getElementById('gradeMarkInput').value = mark;
  updateGradePreview();
}

function closeGradeModal() {
  document.getElementById('gradeModal').classList.remove('open');
}

async function openStudentProfileModal(studentId) {
  const modal = document.getElementById('studentProfileModal');
  const body = document.getElementById('studentProfileBody');
  const title = document.getElementById('profileModalTitle');
  if (!modal || !body) return;

  body.innerHTML = '<p style="color:var(--text-muted);">Loading student transcript...</p>';
  modal.classList.add('open');

  try {
    const res = await API.getStudentTranscript(studentId);
    const t = res.transcript;
    const s = t.student;
    title.textContent = `${s.full_name} (${s.student_id})`;

    const rowsHtml = t.courses.length
      ? t.courses.map(c => {
          const gradeLetter = c.letter_grade || 'C';
          return `
            <tr>
              <td><strong>${escapeHTML(c.course_code)}</strong></td>
              <td>${escapeHTML(c.course_title)}</td>
              <td>${c.credits}</td>
              <td>${escapeHTML(c.academic_period)}</td>
              <td><strong>${Number(c.mark).toFixed(1)}</strong></td>
              <td><span class="grade-badge ${getGradeBadgeClass(gradeLetter)}">${escapeHTML(gradeLetter)}</span></td>
            </tr>
          `;
        }).join('')
      : '<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:18px;">No graded courses recorded yet.</td></tr>';

    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:12px; margin-bottom:16px; padding-bottom:12px; border-bottom:1px solid var(--border-subtle);">
        <div>
          <div style="font-size:14px;"><strong>Department:</strong> ${escapeHTML(s.department_name)} (${escapeHTML(s.department_code)})</div>
          <div style="font-size:14px;"><strong>Academic Year:</strong> ${escapeHTML(s.academic_year)} &bull; <strong>Status:</strong> <span class="status-pill ${s.status.toLowerCase()}">${escapeHTML(s.status)}</span></div>
          <div style="font-size:13px; color:var(--text-muted); margin-top:4px;">
            ${s.email ? `📧 ${escapeHTML(s.email)}` : ''} ${s.phone ? ` &bull; 📞 ${escapeHTML(s.phone)}` : ''}
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:12px; color:var(--text-muted);">Cumulative Average</div>
          <div style="font-size:24px; font-weight:800; color:var(--primary-light);">${escapeHTML(t.averageMark)}</div>
          <div style="font-size:12px; color:var(--text-muted);">${t.totalCredits} Credits Completed</div>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Code</th>
              <th>Course Title</th>
              <th>Credits</th>
              <th>Period</th>
              <th>Mark</th>
              <th>Grade</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  } catch (err) {
    body.innerHTML = `<p style="color:var(--danger);">Failed to load student profile: ${escapeHTML(err.message)}</p>`;
  }
}

function closeStudentProfileModal() {
  document.getElementById('studentProfileModal')?.classList.remove('open');
}

function openLoginModal() {
  document.getElementById('loginForm')?.reset();
  document.getElementById('loginModal')?.classList.add('open');
}

function closeLoginModal() {
  document.getElementById('loginModal')?.classList.remove('open');
}

async function demoSignIn(email) {
  try {
    await API.login(email, 'password123');
    state.currentUser = API.getCurrentUser();
    closeLoginModal();
    updateUIForCurrentRole();
    await loadInitialData();
    await renderAllViews();
    showToast(`Signed in as ${state.currentUser.role} (${state.currentUser.full_name})`, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function openAnnouncementModal() {
  document.getElementById('announcementForm').reset();
  const user = state.currentUser;
  const deptGroup = document.getElementById('announcementDeptGroup');
  if (user.role === 'Department Head') {
    if (deptGroup) deptGroup.style.display = 'none';
  } else {
    if (deptGroup) deptGroup.style.display = 'block';
  }
  document.getElementById('announcementModal').classList.add('open');
}

function closeAnnouncementModal() {
  document.getElementById('announcementModal').classList.remove('open');
}

async function deleteAnnouncementRecord(id) {
  if (!confirm('Are you sure you want to delete this campus notice?')) return;
  try {
    const res = await API.deleteAnnouncement(id);
    showToast(res.message, 'success');
    await renderAnnouncements();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function openUserModal() {
  document.getElementById('userForm').reset();
  document.getElementById('userModal').classList.add('open');
}

function closeUserModal() {
  document.getElementById('userModal').classList.remove('open');
}

// -------------------------------------------------------------
// Form Submissions & Event Listeners
// -------------------------------------------------------------
function setupEventListeners() {
  if (listenersInitialized) return;
  listenersInitialized = true;

  // Mobile Nav Toggle
  const navToggleBtn = document.getElementById('navToggleBtn');
  const mainNav = document.getElementById('mainNav');
  navToggleBtn?.addEventListener('click', () => {
    const isOpen = mainNav.classList.toggle('open');
    navToggleBtn.setAttribute('aria-expanded', String(isOpen));
  });

  // Navigation Links & Hash Links
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', (e) => {
      const sectionKey = link.dataset.section || link.getAttribute('href')?.slice(1);
      if (sectionKey && SECTION_TARGET_MAP[sectionKey]) {
        e.preventDefault();
        navigateToSection(sectionKey);
      }
    });
  });

  // Close modals on backdrop click or Escape key
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('open');
      }
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
    }
  });

  // Theme Toggle
  document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
    const next = document.body.classList.contains('dark-theme') ? 'light' : 'dark';
    localStorage.setItem('sms_theme', next);
    applyTheme(next);
  });

  // Back to Top + Scroll-Spy Active Nav
  const backToTopBtn = document.getElementById('backToTopBtn');
  backToTopBtn?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  window.addEventListener('scroll', () => {
    if (backToTopBtn) {
      backToTopBtn.classList.toggle('visible', window.scrollY > 300);
    }
    const scrollPos = window.scrollY + 130;
    let activeKey = 'dashboard';
    Object.entries(SECTION_TARGET_MAP).forEach(([key, id]) => {
      if (key === 'dashboard') return;
      const el = document.getElementById(id);
      if (el && getComputedStyle(el).display !== 'none' && el.offsetTop <= scrollPos) {
        activeKey = key;
      }
    });
    document.querySelectorAll('.nav-link').forEach(link => {
      link.classList.toggle('active', link.dataset.section === activeKey);
    });
  }, { passive: true });

  // Live grade preview
  document.getElementById('gradeMarkInput')?.addEventListener('input', updateGradePreview);

  // Login Form Submit
  document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    try {
      await API.login(email, password);
      state.currentUser = API.getCurrentUser();
      closeLoginModal();
      updateUIForCurrentRole();
      await loadInitialData();
      await renderAllViews();
      showToast(`Welcome back, ${state.currentUser.full_name}!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Role Switcher
  document.getElementById('switchRoleBtn').addEventListener('click', async () => {
    const selectedEmail = document.getElementById('demoRoleSelect').value;
    try {
      await API.login(selectedEmail, 'password123');
      state.currentUser = API.getCurrentUser();
      updateUIForCurrentRole();
      await loadInitialData();
      await renderAllViews();
      showToast(`Switched to ${state.currentUser.role} (${state.currentUser.full_name})!`, 'info');
    } catch (err) {
      showToast('Failed to switch role: ' + err.message, 'error');
    }
  });

  // Logout -> open institutional sign-in modal
  document.getElementById('logoutBtn').addEventListener('click', () => {
    API.logout();
    state.currentUser = null;
    openLoginModal();
    showToast('Signed out. Choose an account to sign back in.', 'info');
  });

  // Filter & Search events
  document.getElementById('searchInput')?.addEventListener('input', renderStudents);
  document.getElementById('departmentFilter')?.addEventListener('change', renderStudents);
  document.getElementById('statusFilter')?.addEventListener('change', renderStudents);
  document.getElementById('includeDeletedCheckbox')?.addEventListener('change', renderStudents);
  document.getElementById('rankingDeptFilter')?.addEventListener('change', renderRankings);

  // Student Form Submit
  document.getElementById('studentForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = document.getElementById('studentEditId').value;

    const payload = {
      student_id: document.getElementById('modalStudentId').value.trim(),
      full_name: document.getElementById('modalFullName').value.trim(),
      department_id: parseInt(document.getElementById('modalDepartment').value, 10),
      academic_year: document.getElementById('modalAcademicYear').value,
      email: document.getElementById('modalEmail').value.trim() || null,
      phone: document.getElementById('modalPhone').value.trim() || null,
      status: document.getElementById('modalStatus').value,
      initial_mark: document.getElementById('modalInitialMark').value || undefined
    };

    try {
      if (editId) {
        await API.updateStudent(editId, payload);
        showToast('Student details updated successfully.', 'success');
      } else {
        await API.createStudent(payload);
        showToast('Student registered successfully into database.', 'success');
      }
      closeStudentModal();
      await renderAllViews();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Grade Form Submit (BR-01)
  document.getElementById('gradeForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const student_id = parseInt(document.getElementById('gradeStudentSelect').value, 10);
    const course_id = parseInt(document.getElementById('gradeCourseSelect').value, 10);
    const academic_period_id = parseInt(document.getElementById('gradePeriodSelect').value, 10);
    const mark = parseFloat(document.getElementById('gradeMarkInput').value);

    // Frontend BR-01 check
    if (isNaN(mark) || mark < 0 || mark > 100) {
      showToast('BR-01 Violation: Mark must strictly be between 0.00 and 100.00!', 'error');
      return;
    }

    try {
      await API.saveGrade({
        student_id,
        course_id,
        academic_period_id,
        mark
      });
      showToast('Grade recorded and departmental ranking recalculated!', 'success');
      closeGradeModal();
      await renderAllViews();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // User Form Submit (Admin)
  document.getElementById('userForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const payload = {
      full_name: document.getElementById('userFullName').value.trim(),
      email: document.getElementById('userEmail').value.trim(),
      password: document.getElementById('userPassword').value,
      role: document.getElementById('userRoleSelect').value,
      department_id: document.getElementById('userDeptSelect').value ? parseInt(document.getElementById('userDeptSelect').value, 10) : null
    };

    try {
      await API.request('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      showToast('New user account registered successfully.', 'success');
      closeUserModal();
      await renderUsers();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Announcement Form Submit
  document.getElementById('announcementForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const payload = {
      title: document.getElementById('announcementTitle').value.trim(),
      content: document.getElementById('announcementContent').value.trim(),
      priority: document.getElementById('announcementPriority').value,
      department_id: document.getElementById('announcementDept').value || null
    };

    try {
      await API.createAnnouncement(payload);
      showToast('Campus notice published successfully!', 'success');
      closeAnnouncementModal();
      await renderAnnouncements();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

// Start application on DOM Ready
document.addEventListener('DOMContentLoaded', initApp);

// -------------------------------------------------------------
// CSV Data Export Utilities (FR-10 Report Generation)
// -------------------------------------------------------------
function downloadCSV(filename, csvContent) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function exportStudentsToCSV() {
  if (!state.students || !state.students.length) {
    showToast('No student records to export.', 'error');
    return;
  }
  const headers = ['Student ID', 'Full Name', 'Department', 'Academic Year', 'Average Mark', 'Status', 'Is Active'];
  const rows = state.students.map(s => [
    `"${s.student_id}"`,
    `"${s.full_name}"`,
    `"${s.department_name}"`,
    `"${s.academic_year}"`,
    Number(s.average_mark || 0).toFixed(2),
    `"${s.status}"`,
    s.is_active ? 'Active' : 'Archived'
  ]);
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  downloadCSV(`students_report_${new Date().toISOString().slice(0, 10)}.csv`, csv);
  showToast('Student records exported to CSV!', 'success');
}

function exportRankingsToCSV() {
  if (!state.rankings || !state.rankings.length) {
    showToast('No rankings data to export.', 'error');
    return;
  }
  const headers = ['Department Rank', 'Student ID', 'Full Name', 'Department', 'Graded Courses', 'Average Mark', 'Academic Period'];
  const rows = state.rankings.map(r => [
    r.department_rank,
    `"${r.student_id}"`,
    `"${r.full_name}"`,
    `"${r.department_name}"`,
    r.courses_graded,
    Number(r.average_mark).toFixed(2),
    `"${r.academic_period_name}"`
  ]);
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  downloadCSV(`rankings_report_${new Date().toISOString().slice(0, 10)}.csv`, csv);
  showToast('Department rankings exported to CSV!', 'success');
}

function exportReportsToCSV() {
  API.getSummaryStats().then(res => {
    const depts = res.departments || [];
    if (!depts.length) {
      showToast('No department report to export.', 'error');
      return;
    }
    const headers = ['Department Code', 'Department Name', 'Active Students', 'Dept Average Mark', 'Total Passes', 'Total Failures'];
    const rows = depts.map(d => [
      `"${d.department_code}"`,
      `"${d.department_name}"`,
      d.total_students || 0,
      Number(d.dept_average_mark || 0).toFixed(2),
      d.total_passes || 0,
      d.total_failures || 0
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    downloadCSV(`institutional_department_report_${new Date().toISOString().slice(0, 10)}.csv`, csv);
    showToast('Department reports exported to CSV!', 'success');
  }).catch(err => {
    showToast('Export failed: ' + err.message, 'error');
  });
}
