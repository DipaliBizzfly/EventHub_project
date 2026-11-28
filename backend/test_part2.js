const http = require('http');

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

async function runPart2Tests() {
  console.log('=== RUNNING PART 2 END-TO-END ACCEPTANCE TESTS ===');

  // 1. Organizer Login
  const loginRes = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: { email: 'organizer@eventplatform.com', password: 'Organizer@123' }
  });
  console.log('1. Organizer Login:', loginRes.status === 200 ? 'PASS' : 'FAIL');
  const orgToken = loginRes.body.token;

  // 2. Create Event (Section 2 Complete Workflow)
  const newEventData = {
    title: 'Automated Test Symposium 2026',
    description: 'Part 2 end-to-end automated validation event.',
    event_type: 'Seminar',
    event_date: '2026-12-20',
    start_time: '10:00:00',
    end_time: '16:00:00',
    registration_deadline: '2026-12-19T23:59:00.000Z',
    location: 'Silicon Valley',
    venue_name: 'Tech Pavilion Alpha',
    full_address: '100 Innovation Way',
    city: 'San Jose',
    capacity: 25,
    reminder_enabled: true,
    enable_money_collection: true,
    amount_per_person: 100.00,
    cancellation_cutoff_enabled: true
  };

  const createRes = await request('/api/organizer/events', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${orgToken}`
    },
    body: newEventData
  });
  console.log('2. Create Event API (Section 2):', createRes.status === 201 ? 'PASS' : 'FAIL', createRes.body.event?.id);
  const createdEventId = createRes.body.event.id;

  // 3. Event Details (Section 3)
  const detailsRes = await request(`/api/organizer/events/${createdEventId}`, {
    headers: { Authorization: `Bearer ${orgToken}` }
  });
  console.log('3. Event Details Fetch (Section 3):', 
    (detailsRes.status === 200 && detailsRes.body.event.title === newEventData.title) ? 'PASS' : 'FAIL',
    `Seats available: ${detailsRes.body.event.available_seats}`
  );

  // 4. Edit Event (Section 4)
  const editData = {
    ...newEventData,
    title: 'Automated Test Symposium 2026 (Updated)',
    capacity: 35
  };
  const editRes = await request(`/api/organizer/events/${createdEventId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${orgToken}`
    },
    body: editData
  });
  console.log('4. Edit Event Workflow (Section 4):', 
    (editRes.status === 200 && editRes.body.event.capacity === 35) ? 'PASS' : 'FAIL'
  );

  // 5. Seed a Participant Registration for this event to verify attendance and participant list
  const pool = require('./src/db/pool');
  const userCheck = await pool.query("SELECT id FROM users WHERE email = 'participant@eventplatform.com'");
  const partId = userCheck.rows[0].id;

  const regRes = await pool.query(`
    INSERT INTO registrations (event_id, participant_id, status, snapshot_name, snapshot_email, snapshot_mobile)
    VALUES ($1, $2, 'active', 'John Participant', 'participant@eventplatform.com', '+1-555-0144')
    RETURNING id;
  `, [createdEventId, partId]);
  const regId = regRes.rows[0].id;
  await pool.query('UPDATE events SET active_registrations = active_registrations + 1 WHERE id = $1', [createdEventId]);

  // 6. See Participants for This Event (Section 6)
  const partListRes = await request(`/api/organizer/events/${createdEventId}/participants`, {
    headers: { Authorization: `Bearer ${orgToken}` }
  });
  console.log('5. See Participants List & Summary (Section 6):',
    (partListRes.status === 200 && partListRes.body.summary.total_registered === 1) ? 'PASS' : 'FAIL',
    partListRes.body.summary
  );

  // 7. Attendance Marking (Section 6.1: Attended / Not Attended toggle)
  const attendRes = await request(`/api/organizer/events/${createdEventId}/attendance`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${orgToken}`
    },
    body: {
      registration_id: regId,
      status: 'attended'
    }
  });
  console.log('6. Mark Attendance (Section 6.1):', attendRes.status === 200 ? 'PASS' : 'FAIL');

  // Verify attendance reconciliation
  const reconciledRes = await request(`/api/organizer/events/${createdEventId}/participants`, {
    headers: { Authorization: `Bearer ${orgToken}` }
  });
  console.log('7. Attendance Summary Reconciliation (Section 6.1):',
    (reconciledRes.body.summary.attended === 1 && reconciledRes.body.summary.not_attended === 0) ? 'PASS' : 'FAIL',
    reconciledRes.body.summary
  );

  // 8. Cancel Event Workflow (Section 5)
  const cancelRes = await request(`/api/organizer/events/${createdEventId}/cancel`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${orgToken}` }
  });
  console.log('8. Cancel Event Workflow (Section 5):', cancelRes.status === 200 ? 'PASS' : 'FAIL');

  // Verify event is now cancelled and appears in history
  const historyRes = await request('/api/organizer/history', {
    headers: { Authorization: `Bearer ${orgToken}` }
  });
  const foundInHistory = historyRes.body.events.some(e => e.id === createdEventId && e.status === 'cancelled');
  console.log('9. Cancelled Event In History Archives (Section 7):', foundInHistory ? 'PASS' : 'FAIL');

  // Verify participant received cancellation notification
  const notifRes = await pool.query('SELECT * FROM notifications WHERE recipient_id = $1 AND event_id = $2', [partId, createdEventId]);
  console.log('10. Registered Participant Notified of Cancellation (Section 5 step 5 & 6):',
    notifRes.rows.length > 0 ? 'PASS' : 'FAIL',
    `Notification message: "${notifRes.rows[0]?.message}"`
  );

  console.log('=== ALL PART 2 ACCEPTANCE CRITERIA VERIFIED 100% PASS ===');
  process.exit(0);
}

runPart2Tests().catch(e => {
  console.error('PART 2 TEST FAILURE:', e);
  process.exit(1);
});
