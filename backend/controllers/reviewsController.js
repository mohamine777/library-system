const pool = require('../config/db');

// POST /api/reviews - Leave a review
const createReview = async (req, res) => {
    try {
        const userId = req.user.id;
        const { book_id, rating, comment } = req.body;

        if (!book_id || !rating) {
            return res.status(400).json({ success: false, message: 'Book ID and rating are required' });
        }

        const ratingNum = parseInt(rating, 10);
        if (ratingNum < 1 || ratingNum > 5) {
            return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
        }

        // 1. Check if user has purchased the book (order status must not be Cancelled)
        const purchaseCheck = await pool.query(
            `SELECT DISTINCT oi.book_id 
             FROM orders o
             JOIN order_items oi ON o.id = oi.order_id
             WHERE o.user_id = $1 AND oi.book_id = $2 AND o.status != 'Cancelled'`,
            [userId, book_id]
        );

        if (purchaseCheck.rows.length === 0) {
            return res.status(403).json({ success: false, message: 'Purchase this book to leave a review' });
        }

        // 2. Check if user already reviewed
        const existingReview = await pool.query(
            'SELECT id FROM reviews WHERE user_id = $1 AND book_id = $2',
            [userId, book_id]
        );

        if (existingReview.rows.length > 0) {
            return res.status(400).json({ success: false, message: 'You have already reviewed this book' });
        }

        // 3. Insert review
        const result = await pool.query(
            `INSERT INTO reviews (user_id, book_id, rating, comment) 
             VALUES ($1, $2, $3, $4) 
             RETURNING id, user_id, book_id, rating, comment, created_at`,
            [userId, book_id, ratingNum, comment || '']
        );

        res.status(201).json({ success: true, message: 'Review added successfully', data: result.rows[0] });
    } catch (error) {
        console.error('Error creating review:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// PUT /api/reviews/:id - Edit own review
const updateReview = async (req, res) => {
    try {
        const userId = req.user.id;
        const reviewId = req.params.id;
        const { rating, comment } = req.body;

        if (!rating) {
            return res.status(400).json({ success: false, message: 'Rating is required' });
        }

        const ratingNum = parseInt(rating, 10);
        if (ratingNum < 1 || ratingNum > 5) {
            return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
        }

        // Check if review exists and belongs to the user
        const reviewResult = await pool.query(
            'SELECT id FROM reviews WHERE id = $1 AND user_id = $2',
            [reviewId, userId]
        );

        if (reviewResult.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Review not found or unauthorized' });
        }

        // Update review
        const result = await pool.query(
            `UPDATE reviews 
             SET rating = $1, comment = $2, created_at = CURRENT_TIMESTAMP 
             WHERE id = $3 AND user_id = $4 
             RETURNING id, user_id, book_id, rating, comment, created_at`,
            [ratingNum, comment || '', reviewId, userId]
        );

        res.json({ success: true, message: 'Review updated successfully', data: result.rows[0] });
    } catch (error) {
        console.error('Error updating review:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// GET /api/reviews/:bookId - Public reviews list
const getReviewsByBookId = async (req, res) => {
    try {
        const { bookId } = req.params;

        const result = await pool.query(
            `SELECT r.id, r.user_id, r.book_id, r.rating, r.comment, r.created_at, 
                    u.full_name, u.profile_photo_url 
             FROM reviews r 
             JOIN users u ON r.user_id = u.id 
             WHERE r.book_id = $1 
             ORDER BY r.created_at DESC`,
            [bookId]
        );

        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error fetching reviews:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

module.exports = { createReview, updateReview, getReviewsByBookId };
