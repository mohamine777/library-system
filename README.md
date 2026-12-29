# Library Management System

**A full-stack catalog, customer and administration portal.**

![JavaScript](https://img.shields.io/badge/JavaScript-B59B00?style=flat-square&logo=javascript&logoColor=white) ![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express-111827?style=flat-square&logo=express&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)

A book-management web application built with Node.js, Express, PostgreSQL and vanilla JavaScript. It demonstrates a relational database-backed workflow from catalog discovery to checkout and administrator operations.

## Engineering highlights

- Separate customer and administrator workflows with JWT-based authentication.
- Book search, filtering and pagination; favorites, reviews and recommendations.
- Cart, orders, account profiles and order history.
- Admin APIs for books, users and administrative operations.
- Express REST routes, static frontend and PostgreSQL persistence.

## Architecture

```mermaid
flowchart LR
    UI["HTML / CSS / JavaScript"] --> API["Express routes"]
    API --> AUTH["JWT / role middleware"]
    AUTH --> DB["PostgreSQL"]
```

## Technology Stack
- **Frontend**: HTML5, CSS3, Vanilla JS (ES6+)
- **Backend**: Node.js, Express.js
- **Database**: PostgreSQL
- **Authentication**: JWT, bcrypt

## Setup Instructions

### Prerequisites
- A supported Node.js LTS release (Node 22 recommended)
- PostgreSQL

### Database Setup
1. Open pgAdmin or `psql` terminal.
2. Create a new database named `library_db` (or whatever you set in `.env`).
3. Run the schema creation script:
   ```bash
   psql -U postgres -d library_db -f backend/db/schema.sql
   ```
   The schema seeds a local demo administrator. Set a unique password before using this application outside local development.

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/mohamine777/library-system.git
   cd library-system
   ```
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
   npm start
   ```
2. The backend will run on `http://localhost:5000` and will also serve the static frontend files.
3. Open a web browser and go to `http://localhost:5000`.

## Scope and maintenance

- [Backend source](backend/) • [Frontend source](frontend/) • [SQL schema](backend/db/schema.sql)
- Demo credentials are for local testing only. Change seeded passwords and set a unique JWT secret before any deployment.
- `npm test` is currently a placeholder rather than a working automated test suite; adding meaningful integration tests is a next step.

---

Explore more projects on [@mohamine777](https://github.com/mohamine777).
