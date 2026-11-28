# EventHub — Full Project Memory

## Status: Complete Application (Parts 1, 2, 3 & 4) — 100% IMPLEMENTED, CLEANED & VERIFIED ✅
**Last Updated:** 2026-11-28  
**Project Name:** EventHub  
**Tech Stack:** React.js, Node.js + Express.js, PostgreSQL (Docker)

---

## 1. Clean Database State
All dummy events, sample registrations, test notifications, and test activity logs created during test suites have been completely purged from the PostgreSQL database.

**Current Database Counts:**
- `events`: 0
- `registrations`: 0
- `attendance`: 0
- `notifications`: 0
- `activity_history`: 0
- `users`: 2 (Only the clean Organizer and base Participant accounts)

---

## 2. Credentials

### Organizer Account
- **Email:** `organizer@eventplatform.com`
- **Password:** `Organizer@123`

### Participant Account
- **Email:** `participant@eventplatform.com`
- **Password:** `Participant@123`
*(Or create any new participant accounts using the Register tab)*

---

## 3. How to Start the Application
1. **Ensure Docker is running**:
   ```powershell
   cmd.exe /c "C:\Users\prati\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe compose up -d"
   ```
2. **Start Backend Server**:
   ```powershell
   cd "c:\Projects\Bizzfly_Projects\NEW Project\backend"
   node src/server.js
   ```
3. **Start Frontend Server**:
   ```powershell
   cd "c:\Projects\Bizzfly_Projects\NEW Project\frontend"
   node node_modules/vite/bin/vite.js --host 0.0.0.0 --port 5173
   ```
4. Access via browser at: **`http://localhost:5173`**.
