const express = require('express');
const router = express.Router();
const ordersController = require('../controllers/ordersController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.post('/', ordersController.placeOrder);
router.get('/my', ordersController.getMyOrders);
router.get('/:id/invoice', ordersController.downloadInvoice);

module.exports = router;
