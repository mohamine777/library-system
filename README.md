# Library Management System

A complete full-stack Library Management System web application built with Node.js, Express, PostgreSQL, and Vanilla JavaScript.

## Features
- **User Authentication**: Secure JWT-based login and signup.
- **Admin Panel**: Manage books (CRUD operations) and users.
- **Book Catalog**: Browse, search, and filter available books with pagination.
- **Shopping Cart**: Add books, update quantities, and checkout.
- **User Profile**: View order history.
- **Responsive UI**: Fully responsive design with modern aesthetics.

## Technology Stack
- **Frontend**: HTML5, CSS3, Vanilla JS (ES6+)
- **Backend**: Node.js, Express.js
- **Database**: PostgreSQL
- **Authentication**: JWT, bcrypt

## Setup Instructions

### Prerequisites
- Node.js (v14 or higher)
- PostgreSQL

### Database Setup
1. Open pgAdmin or `psql` terminal.
2. Create a new database named `library_db` (or whatever you set in `.env`).
3. Run the schema creation script:
   ```bash
   psql -U postgres -d library_db -f backend/db/schema.sql
   ```
   *Note: This script automatically creates an admin account with email `admin@library.com` and password `admin123`.*

### Installation
1. Clone the repository or navigate to the project folder.
2. Install dependencies:
   ```bash
   npm install
   ```

### Configuration
1. Ensure the `.env` file is in the root directory. Update it with your actual PostgreSQL credentials.
   ```
   PORT=5000
   DB_USER=postgres
   DB_PASSWORD=your_password
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=library_db
   JWT_SECRET=your_jwt_secret
   ```

### Running the Application
1. Start the server:
   ```bash
   node backend/server.js
   ```
2. The backend will run on `http://localhost:5000` and will also serve the static frontend files.
3. Open a web browser and go to `http://localhost:5000`.

## Seed Admin Credentials
- **Email**: admin@library.com
- **Password**: admin123
