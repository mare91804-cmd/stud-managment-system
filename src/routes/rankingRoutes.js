const express = require('express');
const router = express.Router();
const rankingController = require('../controllers/rankingController');
const authenticateToken = require('../middleware/auth');

router.use(authenticateToken);

// Department-based rankings
router.get('/', rankingController.getRankings);

module.exports = router;
