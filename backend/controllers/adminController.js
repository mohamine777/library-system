const pool = require('../config/db');

const getStats = async (req, res) => {
    try {
        const [booksRes, usersRes, ordersRes] = await Promise.all([
            pool.query('SELECT COUNT(*) as count FROM books'),
            pool.query('SELECT COUNT(*) as count FROM users WHERE is_deleted = false'),
            pool.query('SELECT COUNT(*) as count FROM orders')
        ]);

        res.json({
            success: true,
            data: {
                totalBooks: parseInt(booksRes.rows[0].count),
                totalUsers: parseInt(usersRes.rows[0].count),
                totalOrders: parseInt(ordersRes.rows[0].count)
            }
        });
    } catch (error) {
        console.error('Error fetching stats:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const getRecentOrders = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT o.id, o.total_price, o.status, o.created_at,
                    u.full_name as user_name
             FROM orders o
             JOIN users u ON o.user_id = u.id
             ORDER BY o.created_at DESC
             LIMIT 10`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error fetching recent orders:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const getRecentUsers = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT full_name, email, created_at
             FROM users
             WHERE is_deleted = false
             ORDER BY created_at DESC
             LIMIT 5`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error fetching recent users:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const getAllOrders = async (req, res) => {
    try {
        const { status } = req.query;
        let query = `
            SELECT o.id, o.total_price, o.status, o.created_at,
                   u.full_name as user_name
            FROM orders o
            JOIN users u ON o.user_id = u.id
        `;
        const queryParams = [];

        if (status) {
            queryParams.push(status);
            query += ` WHERE o.status = $1`;
        }

        query += ` ORDER BY o.created_at DESC`;

        const result = await pool.query(query, queryParams);
        const orders = result.rows;

        // Fetch book titles and quantities for each order
        for (let order of orders) {
            const itemsResult = await pool.query(
                `SELECT oi.quantity, oi.price_at_purchase, b.title 
                 FROM order_items oi 
                 JOIN books b ON oi.book_id = b.id 
                 WHERE oi.order_id = $1`,
                [order.id]
            );
            order.items = itemsResult.rows;
        }

        res.json({ success: true, data: orders });
    } catch (error) {
        console.error('Error fetching admin orders:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const updateOrderStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const allowed = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
        if (!status || !allowed.includes(status)) {
            return res.status(400).json({ success: false, message: 'Invalid order status' });
        }

        const result = await pool.query(
            'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
            [status, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Order not found' });
        }

        const updatedOrder = result.rows[0];

        // Trigger real-time notifications via Socket.io to the specific user
        const notificationsController = require('./notificationsController');
        notificationsController.createAndEmitNotification(
            req.io,
            updatedOrder.user_id,
            'user',
            `Your order #${updatedOrder.id} has been updated to: ${status} 📦`
        ).catch(err => console.error('Status notification error:', err));

        res.json({ success: true, message: 'Order status updated successfully', data: updatedOrder });
    } catch (error) {
        console.error('Error updating order status:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const getMonthlySales = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT TO_CHAR(created_at, 'Mon') as month, 
                    SUM(total_price)::float as revenue,
                    DATE_TRUNC('month', created_at) as month_date
             FROM orders
             WHERE created_at >= NOW() - INTERVAL '6 months' AND status != 'Cancelled'
             GROUP BY month, month_date
             ORDER BY month_date ASC`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error fetching monthly sales:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const getTopBooks = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT b.title, SUM(oi.quantity)::int as copies_sold
             FROM order_items oi
             JOIN books b ON oi.book_id = b.id
             JOIN orders o ON oi.order_id = o.id
             WHERE o.status != 'Cancelled'
             GROUP BY b.id, b.title
             ORDER BY copies_sold DESC
             LIMIT 5`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error fetching top books:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const getRevenueByCategory = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT COALESCE(b.category, 'General') as category, 
                    SUM(oi.quantity * oi.price_at_purchase)::float as revenue
             FROM order_items oi
             JOIN books b ON oi.book_id = b.id
             JOIN orders o ON oi.order_id = o.id
             WHERE o.status != 'Cancelled'
             GROUP BY COALESCE(b.category, 'General')
             ORDER BY revenue DESC`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error fetching revenue by category:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

module.exports = { 
    getStats, 
    getRecentOrders, 
    getRecentUsers, 
    getAllOrders, 
    updateOrderStatus,
    getMonthlySales,
    getTopBooks,
    getRevenueByCategory
};
