// ==============================================
// BOOKS.JS — Advanced Search, Filter & Pagination
// ==============================================

let currentPage = 1;
let debounceTimer = null;
let wishlistIds = new Set();

document.addEventListener('DOMContentLoaded', () => {
    updateNavBasedOnAuth();
    loadFilterOptions();
    loadWishlistIds();
    loadBooks();
    bindFilterEvents();
});

// --- Load dynamic filter options ---
async function loadFilterOptions() {
    try {
        const [catRes, authRes] = await Promise.all([
            api.get('/books/categories'),
            api.get('/books/authors')
        ]);

        const catSelect = document.getElementById('category-select');
        catRes.data.forEach(cat => {
            const opt = document.createElement('option');
            opt.value = cat;
            opt.textContent = cat;
            catSelect.appendChild(opt);
        });

        const authSelect = document.getElementById('author-select');
        authRes.data.forEach(auth => {
            const opt = document.createElement('option');
            opt.value = auth;
            opt.textContent = auth;
            authSelect.appendChild(opt);
        });
    } catch (error) {
        console.error('Failed to load filter options:', error);
    }
}

// --- Load user's wishlist IDs for heart toggles ---
async function loadWishlistIds() {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
        const res = await api.get('/wishlist');
        wishlistIds = new Set(res.data.map(item => item.id));
    } catch (e) {
        // Not logged in or error — ignore
    }
}

// --- Bind filter change events ---
function bindFilterEvents() {
    const searchInput = document.getElementById('search-input');
    const categorySelect = document.getElementById('category-select');
    const authorSelect = document.getElementById('author-select');
    const sortSelect = document.getElementById('sort-select');
    const priceMin = document.getElementById('price-min');
    const priceMax = document.getElementById('price-max');
    const clearBtn = document.getElementById('clear-filters-btn');

    // Debounced search input
    searchInput.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            currentPage = 1;
            loadBooks();
        }, 400);
    });

    // Instant filter changes
    categorySelect.addEventListener('change', () => { currentPage = 1; loadBooks(); });
    authorSelect.addEventListener('change', () => { currentPage = 1; loadBooks(); });
    sortSelect.addEventListener('change', () => { currentPage = 1; loadBooks(); });

    // Price range sliders
    priceMin.addEventListener('input', () => {
        if (parseInt(priceMin.value) > parseInt(priceMax.value)) {
            priceMin.value = priceMax.value;
        }
        updatePriceDisplay();
    });
    priceMax.addEventListener('input', () => {
        if (parseInt(priceMax.value) < parseInt(priceMin.value)) {
            priceMax.value = priceMin.value;
        }
        updatePriceDisplay();
    });
    priceMin.addEventListener('change', () => { currentPage = 1; loadBooks(); });
    priceMax.addEventListener('change', () => { currentPage = 1; loadBooks(); });

    // Clear all filters
    clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        categorySelect.value = '';
        authorSelect.value = '';
        sortSelect.value = '';
        priceMin.value = priceMin.min;
        priceMax.value = priceMax.max;
        updatePriceDisplay();
        currentPage = 1;
        loadBooks();
    });

    updatePriceDisplay();
}

function updatePriceDisplay() {
    const min = document.getElementById('price-min');
    const max = document.getElementById('price-max');
    document.getElementById('price-min-label').textContent = `$${min.value}`;
    document.getElementById('price-max-label').textContent = `$${max.value}`;

    // Update track fill visual
    const minPercent = (min.value / min.max) * 100;
    const maxPercent = (max.value / max.max) * 100;
    const fill = document.getElementById('track-fill');
    fill.style.left = minPercent + '%';
    fill.style.width = (maxPercent - minPercent) + '%';
}

// --- Load books with all filters ---
async function loadBooks() {
    const search = document.getElementById('search-input').value;
    const category = document.getElementById('category-select').value;
    const author = document.getElementById('author-select').value;
    const sort = document.getElementById('sort-select').value;
    const minPrice = document.getElementById('price-min').value;
    const maxPrice = document.getElementById('price-max').value;

    let url = `/books?page=${currentPage}&limit=9`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    if (category) url += `&category=${encodeURIComponent(category)}`;
    if (author) url += `&author=${encodeURIComponent(author)}`;
    if (sort) url += `&sort=${encodeURIComponent(sort)}`;
    if (parseInt(minPrice) > 0) url += `&minPrice=${minPrice}`;
    if (parseInt(maxPrice) < 500) url += `&maxPrice=${maxPrice}`;

    try {
        const response = await api.get(url);
        const { books, pagination } = response.data;

        // Update results count
        document.getElementById('results-count').innerHTML =
            `Showing <strong>${books.length}</strong> of <strong>${pagination.totalItems}</strong> books`;

        renderBooks(books);
        renderPagination(pagination);
    } catch (error) {
        showToast('Failed to load books', 'error');
    }
}

function renderBooks(books) {
    const container = document.getElementById('books-grid');

    if (books.length === 0) {
        container.innerHTML = `
            <div class="no-results">
                <div class="icon">📚</div>
                <h2>No books found</h2>
                <p style="color:var(--text-muted);">Try adjusting your filters or search term.</p>
            </div>
        `;
        return;
    }

    const isLoggedIn = !!localStorage.getItem('token');

    container.innerHTML = books.map(book => {
        const avgRating = Math.round(book.average_rating || 0);
        const stars = '★'.repeat(avgRating) + '☆'.repeat(5 - avgRating);
        const inWishlist = wishlistIds.has(book.id);

        return `
            <div class="book-card">
                ${isLoggedIn ? `
                    <button class="heart-btn ${inWishlist ? 'active' : ''}" 
                            onclick="event.preventDefault(); event.stopPropagation(); toggleWishlist(${book.id}, this)"
                            title="${inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}">
                        ${inWishlist ? '❤️' : '🤍'}
                    </button>
                ` : ''}
                <a href="/book.html?id=${book.id}">
                    <img src="${book.cover_image_url || 'https://via.placeholder.com/200x300?text=No+Cover'}" alt="${book.title}">
                    <div class="book-card-body">
                        <h3 class="book-card-title">${book.title}</h3>
                        <p class="book-card-author">By ${book.author}</p>
                        <div class="book-card-rating">
                            <span class="stars">${stars}</span>
                            <span class="count">(${book.reviews_count || 0})</span>
                        </div>
                        <div class="book-card-footer">
                            <span class="book-card-price">$${parseFloat(book.price).toFixed(2)}</span>
                            <button class="btn-add" onclick="event.preventDefault(); addToCart(${book.id})">Add to Cart</button>
                        </div>
                    </div>
                </a>
            </div>
        `;
    }).join('');
}

function renderPagination(pagination) {
    const container = document.getElementById('pagination');
    const { currentPage: current, totalPages } = pagination;

    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    let html = '';

    // Previous button
    html += `<button class="page-btn ${current === 1 ? 'disabled' : ''}" onclick="goToPage(${current - 1})">‹</button>`;

    // Page numbers with ellipsis
    const pages = getPageRange(current, totalPages);
    pages.forEach(p => {
        if (p === '...') {
            html += `<span class="page-btn" style="pointer-events:none;border:none;">…</span>`;
        } else {
            html += `<button class="page-btn ${p === current ? 'active' : ''}" onclick="goToPage(${p})">${p}</button>`;
        }
    });

    // Next button
    html += `<button class="page-btn ${current === totalPages ? 'disabled' : ''}" onclick="goToPage(${current + 1})">›</button>`;

    container.innerHTML = html;
}

function getPageRange(current, total) {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    if (current <= 3) return [1, 2, 3, 4, '...', total];
    if (current >= total - 2) return [1, '...', total - 3, total - 2, total - 1, total];
    return [1, '...', current - 1, current, current + 1, '...', total];
}

function goToPage(page) {
    currentPage = page;
    loadBooks();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// --- Wishlist toggle ---
async function toggleWishlist(bookId, btn) {
    if (!localStorage.getItem('token')) {
        window.location.href = '/login.html';
        return;
    }

    const isActive = btn.classList.contains('active');
    try {
        if (isActive) {
            await api.delete(`/wishlist/${bookId}`);
            wishlistIds.delete(bookId);
            btn.classList.remove('active');
            btn.innerHTML = '🤍';
            showToast('Removed from wishlist');
        } else {
            await api.post('/wishlist', { bookId });
            wishlistIds.add(bookId);
            btn.classList.add('active');
            btn.innerHTML = '❤️';
            showToast('Added to wishlist ❤️');
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// --- Cart ---
async function addToCart(bookId) {
    if (!localStorage.getItem('token')) {
        window.location.href = '/login.html';
        return;
    }
    try {
        await api.post('/cart', { book_id: bookId, quantity: 1 });
        showToast('Added to cart! 🛒');
    } catch (error) {
        showToast(error.message, 'error');
    }
}
