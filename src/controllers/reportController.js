const db = require('../config/db');

exports.getSummaryStats = async (req, res, next) => {
  try {
    const user = req.user;

    // Base query conditions depending on role
    let deptFilter = '';
    const params = [];
    if (user.role === 'Department Head' && user.department_id) {
      deptFilter = `WHERE s.department_id = $1`;
      params.push(user.department_id);
    }

    // 1. Overall stats
    const statsQuery = `
      SELECT 
        COUNT(DISTINCT s.id) AS total_students,
        COUNT(DISTINCT s.department_id) AS total_departments,
        ROUND(COALESCE(AVG(g.mark), 0), 2) AS average_mark,
        COUNT(DISTINCT CASE WHEN g.mark >= 50 THEN s.id END) AS passing_students,
        COUNT(DISTINCT CASE WHEN g.mark < 50 THEN s.id END) AS failing_students
      FROM students s
      LEFT JOIN grades g ON s.id = g.student_id
      ${deptFilter ? deptFilter + ' AND s.is_active = TRUE' : 'WHERE s.is_active = TRUE'};
    `;

    // 2. Department performance table
    const deptQuery = `SELECT * FROM v_department_performance ORDER BY department_name ASC;`;

    const [statsRes, deptRes] = await Promise.all([
      db.query(statsQuery, params),
      db.query(deptQuery)
    ]);

    res.json({
      success: true,
      overview: statsRes.rows[0],
      departments: deptRes.rows
    });
  } catch (err) {
    next(err);
  }
};

exports.getDepartmentReport = async (req, res, next) => {
  try {
    const { department_id } = req.params;
    const user = req.user;

    const targetDeptId = (user.role === 'Department Head') ? user.department_id : department_id;

    const deptInfo = await db.query('SELECT * FROM departments WHERE id = $1', [targetDeptId]);
    if (deptInfo.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    const students = await db.query(
      `SELECT s.student_id, s.full_name, s.academic_year, s.status,
              ROUND(COALESCE(AVG(g.mark), 0), 2) AS average_mark,
              COUNT(g.id) AS courses_graded
       FROM students s
       LEFT JOIN grades g ON s.id = g.student_id
       WHERE s.department_id = $1 AND s.is_active = TRUE
       GROUP BY s.id
       ORDER BY average_mark DESC`,
      [targetDeptId]
    );

    res.json({
      success: true,
      department: deptInfo.rows[0],
      students: students.rows
    });
  } catch (err) {
    next(err);
  }
};

exports.getStudentTranscript = async (req, res, next) => {
  try {
    const { student_id } = req.params;
    const user = req.user;

    const studentRes = await db.query(
      `SELECT s.*, d.name AS department_name, d.code AS department_code
       FROM students s
       JOIN departments d ON s.department_id = d.id
       WHERE s.id = $1 OR s.student_id = $1`,
      [student_id]
    );

    if (studentRes.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const student = studentRes.rows[0];

    // RBAC check
    if (user.role === 'Student' && student.user_id !== user.id) {
      return res.status(403).json({ success: false, message: 'Access denied to transcript.' });
    }

    const gradesRes = await db.query(
      `SELECT g.mark, g.letter_grade, c.code AS course_code, c.title AS course_title, c.credits,
              ap.name AS academic_period
       FROM grades g
       JOIN courses c ON g.course_id = c.id
       JOIN academic_periods ap ON g.academic_period_id = ap.id
       WHERE g.student_id = $1
       ORDER BY ap.name DESC, c.code ASC`,
      [student.id]
    );

    // Compute cumulative average
    const totalCredits = gradesRes.rows.reduce((sum, g) => sum + (parseInt(g.credits, 10) || 0), 0);
    const avgMark = gradesRes.rows.length
      ? (gradesRes.rows.reduce((sum, g) => sum + parseFloat(g.mark), 0) / gradesRes.rows.length).toFixed(2)
      : '0.00';

    res.json({
      success: true,
      transcript: {
        student,
        courses: gradesRes.rows,
        totalCredits,
        averageMark: avgMark
      }
    });
  } catch (err) {
    next(err);
  }
};
