const bcrypt = require('bcryptjs');
const pool = require('./src/db/pool');

async function fix() {
  const hash = await bcrypt.hash('Organizer@123', 10);
  await pool.query('UPDATE users SET password_hash = $1 WHERE email = $2', [hash, 'organizer@eventplatform.com']);
  console.log('Organizer password updated successfully');
  process.exit(0);
}

fix().catch(e => {
  console.error(e);
  process.exit(1);
});
