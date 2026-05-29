const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

// Ensure upload directories exist
const uploadsBooks = path.join(__dirname, 'uploads/books');
const uploadsProfiles = path.join(__dirname, 'uploads/profiles');
fs.mkdirSync(uploadsBooks, { recursive: true });
fs.mkdirSync(uploadsProfiles, { recursive: true });

// Route imports
const authRoutes = require('./routes/authRoutes');
const booksRoutes = require('./routes/booksRoutes');
const usersRoutes = require('./routes/usersRoutes');
const cartRoutes = require('./routes/cartRoutes');
const ordersRoutes = require('./routes/ordersRoutes');
const userProfileRoutes = require('./routes/userProfileRoutes');
const adminRoutes = require('./routes/adminRoutes');
const reviewsRoutes = require('./routes/reviewsRoutes');
const wishlistRoutes = require('./routes/wishlistRoutes');
const recommendationsRoutes = require('./routes/recommendationsRoutes');
const notificationsRoutes = require('./routes/notificationsRoutes');
const usersController = require('./controllers/usersController');
const { authenticateToken, requireAdmin } = require('./middleware/auth');

const app = express();
const http = require('http');
const { Server } = require('socket.io');

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST', 'PUT', 'DELETE']
    }
});

// Middleware to attach socket.io to req
app.use((req, res, next) => {
    req.io = io;
    next();
});

io.on('connection', (socket) => {
    socket.on('join', (data) => {
        const { userId, role } = data;
        if (role === 'admin') {
            socket.join('admins');
        } else if (userId) {
            socket.join(`user_${userId}`);
        }
    });
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Serve static frontend files
app.use(express.static(path.join(__dirname, '../frontend')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin/books', booksRoutes.adminRouter);
app.use('/api/books', booksRoutes.publicRouter);
app.use('/api/admin/users', usersRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/user', userProfileRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/reviews', reviewsRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/recommendations', recommendationsRoutes);
app.use('/api/notifications', notificationsRoutes);

// Fix for /api/admin/create-account route
app.post('/api/admin/create-account', authenticateToken, requireAdmin, usersController.createAccount);

// Multer error handler
app.use((err, req, res, next) => {
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ success: false, message: 'File too large' });
    }
    if (err.message && err.message.includes('images are allowed')) {
        return res.status(400).json({ success: false, message: err.message });
    }
    next(err);
});

// 404 API Route Handler
app.use('/api', (req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
});

// Fallback for static frontend files
app.use((req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// General error handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ success: false, message: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

setInterval(() => {}, 1000 * 60 * 60); // Keep-alive interval
