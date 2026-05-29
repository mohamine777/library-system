const pool = require('../config/db');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const emailService = require('../services/emailService');

const getUsers = async (req, res) => {
    try {
        const { search } = req.query;
        let query = 'SELECT id, full_name, email, created_at, is_deleted FROM users';
        const queryParams = [];

        if (search) {
            query += ' WHERE full_name ILIKE $1 OR email ILIKE $1';
            queryParams.push(`%${search}%`);
        }

        query += ' ORDER BY created_at DESC';

        const result = await pool.query(query, queryParams);
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const deleteUser = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query(
            'UPDATE users SET is_deleted = true WHERE id = $1 RETURNING id',
            [id]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        
        res.json({ success: true, message: 'User deleted successfully' });
    } catch (error) {
        console.error('Error deleting user:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const createAccount = async (req, res) => {
    try {
        const { full_name, email, role } = req.body;
        if (!email || !role || (role === 'user' && !full_name)) {
            return res.status(400).json({ success: false, message: 'Missing required fields' });
        }

        // Check if email exists in either table
        const userExists = await pool.query('SELECT email FROM users WHERE email = $1 UNION SELECT email FROM admins WHERE email = $1', [email]);
        if (userExists.rows.length > 0) {
            return res.status(400).json({ success: false, message: 'Email already in use' });
        }

        // Generate strong password
        const password = crypto.randomBytes(12).toString('base64').slice(0, 12) + '!1Aa'; 
        // Note: added !1Aa to ensure mix of upper/lower/numbers/symbols just in case the random base64 didn't include one
        const hashedPassword = await bcrypt.hash(password, 10);

        if (role === 'admin') {
            await pool.query(
                'INSERT INTO admins (email, password_hash, must_change_password) VALUES ($1, $2, true)',
                [email, hashedPassword]
            );
        } else {
            await pool.query(
                'INSERT INTO users (full_name, email, password_hash, must_change_password) VALUES ($1, $2, $3, true)',
                [full_name, email, hashedPassword]
            );
        }

        // Send email to new account owner asynchronously without blocking response
        emailService.sendNewAccountEmail({ full_name: full_name || 'Admin', email }, password)
            .catch(err => console.error('New account email error:', err));

        res.status(201).json({ success: true, password });
    } catch (error) {
        console.error('Error creating account:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

module.exports = { getUsers, deleteUser, createAccount };
