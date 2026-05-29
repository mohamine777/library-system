const pool = require('../config/db');

const getCart = async (req, res) => {
    try {
        const userId = req.user.id;
        const result = await pool.query(
            `SELECT c.id, c.quantity, b.id as book_id, b.title, b.author, b.cover_image_url, b.price, b.stock_quantity
             FROM cart c
             JOIN books b ON c.book_id = b.id
             WHERE c.user_id = $1
             ORDER BY c.added_at DESC`,
            [userId]
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error fetching cart:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const addToCart = async (req, res) => {
    try {
        const userId = req.user.id;
        const { book_id, quantity = 1 } = req.body;

        // Check if book exists and has enough stock
        const bookResult = await pool.query('SELECT stock_quantity FROM books WHERE id = $1 AND is_deleted = false', [book_id]);
        if (bookResult.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Book not found' });
        }
        
        // Check if already in cart
        const cartResult = await pool.query('SELECT id, quantity FROM cart WHERE user_id = $1 AND book_id = $2', [userId, book_id]);
        
        if (cartResult.rows.length > 0) {
            // Update quantity
            const newQuantity = cartResult.rows[0].quantity + quantity;
            if (newQuantity > bookResult.rows[0].stock_quantity) {
                return res.status(400).json({ success: false, message: 'Not enough stock available' });
            }
            
            const updateResult = await pool.query(
                'UPDATE cart SET quantity = $1 WHERE id = $2 RETURNING *',
                [newQuantity, cartResult.rows[0].id]
            );
            return res.json({ success: true, data: updateResult.rows[0] });
        } else {
            // Insert new cart item
            if (quantity > bookResult.rows[0].stock_quantity) {
                return res.status(400).json({ success: false, message: 'Not enough stock available' });
            }
            
            const insertResult = await pool.query(
                'INSERT INTO cart (user_id, book_id, quantity) VALUES ($1, $2, $3) RETURNING *',
                [userId, book_id, quantity]
            );
            return res.status(201).json({ success: true, data: insertResult.rows[0] });
        }
    } catch (error) {
        console.error('Error adding to cart:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const updateCartItem = async (req, res) => {
    try {
        const userId = req.user.id;
        const { id } = req.params;
        const { quantity } = req.body;
        
        if (quantity < 1) {
            return res.status(400).json({ success: false, message: 'Quantity must be at least 1' });
        }

        // Get book stock
        const cartItem = await pool.query(
            'SELECT c.book_id, b.stock_quantity FROM cart c JOIN books b ON c.book_id = b.id WHERE c.id = $1 AND c.user_id = $2',
            [id, userId]
        );
        
        if (cartItem.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Cart item not found' });
        }
        
        if (quantity > cartItem.rows[0].stock_quantity) {
            return res.status(400).json({ success: false, message: 'Not enough stock available' });
        }

        const result = await pool.query(
            'UPDATE cart SET quantity = $1 WHERE id = $2 AND user_id = $3 RETURNING *',
            [quantity, id, userId]
        );
        
        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error('Error updating cart:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const removeFromCart = async (req, res) => {
    try {
        const userId = req.user.id;
        const { id } = req.params;
        
        const result = await pool.query('DELETE FROM cart WHERE id = $1 AND user_id = $2 RETURNING id', [id, userId]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Cart item not found' });
        }
        
        res.json({ success: true, message: 'Item removed from cart' });
    } catch (error) {
        console.error('Error removing from cart:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

module.exports = { getCart, addToCart, updateCartItem, removeFromCart };
