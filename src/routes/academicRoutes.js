const express = require('express');
const router = express.Router();
const db = require('../config/db');
const authenticateToken = require('../middleware/auth');
const authorizeRoles = require('../middleware/rbac');

router.use(authenticateToken);

// Get departments list
router.get('/departments', async (req, res, next) => {
  try {
    const result = await db.query('SELECT * FROM departments ORDER BY name ASC');
    res.json({ success: true, departments: result.rows });
  } catch (err) {
    next(err);
  }
});

// Get courses list (optional filter by department)
router.get('/courses', async (req, res, next) => {
  try {
    const { department_id } = req.query;
    let query = `
      SELECT c.*, d.name AS department_name, d.code AS department_code 
      FROM courses c 
      JOIN departments d ON c.department_id = d.id
    `;
    const params = [];
    if (department_id) {
      query += ` WHERE c.department_id = $1`;
      params.push(department_id);
    }
    query += ` ORDER BY c.code ASC`;

    const result = await db.query(query, params);
    res.json({ success: true, courses: result.rows });
  } catch (err) {
    next(err);
  }
});

// Get academic periods
router.get('/academic-periods', async (req, res, next) => {
  try {
    const result = await db.query('SELECT * FROM academic_periods ORDER BY is_current DESC, year DESC, semester DESC');
    res.json({ success: true, academic_periods: result.rows });
  } catch (err) {
    next(err);
  }
});

// Admin: Manage users
router.get('/users', authorizeRoles('Admin'), async (req, res, next) => {
  try {
    const result = await db.query(`
      SELECT u.id, u.full_name, u.email, u.role, u.is_active, u.created_at,
             d.name AS department_name
      FROM users u
      LEFT JOIN departments d ON u.department_id = d.id
      ORDER BY u.created_at DESC
    `);
    res.json({ success: true, users: result.rows });
  } catch (err) {
    next(err);
  }
});

// Admin: toggle user active state
router.patch('/users/:id/toggle-status', authorizeRoles('Admin'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await db.query(`
      UPDATE users 
      SET is_active = NOT is_active, updated_at = CURRENT_TIMESTAMP 
      WHERE id = $1 
      RETURNING id, full_name, email, role, is_active
    `, [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    res.json({ success: true, message: 'User status updated.', user: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
