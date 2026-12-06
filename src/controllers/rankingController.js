const db = require('../config/db');

/**
 * BR-02 Department-Based Ranking Controller
 * Uses PostgreSQL DENSE_RANK() OVER (PARTITION BY department_id ORDER BY AVG(mark) DESC)
 */
exports.getRankings = async (req, res, next) => {
  try {
    const { department_id, academic_period_id } = req.query;
    const user = req.user;

    const params = [];
    const conditions = [];

    // RBAC Rules
    if (user.role === 'Department Head') {
      // Locked to head's department
      conditions.push(`department_id = $${params.length + 1}`);
      params.push(user.department_id);
    } else if (department_id) {
      conditions.push(`department_id = $${params.length + 1}`);
      params.push(department_id);
    }

    if (academic_period_id) {
      conditions.push(`academic_period_id = $${params.length + 1}`);
      params.push(academic_period_id);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT 
        student_pk,
        student_id,
        full_name,
        department_id,
        department_code,
        department_name,
        academic_year,
        status,
        academic_period_id,
        academic_period_name,
        courses_graded,
        average_mark,
        department_rank,
        overall_rank
      FROM v_student_rankings
      ${whereClause}
      ORDER BY department_name ASC, department_rank ASC, average_mark DESC;
    `;

    const result = await db.query(query, params);

    // If logged in as student, highlight their rank
    let myRank = null;
    if (user.role === 'Student') {
      myRank = result.rows.find(r => r.student_id === user.student_id) || null;
    }

    res.json({
      success: true,
      rankings: result.rows,
      myRank
    });
  } catch (err) {
    next(err);
  }
};
