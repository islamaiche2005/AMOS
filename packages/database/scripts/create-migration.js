const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '../../.env' });

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}

try {
  const sql = execSync(`npx prisma migrate diff --from-url "${dbUrl}" --to-schema-datamodel prisma/schema.prisma --script`, { encoding: 'utf-8' });
  const migrationDir = path.join(__dirname, '../prisma/migrations/20260714120000_phase3_store_core');
  if (!fs.existsSync(migrationDir)) {
    fs.mkdirSync(migrationDir, { recursive: true });
  }
  fs.writeFileSync(path.join(migrationDir, 'migration.sql'), sql);
  console.log('Migration generated successfully.');
} catch (e) {
  console.error('Failed:', e.message);
  if (e.stdout) console.log(e.stdout.toString());
  if (e.stderr) console.error(e.stderr.toString());
}
