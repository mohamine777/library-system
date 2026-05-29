const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const emailService = require('../services/emailService');

const generateToken = (user, role) => {
    return jwt.sign({ id: user.id, email: user.email, role }, process.env.JWT_SECRET, { expiresIn: '24h' });
};

const signup = async (req, res) => {
    try {
        const { full_name, email, password } = req.body;
        if (!full_name || !email || !password) {
            return res.status(400).json({ success: false, message: 'All fields are required' });
        }

        const userExists = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        if (userExists.rows.length > 0) {
            return res.status(400).json({ success: false, message: 'Email already in use' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const result = await pool.query(
            'INSERT INTO users (full_name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, full_name, email, created_at',
            [full_name, email, hashedPassword]
        );

        const newUser = result.rows[0];
        const token = generateToken(newUser, 'user');

        // Send welcome email asynchronously without blocking the signup response
        emailService.sendWelcomeEmail(newUser).catch(err => console.error('Welcome email error:', err));

        res.status(201).json({ success: true, data: { user: newUser, token } });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ success: false, message: 'Server error during signup' });
    }
};

const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required' });
        }

        const result = await pool.query('SELECT * FROM users WHERE email = $1 AND is_deleted = false', [email]);
        const user = result.rows[0];

        if (!user) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        const token = generateToken(user, 'user');
        // Return user without hash
        const { password_hash, ...safeUser } = user;

        res.json({ success: true, data: { user: safeUser, token, must_change_password: user.must_change_password } });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, message: 'Server error during login' });
    }
};

const adminLogin = async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required' });
        }

        const result = await pool.query('SELECT * FROM admins WHERE email = $1', [email]);
        const admin = result.rows[0];

        if (!admin) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        const isMatch = await bcrypt.compare(password, admin.password_hash);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        const token = generateToken(admin, 'admin');
        const { password_hash: ph, ...safeAdmin } = admin;

        res.json({ success: true, data: { admin: safeAdmin, token, must_change_password: admin.must_change_password } });
    } catch (error) {
        console.error('Admin login error:', error);
        res.status(500).json({ success: false, message: 'Server error during admin login' });
    }
};

const forceChangePassword = async (req, res) => {
    try {
        const { new_password, confirm_password } = req.body;
        if (!new_password || !confirm_password) {
            return res.status(400).json({ success: false, message: 'Both password fields are required' });
        }
        if (new_password !== confirm_password) {
            return res.status(400).json({ success: false, message: 'Passwords do not match' });
        }
        if (new_password.length < 6) {
            return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
        }

        const hashedPassword = await bcrypt.hash(new_password, 10);
        
        if (req.user.role === 'admin') {
            await pool.query('UPDATE admins SET password_hash = $1, must_change_password = false WHERE id = $2', [hashedPassword, req.user.id]);
        } else {
            await pool.query('UPDATE users SET password_hash = $1, must_change_password = false WHERE id = $2', [hashedPassword, req.user.id]);
        }

        res.json({ success: true, message: 'Password updated successfully' });
    } catch (error) {
        console.error('Force change password error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

module.exports = { signup, login, adminLogin, forceChangePassword };
