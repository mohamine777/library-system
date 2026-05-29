const express = require('express');
const router = express.Router();
const notificationsController = require('../controllers/notificationsController');
const { authenticateToken } = require('../middleware/auth');

// All notifications routes require auth
router.use(authenticateToken);

// GET /api/notifications - Get last 10 notifications
router.get('/', notificationsController.getNotifications);

// PUT /api/notifications/read-all - Mark all as read
router.put('/read-all', notificationsController.readAll);

module.exports = router;
