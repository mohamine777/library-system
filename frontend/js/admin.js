window.checkAdminAuth = function() {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    if (!token || role !== 'admin') {
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        localStorage.removeItem('user');
        window.location.href = '/login.html';
    }
};

// --- Books Management ---
let adminBooks = [];

window.loadAdminBooks = async function(searchQuery = '') {
    try {
        let url = '/books?limit=100';
        if (searchQuery) url += `&search=${encodeURIComponent(searchQuery)}`;
        
        const response = await api.get(url);
        adminBooks = response.data.books;
        
        const tbody = document.getElementById('admin-books-table');
        tbody.innerHTML = adminBooks.map(book => `
            <tr>
                <td>${book.id}</td>
                <td><img src="${book.cover_image_url || 'https://via.placeholder.com/40x60?text=No+Cover'}" width="40" height="60" style="object-fit:cover; border-radius: 4px;"></td>
                <td>${book.title}</td>
                <td>${book.author}</td>
                <td>$${book.price}</td>
                <td>${book.stock_quantity}</td>
                <td>
                    <button class="btn btn-outline mb-1" onclick="editBook(${book.id})" style="padding: 0.25rem 0.5rem; font-size: 0.8rem;">Edit</button>
                    <button class="btn btn-danger" onclick="deleteBook(${book.id})" style="padding: 0.25rem 0.5rem; font-size: 0.8rem;">Delete</button>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        showToast('Failed to load books', 'error');
    }
};

window.openBookModal = function() {
    document.getElementById('book-form').reset();
    document.getElementById('book-id').value = '';
    document.getElementById('modal-title').textContent = 'Add Book';
    
    // Reset cover preview
    document.getElementById('cover-preview').style.display = 'none';
    document.getElementById('cover-preview').src = '';
    document.getElementById('cover-placeholder').style.display = 'block';
    document.getElementById('book-cover-file').value = '';

    document.getElementById('book-modal').classList.remove('hidden');
};

window.closeBookModal = function() {
    document.getElementById('book-modal').classList.add('hidden');
};

window.editBook = function(id) {
    const book = adminBooks.find(b => b.id === id);
    if (!book) return;

    document.getElementById('book-id').value = book.id;
    document.getElementById('book-title').value = book.title;
    document.getElementById('book-author').value = book.author;
    document.getElementById('book-description').value = book.description || '';
    document.getElementById('book-price').value = book.price;
    document.getElementById('book-stock').value = book.stock_quantity;
    document.getElementById('book-category').value = book.category || '';

    // Show existing cover image if available
    const preview = document.getElementById('cover-preview');
    const placeholder = document.getElementById('cover-placeholder');
    if (book.cover_image_url) {
        preview.src = book.cover_image_url;
        preview.style.display = 'block';
        placeholder.style.display = 'none';
    } else {
        preview.style.display = 'none';
        placeholder.style.display = 'block';
    }
    document.getElementById('book-cover-file').value = '';

    document.getElementById('modal-title').textContent = 'Edit Book';
    document.getElementById('book-modal').classList.remove('hidden');
};

window.saveBook = async function(e) {
    e.preventDefault();
    const id = document.getElementById('book-id').value;
    
    // Build FormData instead of JSON
    const formData = new FormData();
    formData.append('title', document.getElementById('book-title').value);
    formData.append('author', document.getElementById('book-author').value);
    formData.append('description', document.getElementById('book-description').value);
    formData.append('price', document.getElementById('book-price').value);
    formData.append('stock_quantity', document.getElementById('book-stock').value);
    formData.append('category', document.getElementById('book-category').value);

    const fileInput = document.getElementById('book-cover-file');
    if (fileInput.files.length > 0) {
        formData.append('cover', fileInput.files[0]);
    }

    try {
        if (id) {
            await api.upload(`/admin/books/${id}`, formData, 'PUT');
            showToast('Book updated successfully');
        } else {
            await api.upload('/admin/books', formData, 'POST');
            showToast('Book added successfully');
        }
        closeBookModal();
        loadAdminBooks();
    } catch (error) {
        showToast(error.message, 'error');
    }
};

window.deleteBook = async function(id) {
    if (!confirm('Are you sure you want to delete this book?')) return;
    try {
        await api.delete(`/admin/books/${id}`);
        showToast('Book deleted');
        loadAdminBooks();
    } catch (error) {
        showToast(error.message, 'error');
    }
};

// --- Books Excel Import ---
window.openImportModal = function() {
    document.getElementById('excel-file-input').value = '';
    document.getElementById('import-preview-section').classList.add('hidden');
    document.getElementById('import-result-section').classList.add('hidden');
    document.getElementById('confirm-import-btn').disabled = true;
    document.getElementById('import-modal').classList.remove('hidden');
};

window.closeImportModal = function() {
    document.getElementById('import-modal').classList.add('hidden');
};

window.downloadTemplate = function() {
    // Generate a simple Excel file with required columns
    const ws = XLSX.utils.json_to_sheet([
        { Title: 'Example Book', Author: 'John Doe', Description: 'A great book', Category: 'Fiction', Price: 19.99, 'Stock Quantity': 10 }
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Books");
    XLSX.writeFile(wb, "Books_Import_Template.xlsx");
};

let selectedExcelFile = null;

window.previewExcel = function() {
    const fileInput = document.getElementById('excel-file-input');
    const file = fileInput.files[0];
    if (!file) return;

    selectedExcelFile = file;

    const reader = new FileReader();
    reader.onload = function(e) {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, {type: 'array'});
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rows = XLSX.utils.sheet_to_json(worksheet);

        const tbody = document.getElementById('import-preview-body');
        tbody.innerHTML = rows.map(row => `
            <tr>
                <td>${row.Title || '<span style="color:red">Missing</span>'}</td>
                <td>${row.Author || '<span style="color:red">Missing</span>'}</td>
                <td>${row.Category || ''}</td>
                <td>${row.Price !== undefined ? '$'+row.Price : '<span style="color:red">Missing</span>'}</td>
                <td>${row['Stock Quantity'] !== undefined ? row['Stock Quantity'] : '<span style="color:red">Missing</span>'}</td>
            </tr>
        `).join('');

        document.getElementById('preview-count').textContent = `(${rows.length} rows detected)`;
        document.getElementById('import-preview-section').classList.remove('hidden');
        document.getElementById('confirm-import-btn').disabled = false;
        document.getElementById('import-result-section').classList.add('hidden');
    };
    reader.readAsArrayBuffer(file);
};

window.confirmImport = async function() {
    if (!selectedExcelFile) return;

    const formData = new FormData();
    formData.append('file', selectedExcelFile);

    document.getElementById('confirm-import-btn').disabled = true;
    document.getElementById('confirm-import-btn').textContent = 'Importing...';

    try {
        const response = await api.upload('/admin/books/import-excel', formData, 'POST');
        const data = response.data;
        
        document.getElementById('import-success-count').textContent = data.imported;
        document.getElementById('import-skip-count').textContent = data.skipped;
        
        const errorsList = document.getElementById('import-errors-list');
        errorsList.innerHTML = data.skippedRows.map(err => `<li>Row ${err.row}: ${err.reason}</li>`).join('');
        
        document.getElementById('import-result-section').classList.remove('hidden');
        showToast(`Import complete. ${data.imported} added, ${data.skipped} skipped.`);
        loadAdminBooks();
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        document.getElementById('confirm-import-btn').textContent = 'Confirm Import';
    }
};

// --- Users Management ---
window.loadAdminUsers = async function(searchQuery = '') {
    try {
        let url = '/admin/users';
        if (searchQuery) url += `?search=${encodeURIComponent(searchQuery)}`;
        
        const response = await api.get(url);
        const users = response.data;
        
        const tbody = document.getElementById('admin-users-table');
        tbody.innerHTML = users.map(user => `
            <tr>
                <td>${user.id}</td>
                <td>${user.full_name}</td>
                <td>${user.email}</td>
                <td>${new Date(user.created_at).toLocaleDateString()}</td>
                <td>
                    <span class="status-badge ${user.is_deleted ? 'status-deleted' : 'status-active'}">
                        ${user.is_deleted ? 'Deleted' : 'Active'}
                    </span>
                </td>
                <td>
                    ${!user.is_deleted ? `<button class="btn btn-danger" onclick="deleteUser(${user.id})" style="padding: 0.25rem 0.5rem; font-size: 0.8rem;">Delete</button>` : ''}
                </td>
            </tr>
        `).join('');
    } catch (error) {
        showToast('Failed to load users', 'error');
    }
};

window.deleteUser = async function(id) {
    if (!confirm('Are you sure you want to disable this user?')) return;
    try {
        await api.delete(`/admin/users/${id}`);
        showToast('User deleted');
        loadAdminUsers();
    } catch (error) {
        showToast(error.message, 'error');
    }
};

window.openCreateUserModal = function() {
    document.getElementById('create-user-form').reset();
    if (typeof toggleNameField === 'function') toggleNameField();
    document.getElementById('create-user-modal').classList.remove('hidden');
};

window.closeCreateUserModal = function() {
    document.getElementById('create-user-modal').classList.add('hidden');
};

window.createUserAccount = async function(e) {
    e.preventDefault();
    const payload = {
        full_name: document.getElementById('create-user-name').value,
        email: document.getElementById('create-user-email').value,
        role: document.getElementById('create-user-role').value
    };

    try {
        const response = await api.post('/admin/create-account', payload);
        closeCreateUserModal();
        
        // Show password modal
        document.getElementById('generated-password-display').textContent = response.password;
        document.getElementById('password-result-modal').classList.remove('hidden');
        
        loadAdminUsers();
    } catch (error) {
        showToast(error.message, 'error');
    }
};

window.closePasswordModal = function() {
    document.getElementById('password-result-modal').classList.add('hidden');
    document.getElementById('generated-password-display').textContent = '';
};

window.copyPassword = function() {
    const pwd = document.getElementById('generated-password-display').textContent;
    navigator.clipboard.writeText(pwd).then(() => {
        showToast('Password copied to clipboard!');
    }).catch(err => {
        showToast('Failed to copy password', 'error');
    });
};
