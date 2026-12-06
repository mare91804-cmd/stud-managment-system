const express = require('express');
const router = express.Router();
const studentController = require('../controllers/studentController');
const authenticateToken = require('../middleware/auth');
const authorizeRoles = require('../middleware/rbac');

router.use(authenticateToken);

// All 5 roles can access the directory, but getStudents() scopes the results based on role
router.get('/', studentController.getStudents);
router.get('/:id', studentController.getStudentById);

// Admin & Registrar only
router.post('/', authorizeRoles('Admin', 'Registrar'), studentController.createStudent);
router.put('/:id', authorizeRoles('Admin', 'Registrar'), studentController.updateStudent);
router.delete('/:id', authorizeRoles('Admin', 'Registrar'), studentController.softDeleteStudent);
router.post('/:id/restore', authorizeRoles('Admin', 'Registrar'), studentController.restoreStudent);

module.exports = router;
