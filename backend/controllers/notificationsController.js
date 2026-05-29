const pool = require('../config/db');

// GET /api/notifications - Get last 10 notifications
const getNotifications = async (req, res) => {
    try {
        const userId = req.user.id;
        const role = req.user.role;

        const result = await pool.query(
            `SELECT * FROM notifications 
             WHERE (role = 'user' AND user_id = $1) OR (role = 'admin' AND $2 = 'admin') 
             ORDER BY created_at DESC 
             LIMIT 10`,
            [userId, role]
        );

        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error fetching notifications:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// PUT /api/notifications/read-all - Mark all as read
const readAll = async (req, res) => {
    try {
        const userId = req.user.id;
        const role = req.user.role;

        await pool.query(
            `UPDATE notifications 
             SET is_read = true 
             WHERE (role = 'user' AND user_id = $1) OR (role = 'admin' AND $2 = 'admin')`,
            [userId, role]
        );

        res.json({ success: true, message: 'All notifications marked as read' });
    } catch (error) {
        console.error('Error marking notifications as read:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Helper function to create persistent DB notification and emit Socket event
async function createAndEmitNotification(io, userId, role, message) {
    try {
        // 1. Persist to DB
        const result = await pool.query(
            `INSERT INTO notifications (user_id, role, message, is_read) 
             VALUES ($1, $2, $3, false) 
             RETURNING *`,
            [userId, role, message]
        );
        const notification = result.rows[0];

        // 2. Emit Socket.io event in real time if io is defined
        if (io) {
            if (role === 'admin') {
                io.to('admins').emit('new_notification', notification);
                console.log('🔔 Real-time notification emitted to admins:', message);
            } else if (userId) {
                io.to(`user_${userId}`).emit('new_notification', notification);
                console.log(`🔔 Real-time notification emitted to user_${userId}:`, message);
            }
        }
        return notification;
    } catch (error) {
        console.error('Error in createAndEmitNotification:', error);
    }
}

module.exports = { getNotifications, readAll, createAndEmitNotification };
