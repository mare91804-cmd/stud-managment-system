/**
 * API Verification & Integration Test Suite
 * Tests Auth, RBAC, BR-01 (Grading), BR-02 (Ranking), BR-03 (Soft Delete)
 */
const http = require('http');
const app = require('../src/app');

let server;
let port;
let baseUrl;

function request(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const options = {
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, body: parsed });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', reject);

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('🧪 Starting Student Management System Verification Tests...\n');

  // Start server on ephemeral port
  server = app.listen(0);
  port = server.address().port;
  baseUrl = `http://localhost:${port}`;

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    // Test 1: Health check
    const health = await request('GET', '/api/health');
    assert(health.status === 200 && health.body.status === 'online', 'Health endpoint responds with 200 OK');

    // Test 2: Login with Admin account
    const adminLogin = await request('POST', '/api/auth/login', {
      email: 'admin@sms.edu',
      password: 'password123'
    });
    assert(adminLogin.status === 200 && adminLogin.body.token, 'Admin logs in and receives JWT token');
    const adminToken = adminLogin.body.token;

    // Test 3: Login with Teacher account
    const teacherLogin = await request('POST', '/api/auth/login', {
      email: 'teacher.smith@sms.edu',
      password: 'password123'
    });
    assert(teacherLogin.status === 200 && teacherLogin.body.user.role === 'Teacher', 'Teacher logs in successfully');
    const teacherToken = teacherLogin.body.token;

    // Test 4: Login with Student account
    const studentLogin = await request('POST', '/api/auth/login', {
      email: 'student.abebe@sms.edu',
      password: 'password123'
    });
    assert(studentLogin.status === 200 && studentLogin.body.user.role === 'Student', 'Student logs in successfully');
    const studentToken = studentLogin.body.token;

    // Test 5: Login with Department Head account
    const headLogin = await request('POST', '/api/auth/login', {
      email: 'head.se@sms.edu',
      password: 'password123'
    });
    assert(headLogin.status === 200 && headLogin.body.user.role === 'Department Head', 'Department Head logs in successfully');
    const headToken = headLogin.body.token;

    // Test 6: RBAC Protection - Student cannot create a student record
    const rbacTest1 = await request('POST', '/api/students', {
      student_id: 'HACK001',
      full_name: 'Hacker Student',
      department_id: 1,
      academic_year: '1st Year'
    }, studentToken);
    assert(rbacTest1.status === 403, 'RBAC prevents Student from adding student records (403 Forbidden)');

    // Test 7: Admin adds a student
    const newStudentId = `TEST_${Date.now().toString().slice(-4)}`;
    const addStudentRes = await request('POST', '/api/students', {
      student_id: newStudentId,
      full_name: 'Test Student Intern',
      email: `${newStudentId.toLowerCase()}@sms.edu`,
      phone: '+251900000000',
      department_id: 1,
      academic_year: '2nd Year',
      initial_mark: 85
    }, adminToken);
    assert(addStudentRes.status === 201 && addStudentRes.body.student.id, 'Admin successfully adds a new student record');
    const createdStudentPk = addStudentRes.body.student.id;

    // Test 8: BR-01 Grading Rule (Reject mark > 100)
    const invalidGradeRes = await request('POST', '/api/grades', {
      student_id: createdStudentPk,
      course_id: 1,
      academic_period_id: 1,
      mark: 105.5
    }, adminToken);
    assert(invalidGradeRes.status === 400, 'BR-01 rejects grades exceeding 100.00 (400 Bad Request)');

    // Test 9: BR-01 Grading Rule (Accept mark in 0-100)
    const validGradeRes = await request('POST', '/api/grades', {
      student_id: createdStudentPk,
      course_id: 1,
      academic_period_id: 1,
      mark: 95.0
    }, adminToken);
    assert(validGradeRes.status === 200 && validGradeRes.body.grade.letter_grade === 'A+', 'BR-01 accepts grade and sets A+');

    // Test 10: BR-02 Ranking calculation
    const rankingRes = await request('GET', '/api/rankings', null, adminToken);
    assert(rankingRes.status === 200 && Array.isArray(rankingRes.body.rankings), 'BR-02 rankings endpoint returns department rankings');

    // Test 11: BR-03 Soft Deletion
    const softDeleteRes = await request('DELETE', `/api/students/${createdStudentPk}`, null, adminToken);
    assert(softDeleteRes.status === 200 && softDeleteRes.body.student.is_active === false, 'BR-03 Soft deletion marks is_active=false');

    // Test 12: Verify soft deleted student is omitted from active directory
    const activeStudentsRes = await request('GET', '/api/students', null, adminToken);
    const foundDeleted = activeStudentsRes.body.students.some(s => s.id === createdStudentPk);
    assert(!foundDeleted, 'Soft-deleted student is excluded from default active student listing');

    // Test 13: Summary Reports
    const summaryRes = await request('GET', '/api/reports/summary', null, adminToken);
    assert(summaryRes.status === 200 && summaryRes.body.overview.total_students > 0, 'Analytics reports return overall stats and metrics');

    console.log(`\n=======================================================`);
    console.log(`✨ Test Results: ${passed} Passed, ${failed} Failed`);
    console.log(`=======================================================\n`);

  } catch (err) {
    console.error('Fatal test error:', err);
    failed++;
  } finally {
    server.close();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runTests();
