const bcrypt = require('bcrypt');
const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

const updateName = async (req, res) => {
    try {
        const { full_name } = req.body;
        if (!full_name || !full_name.trim()) {
            return res.status(400).json({ success: false, message: 'Full name is required' });
        }

        const result = await pool.query(
            'UPDATE users SET full_name = $1 WHERE id = $2 RETURNING id, full_name, email, profile_photo_url, created_at',
            [full_name.trim(), req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error('Update name error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const updatePassword = async (req, res) => {
    try {
        const { current_password, new_password, confirm_password } = req.body;

        if (!current_password || !new_password || !confirm_password) {
            return res.status(400).json({ success: false, message: 'All password fields are required' });
        }

        if (new_password !== confirm_password) {
            return res.status(400).json({ success: false, message: 'New passwords do not match' });
        }

        if (new_password.length < 6) {
            return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
        }

        const userResult = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
        if (userResult.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const isMatch = await bcrypt.compare(current_password, userResult.rows[0].password_hash);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Current password is incorrect' });
        }

        const hashedPassword = await bcrypt.hash(new_password, 10);
        await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hashedPassword, req.user.id]);

        res.json({ success: true, message: 'Password updated successfully' });
    } catch (error) {
        console.error('Update password error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const updatePhoto = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No image file provided' });
        }

        // Delete old photo if exists
        const oldResult = await pool.query('SELECT profile_photo_url FROM users WHERE id = $1', [req.user.id]);
        if (oldResult.rows.length > 0 && oldResult.rows[0].profile_photo_url) {
            const oldPath = path.join(__dirname, '../../', oldResult.rows[0].profile_photo_url);
            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }

        const photoUrl = '/uploads/profiles/' + req.file.filename;

        const result = await pool.query(
            'UPDATE users SET profile_photo_url = $1 WHERE id = $2 RETURNING id, full_name, email, profile_photo_url, created_at',
            [photoUrl, req.user.id]
        );

        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error('Update photo error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const getProfile = async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT id, full_name, email, profile_photo_url, created_at FROM users WHERE id = $1',
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

module.exports = { updateName, updatePassword, updatePhoto, getProfile };
