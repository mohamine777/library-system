const API_URL = 'http://localhost:5000/api';

const api = {
    async request(endpoint, options = {}) {
        const token = localStorage.getItem('token');
        
        const headers = {
            ...(token && { 'Authorization': `Bearer ${token}` }),
            ...options.headers
        };

        // Only set Content-Type for non-FormData bodies
        if (!(options.body instanceof FormData)) {
            headers['Content-Type'] = 'application/json';
        }

        const config = {
            ...options,
            headers
        };

        if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
            config.body = JSON.stringify(options.body);
        }

        try {
            const response = await fetch(`${API_URL}${endpoint}`, config);
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.message || 'Something went wrong');
            }
            
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    get(endpoint, options = {}) {
        return this.request(endpoint, { method: 'GET', ...options });
    },

    post(endpoint, body, options = {}) {
        return this.request(endpoint, { method: 'POST', body, ...options });
    },

    put(endpoint, body, options = {}) {
        return this.request(endpoint, { method: 'PUT', body, ...options });
    },

    delete(endpoint, options = {}) {
        return this.request(endpoint, { method: 'DELETE', ...options });
    },

    // Upload helper for FormData
    upload(endpoint, formData, method = 'PUT') {
        return this.request(endpoint, { method, body: formData });
    }
};

// Toast utility
window.showToast = function(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
};

// Common UI functions
window.updateNavBasedOnAuth = function() {
    const token = localStorage.getItem('token');
    const userRole = localStorage.getItem('role');
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const currentPath = window.location.pathname;
    const isAdminPage = currentPath.startsWith('/admin');

    // Role-based redirection guards
    if (token) {
        // Admin token on a user page → redirect to admin dashboard
        if (userRole === 'admin' && !isAdminPage) {
            window.location.href = '/admin/dashboard.html';
            return;
        }
        // User token on an admin page → redirect to home
        if (userRole === 'user' && isAdminPage) {
            window.location.href = '/';
            return;
        }
    } else {
        // No token on admin page → redirect to login
        if (isAdminPage) {
            window.location.href = '/login.html';
            return;
        }
    }

    // --- User page navbar toggling ---
    if (!isAdminPage) {
        const loginLink = document.getElementById('nav-login');
        const profileLink = document.getElementById('nav-profile');
        const logoutBtn = document.getElementById('nav-logout');
        const adminLink = document.getElementById('nav-admin');
        const navAvatar = document.getElementById('nav-avatar');
        const wishlistLink = document.getElementById('nav-wishlist');

        if (token && userRole === 'user') {
            // Logged-in user: show Profile, Cart, Wishlist, Logout. Hide Login, Admin.
            if (loginLink) loginLink.classList.add('hidden');
            if (profileLink) profileLink.classList.remove('hidden');
            if (logoutBtn) logoutBtn.classList.remove('hidden');
            if (adminLink) adminLink.classList.add('hidden');
            if (wishlistLink) wishlistLink.classList.remove('hidden');

            // Update nav avatar
            if (navAvatar && user.profile_photo_url) {
                navAvatar.src = user.profile_photo_url;
                navAvatar.classList.remove('hidden');
            }
        } else {
            // Not logged in: show Login. Hide Profile, Logout, Admin, Wishlist.
            if (loginLink) loginLink.classList.remove('hidden');
            if (profileLink) profileLink.classList.add('hidden');
            if (logoutBtn) logoutBtn.classList.add('hidden');
            if (adminLink) adminLink.classList.add('hidden');
            if (navAvatar) navAvatar.classList.add('hidden');
            if (wishlistLink) wishlistLink.classList.add('hidden');
        }
    }
    // Admin pages don't use updateNavBasedOnAuth for their sidebar nav

    // Initialize global scripts
    initGlobalScripts();
    // Initialize theme toggle
    initThemeToggle();
};

// --- Dark / Light Mode Toggle ---
window.initThemeToggle = function() {
    // Only inject once
    if (document.getElementById('theme-toggle-btn')) return;

    const theme = localStorage.getItem('theme') || 'dark';
    if (theme === 'light') {
        document.body.classList.add('light-mode');
    }

    // Create toggle button
    const toggleBtn = document.createElement('button');
    toggleBtn.id = 'theme-toggle-btn';
    toggleBtn.innerHTML = theme === 'light' ? '🌙' : '☀️';
    toggleBtn.title = 'Toggle Dark/Light Mode';
    Object.assign(toggleBtn.style, {
        position: 'fixed',
        bottom: '20px',
        left: '20px',
        zIndex: '9999',
        width: '44px',
        height: '44px',
        borderRadius: '50%',
        border: '2px solid var(--accent-color)',
        background: 'var(--card-bg)',
        color: 'var(--accent-color)',
        fontSize: '1.2rem',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
        transition: 'transform 0.3s ease, box-shadow 0.3s ease'
    });

    toggleBtn.addEventListener('mouseenter', () => {
        toggleBtn.style.transform = 'scale(1.1)';
    });
    toggleBtn.addEventListener('mouseleave', () => {
        toggleBtn.style.transform = 'scale(1)';
    });

    toggleBtn.addEventListener('click', () => {
        const isLight = document.body.classList.toggle('light-mode');
        localStorage.setItem('theme', isLight ? 'light' : 'dark');
        toggleBtn.innerHTML = isLight ? '🌙' : '☀️';
    });

    document.body.appendChild(toggleBtn);
};

window.logout = function() {
    const role = localStorage.getItem('role');
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('user');
    if (role === 'admin') {
        window.location.href = '/login.html';
    } else {
        window.location.href = '/login.html';
    }
};

// --- Global Scripts Injection (i18n & Notifications) ---
window.initGlobalScripts = function() {
    // 1. Inject i18n scripts if not present
    if (!document.querySelector('script[src*="translations.js"]')) {
        const tScript = document.createElement('script');
        tScript.src = '/js/translations.js';
        document.body.appendChild(tScript);
    }
    if (!document.querySelector('script[src*="i18n.js"]')) {
        const iScript = document.createElement('script');
        iScript.src = '/js/i18n.js';
        document.body.appendChild(iScript);
    }

    // 2. Init Notifications
    initNotifications();
};

// --- Real-Time Notifications ---
window.initNotifications = function() {
    if (document.getElementById('nav-notifications')) return; // Already injected
    
    const token = localStorage.getItem('token');
    const userRole = localStorage.getItem('role');
    const userStr = localStorage.getItem('user');
    if (!token) return;

    // Load socket.io script
    if (!document.querySelector('script[src*="socket.io.min.js"]')) {
        const script = document.createElement('script');
        script.src = 'https://cdn.socket.io/4.7.2/socket.io.min.js';
        script.onload = () => setupSocketIO(userRole, userStr);
        document.head.appendChild(script);
    } else {
        setupSocketIO(userRole, userStr);
    }
};

function setupSocketIO(userRole, userStr) {
    const user = JSON.parse(userStr || '{}');
    const socket = io(API_URL.replace('/api', ''));

    socket.on('connect', () => {
        socket.emit('join', { userId: user.id, role: userRole });
    });

    socket.on('new_notification', (notif) => {
        showToast('🔔 ' + notif.message, 'success');
        fetchUnreadNotifications();
    });

    injectBellIcon();
    fetchUnreadNotifications();
}

function injectBellIcon() {
    // Inject into user nav if possible, otherwise admin sidebar if we're on admin
    const isUserNav = document.querySelector('header nav ul');
    const navContainer = isUserNav || document.querySelector('.sidebar nav');
    
    if (!navContainer || document.getElementById('nav-notifications')) return;

    const el = isUserNav ? document.createElement('li') : document.createElement('div');
    el.id = 'nav-notifications';
    el.style.position = 'relative';
    if (!isUserNav) {
        el.style.padding = '1rem 2rem';
    }

    el.innerHTML = `
        <button id="bell-btn" style="background:none;border:none;color:${isUserNav ? 'var(--text-light)' : 'var(--text-light)'};font-size:1.2rem;cursor:pointer;position:relative;display:flex;align-items:center;padding:4px 8px;transition:transform 0.2s;">
            🔔
            <span id="bell-badge" class="hidden" style="position:absolute;top:-5px;right:-5px;background:var(--danger, #ef4444);color:white;font-size:0.6rem;padding:2px 5px;border-radius:50%;font-weight:bold;">0</span>
        </button>
        <div id="notifications-dropdown" class="hidden" style="position:absolute;top:120%;${isUserNav ? 'right:0;' : 'left:20px;'}background:var(--card-bg, #fff);box-shadow:0 4px 15px rgba(0,0,0,0.15);border-radius:8px;width:300px;max-height:400px;overflow-y:auto;z-index:9999;border:1px solid var(--border-color, #eee);">
            <div style="padding:10px 15px;border-bottom:1px solid var(--border-color, #eee);display:flex;justify-content:space-between;align-items:center;">
                <h4 style="margin:0;font-size:0.95rem;color:var(--text-color, #333);">Notifications</h4>
                <button onclick="markAllAsRead()" style="background:none;border:none;color:var(--accent-color);font-size:0.8rem;cursor:pointer;">Mark all read</button>
            </div>
            <div id="notifications-list" style="display:flex;flex-direction:column;">
                <div style="padding:15px;text-align:center;color:var(--text-muted);font-size:0.85rem;">Loading...</div>
            </div>
        </div>
    `;

    // Dropdown toggle
    const btn = el.querySelector('#bell-btn');
    const dropdown = el.querySelector('#notifications-dropdown');
    
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        dropdown.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
        if (!el.contains(e.target)) {
            dropdown.classList.add('hidden');
        }
    });

    // Insert
    if (isUserNav) {
        const profileLi = document.getElementById('nav-profile');
        if (profileLi) {
            navContainer.insertBefore(el, profileLi);
        } else {
            navContainer.appendChild(el);
        }
    } else {
        // Admin
        navContainer.insertBefore(el, navContainer.firstChild);
    }
}

window.fetchUnreadNotifications = async function() {
    try {
        const res = await api.get('/notifications');
        const notifs = res.data;
        const unreadCount = notifs.filter(n => !n.is_read).length;

        const badge = document.getElementById('bell-badge');
        if (badge) {
            badge.textContent = unreadCount;
            if (unreadCount > 0) badge.classList.remove('hidden');
            else badge.classList.add('hidden');
        }

        const list = document.getElementById('notifications-list');
        if (list) {
            if (notifs.length === 0) {
                list.innerHTML = '<div style="padding:15px;text-align:center;color:var(--text-muted);font-size:0.85rem;">No notifications yet.</div>';
                return;
            }

            list.innerHTML = notifs.map(n => `
                <div style="padding:12px 15px;border-bottom:1px solid var(--border-color, #eee);background:${n.is_read ? 'transparent' : 'rgba(201, 168, 76, 0.08)'};transition:background 0.2s;">
                    <div style="font-size:0.85rem;color:var(--text-color, #333);margin-bottom:4px;">${n.message}</div>
                    <div style="font-size:0.7rem;color:var(--text-muted);">${new Date(n.created_at).toLocaleString()}</div>
                </div>
            `).join('');
        }
    } catch (e) {
        console.error('Failed to load notifications', e);
    }
};

window.markAllAsRead = async function() {
    try {
        await api.put('/notifications/read-all');
        fetchUnreadNotifications();
    } catch (e) {
        console.error('Failed to mark read', e);
    }
};

