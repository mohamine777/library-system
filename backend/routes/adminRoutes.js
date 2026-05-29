const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

router.use(authenticateToken, requireAdmin);

router.get('/stats', adminController.getStats);
router.get('/recent-orders', adminController.getRecentOrders);
router.get('/recent-users', adminController.getRecentUsers);
router.get('/orders', adminController.getAllOrders);
router.put('/orders/:id/status', adminController.updateOrderStatus);
router.get('/analytics/monthly-sales', adminController.getMonthlySales);
router.get('/analytics/top-books', adminController.getTopBooks);
router.get('/analytics/revenue-by-category', adminController.getRevenueByCategory);

module.exports = router;
