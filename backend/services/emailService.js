const nodemailer = require('nodemailer');
require('dotenv').config();

// Create transporter dynamically based on .env configuration
let transporter = null;

try {
    const host = process.env.SMTP_HOST;
    const port = process.env.SMTP_PORT || 587;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (host && user && pass) {
        transporter = nodemailer.createTransport({
            host: host,
            port: parseInt(port, 10),
            secure: parseInt(port, 10) === 465, // true for 465, false for other ports
            auth: {
                user: user,
                pass: pass
            }
        });
        console.log('✉️ SMTP Transporter configured successfully');
    } else {
        console.warn('⚠️ SMTP credentials not fully configured in .env. Email Service will run in MOCK mode (logging to console).');
    }
} catch (error) {
    console.error('❌ Error configuring SMTP Transporter:', error);
}

// Global template wrapper for consistent Navy & Gold look
function wrapTemplate(title, content) {
    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <title>${title}</title>
        <style>
            body {
                font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
                margin: 0;
                padding: 0;
                background-color: #F9FAFB;
                color: #333333;
                line-height: 1.6;
            }
            .wrapper {
                max-width: 600px;
                margin: 20px auto;
                background: #FFFFFF;
                border-radius: 8px;
                overflow: hidden;
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);
                border: 1px solid #E5E7EB;
            }
            .header {
                background-color: #0A1628;
                padding: 25px 20px;
                text-align: center;
                border-bottom: 4px solid #C9A84C;
            }
            .header h1 {
                color: #C9A84C;
                margin: 0;
                font-size: 24px;
                letter-spacing: 1px;
                font-family: 'Playfair Display', serif;
            }
            .content {
                padding: 30px 20px;
            }
            .button-container {
                text-align: center;
                margin: 25px 0;
            }
            .btn {
                background-color: #C9A84C;
                color: #0A1628;
                text-decoration: none;
                padding: 12px 25px;
                font-weight: bold;
                border-radius: 4px;
                display: inline-block;
                transition: background-color 0.3s;
            }
            .btn:hover {
                background-color: #d8b85b;
            }
            .footer {
                background-color: #F3F4F6;
                padding: 20px;
                text-align: center;
                font-size: 12px;
                color: #6B7280;
                border-top: 1px solid #E5E7EB;
            }
            table {
                width: 100%;
                border-collapse: collapse;
                margin: 20px 0;
            }
            th, td {
                padding: 10px;
                border-bottom: 1px solid #E5E7EB;
                text-align: left;
            }
            th {
                background-color: #F9FAFB;
                font-weight: 600;
                color: #0A1628;
            }
            .total-row {
                font-weight: bold;
                font-size: 16px;
                color: #0A1628;
            }
        </style>
    </head>
    <body>
        <div class="wrapper">
            <div class="header">
                <h1>📚 LIBRARY SYSTEM</h1>
            </div>
            <div class="content">
                ${content}
            </div>
            <div class="footer">
                <p>Thank you for choosing Library System. If you have any questions, feel free to reply to this email.</p>
                <p>&copy; ${new Date().getFullYear()} Library. All rights reserved.</p>
            </div>
        </div>
    </body>
    </html>
    `;
}

// Send actual email or log to console
async function sendMailHelper(to, subject, htmlContent) {
    const from = process.env.SMTP_FROM || '"Library" <noreply@library.com>';
    if (transporter) {
        try {
            await transporter.sendMail({
                from: from,
                to: to,
                subject: subject,
                html: htmlContent
            });
            console.log(`✉️ Email sent successfully to ${to} (${subject})`);
        } catch (error) {
            console.error(`❌ Failed to send email to ${to}:`, error);
            // DO NOT THROW: ensure operation still completes
        }
    } else {
        console.log('\n--- [MOCK EMAIL SENT] ---');
        console.log(`To: ${to}`);
        console.log(`Subject: ${subject}`);
        console.log(`Body (HTML length): ${htmlContent.length} chars`);
        console.log('-------------------------\n');
    }
}

const emailService = {
    // Welcome Email (on signup)
    async sendWelcomeEmail(user) {
        const title = 'Welcome to Library 📚';
        const html = wrapTemplate(title, `
            <h2>Hello, ${user.full_name || 'Reader'}!</h2>
            <p>Welcome to our Library community! We are thrilled to have you with us.</p>
            <p>You can now explore thousands of books across all categories, build your wishlist, and enjoy digital and physical access to our entire catalog.</p>
            <div class="button-container">
                <a href="http://localhost:5000/books.html" class="btn">Browse Our Books</a>
            </div>
        `);
        await sendMailHelper(user.email, title, html);
    },

    // Order Confirmation Email
    async sendOrderConfirmationEmail(user, orderId, items, totalPrice) {
        const title = `Order Confirmed #ORDER_${orderId} 🎉`;
        
        let itemsHtml = '';
        items.forEach(item => {
            itemsHtml += `
                <tr>
                    <td>${item.title}</td>
                    <td>$${parseFloat(item.price || item.price_at_purchase).toFixed(2)}</td>
                    <td>${item.quantity}</td>
                    <td>$${(parseFloat(item.price || item.price_at_purchase) * item.quantity).toFixed(2)}</td>
                </tr>
            `;
        });

        const html = wrapTemplate(title, `
            <h2>Thank you for your order, ${user.full_name || 'Customer'}!</h2>
            <p>We are pleased to confirm your order has been successfully placed. Your items are being prepared for you.</p>
            <h3>Order Details</h3>
            <p><strong>Order ID:</strong> #${orderId}<br><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
            
            <table>
                <thead>
                    <tr>
                        <th>Book Title</th>
                        <th>Price</th>
                        <th>Qty</th>
                        <th>Subtotal</th>
                    </tr>
                </thead>
                <tbody>
                    ${itemsHtml}
                    <tr class="total-row">
                        <td colspan="3" style="text-align: right;">Total Price:</td>
                        <td>$${parseFloat(totalPrice).toFixed(2)}</td>
                    </tr>
                </tbody>
            </table>

            <p style="margin-top: 20px;">You can track your order status in your profile details page.</p>
            <div class="button-container">
                <a href="http://localhost:5000/profile.html" class="btn">View Order History</a>
            </div>
        `);
        await sendMailHelper(user.email, `Order Confirmed #${orderId} 🎉`, html);
    },

    // New Account Email (Created by admin)
    async sendNewAccountEmail(user, generatedPassword) {
        const title = 'Your Library Account Has Been Created';
        const html = wrapTemplate(title, `
            <h2>Hello, ${user.full_name}!</h2>
            <p>An administrator has created an account for you in the Library System.</p>
            <p>You can log in to your account with the credentials listed below:</p>
            <div style="background-color: #F3F4F6; border-left: 4px solid #C9A84C; padding: 15px; margin: 20px 0;">
                <p style="margin: 5px 0;"><strong>Email Address:</strong> ${user.email}</p>
                <p style="margin: 5px 0;"><strong>Temporary Password:</strong> <code style="font-size: 16px; background-color: #fff; padding: 2px 6px; border: 1px solid #ddd; border-radius: 4px;">${generatedPassword}</code></p>
            </div>
            <p style="color: #ef4444; font-weight: 500;">Please note: You will be prompted to change this temporary password immediately after your first login for security purposes.</p>
            <div class="button-container">
                <a href="http://localhost:5000/login.html" class="btn">Login to Library</a>
            </div>
        `);
        await sendMailHelper(user.email, title, html);
    }
};

module.exports = emailService;
