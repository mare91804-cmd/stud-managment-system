const express = require('express');
const router = express.Router();
const gradeController = require('../controllers/gradeController');
const authenticateToken = require('../middleware/auth');
const authorizeRoles = require('../middleware/rbac');

router.use(authenticateToken);

router.get('/', gradeController.getGrades);
router.post('/', authorizeRoles('Admin', 'Teacher'), gradeController.saveGrade);

module.exports = router;
