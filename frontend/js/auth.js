document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            const isAdmin = document.getElementById('is-admin').checked;

            try {
                const endpoint = isAdmin ? '/auth/admin/login' : '/auth/login';
                const response = await api.post(endpoint, { email, password });
                
                const data = response.data;
                localStorage.setItem('token', data.token);
                localStorage.setItem('role', isAdmin ? 'admin' : 'user');
                localStorage.setItem('user', JSON.stringify(isAdmin ? data.admin : data.user));
                
                if (data.must_change_password) {
                    showForcePasswordModal(isAdmin);
                    return; // Stop redirect
                }

                showToast('Login successful!');
                setTimeout(() => {
                    window.location.href = isAdmin ? '/admin/dashboard.html' : '/';
                }, 1000);
            } catch (error) {
                showToast(error.message, 'error');
            }
        });
    }

    if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const full_name = document.getElementById('fullname').value;
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            const confirmPassword = document.getElementById('confirm-password').value;

            if (password !== confirmPassword) {
                return showToast('Passwords do not match', 'error');
            }

            try {
                const response = await api.post('/auth/signup', { full_name, email, password });
                const data = response.data;
                
                localStorage.setItem('token', data.token);
                localStorage.setItem('role', 'user');
                localStorage.setItem('user', JSON.stringify(data.user));
                
                showToast('Account created successfully!');
                setTimeout(() => {
                    window.location.href = '/';
                }, 1000);
            } catch (error) {
                showToast(error.message, 'error');
            }
        });
    }

    // Force Password Change Logic
    function showForcePasswordModal(isAdmin) {
        const modal = document.getElementById('force-password-modal');
        if (!modal) return; // Only exists on login.html

        modal.classList.remove('hidden');

        const newPwInput = document.getElementById('force-new-password');
        const bar = document.getElementById('force-strength-bar');
        const label = document.getElementById('force-strength-label');
        const errorDiv = document.getElementById('force-password-error');

        newPwInput.addEventListener('input', (e) => {
            const pw = e.target.value;
            let score = 0;
            if (pw.length >= 6) score++;
            if (pw.length >= 10) score++;
            if (/[A-Z]/.test(pw)) score++;
            if (/[0-9]/.test(pw)) score++;
            if (/[^A-Za-z0-9]/.test(pw)) score++;

            const levels = [
                { width: '20%', color: '#ef4444', text: 'Very Weak' },
                { width: '40%', color: '#f97316', text: 'Weak' },
                { width: '60%', color: '#eab308', text: 'Fair' },
                { width: '80%', color: '#22c55e', text: 'Strong' },
                { width: '100%', color: '#10b981', text: 'Very Strong' }
            ];
            const level = levels[Math.min(score, 4)];
            bar.style.width = level.width;
            bar.style.backgroundColor = level.color;
            label.textContent = pw.length > 0 ? level.text : '';
            label.style.color = level.color;
        });

        document.getElementById('force-password-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            errorDiv.style.display = 'none';

            const new_password = document.getElementById('force-new-password').value;
            const confirm_password = document.getElementById('force-confirm-password').value;

            if (new_password !== confirm_password) {
                errorDiv.textContent = 'Passwords do not match';
                errorDiv.style.display = 'block';
                return;
            }

            try {
                // api.js automatically sends the token from localStorage
                await api.put('/auth/force-change-password', { new_password, confirm_password });
                
                // Update local storage user object
                const user = JSON.parse(localStorage.getItem('user'));
                user.must_change_password = false;
                localStorage.setItem('user', JSON.stringify(user));

                showToast('Password updated successfully!');
                setTimeout(() => {
                    window.location.href = isAdmin ? '/admin/dashboard.html' : '/';
                }, 1000);
            } catch (error) {
                errorDiv.textContent = error.message;
                errorDiv.style.display = 'block';
            }
        });
    }
});
