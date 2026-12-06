const db = require('../config/db');

function calculateLetterGrade(mark) {
  if (mark >= 90) return 'A+';
  if (mark >= 85) return 'A';
  if (mark >= 80) return 'A-';
  if (mark >= 75) return 'B+';
  if (mark >= 70) return 'B';
  if (mark >= 65) return 'B-';
  if (mark >= 50) return 'C';
  return 'F';
}

exports.getGrades = async (req, res, next) => {
  try {
    const { student_id, course_id, academic_period_id } = req.query;
    const user = req.user;

    const conditions = [];
    const params = [];

    // Role-based restrictions
    if (user.role === 'Student') {
      conditions.push(`s.user_id = $${params.length + 1}`);
      params.push(user.id);
    } else if (user.role === 'Teacher') {
      // Must only see courses assigned to this teacher
      conditions.push(`g.course_id IN (
        SELECT course_id FROM teacher_courses WHERE teacher_id = $${params.length + 1}
      )`);
      params.push(user.id);
    } else if (user.role === 'Department Head') {
      conditions.push(`s.department_id = $${params.length + 1}`);
      params.push(user.department_id);
    }

    if (student_id) {
      conditions.push(`g.student_id = $${params.length + 1}`);
      params.push(student_id);
    }
    if (course_id) {
      conditions.push(`g.course_id = $${params.length + 1}`);
      params.push(course_id);
    }
    if (academic_period_id) {
      conditions.push(`g.academic_period_id = $${params.length + 1}`);
      params.push(academic_period_id);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT 
        g.id, g.mark, g.letter_grade, g.created_at, g.updated_at,
        s.id AS student_pk, s.student_id, s.full_name AS student_name,
        d.name AS department_name,
        c.id AS course_id, c.code AS course_code, c.title AS course_title, c.credits,
        ap.id AS academic_period_id, ap.name AS academic_period_name,
        u.full_name AS entered_by_name
      FROM grades g
      JOIN students s ON g.student_id = s.id
      JOIN departments d ON s.department_id = d.id
      JOIN courses c ON g.course_id = c.id
      JOIN academic_periods ap ON g.academic_period_id = ap.id
      LEFT JOIN users u ON g.entered_by = u.id
      ${whereClause}
      ORDER BY s.student_id ASC, c.code ASC
    `;

    const result = await db.query(query, params);

    res.json({
      success: true,
      grades: result.rows
    });
  } catch (err) {
    next(err);
  }
};

/**
 * BR-01: Grade must be between 0 and 100
 */
exports.saveGrade = async (req, res, next) => {
  try {
    const { student_id, course_id, academic_period_id, mark } = req.body;
    const user = req.user;

    const numMark = parseFloat(mark);

    // BR-01 Validation
    if (!Number.isFinite(numMark) || numMark < 0 || numMark > 100) {
      return res.status(400).json({
        success: false,
        message: 'Invalid grade: Mark must strictly be a numerical value between 0.00 and 100.00 (BR-01).'
      });
    }

    if (!student_id || !course_id || !academic_period_id) {
      return res.status(400).json({
        success: false,
        message: 'student_id, course_id, and academic_period_id are required.'
      });
    }

    // Teacher authorization: ensure course is assigned to this teacher
    if (user.role === 'Teacher') {
      const assigned = await db.query(
        `SELECT 1 FROM teacher_courses 
         WHERE teacher_id = $1 AND course_id = $2 AND academic_period_id = $3`,
        [user.id, course_id, academic_period_id]
      );
      if (assigned.rowCount === 0) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: You are not assigned as the instructor for this course.'
        });
      }
    }

    const letterGrade = calculateLetterGrade(numMark);

    const query = `
      INSERT INTO grades (student_id, course_id, academic_period_id, mark, letter_grade, entered_by, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
      ON CONFLICT (student_id, course_id, academic_period_id)
      DO UPDATE SET
        mark = EXCLUDED.mark,
        letter_grade = EXCLUDED.letter_grade,
        entered_by = EXCLUDED.entered_by,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *;
    `;

    const result = await db.query(query, [
      student_id,
      course_id,
      academic_period_id,
      numMark,
      letterGrade,
      user.id
    ]);

    res.json({
      success: true,
      message: 'Grade recorded successfully.',
      grade: result.rows[0]
    });
  } catch (err) {
    next(err);
  }
};
