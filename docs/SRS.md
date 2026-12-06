# SOFTWARE REQUIREMENTS SPECIFICATION (SRS)
## Student Management System (SMS)

**Document Version:** 1.0  
**Status:** Approved Requirements Specification  
**System Type:** Enterprise Web Application  
**Target Organization:** Higher Education Academic Institution  

---

### 1. Introduction

#### 1.1 Purpose
This Software Requirements Specification (SRS) defines the functional, non-functional, and data requirements for the web-based **Student Management System (SMS)**. The system is designed to streamline academic operations, centralize student records, enforce a 100-point numerical grading standard, compute departmental student rankings, and ensure role-based access control (RBAC).

#### 1.2 Scope
The system serves five primary user groups:
1. **System Administrator**
2. **Registrar**
3. **Teacher (Faculty)**
4. **Department Head**
5. **Student**

Key modules include User Authentication, Student Record Management, Course & Academic Period Management, Grade Recording, Departmental Ranking Computation, and Institutional Analytics.

---

### 2. Overall Description

#### 2.1 Product Perspective
The system operates as a modern Three-Tier Client-Server Architecture:
- **Presentation Layer**: HTML5, CSS3, ES6+ JavaScript client consuming REST endpoints.
- **Application Layer**: Node.js and Express.js backend exposing secure JSON REST APIs.
- **Data Layer**: PostgreSQL 17 relational database handling storage, foreign keys, and analytical views.

#### 2.2 User Role Classifications

| User Class | Scope & Responsibilities |
|---|---|
| **Administrator** | Global administrative access: user management, role assignments, system status configuration. |
| **Registrar** | Academic admissions & student records: register new students, edit profiles, soft delete and restore archives. |
| **Teacher** | Faculty grading: view assigned course rosters, record numerical marks (0–100), update existing grades. |
| **Department Head** | Department academic leadership: monitor department students, review ranking tables, inspect pass/fail metrics. |
| **Student** | Student self-service: inspect personal academic record, course enrollment, verified grades, and department rank. |

---

### 3. Business Rules (BR)

- **BR-01: 100-Point Grading System**
  - Marks must be numerical values in the range $0.00 \le \text{Mark} \le 100.00$.
  - Letter grades are calculated automatically:
    - $90 \le \text{Mark} \le 100 \implies \text{A+}$
    - $85 \le \text{Mark} < 90 \implies \text{A}$
    - $80 \le \text{Mark} < 85 \implies \text{A-}$
    - $75 \le \text{Mark} < 80 \implies \text{B+}$
    - $70 \le \text{Mark} < 75 \implies \text{B}$
    - $65 \le \text{Mark} < 70 \implies \text{B-}$
    - $50 \le \text{Mark} < 65 \implies \text{C}$
    - $\text{Mark} < 50 \implies \text{F}$

- **BR-02: Department-Based Dense Ranking**
  - Rankings are calculated independently per academic department and academic period.
  - Rankings are ordered descending by cumulative average mark:
    $$\text{Average Mark} = \frac{\sum \text{Mark}_i}{N}$$
  - PostgreSQL `DENSE_RANK()` is utilized: students with identical average marks receive identical ranks without skipping numbers.

- **BR-03: Soft Deletion Audit Policy**
  - Student records are never permanently deleted with SQL `DELETE`.
  - When deleted, `is_active` is set to `FALSE` and `deleted_at` is set to `CURRENT_TIMESTAMP`.
  - Historical grades and course transcripts remain preserved for audit compliance.

- **BR-04: Role-Based Authorization**
  - All protected endpoints require a signed Bearer JWT token.
  - Operations are restricted strictly according to the user's role and departmental scope.

---

### 4. Functional Requirements

- **FR-01 (Authentication & Session):** Users log in using email and password. System returns JWT token with expiration.
- **FR-02 (User Management):** Administrators can view, create, and enable/disable institutional accounts.
- **FR-03 (Add Student):** Registrars and Admins can register new student profiles with duplicate ID prevention.
- **FR-04 (View Student Directory):** Filter and browse students by department, year, status, and active/archive state.
- **FR-05 (Search Student):** Real-time search across student ID, name, and department.
- **FR-06 (Update Student):** Registrars and Admins can update demographic and academic details.
- **FR-07 (Soft Delete & Restore):** Deactivate student records while retaining grade histories.
- **FR-08 (Grade Entry):** Teachers can record numerical grades for their assigned courses.
- **FR-09 (Department Rankings):** Real-time generation of student rankings categorized by department.
- **FR-10 (Reports & Transcripts):** Institutional pass/fail summaries and student academic transcripts.

---

### 5. Non-Functional Requirements

- **NFR-01 (Security):** Passwords hashed with bcrypt (cost factor 10). Cryptographic JWT tokens. Parameterized queries for 100% SQL injection prevention.
- **NFR-02 (Data Integrity):** Relational integrity enforced via PostgreSQL primary keys, foreign keys, unique constraints, and check constraints.
- **NFR-03 (Performance):** B-Tree indexes created on `department_id`, `student_id`, `course_id`, and `is_active`.
- **NFR-04 (Usability):** Modern, clean responsive user interface with accessible contrast, quick demo role switching, and print-ready styles.
