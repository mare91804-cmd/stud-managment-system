const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const result = await db.query(
      `SELECT u.id, u.full_name, u.email, u.password_hash, u.role, u.department_id, u.is_active,
              d.name AS department_name, d.code AS department_code,
              s.id AS student_pk, s.student_id
       FROM users u
       LEFT JOIN departments d ON u.department_id = d.id
       LEFT JOIN students s ON u.id = s.user_id
       WHERE LOWER(u.email) = LOWER($1)`,
      [email.trim()]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: 'Account is deactivated. Please contact the administrator.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const secret = process.env.JWT_SECRET || 'super_secret_sms_jwt_token_key_2026_internship_production';
    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
      department_id: user.department_id,
      department_name: user.department_name,
      student_pk: user.student_pk,
      student_id: user.student_id
    };

    const token = jwt.sign(payload, secret, {
      expiresIn: process.env.JWT_EXPIRES_IN || '24h'
    });

    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: payload
    });
  } catch (err) {
    next(err);
  }
};

exports.getProfile = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT u.id, u.full_name, u.email, u.role, u.department_id,
              d.name AS department_name, d.code AS department_code,
              s.id AS student_pk, s.student_id
       FROM users u
       LEFT JOIN departments d ON u.department_id = d.id
       LEFT JOIN students s ON u.id = s.user_id
       WHERE u.id = $1`,
      [req.user.id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.json({
      success: true,
      user: result.rows[0]
    });
  } catch (err) {
    next(err);
  }
};

exports.register = async (req, res, next) => {
  try {
    const { full_name, email, password, role, department_id } = req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email, and password are required.'
      });
    }

    // Role safety check: Public self-registration only allowed as Student.
    // Privileged roles can only be created by an Admin.
    let assignedRole = 'Student';
    if (req.user && req.user.role === 'Admin' && role) {
      assignedRole = role;
    }

    const existing = await db.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [email.trim()]);
    if (existing.rowCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email address already exists.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await db.query(
      `INSERT INTO users (full_name, email, password_hash, role, department_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, full_name, email, role, department_id, created_at`,
      [full_name.trim(), email.trim().toLowerCase(), passwordHash, assignedRole, department_id || null]
    );

    res.status(201).json({
      success: true,
      message: `User account created successfully with role ${assignedRole}.`,
      user: result.rows[0]
    });
  } catch (err) {
    next(err);
  }
};
