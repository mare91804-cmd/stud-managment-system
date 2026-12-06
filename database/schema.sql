-- ====================================================================
-- STUDENT MANAGEMENT SYSTEM (SMS) - DATABASE SCHEMA (PostgreSQL)
-- Supports 5 Roles: Admin, Registrar, Teacher, Department Head, Student
-- Features: 100-Point Grading, Dept-Based Ranking, Soft Delete
-- ====================================================================

-- 1. Clean existing tables if needed
DROP VIEW IF EXISTS v_student_rankings CASCADE;
DROP VIEW IF EXISTS v_department_performance CASCADE;
DROP TABLE IF EXISTS announcements CASCADE;
DROP TABLE IF EXISTS grades CASCADE;
DROP TABLE IF EXISTS teacher_courses CASCADE;
DROP TABLE IF EXISTS courses CASCADE;
DROP TABLE IF EXISTS academic_periods CASCADE;
DROP TABLE IF EXISTS students CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS departments CASCADE;

-- 2. Departments Table
CREATE TABLE departments (
    id SERIAL PRIMARY KEY,
    code VARCHAR(10) UNIQUE NOT NULL,
    name VARCHAR(120) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Users Table (Admin, Registrar, Teacher, Department Head, Student)
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL CHECK (role IN ('Admin', 'Registrar', 'Teacher', 'Department Head', 'Student')),
    department_id INT REFERENCES departments(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Academic Periods Table
CREATE TABLE academic_periods (
    id SERIAL PRIMARY KEY,
    name VARCHAR(60) UNIQUE NOT NULL, -- e.g., '2026/2027 Semester 1'
    semester VARCHAR(20) NOT NULL,
    academic_year INT NOT NULL,
    is_current BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Courses Table
CREATE TABLE courses (
    id SERIAL PRIMARY KEY,
    code VARCHAR(20) UNIQUE NOT NULL,
    title VARCHAR(150) NOT NULL,
    credits INT NOT NULL CHECK (credits > 0),
    department_id INT NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Teacher Course Assignments Table
CREATE TABLE teacher_courses (
    id SERIAL PRIMARY KEY,
    teacher_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    academic_period_id INT NOT NULL REFERENCES academic_periods(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (teacher_id, course_id, academic_period_id)
);

-- 7. Students Table (with Soft-Deletion support)
CREATE TABLE students (
    id SERIAL PRIMARY KEY,
    student_id VARCHAR(50) UNIQUE NOT NULL,
    user_id INT UNIQUE REFERENCES users(id) ON DELETE SET NULL,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) UNIQUE,
    phone VARCHAR(30),
    department_id INT NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
    academic_year VARCHAR(30) NOT NULL, -- e.g., '1st Year', '2nd Year', '3rd Year', '4th Year'
    status VARCHAR(20) DEFAULT 'Active' CHECK (status IN ('Active', 'Graduated', 'Suspended', 'Inactive')),
    is_active BOOLEAN DEFAULT TRUE,
    deleted_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Grades Table (0 to 100 Grading Scale BR-01)
CREATE TABLE grades (
    id SERIAL PRIMARY KEY,
    student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    academic_period_id INT NOT NULL REFERENCES academic_periods(id) ON DELETE CASCADE,
    mark NUMERIC(5,2) NOT NULL CHECK (mark >= 0 AND mark <= 100),
    letter_grade VARCHAR(5),
    entered_by INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (student_id, course_id, academic_period_id)
);

-- 9. Performance Indexes
CREATE INDEX idx_students_dept ON students(department_id);
CREATE INDEX idx_students_active ON students(is_active);
CREATE INDEX idx_students_student_id ON students(student_id);
CREATE INDEX idx_grades_student ON grades(student_id);
CREATE INDEX idx_grades_course ON grades(course_id);
CREATE INDEX idx_grades_period ON grades(academic_period_id);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);

-- 10. Comprehensive Department-Based Ranking View (BR-02)
CREATE OR REPLACE VIEW v_student_rankings AS
SELECT 
    s.id AS student_pk,
    s.student_id,
    s.full_name,
    s.department_id,
    d.code AS department_code,
    d.name AS department_name,
    s.academic_year,
    s.status,
    s.is_active,
    g.academic_period_id,
    ap.name AS academic_period_name,
    COUNT(g.id) AS courses_graded,
    ROUND(AVG(g.mark), 2) AS average_mark,
    DENSE_RANK() OVER (
        PARTITION BY s.department_id, g.academic_period_id 
        ORDER BY AVG(g.mark) DESC
    ) AS department_rank,
    DENSE_RANK() OVER (
        PARTITION BY g.academic_period_id 
        ORDER BY AVG(g.mark) DESC
    ) AS overall_rank
FROM students s
JOIN departments d ON s.department_id = d.id
JOIN grades g ON s.id = g.student_id
JOIN academic_periods ap ON g.academic_period_id = ap.id
WHERE s.is_active = TRUE
GROUP BY 
    s.id, s.student_id, s.full_name, s.department_id, 
    d.code, d.name, s.academic_year, s.status, s.is_active, 
    g.academic_period_id, ap.name;

-- 11. Department Summary Analytics View
CREATE OR REPLACE VIEW v_department_performance AS
SELECT 
    d.id AS department_id,
    d.name AS department_name,
    d.code AS department_code,
    COUNT(DISTINCT s.id) AS total_students,
    ROUND(COALESCE(AVG(g.mark), 0), 2) AS dept_average_mark,
    COUNT(CASE WHEN g.mark >= 50 THEN 1 END) AS total_passes,
    COUNT(CASE WHEN g.mark < 50 THEN 1 END) AS total_failures
FROM departments d
LEFT JOIN students s ON d.id = s.department_id AND s.is_active = TRUE
LEFT JOIN grades g ON s.id = g.student_id
GROUP BY d.id, d.name, d.code;

-- 12. Campus Announcements Table
CREATE TABLE announcements (
    id SERIAL PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    content TEXT NOT NULL,
    priority VARCHAR(20) DEFAULT 'General' CHECK (priority IN ('Urgent', 'Academic', 'General')),
    department_id INT REFERENCES departments(id) ON DELETE CASCADE,
    posted_by INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_announcements_dept ON announcements(department_id);
CREATE INDEX idx_announcements_priority ON announcements(priority);
