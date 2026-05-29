const pool = require('../config/db');
const emailService = require('../services/emailService');

const placeOrder = async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const userId = req.user.id;

        // Fetch user's cart items
        const cartResult = await client.query(
            `SELECT c.id, c.book_id, c.quantity, b.price, b.stock_quantity, b.title 
             FROM cart c 
             JOIN books b ON c.book_id = b.id 
             WHERE c.user_id = $1`,
            [userId]
        );

        const cartItems = cartResult.rows;
        if (cartItems.length === 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ success: false, message: 'Cart is empty' });
        }

        // Verify stock and calculate total price
        let totalPrice = 0;
        for (const item of cartItems) {
            if (item.quantity > item.stock_quantity) {
                await client.query('ROLLBACK');
                return res.status(400).json({ success: false, message: `Not enough stock for book ID ${item.book_id}` });
            }
            totalPrice += Number(item.price) * item.quantity;
        }

        // Create order
        const orderResult = await client.query(
            "INSERT INTO orders (user_id, total_price, status) VALUES ($1, $2, 'Pending') RETURNING id",
            [userId, totalPrice]
        );
        const orderId = orderResult.rows[0].id;

        // Insert order items & Update book stock
        for (const item of cartItems) {
            await client.query(
                'INSERT INTO order_items (order_id, book_id, quantity, price_at_purchase) VALUES ($1, $2, $3, $4)',
                [orderId, item.book_id, item.quantity, item.price]
            );
            
            await client.query(
                'UPDATE books SET stock_quantity = stock_quantity - $1 WHERE id = $2',
                [item.quantity, item.book_id]
            );
        }

        // Clear user's cart
        await client.query('DELETE FROM cart WHERE user_id = $1', [userId]);

        // Fetch user's details for email
        const userResult = await client.query('SELECT full_name, email FROM users WHERE id = $1', [userId]);
        const user = userResult.rows[0];

        await client.query('COMMIT');

        if (user) {
            emailService.sendOrderConfirmationEmail(user, orderId, cartItems, totalPrice)
                .catch(err => console.error('Order confirmation email error:', err));
        }

        // Trigger real-time notifications via Socket.io
        const notificationsController = require('./notificationsController');
        notificationsController.createAndEmitNotification(
            req.io,
            null,
            'admin',
            `New order placed by ${user ? user.full_name : 'Customer'} - Total: $${parseFloat(totalPrice).toFixed(2)}`
        ).catch(err => console.error('Order notification error:', err));

        res.status(201).json({ success: true, message: 'Order placed successfully', data: { orderId } });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error placing order:', error);
        res.status(500).json({ success: false, message: 'Server error during checkout' });
    } finally {
        client.release();
    }
};

const getMyOrders = async (req, res) => {
    try {
        const userId = req.user.id;
        
        const ordersResult = await pool.query(
            'SELECT id, total_price, status, created_at FROM orders WHERE user_id = $1 ORDER BY created_at DESC',
            [userId]
        );
        
        const orders = ordersResult.rows;
        
        // Fetch items for each order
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
        console.error('Error fetching orders:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const downloadInvoice = async (req, res) => {
    try {
        const orderId = req.params.id;
        const userId = req.user.id;
        const userRole = req.user.role;

        // Fetch order details
        const orderResult = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
        const order = orderResult.rows[0];

        if (!order) {
            return res.status(404).json({ success: false, message: 'Order not found' });
        }

        // Verify owner (admins can download any invoice, users can only download their own)
        if (order.user_id !== userId && userRole !== 'admin') {
            return res.status(403).json({ success: false, message: 'Unauthorized access to invoice' });
        }

        // Fetch user info
        const userResult = await pool.query('SELECT id, full_name, email FROM users WHERE id = $1', [order.user_id]);
        const user = userResult.rows[0];

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        // Fetch order items (including author and title)
        const itemsResult = await pool.query(
            `SELECT oi.quantity, oi.price_at_purchase, b.title, b.author 
             FROM order_items oi 
             JOIN books b ON oi.book_id = b.id 
             WHERE oi.order_id = $1`,
            [orderId]
        );
        const items = itemsResult.rows;

        // Set response headers for PDF download
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=invoice-${orderId}.pdf`);

        // Generate invoice using PDFKit service
        const invoiceService = require('../services/invoiceService');
        invoiceService.generateInvoicePDF(res, order, user, items);
    } catch (error) {
        console.error('Error generating invoice PDF:', error);
        // Make sure we only send header error if headers aren't sent yet
        if (!res.headersSent) {
            res.status(500).json({ success: false, message: 'Server error generating invoice' });
        }
    }
};

module.exports = { placeOrder, getMyOrders, downloadInvoice };
