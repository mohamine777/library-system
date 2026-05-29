document.addEventListener('DOMContentLoaded', () => {
    updateNavBasedOnAuth();
    if (!localStorage.getItem('token')) {
        window.location.href = '/login.html';
        return;
    }
    loadCart();
});

async function loadCart() {
    try {
        const response = await api.get('/cart');
        renderCart(response.data);
    } catch (error) {
        showToast('Failed to load cart', 'error');
    }
}

function renderCart(items) {
    const container = document.getElementById('cart-container');
    
    if (items.length === 0) {
        container.innerHTML = `
            <div style="grid-column: 1/-1;" class="text-center">
                <h2>Your cart is empty</h2>
                <a href="/books.html" class="btn btn-primary mt-2">Browse Books</a>
            </div>
        `;
        return;
    }

    let total = 0;
    const itemsHtml = items.map(item => {
        total += item.price * item.quantity;
        return `
            <div class="cart-item">
                <img src="${item.cover_image_url || 'https://via.placeholder.com/80x120?text=No+Cover'}" alt="${item.title}">
                <div class="item-details">
                    <div class="item-title">${item.title}</div>
                    <div class="item-author">${item.author}</div>
                    <div class="item-price">$${item.price}</div>
                </div>
                <div class="item-actions">
                    <div class="quantity-control">
                        <button onclick="updateQuantity(${item.id}, ${item.quantity - 1})">-</button>
                        <span>${item.quantity}</span>
                        <button onclick="updateQuantity(${item.id}, ${item.quantity + 1})">+</button>
                    </div>
                    <button class="btn btn-danger" onclick="removeFromCart(${item.id})">Remove</button>
                </div>
            </div>
        `;
    }).join('');

    container.innerHTML = `
        <div class="cart-items">
            ${itemsHtml}
        </div>
        <div class="order-summary">
            <h3>Order Summary</h3>
            <div class="summary-row mt-2">
                <span>Items (${items.length})</span>
            </div>
            <div class="summary-row summary-total">
                <span>Total</span>
                <span>$${total.toFixed(2)}</span>
            </div>
            <button class="btn btn-primary mt-2" style="width: 100%;" onclick="checkout()">Proceed to Checkout</button>
        </div>
    `;
}

async function updateQuantity(cartId, newQuantity) {
    if (newQuantity < 1) return;
    try {
        await api.put(`/cart/${cartId}`, { quantity: newQuantity });
        loadCart();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function removeFromCart(cartId) {
    try {
        await api.delete(`/cart/${cartId}`);
        showToast('Item removed');
        loadCart();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function checkout() {
    try {
        await api.post('/orders');
        showToast('Order placed successfully! 🎉');
        
        // Reset cart display
        document.getElementById('cart-container').innerHTML = `
            <div style="grid-column: 1/-1;" class="text-center">
                <h2>Your cart is empty</h2>
                <a href="/books.html" class="btn btn-primary mt-2">Browse Books</a>
            </div>
        `;

        // Update nav badge to 0
        const navItems = document.querySelectorAll('nav a');
        navItems.forEach(link => {
            if (link.textContent.includes('Cart')) {
                link.innerHTML = 'Cart <span class="badge" style="background:var(--accent-color);color:white;border-radius:50%;padding:2px 6px;font-size:0.8rem;margin-left:4px;">0</span>';
            }
        });

        setTimeout(() => {
            window.location.href = '/books.html';
        }, 1500);
    } catch (error) {
        showToast(error.message, 'error');
    }
}
