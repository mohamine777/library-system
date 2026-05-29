const pool = require('../config/db');
const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');

// PUBLIC API
const getBooks = async (req, res) => {
    try {
        const { search, category, author, minPrice, maxPrice, sort, page = 1, limit = 8 } = req.query;
        const offset = (page - 1) * limit;

        let query = `
            SELECT b.*, 
                   COALESCE(ROUND(AVG(r.rating), 1), 0)::float as average_rating, 
                   COUNT(r.id)::int as reviews_count 
            FROM books b
            LEFT JOIN reviews r ON b.id = r.book_id
            WHERE b.is_deleted = false
        `;
        const queryParams = [];

        if (search) {
            queryParams.push(`%${search}%`);
            query += ` AND (b.title ILIKE $${queryParams.length} OR b.author ILIKE $${queryParams.length})`;
        }

        if (category) {
            queryParams.push(category);
            query += ` AND b.category = $${queryParams.length}`;
        }

        if (author) {
            queryParams.push(author);
            query += ` AND b.author = $${queryParams.length}`;
        }

        if (minPrice) {
            queryParams.push(parseFloat(minPrice));
            query += ` AND b.price >= $${queryParams.length}`;
        }

        if (maxPrice) {
            queryParams.push(parseFloat(maxPrice));
            query += ` AND b.price <= $${queryParams.length}`;
        }

        query += ` GROUP BY b.id`;

        // Sorting
        let orderBy = 'b.created_at DESC'; // default
        if (sort === 'Newest') {
            orderBy = 'b.created_at DESC';
        } else if (sort === 'Price Low→High') {
            orderBy = 'b.price ASC';
        } else if (sort === 'Price High→Low') {
            orderBy = 'b.price DESC';
        } else if (sort === 'Most Popular') {
            orderBy = 'COALESCE((SELECT SUM(quantity) FROM order_items WHERE book_id = b.id), 0) DESC';
        }

        query += ` ORDER BY ${orderBy} LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}`;
        queryParams.push(parseInt(limit, 10), parseInt(offset, 10));

        const result = await pool.query(query, queryParams);
        
        // Count total for pagination (must match the filters exactly)
        let countQuery = 'SELECT COUNT(*) FROM books WHERE is_deleted = false';
        const countParams = [];
        if (search) {
            countParams.push(`%${search}%`);
            countQuery += ` AND (title ILIKE $${countParams.length} OR author ILIKE $${countParams.length})`;
        }
        if (category) {
            countParams.push(category);
            countQuery += ` AND category = $${countParams.length}`;
        }
        if (author) {
            countParams.push(author);
            countQuery += ` AND author = $${countParams.length}`;
        }
        if (minPrice) {
            countParams.push(parseFloat(minPrice));
            countQuery += ` AND price >= $${countParams.length}`;
        }
        if (maxPrice) {
            countParams.push(parseFloat(maxPrice));
            countQuery += ` AND price <= $${countParams.length}`;
        }

        const countResult = await pool.query(countQuery, countParams);
        const totalItems = parseInt(countResult.rows[0].count, 10);
        
        res.json({
            success: true,
            data: {
                books: result.rows,
                pagination: {
                    totalItems,
                    currentPage: parseInt(page, 10),
                    totalPages: Math.ceil(totalItems / limit)
                }
            }
        });
    } catch (error) {
        console.error('Error fetching books:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const getBookById = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query(`
            SELECT b.*, 
                   COALESCE(ROUND(AVG(r.rating), 1), 0)::float as average_rating, 
                   COUNT(r.id)::int as reviews_count 
            FROM books b 
            LEFT JOIN reviews r ON b.id = r.book_id 
            WHERE b.id = $1 AND b.is_deleted = false
            GROUP BY b.id
        `, [id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Book not found' });
        }
        
        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error('Error fetching book:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const getCategories = async (req, res) => {
    try {
        const result = await pool.query("SELECT DISTINCT category FROM books WHERE is_deleted = false AND category IS NOT NULL AND category != '' ORDER BY category ASC");
        const categories = result.rows.map(row => row.category);
        res.json({ success: true, data: categories });
    } catch (error) {
        console.error('Error fetching categories:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const getAuthors = async (req, res) => {
    try {
        const result = await pool.query("SELECT DISTINCT author FROM books WHERE is_deleted = false AND author IS NOT NULL AND author != '' ORDER BY author ASC");
        const authors = result.rows.map(row => row.author);
        res.json({ success: true, data: authors });
    } catch (error) {
        console.error('Error fetching authors:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Helper: delete a cover image file from disk
function deleteCoverFile(coverUrl) {
    if (!coverUrl || !coverUrl.startsWith('/uploads/books/')) return;
    const filePath = path.join(__dirname, '../../', coverUrl);
    if (fs.existsSync(filePath)) {
        fs.unlink(filePath, (err) => {
            if (err) console.error('Error deleting cover file:', err);
        });
    }
}

// ADMIN API
const createBook = async (req, res) => {
    try {
        const { title, author, description, price, stock_quantity, category } = req.body;
        const cover_image_url = req.file ? '/uploads/books/' + req.file.filename : null;

        const result = await pool.query(
            `INSERT INTO books (title, author, description, cover_image_url, price, stock_quantity, category) 
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            [title, author, description, cover_image_url, price, stock_quantity, category]
        );
        
        res.status(201).json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error('Error creating book:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const updateBook = async (req, res) => {
    try {
        const { id } = req.params;
        const { title, author, description, price, stock_quantity, category } = req.body;

        // If a new file was uploaded, delete the old cover image
        let cover_image_url;
        if (req.file) {
            // Get old cover to delete
            const oldBook = await pool.query('SELECT cover_image_url FROM books WHERE id = $1', [id]);
            if (oldBook.rows.length > 0) {
                deleteCoverFile(oldBook.rows[0].cover_image_url);
            }
            cover_image_url = '/uploads/books/' + req.file.filename;
        } else {
            // Keep the existing image — fetch it from DB
            const existing = await pool.query('SELECT cover_image_url FROM books WHERE id = $1', [id]);
            cover_image_url = existing.rows.length > 0 ? existing.rows[0].cover_image_url : null;
        }

        const result = await pool.query(
            `UPDATE books 
             SET title = $1, author = $2, description = $3, cover_image_url = $4, price = $5, stock_quantity = $6, category = $7, updated_at = CURRENT_TIMESTAMP
             WHERE id = $8 AND is_deleted = false RETURNING *`,
            [title, author, description, cover_image_url, price, stock_quantity, category, id]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Book not found' });
        }
        
        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error('Error updating book:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const deleteBook = async (req, res) => {
    try {
        const { id } = req.params;

        // Get cover image URL before soft-deleting to clean up file
        const bookResult = await pool.query('SELECT cover_image_url FROM books WHERE id = $1', [id]);
        if (bookResult.rows.length > 0) {
            deleteCoverFile(bookResult.rows[0].cover_image_url);
        }

        const result = await pool.query(
            'UPDATE books SET is_deleted = true WHERE id = $1 RETURNING id',
            [id]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Book not found' });
        }
        
        res.json({ success: true, message: 'Book deleted successfully' });
    } catch (error) {
        console.error('Error deleting book:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

const importBooksFromExcel = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded' });
        }

        const workbook = xlsx.readFile(req.file.path);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows = xlsx.utils.sheet_to_json(sheet);

        let imported = 0;
        let skipped = 0;
        let skippedRows = [];

        // Transaction start
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                const { Title, Author, Description, Category, Price, 'Stock Quantity': StockQuantity } = row;

                // Validate required fields
                if (!Title || !Author || Price === undefined || StockQuantity === undefined) {
                    skipped++;
                    skippedRows.push({ row: i + 2, reason: 'Missing required fields' });
                    continue;
                }

                // Default placeholder for imported books
                const cover_image_url = null;

                await client.query(
                    `INSERT INTO books (title, author, description, cover_image_url, price, stock_quantity, category) 
                     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                    [Title, Author, Description || '', cover_image_url, parseFloat(Price), parseInt(StockQuantity), Category || '']
                );
                imported++;
            }

            await client.query('COMMIT');
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }

        // Clean up uploaded file
        fs.unlinkSync(req.file.path);

        res.json({ success: true, data: { imported, skipped, skippedRows } });

    } catch (error) {
        console.error('Error importing books:', error);
        // Clean up file on error
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
        res.status(500).json({ success: false, message: 'Server error during import' });
    }
};

module.exports = { getBooks, getBookById, createBook, updateBook, deleteBook, importBooksFromExcel, getCategories, getAuthors };
