const pool = require('../config/db');

// GET /api/wishlist - Get user's wishlist
const getWishlist = async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT w.id as wishlist_id, w.added_at, b.*,
                    COALESCE(ROUND(AVG(r.rating), 1), 0)::float as average_rating, 
                    COUNT(r.id)::int as reviews_count
             FROM wishlist w
             JOIN books b ON w.book_id = b.id
             LEFT JOIN reviews r ON b.id = r.book_id
             WHERE w.user_id = $1 AND b.is_deleted = false
             GROUP BY w.id, b.id
             ORDER BY w.added_at DESC`,
            [userId]
        );

        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error fetching wishlist:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// POST /api/wishlist - Add book to wishlist
const addToWishlist = async (req, res) => {
    try {
        const userId = req.user.id;
        const { bookId } = req.body;

        if (!bookId) {
            return res.status(400).json({ success: false, message: 'Book ID is required' });
        }

        // Check if book exists
        const bookCheck = await pool.query('SELECT id FROM books WHERE id = $1 AND is_deleted = false', [bookId]);
        if (bookCheck.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Book not found' });
        }

        // Insert into wishlist
        await pool.query(
            'INSERT INTO wishlist (user_id, book_id) VALUES ($1, $2) ON CONFLICT (user_id, book_id) DO NOTHING',
            [userId, bookId]
        );

        res.status(201).json({ success: true, message: 'Added to wishlist' });
    } catch (error) {
        console.error('Error adding to wishlist:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// DELETE /api/wishlist/:bookId - Remove book from wishlist
const removeFromWishlist = async (req, res) => {
    try {
        const userId = req.user.id;
        const { bookId } = req.params;

        await pool.query(
            'DELETE FROM wishlist WHERE user_id = $1 AND book_id = $2',
            [userId, bookId]
        );

        res.json({ success: true, message: 'Removed from wishlist' });
    } catch (error) {
        console.error('Error removing from wishlist:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

module.exports = { getWishlist, addToWishlist, removeFromWishlist };
