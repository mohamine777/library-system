const express = require('express');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { authenticateToken } = require('../middleware/auth');
const userProfileController = require('../controllers/userProfileController');

const router = express.Router();

// Multer config for profile photos
const profileStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../../backend/uploads/profiles'));
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, uuidv4() + ext);
    }
});

const profileUpload = multer({
    storage: profileStorage,
    limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
    fileFilter: (req, file, cb) => {
        const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowed.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Only jpg, png, and webp images are allowed'));
        }
    }
});

// All routes require authentication
router.use(authenticateToken);

router.get('/profile', userProfileController.getProfile);
router.put('/update-name', userProfileController.updateName);
router.put('/update-password', userProfileController.updatePassword);
router.put('/update-photo', profileUpload.single('photo'), userProfileController.updatePhoto);

module.exports = router;
