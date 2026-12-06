const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
};

const DB_NAME = process.env.DB_NAME || 'student_management_db';

async function initDatabase() {
  console.log('🔄 [1/4] Connecting to PostgreSQL root instance...');
  const rootClient = new Client({ ...dbConfig, database: 'postgres' });

  try {
    await rootClient.connect();
    console.log('✅ Connected to PostgreSQL root server.');

    // Check if database exists, if not create it
    const res = await rootClient.query(
      `SELECT 1 FROM pg_database WHERE datname = $1`,
      [DB_NAME]
    );

    if (res.rowCount === 0) {
      console.log(`🔨 Creating database "${DB_NAME}"...`);
      await rootClient.query(`CREATE DATABASE "${DB_NAME}"`);
      console.log(`✅ Database "${DB_NAME}" created successfully.`);
    } else {
      console.log(`ℹ️ Database "${DB_NAME}" already exists.`);
    }
  } catch (err) {
    console.error('❌ Failed at root database step:', err.message);
    process.exit(1);
  } finally {
    await rootClient.end();
  }

  // Connect to target database and apply schema & seeds
  console.log(`🔄 [2/4] Connecting to target database "${DB_NAME}"...`);
  const appClient = new Client({ ...dbConfig, database: DB_NAME });

  try {
    await appClient.connect();
    console.log('✅ Connected to target database.');

    // Run schema.sql
    console.log('🔄 [3/4] Executing schema.sql DDL scripts...');
    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await appClient.query(schemaSql);
    console.log('✅ Schema tables, views, and indexes created.');

    // Insert Seed Data
    console.log('🔄 [4/4] Inserting rich seed data for all 5 roles...');

    // 1. Departments
    const deptResult = await appClient.query(`
      INSERT INTO departments (code, name, description) VALUES
      ('SE', 'Software Engineering', 'Department of Software Engineering & Architecture'),
      ('CS', 'Computer Science', 'Department of Computer Science & Artificial Intelligence'),
      ('IT', 'Information Technology', 'Department of Network & Systems Technology'),
      ('IS', 'Information Systems', 'Department of Business Information Systems')
      RETURNING id, code;
    `);

    const depts = {};
    deptResult.rows.forEach(r => depts[r.code] = r.id);

    // 2. Academic Periods
    const periodResult = await appClient.query(`
      INSERT INTO academic_periods (name, semester, academic_year, is_current) VALUES
      ('2026/2027 Semester 1', 'Semester 1', 2026, TRUE),
      ('2025/2026 Semester 2', 'Semester 2', 2025, FALSE)
      RETURNING id, name;
    `);
    const currentPeriodId = periodResult.rows[0].id;

    // 3. Password hashing for standard password
    const defaultPassword = 'password123';
    const passwordHash = await bcrypt.hash(defaultPassword, 10);

    // 4. Create Users for all 5 roles
    const userResult = await appClient.query(`
      INSERT INTO users (full_name, email, password_hash, role, department_id) VALUES
      ('Dr. Selamawit Bekele (Admin)', 'admin@sms.edu', $1, 'Admin', NULL),
      ('Ato Dawit Tadesse (Registrar)', 'registrar@sms.edu', $1, 'Registrar', NULL),
      ('Prof. Michael Smith (Teacher)', 'teacher.smith@sms.edu', $1, 'Teacher', $2),
      ('Dr. Hana Tesfaye (Dept Head)', 'head.se@sms.edu', $1, 'Department Head', $2),
      ('Dr. Abebe Worku (CS Head)', 'head.cs@sms.edu', $1, 'Department Head', $3),
      ('Abebe Kebede (Student)', 'student.abebe@sms.edu', $1, 'Student', $2),
      ('Sara Yohannes (Student)', 'student.sara@sms.edu', $1, 'Student', $2),
      ('Bereket Haile (Student)', 'student.bereket@sms.edu', $1, 'Student', $3)
      RETURNING id, email, role;
    `, [passwordHash, depts['SE'], depts['CS']]);

    const usersByEmail = {};
    userResult.rows.forEach(u => usersByEmail[u.email] = u.id);

    // 5. Courses
    const courseResult = await appClient.query(`
      INSERT INTO courses (code, title, credits, department_id) VALUES
      ('SE301', 'Data Structures & Algorithms', 4, $1),
      ('SE302', 'Web Application Engineering', 4, $1),
      ('SE303', 'Database Systems Management', 3, $1),
      ('CS301', 'Artificial Intelligence & ML', 4, $2),
      ('CS302', 'Operating Systems Concepts', 3, $2),
      ('IT201', 'Computer Network Security', 3, $3),
      ('IS201', 'Enterprise Resource Planning', 3, $4)
      RETURNING id, code;
    `, [depts['SE'], depts['CS'], depts['IT'], depts['IS']]);

    const coursesByCode = {};
    courseResult.rows.forEach(c => coursesByCode[c.code] = c.id);

    // 6. Teacher assigned courses
    await appClient.query(`
      INSERT INTO teacher_courses (teacher_id, course_id, academic_period_id) VALUES
      ($1, $2, $4),
      ($1, $3, $4)
    `, [usersByEmail['teacher.smith@sms.edu'], coursesByCode['SE301'], coursesByCode['SE302'], currentPeriodId]);

    // 7. Students (linked to user account where applicable)
    const studentResult = await appClient.query(`
      INSERT INTO students (student_id, user_id, full_name, email, phone, department_id, academic_year, status, is_active) VALUES
      ('SE001', $1, 'Abebe Kebede', 'student.abebe@sms.edu', '+251911223344', $2, '3rd Year', 'Active', TRUE),
      ('SE002', $3, 'Sara Yohannes', 'student.sara@sms.edu', '+251922334455', $2, '3rd Year', 'Active', TRUE),
      ('SE003', NULL, 'Daniel Girma', 'daniel.girma@sms.edu', '+251933445566', $2, '3rd Year', 'Active', TRUE),
      ('SE004', NULL, 'Hiwot Melaku', 'hiwot.melaku@sms.edu', '+251944556677', $2, '3rd Year', 'Active', TRUE),
      ('CS001', $4, 'Bereket Haile', 'student.bereket@sms.edu', '+251955667788', $5, '2nd Year', 'Active', TRUE),
      ('CS002', NULL, 'Martha Assefa', 'martha.assefa@sms.edu', '+251966778899', $5, '2nd Year', 'Active', TRUE),
      ('IT001', NULL, 'Yared Alemu', 'yared.alemu@sms.edu', '+251977889900', $6, '1st Year', 'Active', TRUE)
      RETURNING id, student_id;
    `, [
      usersByEmail['student.abebe@sms.edu'],
      depts['SE'],
      usersByEmail['student.sara@sms.edu'],
      usersByEmail['student.bereket@sms.edu'],
      depts['CS'],
      depts['IT']
    ]);

    const studentsById = {};
    studentResult.rows.forEach(s => studentsById[s.student_id] = s.id);

    // 8. Grades (0 to 100) with automatic letter grades
    function getLetterGrade(mark) {
      if (mark >= 90) return 'A+';
      if (mark >= 85) return 'A';
      if (mark >= 80) return 'A-';
      if (mark >= 75) return 'B+';
      if (mark >= 70) return 'B';
      if (mark >= 65) return 'B-';
      if (mark >= 50) return 'C';
      return 'F';
    }

    const gradeEntries = [
      // Abebe Kebede (SE) - High Achiever
      { s: 'SE001', c: 'SE301', m: 94.5 },
      { s: 'SE001', c: 'SE302', m: 91.0 },
      { s: 'SE001', c: 'SE303', m: 88.0 },
      // Sara Yohannes (SE) - Top Achiever (Tied with Abebe or 1st)
      { s: 'SE002', c: 'SE301', m: 96.0 },
      { s: 'SE002', c: 'SE302', m: 93.5 },
      { s: 'SE002', c: 'SE303', m: 92.0 },
      // Daniel Girma (SE) - Solid Performer
      { s: 'SE003', c: 'SE301', m: 78.0 },
      { s: 'SE003', c: 'SE302', m: 74.5 },
      { s: 'SE003', c: 'SE303', m: 80.0 },
      // Hiwot Melaku (SE) - Passing
      { s: 'SE004', c: 'SE301', m: 62.0 },
      { s: 'SE004', c: 'SE302', m: 58.0 },
      { s: 'SE004', c: 'SE303', m: 65.0 },
      // Bereket Haile (CS)
      { s: 'CS001', c: 'CS301', m: 89.0 },
      { s: 'CS001', c: 'CS302', m: 85.5 },
      // Martha Assefa (CS)
      { s: 'CS002', c: 'CS301', m: 92.0 },
      { s: 'CS002', c: 'CS302', m: 88.0 },
      // Yared Alemu (IT)
      { s: 'IT001', c: 'IT201', m: 81.0 }
    ];

    const teacherId = usersByEmail['teacher.smith@sms.edu'];

    for (const g of gradeEntries) {
      await appClient.query(`
        INSERT INTO grades (student_id, course_id, academic_period_id, mark, letter_grade, entered_by)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [
        studentsById[g.s],
        coursesByCode[g.c],
        currentPeriodId,
        g.m,
        getLetterGrade(g.m),
        teacherId
      ]);
    }

    // 9. Announcements
    await appClient.query(`
      INSERT INTO announcements (title, content, priority, department_id, posted_by) VALUES
      ('Academic Calendar & Exam Schedules Released', 'Final examination schedules for 2026/2027 Semester 1 have been published. All students are requested to review room allocations.', 'Academic', NULL, $1),
      ('Software Engineering Project Review Date', 'All 3rd and 4th year Software Engineering students must submit their capstone milestone documentation by Friday.', 'Urgent', $2, $3),
      ('Library Extended Hours for Final Revisions', 'The central university library will remain open 24/7 during the study break.', 'General', NULL, $1);
    `, [usersByEmail['admin@sms.edu'], depts['SE'], usersByEmail['head.se@sms.edu']]);

    console.log('🎉 Seed data successfully populated!');
    console.log('----------------------------------------------------');
    console.log('DEFAULT TEST ACCOUNTS (Password for all: "password123"):');
    console.log('1. Admin:           admin@sms.edu');
    console.log('2. Registrar:       registrar@sms.edu');
    console.log('3. Teacher:         teacher.smith@sms.edu');
    console.log('4. Dept Head (SE):  head.se@sms.edu');
    console.log('5. Student:         student.abebe@sms.edu');
    console.log('----------------------------------------------------');

  } catch (err) {
    console.error('❌ Database initialization error:', err.message);
    process.exit(1);
  } finally {
    await appClient.end();
  }
}

initDatabase();
