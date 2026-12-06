const express = require('express');
const router = express.Router();
const controller = require('../controllers/announcementController');
const authenticateToken = require('../middleware/auth');
const authorizeRoles = require('../middleware/rbac');

router.use(authenticateToken);

// All authenticated roles can view announcements
router.get('/', controller.getAnnouncements);

// Admin and Department Head can post announcements
router.post('/', authorizeRoles('Admin', 'Department Head'), controller.createAnnouncement);

// Admin and Department Head can delete announcements
router.delete('/:id', authorizeRoles('Admin', 'Department Head'), controller.deleteAnnouncement);

module.exports = router;
