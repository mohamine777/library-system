const express = require('express');
const router = express.Router();
const recommendationsController = require('../controllers/recommendationsController');

// POST /api/recommendations - Get AI recommended books
router.post('/', recommendationsController.getRecommendations);

module.exports = router;
