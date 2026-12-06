const db = require('../config/db');

exports.getAnnouncements = async (req, res, next) => {
  try {
    const user = req.user;
    const { department_id } = req.query;

    let query = `
      SELECT 
        a.id, a.title, a.content, a.priority, a.created_at,
        a.department_id, d.name AS department_name, d.code AS department_code,
        u.full_name AS posted_by_name, u.role AS posted_by_role
      FROM announcements a
      LEFT JOIN departments d ON a.department_id = d.id
      LEFT JOIN users u ON a.posted_by = u.id
    `;
    const params = [];
    const conditions = [];

    // Department filtering
    if (user.role === 'Student' || user.role === 'Teacher') {
      if (user.department_id) {
        conditions.push(`(a.department_id IS NULL OR a.department_id = $${params.length + 1})`);
        params.push(user.department_id);
      } else {
        conditions.push(`a.department_id IS NULL`);
      }
    } else if (user.role === 'Department Head') {
      conditions.push(`(a.department_id IS NULL OR a.department_id = $${params.length + 1})`);
      params.push(user.department_id);
    } else if (department_id) {
      conditions.push(`(a.department_id IS NULL OR a.department_id = $${params.length + 1})`);
      params.push(department_id);
    }

    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')}`;
    }

    query += `
      ORDER BY 
        CASE WHEN a.priority = 'Urgent' THEN 1 WHEN a.priority = 'Academic' THEN 2 ELSE 3 END ASC,
        a.created_at DESC
    `;

    const result = await db.query(query, params);

    res.json({
      success: true,
      announcements: result.rows
    });
  } catch (err) {
    next(err);
  }
};

exports.createAnnouncement = async (req, res, next) => {
  try {
    const { title, content, priority = 'General', department_id } = req.body;
    const user = req.user;

    if (!title || !content) {
      return res.status(400).json({
        success: false,
        message: 'Title and content are required.'
      });
    }

    // Role check: Admin can post global or any dept; Dept Head can only post for their dept
    let targetDeptId = null;
    if (user.role === 'Department Head') {
      targetDeptId = user.department_id;
    } else if (department_id) {
      targetDeptId = parseInt(department_id, 10);
    }

    const result = await db.query(
      `INSERT INTO announcements (title, content, priority, department_id, posted_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [title.trim(), content.trim(), priority, targetDeptId, user.id]
    );

    res.status(201).json({
      success: true,
      message: 'Announcement posted successfully.',
      announcement: result.rows[0]
    });
  } catch (err) {
    next(err);
  }
};

exports.deleteAnnouncement = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = req.user;

    // Admin can delete any; Dept Head can delete their own
    let query = 'DELETE FROM announcements WHERE id = $1';
    const params = [id];

    if (user.role !== 'Admin') {
      query += ' AND posted_by = $2';
      params.push(user.id);
    }

    query += ' RETURNING id';

    const result = await db.query(query, params);
    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Announcement not found or unauthorized to delete.'
      });
    }

    res.json({
      success: true,
      message: 'Announcement removed successfully.'
    });
  } catch (err) {
    next(err);
  }
};
