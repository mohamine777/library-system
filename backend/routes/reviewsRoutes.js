const express = require('express');
const router = express.Router();
const reviewsController = require('../controllers/reviewsController');
const { authenticateToken } = require('../middleware/auth');

// POST /api/reviews - Create a review (requires auth)
router.post('/', authenticateToken, reviewsController.createReview);

// PUT /api/reviews/:id - Update own review (requires auth)
router.put('/:id', authenticateToken, reviewsController.updateReview);

// GET /api/reviews/:bookId - Publicly fetch reviews for a book
router.get('/:bookId', reviewsController.getReviewsByBookId);

module.exports = router;
