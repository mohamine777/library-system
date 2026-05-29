const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

async function runMigrations() {
    try {
        console.log('Reading migration file...');
        const migrationPath = path.join(__dirname, 'migrations.sql');
        const sql = fs.readFileSync(migrationPath, 'utf8');

        console.log('Connecting to DB and running migrations...');
        await pool.query(sql);

        console.log('✅ Migrations completed successfully!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Error executing migrations:', error);
        process.exit(1);
    }
}

runMigrations();
