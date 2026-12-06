const db = require('../config/db');

exports.getStudents = async (req, res, next) => {
  try {
    const {
      search = '',
      department_id,
      status,
      include_deleted = 'false',
      page = 1,
      limit = 50
    } = req.query;

    const user = req.user;
    const params = [];
    const conditions = [];

    // RBAC Scope Filtering
    if (user.role === 'Student') {
      conditions.push(`s.user_id = $${params.length + 1}`);
      params.push(user.id);
    } else if (user.role === 'Department Head') {
      // Must only see their department
      conditions.push(`s.department_id = $${params.length + 1}`);
      params.push(user.department_id);
    } else if (user.role === 'Teacher') {
      // Teacher can see students enrolled in their assigned department or courses
      if (user.department_id) {
        conditions.push(`s.department_id = $${params.length + 1}`);
        params.push(user.department_id);
      }
    }

    // Soft deletion filter (BR-03)
    if (include_deleted === 'true' && (user.role === 'Admin' || user.role === 'Registrar')) {
      // Allowed to view archived
    } else {
      conditions.push(`s.is_active = TRUE`);
    }

    // Explicit department filter (for Admin / Registrar)
    if (department_id && (user.role === 'Admin' || user.role === 'Registrar')) {
      conditions.push(`s.department_id = $${params.length + 1}`);
      params.push(department_id);
    }

    // Status filter
    if (status) {
      conditions.push(`s.status = $${params.length + 1}`);
      params.push(status);
    }

    // Search query
    if (search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      conditions.push(`(
        LOWER(s.student_id) LIKE $${params.length + 1} OR
        LOWER(s.full_name) LIKE $${params.length + 1} OR
        LOWER(d.name) LIKE $${params.length + 1} OR
        LOWER(d.code) LIKE $${params.length + 1}
      )`);
      params.push(q);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);

    const countQuery = `
      SELECT COUNT(*) AS total
      FROM students s
      JOIN departments d ON s.department_id = d.id
      ${whereClause}
    `;

    const dataQuery = `
      SELECT 
        s.id, s.student_id, s.full_name, s.email, s.phone,
        s.department_id, d.name AS department_name, d.code AS department_code,
        s.academic_year, s.status, s.is_active, s.deleted_at, s.created_at,
        ROUND(COALESCE(AVG(g.mark), 0), 2) AS average_mark,
        COUNT(g.id) AS total_grades
      FROM students s
      JOIN departments d ON s.department_id = d.id
      LEFT JOIN grades g ON s.id = g.student_id
      ${whereClause}
      GROUP BY s.id, d.name, d.code
      ORDER BY s.is_active DESC, s.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const countRes = await db.query(countQuery, params);
    const total = parseInt(countRes.rows[0].total, 10);

    params.push(parseInt(limit, 10));
    params.push(offset);

    const dataRes = await db.query(dataQuery, params);

    res.json({
      success: true,
      total,
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      students: dataRes.rows
    });
  } catch (err) {
    next(err);
  }
};

exports.getStudentById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = req.user;

    const studentRes = await db.query(
      `SELECT 
        s.*, d.name AS department_name, d.code AS department_code,
        ROUND(COALESCE(AVG(g.mark), 0), 2) AS average_mark
       FROM students s
       JOIN departments d ON s.department_id = d.id
       LEFT JOIN grades g ON s.id = g.student_id
       WHERE s.id = $1
       GROUP BY s.id, d.name, d.code`,
      [id]
    );

    if (studentRes.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Student record not found.' });
    }

    const student = studentRes.rows[0];

    // RBAC check
    if (user.role === 'Student' && student.user_id !== user.id) {
      return res.status(403).json({ success: false, message: 'Forbidden: Access to other students records is prohibited.' });
    }
    if (user.role === 'Department Head' && student.department_id !== user.department_id) {
      return res.status(403).json({ success: false, message: 'Forbidden: Department Head can only access department students.' });
    }

    // Fetch grades
    const gradesRes = await db.query(
      `SELECT g.id, g.mark, g.letter_grade, g.created_at,
              c.code AS course_code, c.title AS course_title, c.credits,
              ap.name AS academic_period_name
       FROM grades g
       JOIN courses c ON g.course_id = c.id
       JOIN academic_periods ap ON g.academic_period_id = ap.id
       WHERE g.student_id = $1
       ORDER BY ap.name DESC, c.code ASC`,
      [id]
    );

    student.grades = gradesRes.rows;

    res.json({
      success: true,
      student
    });
  } catch (err) {
    next(err);
  }
};

exports.createStudent = async (req, res, next) => {
  try {
    const {
      student_id,
      full_name,
      email,
      phone,
      department_id,
      academic_year,
      status = 'Active',
      initial_mark
    } = req.body;

    if (!student_id || !full_name || !department_id || !academic_year) {
      return res.status(400).json({
        success: false,
        message: 'Student ID, Full Name, Department, and Academic Year are mandatory.'
      });
    }

    // Check duplicate student_id
    const duplicate = await db.query('SELECT id FROM students WHERE LOWER(student_id) = LOWER($1)', [student_id.trim()]);
    if (duplicate.rowCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Student ID "${student_id}" is already registered.`
      });
    }

    const insertRes = await db.query(
      `INSERT INTO students (student_id, full_name, email, phone, department_id, academic_year, status, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
       RETURNING *`,
      [
        student_id.trim().toUpperCase(),
        full_name.trim(),
        email ? email.trim().toLowerCase() : null,
        phone ? phone.trim() : null,
        department_id,
        academic_year,
        status
      ]
    );

    const newStudent = insertRes.rows[0];

    // If an initial mark was provided (compatible with starter workflow)
    if (initial_mark !== undefined && initial_mark !== null && initial_mark !== '') {
      const markNum = parseFloat(initial_mark);
      if (Number.isFinite(markNum) && markNum >= 0 && markNum <= 100) {
        // Find default course or introductory course for the department
        const courseRes = await db.query(
          `SELECT id FROM courses WHERE department_id = $1 LIMIT 1`,
          [department_id]
        );
        const periodRes = await db.query(
          `SELECT id FROM academic_periods WHERE is_current = TRUE LIMIT 1`
        );

        if (courseRes.rowCount > 0 && periodRes.rowCount > 0) {
          const courseId = courseRes.rows[0].id;
          const periodId = periodRes.rows[0].id;
          const letter = markNum >= 90 ? 'A+' : markNum >= 85 ? 'A' : markNum >= 75 ? 'B+' : markNum >= 70 ? 'B' : markNum >= 50 ? 'C' : 'F';

          await db.query(
            `INSERT INTO grades (student_id, course_id, academic_period_id, mark, letter_grade, entered_by)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [newStudent.id, courseId, periodId, markNum, letter, req.user.id]
          );
        }
      }
    }

    res.status(201).json({
      success: true,
      message: 'Student registered successfully.',
      student: newStudent
    });
  } catch (err) {
    next(err);
  }
};

exports.updateStudent = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { full_name, email, phone, department_id, academic_year, status, is_active } = req.body;

    const existing = await db.query('SELECT id FROM students WHERE id = $1', [id]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Student record not found.' });
    }

    const updateRes = await db.query(
      `UPDATE students
       SET full_name = COALESCE($1, full_name),
           email = COALESCE($2, email),
           phone = COALESCE($3, phone),
           department_id = COALESCE($4, department_id),
           academic_year = COALESCE($5, academic_year),
           status = COALESCE($6, status),
           is_active = COALESCE($7, is_active),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8
       RETURNING *`,
      [full_name, email, phone, department_id, academic_year, status, is_active, id]
    );

    res.json({
      success: true,
      message: 'Student details updated successfully.',
      student: updateRes.rows[0]
    });
  } catch (err) {
    next(err);
  }
};

/**
 * BR-03 Soft Deletion
 */
exports.softDeleteStudent = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `UPDATE students
       SET is_active = FALSE,
           deleted_at = CURRENT_TIMESTAMP,
           status = 'Inactive',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND is_active = TRUE
       RETURNING id, student_id, full_name, is_active, deleted_at`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student not found or already deactivated.'
      });
    }

    res.json({
      success: true,
      message: `Student ${result.rows[0].full_name} (${result.rows[0].student_id}) has been soft-deleted. Academic records preserved.`,
      student: result.rows[0]
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Restore soft-deleted student
 */
exports.restoreStudent = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `UPDATE students
       SET is_active = TRUE,
           deleted_at = NULL,
           status = 'Active',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND is_active = FALSE
       RETURNING id, student_id, full_name, is_active`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student not found or is currently active.'
      });
    }

    res.json({
      success: true,
      message: `Student ${result.rows[0].full_name} restored successfully to active status.`,
      student: result.rows[0]
    });
  } catch (err) {
    next(err);
  }
};
