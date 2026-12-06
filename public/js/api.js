/**
 * API Client with JWT Persistence, Smart Endpoint Detection, and Offline Demo Store Fallback
 */

const API_BASE = (() => {
  if (typeof window === 'undefined') return '/api';
  if (window.location.port === '5000') return '/api';
  return 'http://localhost:5000/api';
})();

const DEMO_STORE_KEY = 'sms_demo_store_v1';

function computeLetterGrade(mark) {
  if (mark >= 90) return 'A+';
  if (mark >= 85) return 'A';
  if (mark >= 80) return 'A-';
  if (mark >= 75) return 'B+';
  if (mark >= 70) return 'B';
  if (mark >= 65) return 'B-';
  if (mark >= 50) return 'C';
  return 'F';
}

function createSeedDemoStore() {
  return {
    nextIds: { student: 8, grade: 18, user: 9, announcement: 4 },
    departments: [
      { id: 1, code: 'SE', name: 'Software Engineering', description: 'Department of Software Engineering & Architecture' },
      { id: 2, code: 'CS', name: 'Computer Science', description: 'Department of Computer Science & Artificial Intelligence' },
      { id: 3, code: 'IT', name: 'Information Technology', description: 'Department of Network & Systems Technology' },
      { id: 4, code: 'IS', name: 'Information Systems', description: 'Department of Business Information Systems' }
    ],
    academic_periods: [
      { id: 1, name: '2026/2027 Semester 1', semester: 'Semester 1', academic_year: 2026, is_current: true },
      { id: 2, name: '2025/2026 Semester 2', semester: 'Semester 2', academic_year: 2025, is_current: false }
    ],
    courses: [
      { id: 1, code: 'SE301', title: 'Data Structures & Algorithms', credits: 4, department_id: 1 },
      { id: 2, code: 'SE302', title: 'Web Application Engineering', credits: 4, department_id: 1 },
      { id: 3, code: 'SE303', title: 'Database Systems Management', credits: 3, department_id: 1 },
      { id: 4, code: 'CS301', title: 'Artificial Intelligence & ML', credits: 4, department_id: 2 },
      { id: 5, code: 'CS302', title: 'Operating Systems Concepts', credits: 3, department_id: 2 },
      { id: 6, code: 'IT201', title: 'Computer Network Security', credits: 3, department_id: 3 },
      { id: 7, code: 'IS201', title: 'Enterprise Resource Planning', credits: 3, department_id: 4 }
    ],
    users: [
      { id: 1, full_name: 'Dr. Selamawit Bekele (Admin)', email: 'admin@sms.edu', role: 'Admin', department_id: null, is_active: true },
      { id: 2, full_name: 'Ato Dawit Tadesse (Registrar)', email: 'registrar@sms.edu', role: 'Registrar', department_id: null, is_active: true },
      { id: 3, full_name: 'Prof. Michael Smith (Teacher)', email: 'teacher.smith@sms.edu', role: 'Teacher', department_id: 1, is_active: true },
      { id: 4, full_name: 'Dr. Hana Tesfaye (Dept Head)', email: 'head.se@sms.edu', role: 'Department Head', department_id: 1, is_active: true },
      { id: 5, full_name: 'Dr. Abebe Worku (CS Head)', email: 'head.cs@sms.edu', role: 'Department Head', department_id: 2, is_active: true },
      { id: 6, full_name: 'Abebe Kebede (Student)', email: 'student.abebe@sms.edu', role: 'Student', department_id: 1, student_pk: 1, student_id: 'SE001', is_active: true },
      { id: 7, full_name: 'Sara Yohannes (Student)', email: 'student.sara@sms.edu', role: 'Student', department_id: 1, student_pk: 2, student_id: 'SE002', is_active: true },
      { id: 8, full_name: 'Bereket Haile (Student)', email: 'student.bereket@sms.edu', role: 'Student', department_id: 2, student_pk: 5, student_id: 'CS001', is_active: true }
    ],
    students: [
      { id: 1, student_id: 'SE001', user_id: 6, full_name: 'Abebe Kebede', email: 'student.abebe@sms.edu', phone: '+251911223344', department_id: 1, academic_year: '3rd Year', status: 'Active', is_active: true, deleted_at: null, created_at: '2026-09-01T08:00:00Z' },
      { id: 2, student_id: 'SE002', user_id: 7, full_name: 'Sara Yohannes', email: 'student.sara@sms.edu', phone: '+251922334455', department_id: 1, academic_year: '3rd Year', status: 'Active', is_active: true, deleted_at: null, created_at: '2026-09-01T08:05:00Z' },
      { id: 3, student_id: 'SE003', user_id: null, full_name: 'Daniel Girma', email: 'daniel.girma@sms.edu', phone: '+251933445566', department_id: 1, academic_year: '3rd Year', status: 'Active', is_active: true, deleted_at: null, created_at: '2026-09-01T08:10:00Z' },
      { id: 4, student_id: 'SE004', user_id: null, full_name: 'Hiwot Melaku', email: 'hiwot.melaku@sms.edu', phone: '+251944556677', department_id: 1, academic_year: '3rd Year', status: 'Active', is_active: true, deleted_at: null, created_at: '2026-09-01T08:15:00Z' },
      { id: 5, student_id: 'CS001', user_id: 8, full_name: 'Bereket Haile', email: 'student.bereket@sms.edu', phone: '+251955667788', department_id: 2, academic_year: '2nd Year', status: 'Active', is_active: true, deleted_at: null, created_at: '2026-09-01T08:20:00Z' },
      { id: 6, student_id: 'CS002', user_id: null, full_name: 'Martha Assefa', email: 'martha.assefa@sms.edu', phone: '+251966778899', department_id: 2, academic_year: '2nd Year', status: 'Active', is_active: true, deleted_at: null, created_at: '2026-09-01T08:25:00Z' },
      { id: 7, student_id: 'IT001', user_id: null, full_name: 'Yared Alemu', email: 'yared.alemu@sms.edu', phone: '+251977889900', department_id: 3, academic_year: '1st Year', status: 'Active', is_active: true, deleted_at: null, created_at: '2026-09-01T08:30:00Z' }
    ],
    grades: [
      { id: 1, student_id: 1, course_id: 1, academic_period_id: 1, mark: 94.5, entered_by: 3 },
      { id: 2, student_id: 1, course_id: 2, academic_period_id: 1, mark: 91.0, entered_by: 3 },
      { id: 3, student_id: 1, course_id: 3, academic_period_id: 1, mark: 88.0, entered_by: 3 },
      { id: 4, student_id: 2, course_id: 1, academic_period_id: 1, mark: 96.0, entered_by: 3 },
      { id: 5, student_id: 2, course_id: 2, academic_period_id: 1, mark: 93.5, entered_by: 3 },
      { id: 6, student_id: 2, course_id: 3, academic_period_id: 1, mark: 92.0, entered_by: 3 },
      { id: 7, student_id: 3, course_id: 1, academic_period_id: 1, mark: 78.0, entered_by: 3 },
      { id: 8, student_id: 3, course_id: 2, academic_period_id: 1, mark: 74.5, entered_by: 3 },
      { id: 9, student_id: 3, course_id: 3, academic_period_id: 1, mark: 80.0, entered_by: 3 },
      { id: 10, student_id: 4, course_id: 1, academic_period_id: 1, mark: 62.0, entered_by: 3 },
      { id: 11, student_id: 4, course_id: 2, academic_period_id: 1, mark: 58.0, entered_by: 3 },
      { id: 12, student_id: 4, course_id: 3, academic_period_id: 1, mark: 65.0, entered_by: 3 },
      { id: 13, student_id: 5, course_id: 4, academic_period_id: 1, mark: 89.0, entered_by: 3 },
      { id: 14, student_id: 5, course_id: 5, academic_period_id: 1, mark: 85.5, entered_by: 3 },
      { id: 15, student_id: 6, course_id: 4, academic_period_id: 1, mark: 92.0, entered_by: 3 },
      { id: 16, student_id: 6, course_id: 5, academic_period_id: 1, mark: 88.0, entered_by: 3 },
      { id: 17, student_id: 7, course_id: 6, academic_period_id: 1, mark: 81.0, entered_by: 3 }
    ],
    announcements: [
      { id: 1, title: 'Academic Calendar & Exam Schedules Released', content: 'Final examination schedules for 2026/2027 Semester 1 have been published. All students are requested to review room allocations.', priority: 'Academic', department_id: null, posted_by: 1, created_at: '2026-10-01T09:00:00Z' },
      { id: 2, title: 'Software Engineering Project Review Date', content: 'All 3rd and 4th year Software Engineering students must submit their capstone milestone documentation by Friday.', priority: 'Urgent', department_id: 1, posted_by: 4, created_at: '2026-10-03T10:30:00Z' },
      { id: 3, title: 'Library Extended Hours for Final Revisions', content: 'The central university library will remain open 24/7 during the study break.', priority: 'General', department_id: null, posted_by: 1, created_at: '2026-10-05T14:00:00Z' }
    ]
  };
}

const DemoStore = {
  load() {
    try {
      const raw = localStorage.getItem(DEMO_STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    const seed = createSeedDemoStore();
    this.save(seed);
    return seed;
  },

  save(store) {
    localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(store));
  },

  enrichUser(store, u) {
    const dept = store.departments.find(d => d.id === u.department_id);
    const linkedStudent = store.students.find(s => s.user_id === u.id);
    return {
      ...u,
      department_name: dept ? dept.name : null,
      student_pk: u.student_pk || (linkedStudent ? linkedStudent.id : null),
      student_id: u.student_id || (linkedStudent ? linkedStudent.student_id : null)
    };
  },

  handle(endpoint, options = {}, currentUser) {
    const store = this.load();
    const method = (options.method || 'GET').toUpperCase();
    const [path, queryStr] = endpoint.split('?');
    const params = new URLSearchParams(queryStr || '');
    const body = options.body ? JSON.parse(options.body) : {};

    // Auth
    if (path === '/auth/login' && method === 'POST') {
      const email = (body.email || '').trim().toLowerCase();
      const user = store.users.find(u => u.email.toLowerCase() === email);
      if (!user || !user.is_active) {
        throw new Error('Invalid email or account is disabled.');
      }
      if (body.password && body.password !== 'password123' && !user.customPassword) {
        throw new Error('Invalid password. (Demo accounts use "password123")');
      }
      if (user.customPassword && body.password !== user.customPassword) {
        throw new Error('Invalid password.');
      }
      const enriched = this.enrichUser(store, user);
      return { success: true, token: `demo-jwt-${user.id}`, user: enriched };
    }

    if (path === '/auth/register' && method === 'POST') {
      if (currentUser?.role !== 'Admin') throw new Error('Access denied. Admin role required.');
      if (!body.full_name || !body.email || !body.password || !body.role) {
        throw new Error('All user account fields are required.');
      }
      if (store.users.some(u => u.email.toLowerCase() === body.email.trim().toLowerCase())) {
        throw new Error('Email is already registered.');
      }
      const newUser = {
        id: store.nextIds.user++,
        full_name: body.full_name.trim(),
        email: body.email.trim().toLowerCase(),
        role: body.role,
        department_id: body.department_id ? parseInt(body.department_id, 10) : null,
        customPassword: body.password,
        is_active: true
      };
      store.users.unshift(newUser);
      this.save(store);
      return { success: true, user: this.enrichUser(store, newUser) };
    }

    if (path === '/auth/profile' && method === 'GET') {
      if (!currentUser) throw new Error('Authentication required.');
      return { success: true, user: currentUser };
    }

    // Academic Reference
    if (path === '/academic/departments' && method === 'GET') {
      return { success: true, departments: store.departments };
    }

    if (path === '/academic/courses' && method === 'GET') {
      const deptId = params.get('department_id');
      let courses = store.courses.map(c => {
        const d = store.departments.find(dep => dep.id === c.department_id);
        return { ...c, department_name: d?.name || '', department_code: d?.code || '' };
      });
      if (deptId) courses = courses.filter(c => String(c.department_id) === String(deptId));
      return { success: true, courses };
    }

    if (path === '/academic/academic-periods' && method === 'GET') {
      return { success: true, academic_periods: store.academic_periods };
    }

    if (path === '/academic/users' && method === 'GET') {
      if (currentUser?.role !== 'Admin') throw new Error('Access denied.');
      return { success: true, users: store.users.map(u => this.enrichUser(store, u)) };
    }

    const toggleUserMatch = path.match(/^\/academic\/users\/(\d+)\/toggle-status$/);
    if (toggleUserMatch && method === 'PATCH') {
      if (currentUser?.role !== 'Admin') throw new Error('Access denied.');
      const uid = parseInt(toggleUserMatch[1], 10);
      const user = store.users.find(u => u.id === uid);
      if (!user) throw new Error('User not found.');
      user.is_active = !user.is_active;
      this.save(store);
      return { success: true, message: `User ${user.is_active ? 'enabled' : 'disabled'} successfully.`, user };
    }

    // Students
    if (path === '/students' && method === 'GET') {
      const search = (params.get('search') || '').trim().toLowerCase();
      const deptFilter = params.get('department_id') || '';
      const statusFilter = params.get('status') || '';
      const includeDeleted = params.get('include_deleted') === 'true';

      let list = store.students.slice();
      if (currentUser?.role === 'Student') {
        list = list.filter(s => s.user_id === currentUser.id);
      } else if ((currentUser?.role === 'Department Head' || currentUser?.role === 'Teacher') && currentUser.department_id) {
        list = list.filter(s => s.department_id === currentUser.department_id);
      }

      if (!(includeDeleted && (currentUser?.role === 'Admin' || currentUser?.role === 'Registrar'))) {
        list = list.filter(s => s.is_active);
      }
      if (deptFilter && (currentUser?.role === 'Admin' || currentUser?.role === 'Registrar')) {
        list = list.filter(s => String(s.department_id) === String(deptFilter));
      }
      if (statusFilter) {
        list = list.filter(s => s.status === statusFilter);
      }

      const enriched = list.map(s => {
        const dept = store.departments.find(d => d.id === s.department_id);
        const sGrades = store.grades.filter(g => g.student_id === s.id);
        const avg = sGrades.length ? sGrades.reduce((sum, g) => sum + Number(g.mark), 0) / sGrades.length : 0;
        return {
          ...s,
          department_name: dept?.name || '',
          department_code: dept?.code || '',
          average_mark: avg.toFixed(2),
          total_grades: sGrades.length
        };
      }).filter(s => {
        if (!search) return true;
        return s.student_id.toLowerCase().includes(search) ||
          s.full_name.toLowerCase().includes(search) ||
          s.department_name.toLowerCase().includes(search) ||
          s.department_code.toLowerCase().includes(search);
      }).sort((a, b) => Number(b.is_active) - Number(a.is_active) || b.id - a.id);

      return { success: true, total: enriched.length, students: enriched };
    }

    if (path === '/students' && method === 'POST') {
      if (currentUser?.role !== 'Admin' && currentUser?.role !== 'Registrar') {
        throw new Error('Access denied. Admin or Registrar role required.');
      }
      if (!body.student_id || !body.full_name || !body.department_id || !body.academic_year) {
        throw new Error('Student ID, Full Name, Department, and Academic Year are mandatory.');
      }
      const sid = body.student_id.trim().toUpperCase();
      if (store.students.some(s => s.student_id.toUpperCase() === sid)) {
        throw new Error(`Student ID "${sid}" is already registered.`);
      }
      const newStudent = {
        id: store.nextIds.student++,
        student_id: sid,
        user_id: null,
        full_name: body.full_name.trim(),
        email: body.email ? body.email.trim().toLowerCase() : null,
        phone: body.phone ? body.phone.trim() : null,
        department_id: parseInt(body.department_id, 10),
        academic_year: body.academic_year,
        status: body.status || 'Active',
        is_active: true,
        deleted_at: null,
        created_at: new Date().toISOString()
      };
      store.students.push(newStudent);

      if (body.initial_mark !== undefined && body.initial_mark !== null && body.initial_mark !== '') {
        const markNum = parseFloat(body.initial_mark);
        if (!Number.isFinite(markNum) || markNum < 0 || markNum > 100) {
          throw new Error('BR-01 Violation: Mark must be between 0 and 100.');
        }
        const course = store.courses.find(c => c.department_id === newStudent.department_id) || store.courses[0];
        const period = store.academic_periods.find(p => p.is_current) || store.academic_periods[0];
        if (course && period) {
          store.grades.push({
            id: store.nextIds.grade++,
            student_id: newStudent.id,
            course_id: course.id,
            academic_period_id: period.id,
            mark: markNum,
            entered_by: currentUser.id
          });
        }
      }
      this.save(store);
      return { success: true, message: 'Student registered successfully.', student: newStudent };
    }

    const studentIdMatch = path.match(/^\/students\/(\d+)$/);
    if (studentIdMatch && method === 'PUT') {
      if (currentUser?.role !== 'Admin' && currentUser?.role !== 'Registrar') {
        throw new Error('Access denied. Admin or Registrar role required.');
      }
      const id = parseInt(studentIdMatch[1], 10);
      const student = store.students.find(s => s.id === id);
      if (!student) throw new Error('Student record not found.');
      student.full_name = body.full_name?.trim() || student.full_name;
      student.department_id = body.department_id ? parseInt(body.department_id, 10) : student.department_id;
      student.academic_year = body.academic_year || student.academic_year;
      student.email = body.email !== undefined ? body.email : student.email;
      student.phone = body.phone !== undefined ? body.phone : student.phone;
      student.status = body.status || student.status;
      this.save(store);
      return { success: true, message: 'Student updated successfully.', student };
    }

    if (studentIdMatch && method === 'DELETE') {
      if (currentUser?.role !== 'Admin' && currentUser?.role !== 'Registrar') {
        throw new Error('Access denied. Admin or Registrar role required.');
      }
      const id = parseInt(studentIdMatch[1], 10);
      const student = store.students.find(s => s.id === id);
      if (!student) throw new Error('Student record not found.');
      student.is_active = false;
      student.deleted_at = new Date().toISOString();
      this.save(store);
      return { success: true, message: `Student "${student.full_name}" soft-deleted (BR-03).` };
    }

    const restoreMatch = path.match(/^\/students\/(\d+)\/restore$/);
    if (restoreMatch && method === 'POST') {
      if (currentUser?.role !== 'Admin' && currentUser?.role !== 'Registrar') {
        throw new Error('Access denied. Admin or Registrar role required.');
      }
      const id = parseInt(restoreMatch[1], 10);
      const student = store.students.find(s => s.id === id);
      if (!student) throw new Error('Student record not found.');
      student.is_active = true;
      student.deleted_at = null;
      this.save(store);
      return { success: true, message: `Student "${student.full_name}" restored successfully.` };
    }

    // Grades
    if (path === '/grades' && method === 'GET') {
      let grades = store.grades.map(g => {
        const s = store.students.find(st => st.id === g.student_id);
        const c = store.courses.find(co => co.id === g.course_id);
        const ap = store.academic_periods.find(p => p.id === g.academic_period_id);
        const d = store.departments.find(dep => dep.id === s?.department_id);
        const u = store.users.find(usr => usr.id === g.entered_by);
        return {
          id: g.id,
          mark: g.mark,
          letter_grade: computeLetterGrade(Number(g.mark)),
          student_pk: s?.id,
          student_id: s?.student_id || '',
          student_name: s?.full_name || '',
          student_user_id: s?.user_id,
          department_id: s?.department_id,
          department_name: d?.name || '',
          course_id: c?.id,
          course_code: c?.code || '',
          course_title: c?.title || '',
          credits: c?.credits || 3,
          academic_period_id: ap?.id,
          academic_period_name: ap?.name || '',
          entered_by_name: u?.full_name || 'Faculty'
        };
      });

      if (currentUser?.role === 'Student') {
        grades = grades.filter(g => g.student_user_id === currentUser.id);
      } else if (currentUser?.role === 'Department Head' && currentUser.department_id) {
        grades = grades.filter(g => g.department_id === currentUser.department_id);
      }
      return { success: true, grades };
    }

    if (path === '/grades' && method === 'POST') {
      if (currentUser?.role !== 'Admin' && currentUser?.role !== 'Teacher') {
        throw new Error('Access denied. Teacher or Admin role required.');
      }
      const markNum = parseFloat(body.mark);
      if (!Number.isFinite(markNum) || markNum < 0 || markNum > 100) {
        throw new Error('BR-01 Violation: Mark must strictly be between 0.00 and 100.00.');
      }
      const existing = store.grades.find(g =>
        g.student_id === parseInt(body.student_id, 10) &&
        g.course_id === parseInt(body.course_id, 10) &&
        g.academic_period_id === parseInt(body.academic_period_id, 10)
      );
      if (existing) {
        existing.mark = markNum;
        existing.entered_by = currentUser.id;
      } else {
        store.grades.push({
          id: store.nextIds.grade++,
          student_id: parseInt(body.student_id, 10),
          course_id: parseInt(body.course_id, 10),
          academic_period_id: parseInt(body.academic_period_id, 10),
          mark: markNum,
          entered_by: currentUser.id
        });
      }
      this.save(store);
      return { success: true, message: 'Grade saved successfully.' };
    }

    // Rankings (BR-02 DENSE_RANK per department)
    if (path === '/rankings' && method === 'GET') {
      const deptFilter = currentUser?.role === 'Department Head'
        ? currentUser.department_id
        : (params.get('department_id') || '');

      const activeStudents = store.students.filter(s => s.is_active);
      const byDept = {};
      activeStudents.forEach(s => {
        const sGrades = store.grades.filter(g => g.student_id === s.id);
        if (!sGrades.length) return;
        const avg = sGrades.reduce((sum, g) => sum + Number(g.mark), 0) / sGrades.length;
        const dept = store.departments.find(d => d.id === s.department_id);
        const period = store.academic_periods.find(p => p.id === sGrades[0].academic_period_id) || store.academic_periods[0];
        if (!byDept[s.department_id]) byDept[s.department_id] = [];
        byDept[s.department_id].push({
          student_pk: s.id,
          student_id: s.student_id,
          full_name: s.full_name,
          department_id: s.department_id,
          department_code: dept?.code || '',
          department_name: dept?.name || '',
          academic_year: s.academic_year,
          status: s.status,
          academic_period_id: period?.id || 1,
          academic_period_name: period?.name || '2026/2027 Semester 1',
          courses_graded: sGrades.length,
          average_mark: Number(avg.toFixed(2))
        });
      });

      let rankings = [];
      Object.values(byDept).forEach(group => {
        group.sort((a, b) => b.average_mark - a.average_mark);
        let currentRank = 0;
        let lastAvg = null;
        group.forEach(row => {
          if (lastAvg === null || row.average_mark !== lastAvg) {
            currentRank += 1;
            lastAvg = row.average_mark;
          }
          row.department_rank = currentRank;
          rankings.push(row);
        });
      });

      if (deptFilter) {
        rankings = rankings.filter(r => String(r.department_id) === String(deptFilter));
      }
      rankings.sort((a, b) => a.department_name.localeCompare(b.department_name) || a.department_rank - b.department_rank);
      return { success: true, rankings };
    }

    // Reports
    if (path === '/reports/summary' && method === 'GET') {
      const scopedStudents = (currentUser?.role === 'Department Head' && currentUser.department_id)
        ? store.students.filter(s => s.is_active && s.department_id === currentUser.department_id)
        : store.students.filter(s => s.is_active);
      const scopedIds = new Set(scopedStudents.map(s => s.id));
      const scopedGrades = store.grades.filter(g => scopedIds.has(g.student_id));
      const avgMark = scopedGrades.length
        ? (scopedGrades.reduce((sum, g) => sum + Number(g.mark), 0) / scopedGrades.length).toFixed(2)
        : '0.00';
      const passingStudents = new Set(scopedGrades.filter(g => Number(g.mark) >= 50).map(g => g.student_id)).size;
      const failingStudents = new Set(scopedGrades.filter(g => Number(g.mark) < 50).map(g => g.student_id)).size;

      const departments = store.departments.map(d => {
        const dStudents = store.students.filter(s => s.is_active && s.department_id === d.id);
        const dIds = new Set(dStudents.map(s => s.id));
        const dGrades = store.grades.filter(g => dIds.has(g.student_id));
        const dAvg = dGrades.length
          ? (dGrades.reduce((sum, g) => sum + Number(g.mark), 0) / dGrades.length).toFixed(2)
          : '0.00';
        return {
          department_id: d.id,
          department_code: d.code,
          department_name: d.name,
          total_students: dStudents.length,
          dept_average_mark: dAvg,
          total_passes: dGrades.filter(g => Number(g.mark) >= 50).length,
          total_failures: dGrades.filter(g => Number(g.mark) < 50).length
        };
      });

      return {
        success: true,
        overview: {
          total_students: scopedStudents.length,
          total_departments: store.departments.length,
          average_mark: avgMark,
          passing_students: passingStudents,
          failing_students: failingStudents
        },
        departments
      };
    }

    const transcriptMatch = path.match(/^\/reports\/transcripts\/(.+)$/);
    if (transcriptMatch && method === 'GET') {
      const target = decodeURIComponent(transcriptMatch[1]);
      const student = store.students.find(s => String(s.id) === target || s.student_id === target);
      if (!student) throw new Error('Student not found.');
      if (currentUser?.role === 'Student' && student.user_id !== currentUser.id) {
        throw new Error('Access denied to transcript.');
      }
      const dept = store.departments.find(d => d.id === student.department_id);
      const courses = store.grades.filter(g => g.student_id === student.id).map(g => {
        const c = store.courses.find(co => co.id === g.course_id);
        const ap = store.academic_periods.find(p => p.id === g.academic_period_id);
        return {
          course_code: c?.code || '',
          course_title: c?.title || '',
          credits: c?.credits || 3,
          academic_period: ap?.name || '',
          mark: g.mark,
          letter_grade: computeLetterGrade(Number(g.mark))
        };
      });
      const totalCredits = courses.reduce((sum, c) => sum + (parseInt(c.credits, 10) || 0), 0);
      const averageMark = courses.length
        ? (courses.reduce((sum, c) => sum + Number(c.mark), 0) / courses.length).toFixed(2)
        : '0.00';

      return {
        success: true,
        transcript: {
          student: { ...student, department_name: dept?.name || '', department_code: dept?.code || '' },
          courses,
          totalCredits,
          averageMark
        }
      };
    }

    // Announcements
    if (path === '/announcements' && method === 'GET') {
      let list = store.announcements.map(a => {
        const d = store.departments.find(dep => dep.id === a.department_id);
        const u = store.users.find(usr => usr.id === a.posted_by);
        return {
          ...a,
          department_name: d?.name || null,
          department_code: d?.code || null,
          posted_by_name: u?.full_name || 'Admin'
        };
      });
      if ((currentUser?.role === 'Student' || currentUser?.role === 'Teacher' || currentUser?.role === 'Department Head') && currentUser.department_id) {
        list = list.filter(a => a.department_id === null || a.department_id === currentUser.department_id);
      }
      const priorityRank = { Urgent: 1, Academic: 2, General: 3 };
      list.sort((a, b) => (priorityRank[a.priority] || 3) - (priorityRank[b.priority] || 3) || b.id - a.id);
      return { success: true, announcements: list };
    }

    if (path === '/announcements' && method === 'POST') {
      if (currentUser?.role !== 'Admin' && currentUser?.role !== 'Department Head') {
        throw new Error('Access denied. Admin or Department Head required.');
      }
      if (!body.title || !body.content) throw new Error('Title and content are required.');
      const targetDeptId = currentUser.role === 'Department Head'
        ? currentUser.department_id
        : (body.department_id ? parseInt(body.department_id, 10) : null);
      const item = {
        id: store.nextIds.announcement++,
        title: body.title.trim(),
        content: body.content.trim(),
        priority: body.priority || 'General',
        department_id: targetDeptId,
        posted_by: currentUser.id,
        created_at: new Date().toISOString()
      };
      store.announcements.unshift(item);
      this.save(store);
      return { success: true, message: 'Announcement posted successfully.', announcement: item };
    }

    const annDelMatch = path.match(/^\/announcements\/(\d+)$/);
    if (annDelMatch && method === 'DELETE') {
      const id = parseInt(annDelMatch[1], 10);
      const idx = store.announcements.findIndex(a => a.id === id);
      if (idx === -1) throw new Error('Announcement not found.');
      if (currentUser?.role !== 'Admin' && store.announcements[idx].posted_by !== currentUser?.id) {
        throw new Error('Access denied.');
      }
      store.announcements.splice(idx, 1);
      this.save(store);
      return { success: true, message: 'Announcement deleted.' };
    }

    throw new Error(`Endpoint not available in demo mode: ${method} ${path}`);
  }
};

const API = {
  isOfflineDemo: false,
  onModeChange: null,

  setOfflineDemo(flag) {
    if (this.isOfflineDemo !== flag) {
      this.isOfflineDemo = flag;
      if (typeof this.onModeChange === 'function') {
        this.onModeChange(flag);
      }
    }
  },

  getToken() {
    return localStorage.getItem('sms_auth_token');
  },

  setToken(token) {
    if (token) {
      localStorage.setItem('sms_auth_token', token);
    } else {
      localStorage.removeItem('sms_auth_token');
    }
  },

  getCurrentUser() {
    try {
      const userStr = localStorage.getItem('sms_user');
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  },

  setCurrentUser(user) {
    if (user) {
      localStorage.setItem('sms_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('sms_user');
    }
  },

  async checkHealth(timeoutMs = 1500) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch(`${API_BASE}/health`, controller ? { signal: controller.signal } : {});
      if (!res.ok) throw new Error('API health check failed');
      const data = await res.json();
      if (data?.service !== 'Student Management System API') {
        throw new Error('Unexpected API service');
      }
      return data;
    } finally {
      if (timer) clearTimeout(timer);
    }
  },

  async request(endpoint, options = {}) {
    if (this.isOfflineDemo) {
      return DemoStore.handle(endpoint, options, this.getCurrentUser());
    }

    const token = this.getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...(options.headers || {})
    };

    const config = { ...options, headers };

    try {
      const res = await fetch(`${API_BASE}${endpoint}`, config);
      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json')
        ? await res.json().catch(() => ({}))
        : {};

      // If hitting a non-SMS server (404 without SMS JSON) or PostgreSQL backend 500 error, switch to Offline Demo Mode
      if (!contentType.includes('application/json') || res.status >= 500 || (res.status === 404 && !data.message)) {
        this.setOfflineDemo(true);
        return DemoStore.handle(endpoint, options, this.getCurrentUser());
      }

      if (!res.ok) {
        throw new Error(data.message || `Request failed with status ${res.status}`);
      }

      this.setOfflineDemo(false);
      return data;
    } catch (err) {
      // Network failure (server not started, CORS/file://) -> fallback to Offline Demo Mode
      if (err instanceof TypeError || /Failed to fetch|NetworkError/i.test(err.message)) {
        this.setOfflineDemo(true);
        return DemoStore.handle(endpoint, options, this.getCurrentUser());
      }
      console.error(`API Error on [${options.method || 'GET'} ${endpoint}]:`, err.message);
      throw err;
    }
  },

  // Auth Endpoints
  async login(email, password) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    this.setToken(data.token);
    this.setCurrentUser(data.user);
    return data;
  },

  async logout() {
    this.setToken(null);
    this.setCurrentUser(null);
  },

  async getProfile() {
    return this.request('/auth/profile');
  },

  // Academic Reference Data
  async getDepartments() {
    return this.request('/academic/departments');
  },

  async getCourses(department_id = null) {
    const q = department_id ? `?department_id=${department_id}` : '';
    return this.request(`/academic/courses${q}`);
  },

  async getAcademicPeriods() {
    return this.request('/academic/academic-periods');
  },

  // Students Endpoints
  async getStudents(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/students?${query}`);
  },

  async getStudentById(id) {
    return this.request(`/students/${id}`);
  },

  async createStudent(studentData) {
    return this.request('/students', {
      method: 'POST',
      body: JSON.stringify(studentData)
    });
  },

  async updateStudent(id, studentData) {
    return this.request(`/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(studentData)
    });
  },

  async softDeleteStudent(id) {
    return this.request(`/students/${id}`, {
      method: 'DELETE'
    });
  },

  async restoreStudent(id) {
    return this.request(`/students/${id}/restore`, {
      method: 'POST'
    });
  },

  // Grades Endpoints
  async getGrades(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/grades?${query}`);
  },

  async saveGrade(gradeData) {
    return this.request('/grades', {
      method: 'POST',
      body: JSON.stringify(gradeData)
    });
  },

  // Rankings
  async getRankings(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/rankings?${query}`);
  },

  // Reports
  async getSummaryStats() {
    return this.request('/reports/summary');
  },

  async getDepartmentReport(deptId) {
    return this.request(`/reports/departments/${deptId}`);
  },

  async getStudentTranscript(studentId) {
    return this.request(`/reports/transcripts/${studentId}`);
  },

  // Admin user management
  async getUsers() {
    return this.request('/academic/users');
  },

  async toggleUserStatus(id) {
    return this.request(`/academic/users/${id}/toggle-status`, {
      method: 'PATCH'
    });
  },

  // Announcements
  async getAnnouncements(department_id = null) {
    const q = department_id ? `?department_id=${department_id}` : '';
    return this.request(`/announcements${q}`);
  },

  async createAnnouncement(data) {
    return this.request('/announcements', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async deleteAnnouncement(id) {
    return this.request(`/announcements/${id}`, {
      method: 'DELETE'
    });
  }
};
