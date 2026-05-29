const express = require('express');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const booksController = require('../controllers/booksController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const publicRouter = express.Router();
const adminRouter = express.Router();

// Multer config for book covers
const bookStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../../backend/uploads/books'));
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, uuidv4() + ext);
    }
});

const bookUpload = multer({
    storage: bookStorage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    fileFilter: (req, file, cb) => {
        const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowed.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Only jpg, jpeg, png, and webp images are allowed'));
        }
    }
});

// Public routes (/api/books)
publicRouter.get('/', booksController.getBooks);
publicRouter.get('/categories', booksController.getCategories);
publicRouter.get('/authors', booksController.getAuthors);
publicRouter.get('/:id', booksController.getBookById);

const excelStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../../backend/uploads'));
    },
    filename: (req, file, cb) => {
        cb(null, 'import-' + Date.now() + path.extname(file.originalname));
    }
});
const excelUpload = multer({ 
    storage: excelStorage,
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (ext === '.xlsx' || ext === '.xls') {
            cb(null, true);
        } else {
            cb(new Error('Only excel files are allowed'));
        }
    }
});

// Admin routes (/api/admin/books)
adminRouter.use(authenticateToken, requireAdmin);
adminRouter.post('/import-excel', excelUpload.single('file'), booksController.importBooksFromExcel);
adminRouter.post('/', bookUpload.single('cover'), booksController.createBook);
adminRouter.put('/:id', bookUpload.single('cover'), booksController.updateBook);
adminRouter.delete('/:id', booksController.deleteBook);

module.exports = { publicRouter, adminRouter };
