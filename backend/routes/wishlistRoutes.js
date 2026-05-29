const express = require('express');
const router = express.Router();
const wishlistController = require('../controllers/wishlistController');
const { authenticateToken } = require('../middleware/auth');

// All wishlist routes require authentication
router.use(authenticateToken);

// GET /api/wishlist - Get wishlist
router.get('/', wishlistController.getWishlist);

// POST /api/wishlist - Add to wishlist
router.post('/', wishlistController.addToWishlist);

// DELETE /api/wishlist/:bookId - Remove from wishlist
router.delete('/:bookId', wishlistController.removeFromWishlist);

module.exports = router;
