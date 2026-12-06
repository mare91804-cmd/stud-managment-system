# 🎓 Student Management System (SMS) — Enterprise Internship Edition

A production-grade, full-stack web application designed for academic institutions to manage student records, numerical grading (0–100 scale), department-based dense rankings, role-based dashboards, and audit-compliant reporting.

---

## 🌟 Highlights & Key Engineering Features

- **5 User Roles & Full RBAC Matrix**:
  - 👑 **System Administrator**: Full user administration, institutional metrics, student directory oversight.
  - 📋 **Registrar**: Student lifecycle management, registration, updates, soft delete and restore archives.
  - 👨‍🏫 **Teacher (Faculty)**: Course assignments, numerical grade entry (0–100), automated letter grading (`A+`, `A`, `B`, `C`, `F`).
  - 🏛️ **Department Head**: Departmental metrics, faculty assignments, department-filtered ranking boards, and pass/fail reports.
  - 🎓 **Student**: Self-service student portal, verified course transcripts, cumulative average mark, and real-time departmental standing.

- **Core Academic Business Rules**:
  - **BR-01 (100-Point Grading System):** Validated across frontend, backend middleware, and PostgreSQL `CHECK (mark >= 0 AND mark <= 100)`.
  - **BR-02 (Department-Based Ranking):** Implemented via PostgreSQL window functions:
    ```sql
    DENSE_RANK() OVER (
        PARTITION BY s.department_id, g.academic_period_id 
        ORDER BY AVG(g.mark) DESC
    ) AS department_rank
    ```
    Students with equal averages receive identical ranks without gaps.
  - **BR-03 (Soft Deletion & Academic Audit Trail):**
    Student deletion sets `is_active = FALSE` and timestamps `deleted_at = NOW()`. Historical grades and transcript records are permanently preserved.
  - **BR-04 (Role-Based Access Control):**
    Cryptographic JSON Web Tokens (JWT) and Bcrypt (10 salt rounds) password hashing.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | HTML5, CSS3 (Modern Glassmorphic / Responsive), Vanilla JavaScript (ES6+ Modules) |
| **Backend** | Node.js (v22+), Express.js 4.x REST API |
| **Database** | PostgreSQL 17 (Relational Database, ACID Transactions, Views, Indexes, Window Functions) |
| **Security** | JSON Web Tokens (`jsonwebtoken`), Bcrypt (`bcryptjs`), CORS |
| **Tools** | pgAdmin 4, VS Code, Cursor AI, Git |

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Node.js** (v18 or higher installed)
- **PostgreSQL 17** (Installed and running on `localhost:5432`)
- **pgAdmin 4** (Optional, for visual database inspection)

### 2. Database Configuration
Edit `.env` if your PostgreSQL username or password differs from defaults:
```env
PORT=5000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=student_management_db

JWT_SECRET=super_secret_sms_jwt_token_key_2026_internship_production
JWT_EXPIRES_IN=24h
```

### 3. Initialize Database & Seed Sample Records
Run the automated initialization script:
```powershell
npm run init-db
```
This automatically creates the `student_management_db` database, applies the SQL schema DDL, and populates realistic demo accounts across all 5 roles.

### 4. Run Automated Integration Tests
```powershell
npm test
```
Verifies all 13 test suites covering Auth, RBAC enforcement, BR-01 (Grading scale), BR-02 (Rankings), BR-03 (Soft deletion), and Reports.

### 5. Launch the Web Application
```powershell
npm start
```
Open your web browser and navigate to:
👉 **`http://localhost:5000`**

---

## 🔑 Demo Login Accounts

All test accounts use the password: **`password123`**

| Role | Email Address | Password | Typical Testing Flow |
|---|---|---|---|
| **Admin** | `admin@sms.edu` | `password123` | Full access, user accounts management, system analytics |
| **Registrar** | `registrar@sms.edu` | `password123` | Register students, edit records, soft-delete & restore |
| **Teacher** | `teacher.smith@sms.edu` | `password123` | View assigned courses (`SE301`, `SE302`), record marks (0–100) |
| **Department Head** | `head.se@sms.edu` | `password123` | View Software Engineering department rankings and pass/fail rates |
| **Student** | `student.abebe@sms.edu` | `password123` | View personal transcript, grade history, and departmental rank (#1) |

> 💡 **Tip for Internship Evaluators:** Use the **Quick Demo Switch** bar at the top of the webpage to instantaneously switch roles with 1 click to test permissions on the fly!

---

## 🗄️ Database Architecture & Entities

```
+---------------+        1:N        +------------------+
|  departments  |<------------------|      users       |
+---------------+                   +------------------+
        ^                                     ^
        | 1:N                                 | 1:1
        |                                     |
+----------------+       1:N        +------------------+
|    courses     |<-----------------|     students     |
+----------------+                  +------------------+
        ^                                     ^
        | 1:N                                 | 1:N
+------------------------------------------------------+
|                       grades                         |
|  (student_id, course_id, academic_period_id, mark)   |
+------------------------------------------------------+
```

### Relational Tables:
1. `departments` (`id`, `code`, `name`, `description`, `created_at`)
2. `users` (`id`, `full_name`, `email`, `password_hash`, `role`, `department_id`, `is_active`)
3. `academic_periods` (`id`, `name`, `semester`, `academic_year`, `is_current`)
4. `courses` (`id`, `code`, `title`, `credits`, `department_id`)
5. `teacher_courses` (`id`, `teacher_id`, `course_id`, `academic_period_id`)
6. `students` (`id`, `student_id`, `user_id`, `full_name`, `email`, `phone`, `department_id`, `academic_year`, `status`, `is_active`, `deleted_at`)
7. `grades` (`id`, `student_id`, `course_id`, `academic_period_id`, `mark`, `letter_grade`, `entered_by`)

---

## 💡 Internship Defense & Interview Q&A

**Q: Why choose PostgreSQL for this Student Management System instead of MongoDB or LocalStorage?**  
*A: Student academic records require strict ACID transaction guarantees, multi-table referential integrity (foreign keys), and SQL analytical window functions like `DENSE_RANK()`. Using PostgreSQL ensures that no orphan grades exist and data integrity is preserved under concurrent access.*

**Q: Why implement Soft Deletion rather than Hard Deletion?**  
*A: In university administration, permanently deleting a student record corrupts historical cohort analytics, grade transcripts, and alumni verification. By marking `is_active = FALSE` and recording `deleted_at`, the record is removed from active listings while preserving historical audit trails.*

**Q: How does the system prevent unauthorized privilege escalation?**  
*A: Every API endpoint is guarded by two-stage middleware: `authenticateToken` validates the cryptographic JWT signature, and `authorizeRoles(...)` checks the user's role against the required permissions. Public self-registration assigns the default 'Student' role, preventing users from creating administrative accounts.*
