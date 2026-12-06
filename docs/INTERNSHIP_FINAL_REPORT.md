# UNIVERSITY INTERNSHIP FINAL PROJECT REPORT
## DESIGN AND IMPLEMENTATION OF AN ENTERPRISE STUDENT MANAGEMENT SYSTEM (SMS)
### WITH ROLE-BASED ACCESS CONTROL AND POSTGRESQL ANALYTICAL RANKINGS

**Author:** Software Engineering Intern  
**Academic Year:** 2026/2027  
**Host Institution:** Academic Internship Program  
**Technology Stack:** HTML5, CSS3, JavaScript (ES6+), Node.js, Express.js, PostgreSQL 17  

---

## EXECUTIVE SUMMARY

In higher education institutions, managing student academic records, course grading, departmental performance, and transcript generation manually or via fragmented spreadsheets results in data inconsistency, unauthorized grade modifications, and audit failures. 

This project delivers a production-grade, web-based **Student Management System (SMS)** built upon a decoupled Three-Tier Architecture. The system incorporates **five distinct institutional user classes** (System Administrator, Registrar, Teacher, Department Head, and Student) guarded by cryptographic JSON Web Tokens (JWT) and Role-Based Access Control (RBAC). 

Core achievements include:
1. **100-Point Numerical Grading Standard (BR-01)** enforced via PostgreSQL database-level `CHECK` constraints and automated letter grade evaluations.
2. **Department-Based Analytical Ranking Engine (BR-02)** utilizing PostgreSQL `DENSE_RANK()` window functions to rank students fairly without rank inflation.
3. **Audit-Compliant Soft Deletion Policy (BR-03)** ensuring that when student profiles are retired, all academic histories, credits, and transcripts remain intact.
4. **Interactive Multi-Role Client Dashboard** with automated 1-click role emulation, live search/filtering, and CSV/PDF export.

---

## 1. INTRODUCTION & PROBLEM DEFINITION

### 1.1 Background
Educational institutions require robust information systems to coordinate admissions, course enrollments, grading, and academic standing. Traditional decentralized record-keeping introduces severe bottlenecks:
- Inconsistent grade formats across academic departments.
- Human error in GPA and departmental ranking calculations.
- Accidental or malicious permanent deletion of academic histories.
- Lack of role separation between registrars and grading faculty.

### 1.2 Objectives
The primary objectives of the internship project were:
- To design and implement a secure, normalized PostgreSQL database adhering to Third Normal Form (3NF).
- To develop a secure RESTful API using Node.js and Express enforcing strict RBAC.
- To implement automated department-level ranking using SQL analytical window functions.
- To design a modern, responsive user portal that serves tailored views to administrators, registrars, teachers, department heads, and students.
- To validate all business rules with an automated test suite.

---

## 2. SYSTEM ARCHITECTURE & DESIGN

### 2.1 Three-Tier Architecture

```
+-------------------------------------------------------------+
|                     PRESENTATION LAYER                      |
|  - HTML5 Responsive Viewport & Modern CSS3 Layout           |
|  - Modular Vanilla JavaScript (ES6+) API Client             |
|  - Dynamic Role-Tailored Views & CSV/Print Exporters        |
+-------------------------------------------------------------+
                              |
                              | HTTPS / JSON REST API
                              v
+-------------------------------------------------------------+
|                     APPLICATION LAYER                       |
|  - Node.js Runtime Engine & Express.js Router               |
|  - JWT Authentication Middleware & RBAC Permission Guards   |
|  - Controller Logic, Input Validation & Error Handling      |
+-------------------------------------------------------------+
                              |
                              | node-postgres (pg) Connection Pool
                              v
+-------------------------------------------------------------+
|                        DATA LAYER                           |
|  - PostgreSQL 17 Relational Database Server                 |
|  - ACID Compliant Relational Tables (3NF)                   |
|  - CHECK Constraints, Foreign Keys & B-Tree Indexes         |
|  - Analytical Views: v_student_rankings & v_dept_performance|
+-------------------------------------------------------------+
```

### 2.2 Relational Data Model (3NF)

The database schema comprises 7 relational entities with strict referential integrity:

1. **`departments`**: Institutional academic units (`id`, `code`, `name`, `description`).
2. **`users`**: Authenticated system accounts (`id`, `full_name`, `email`, `password_hash`, `role`, `department_id`, `is_active`).
3. **`academic_periods`**: Semesters and calendar terms (`id`, `name`, `semester`, `academic_year`, `is_current`).
4. **`courses`**: Course catalog (`id`, `code`, `title`, `credits`, `department_id`).
5. **`teacher_courses`**: Faculty course assignments (`id`, `teacher_id`, `course_id`, `academic_period_id`).
6. **`students`**: Student demographic and enrollment records (`id`, `student_id`, `user_id`, `full_name`, `email`, `department_id`, `academic_year`, `status`, `is_active`, `deleted_at`).
7. **`grades`**: Course marks on a 0–100 scale (`id`, `student_id`, `course_id`, `academic_period_id`, `mark`, `letter_grade`, `entered_by`).

---

## 3. BUSINESS RULES IMPLEMENTATION

### 3.1 BR-01: 100-Point Grading System
Student marks must strictly satisfy $0.00 \le \text{Mark} \le 100.00$. This rule is enforced at three distinct security boundaries:
- **Client Side:** HTML5 input element attributes (`min="0" max="100"`).
- **Application Middleware:** Express controller validation verifying `Number.isFinite(mark) && mark >= 0 && mark <= 100`.
- **Database Engine:** PostgreSQL table definition constraint:
  ```sql
  CONSTRAINT check_mark_range CHECK (mark >= 0 AND mark <= 100)
  ```

### 3.2 BR-02: Department-Based Dense Ranking
Rankings are calculated dynamically per department and academic period. To avoid gaps in rank ordering when ties occur, the SQL `DENSE_RANK()` window function was selected:
```sql
CREATE OR REPLACE VIEW v_student_rankings AS
SELECT 
    s.id AS student_pk,
    s.student_id,
    s.full_name,
    s.department_id,
    d.name AS department_name,
    ROUND(AVG(g.mark), 2) AS average_mark,
    DENSE_RANK() OVER (
        PARTITION BY s.department_id, g.academic_period_id 
        ORDER BY AVG(g.mark) DESC
    ) AS department_rank
FROM students s
JOIN departments d ON s.department_id = d.id
JOIN grades g ON s.id = g.student_id
WHERE s.is_active = TRUE
GROUP BY s.id, s.student_id, s.full_name, s.department_id, d.name, g.academic_period_id;
```

### 3.3 BR-03: Soft Deletion & Audit Policy
To ensure compliance with university data governance guidelines:
```sql
UPDATE students
SET is_active = FALSE,
    deleted_at = CURRENT_TIMESTAMP,
    status = 'Inactive'
WHERE id = $1;
```
Historical course enrollments, grade records, and graduation histories are completely preserved.

---

## 4. VERIFICATION & TEST RESULTS

An automated integration test harness (`tests/api.test.js`) was engineered to validate all operations programmatically:

| Test ID | Objective | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| **TC-01** | API Health Endpoint | HTTP 200 OK, JSON status online | HTTP 200 OK | ✅ PASS |
| **TC-02** | Administrator Authentication | Returns signed JWT token | Token received | ✅ PASS |
| **TC-03** | Faculty Authentication | Authenticates Teacher account | Token received | ✅ PASS |
| **TC-04** | Student Authentication | Authenticates Student account | Token received | ✅ PASS |
| **TC-05** | Department Head Authentication | Authenticates Head account | Token received | ✅ PASS |
| **TC-06** | Student RBAC Privilege Guard | Student rejected from creating records | HTTP 403 Forbidden | ✅ PASS |
| **TC-07** | Student Record Creation | Admin/Registrar registers student | HTTP 201 Created | ✅ PASS |
| **TC-08** | BR-01 Boundary (Grade > 100) | Mark = 105.5 rejected | HTTP 400 Bad Request | ✅ PASS |
| **TC-09** | BR-01 Valid Grade (0-100) | Mark = 95.0 accepted with A+ | HTTP 200 OK | ✅ PASS |
| **TC-10** | BR-02 Department Ranking | Returns calculated dense ranks | Rankings calculated | ✅ PASS |
| **TC-11** | BR-03 Soft Deletion | Marks is_active = false | Record preserved | ✅ PASS |
| **TC-12** | Active Directory Scoping | Soft-deleted student excluded | Excluded from view | ✅ PASS |
| **TC-13** | Institutional Analytics | Aggregates summary pass/fail data | Stats calculated | ✅ PASS |

**Test Result Summary: 13 Tests Executed, 13 Passed (100% Success Rate).**

---

## 5. USER MANUAL & ROLE OPERATION GUIDE

1. **System Administrator (`admin@sms.edu`):**
   - Manage user credentials, toggle account activation, view global student directory, review system analytics.
2. **Registrar (`registrar@sms.edu`):**
   - Register students via modal form, edit demographic details, soft-delete inactive students, restore archived records.
3. **Teacher (`teacher.smith@sms.edu`):**
   - Access assigned courses, input student marks (0–100 scale), review class grade rosters.
4. **Department Head (`head.se@sms.edu`):**
   - Review department students, monitor departmental ranking tables, export performance reports.
5. **Student (`student.abebe@sms.edu`):**
   - View official academic transcript, check completed course credits, inspect GPA and verified departmental standing.

---

## 6. CONCLUSION & RECOMMENDATIONS

The Student Management System successfully fulfills all functional, architectural, and security requirements outlined in the initial specification. By adopting modern software engineering standards—including PostgreSQL ACID guarantees, 3NF normalization, window functions, and multi-layered RBAC—the project provides a viable, extensible foundation for institutional academic management.
