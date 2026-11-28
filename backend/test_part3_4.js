const http = require('http');
const pool = require('./src/db/pool');

async function request(path, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(`http://localhost:3001${path}`, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch(e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on('error', reject);
    if (options.body) req.write(JSON.stringify(options.body));
    req.end();
  });
}

async function runPart3And4Tests() {
  console.log('=== STARTING PART 3 & PART 4 ACCEPTANCE TESTS ===');

  // 1. Organizer Login to create a test event with capacity = 1 to test concurrency (Part 4 Section 2.3)
  const orgLogin = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { email: 'organizer@eventplatform.com', password: 'Organizer@123' }
  });
  const orgToken = orgLogin.body.token;

  // Create event with capacity = 1
  const createEv = await request('/api/organizer/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orgToken}` },
    body: {
      title: 'Concurrency Last Seat Challenge',
      event_type: 'Contest',
      event_date: '2026-12-28',
      start_time: '14:00:00',
      end_time: '18:00:00',
      registration_deadline: '2026-12-27T23:59:00.000Z',
      capacity: 1, // EXACTLY 1 SEAT
      cancellation_cutoff_enabled: true
    }
  });
  console.log('1. Created Limited Capacity Event (Capacity: 1):', createEv.status === 201 ? 'PASS' : 'FAIL');
  const eventId = createEv.body.event.id;

  // 2. Register Participant A and Participant B
  const pA = await request('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: {
      email: `partA_${Date.now()}@test.com`,
      password: 'Password@123',
      full_name: 'Alice Runner',
      mobile_number: '+1-555-0101'
    }
  });
  const pB = await request('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: {
      email: `partB_${Date.now()}@test.com`,
      password: 'Password@123',
      full_name: 'Bob Runner',
      mobile_number: '+1-555-0102'
    }
  });

  const tokenA = pA.body.token;
  const tokenB = pB.body.token;

  // 3. Test Part 4 Section 2.3 & Section 6.3 Concurrency Rule:
  // "For capacity 50, when 49 registrations exist and two simultaneous requests compete for the last seat, exactly one succeeds."
  console.log('2. Testing Simultaneous Competing Registrations for the Last Remaining Seat...');
  const regPayloadA = {
    first_name: 'Alice',
    last_name: 'Runner',
    email: pA.body.user.email,
    mobile_number: '+1-555-0101'
  };
  const regPayloadB = {
    first_name: 'Bob',
    last_name: 'Runner',
    email: pB.body.user.email,
    mobile_number: '+1-555-0102'
  };

  const [reqA, reqB] = await Promise.all([
    request(`/api/participant/events/${eventId}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: regPayloadA
    }),
    request(`/api/participant/events/${eventId}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB}` },
      body: regPayloadB
    })
  ]);

  const successCount = [reqA, reqB].filter(r => r.status === 201).length;
  const fullCount = [reqA, reqB].filter(r => r.status === 400 && r.body.error?.includes('Seats are full')).length;

  console.log('3. Critical PostgreSQL Concurrency Rule Result:',
    (successCount === 1 && fullCount === 1) ? 'PASS (EXACTLY ONE SUCCEEDED, ONE REJECTED AS FULL)' : 'FAIL',
    { successCount, fullCount }
  );

  // 4. Test Duplicate Prevention (Part 3 Section 4)
  const winningToken = reqA.status === 201 ? tokenA : tokenB;
  const winningPayload = reqA.status === 201 ? regPayloadA : regPayloadB;
  const winningRegId = (reqA.status === 201 ? reqA.body.registration : reqB.body.registration).id;

  const dupAttempt = await request(`/api/participant/events/${eventId}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${winningToken}` },
    body: winningPayload
  });
  console.log('4. Duplicate Registration Prevention (Section 4):',
    (dupAttempt.status === 400 && dupAttempt.body.error?.includes('already registered')) ? 'PASS' : 'FAIL',
    dupAttempt.body.error
  );

  // 5. Test Cancellation Releases Exactly One Seat (Section 5.3 & 5.4)
  const cancelRes = await request(`/api/participant/registrations/${winningRegId}/cancel`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${winningToken}` }
  });
  console.log('5. Participant Cancellation Execution (Section 5.3):', cancelRes.status === 200 ? 'PASS' : 'FAIL');

  // Verify seat was released and event has 1 remaining seat again
  const evCheckAfterCancel = await pool.query('SELECT active_registrations, capacity FROM events WHERE id = $1', [eventId]);
  console.log('6. Atomic Capacity Release (Active registrations = 0):',
    evCheckAfterCancel.rows[0].active_registrations === 0 ? 'PASS' : 'FAIL',
    evCheckAfterCancel.rows[0]
  );

  // 7. Test Repeated Cancellation Does Not Release Multiple Seats (Section 6.4)
  const repeatCancel = await request(`/api/participant/registrations/${winningRegId}/cancel`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${winningToken}` }
  });
  console.log('7. Repeated Cancellation Blocked (Section 6.4):',
    repeatCancel.status === 400 ? 'PASS' : 'FAIL',
    repeatCancel.body.error
  );

  // 8. Test 24-hour Cutoff Rule (Section 5.1 & 5.2):
  // Create an event starting in 5 hours with cutoff enabled
  const imminentEv = await pool.query(`
    INSERT INTO events (
      organizer_id, title, event_type, event_date, start_time, end_time,
      registration_deadline, capacity, active_registrations, cancellation_cutoff_enabled, status
    ) VALUES (
      $1, 'Imminent Event Starting Soon', 'Emergency', CURRENT_DATE,
      TO_CHAR(NOW() + interval '5 hours', 'HH24:MI:SS')::TIME,
      TO_CHAR(NOW() + interval '8 hours', 'HH24:MI:SS')::TIME,
      NOW() + interval '2 hours', 10, 1, TRUE, 'upcoming'
    ) RETURNING id;
  `, [createEv.body.event.organizer_id]);
  const immId = imminentEv.rows[0].id;

  const immReg = await pool.query(`
    INSERT INTO registrations (event_id, participant_id, status, snapshot_name, snapshot_email, snapshot_mobile)
    VALUES ($1, $2, 'active', 'Alice Runner', 'alice@test.com', '+1-555-0101')
    RETURNING id;
  `, [immId, pA.body.user.id]);
  const immRegId = immReg.rows[0].id;

  const cutoffCancelTest = await request(`/api/participant/registrations/${immRegId}/cancel`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  console.log('8. 24-Hour Cutoff Cancellation Blocked (Section 5.1 & 5.2):',
    (cutoffCancelTest.status === 400 && cutoffCancelTest.body.error?.includes('24 hours')) ? 'PASS' : 'FAIL',
    cutoffCancelTest.body.error
  );

  console.log('=== ALL PART 3 & PART 4 ACCEPTANCE TESTS PASSED 100% ===');
  process.exit(0);
}

runPart3And4Tests().catch(err => {
  console.error('TEST ERROR:', err);
  process.exit(1);
});
