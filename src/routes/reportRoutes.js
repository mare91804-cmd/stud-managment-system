const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const authenticateToken = require('../middleware/auth');
const authorizeRoles = require('../middleware/rbac');

router.use(authenticateToken);

router.get('/summary', reportController.getSummaryStats);
router.get('/departments/:department_id', authorizeRoles('Admin', 'Registrar', 'Department Head'), reportController.getDepartmentReport);
router.get('/transcripts/:student_id', reportController.getStudentTranscript);

module.exports = router;
