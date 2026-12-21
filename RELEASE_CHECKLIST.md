# School ERP (Nepal) — Production Release Checklist

Complete every item below **before onboarding any real school with live student and fee data**.

---

## 1. Secrets & Environment Variables

- [ ] **Rotate credentials** previously committed to Git (`Backend/.env` history):
  - Change MongoDB Atlas DB user password and update `MONGO_URI`.
  - Generate a new `JWT_SECRET` (at least 32 random bytes, e.g. `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`).
  - Verify `Backend/.env` is **never** committed again (already ignored in `.gitignore`).
- [ ] **Backend production env** (see `Backend/.env.example`):
  - `NODE_ENV=production`
  - `TZ=Asia/Kathmandu`
  - `CORS_ORIGINS=https://your-school-erp-domain.com` (exact frontend origin, no wildcard)
  - `MONGO_URI` pointing to a **MongoDB Atlas replica set** (required for multi-document transactions on payments, receipt numbers, and promotions)
- [ ] **Frontend production env** (see `Frontend/.env.example`):
  - `VITE_API_BASE_URL=https://your-api-domain.com`
  - `VITE_SENTRY_DSN=...` (optional; `sendDefaultPii` is set to `false`)
- [ ] Use **separate** databases for staging/testing and production.
- [ ] Install frontend packages with `npm ci --legacy-peer-deps` (until `nepali-datepicker-reactjs` supports React 19 peer deps).

---

## 2. Database Pre-Launch Checks & Indexes

Run these checks in MongoDB Atlas / `mongosh` **before** enabling unique indexes on existing data:

```js
// 1. Check duplicate user emails (must return [])
db.users.aggregate([
  { $group: { _id: { $toLower: "$email" }, count: { $sum: 1 } } },
  { $match: { count: { $gt: 1 } } }
])

// 2. Check duplicate EMIS IDs within the same school (must return [])
db.students.aggregate([
  { $group: { _id: { accountId: "$accountId", emisId: "$emisId" }, count: { $sum: 1 } } },
  { $match: { count: { $gt: 1 } } }
])

// 3. Check students with >1 active enrollment in the same academic year (must return [])
db.studentenrollments.aggregate([
  { $match: { isActive: true } },
  { $group: { _id: { studentId: "$studentId", academicYear: "$academicYear", accountId: "$accountId" }, count: { $sum: 1 } } },
  { $match: { count: { $gt: 1 } } }
])
```

- [ ] Bootstrap the first SuperAdmin using:
  ```bash
  cd Backend
  SUPERADMIN_NAME="Platform Admin" \
  SUPERADMIN_EMAIL="admin@yourdomain.com" \
  SUPERADMIN_PASSWORD="<strong-password>" \
  npm run seed:superadmin
  ```
- [ ] Verify `/health` returns `{ "status": "OK", "timezone": "Asia/Kathmandu" }`.

---

## 3. Backups & Disaster Recovery (Mandatory Before Real Data)

- [ ] Enable **daily automated snapshots** on MongoDB Atlas (minimum 7–30 day retention; continuous backup recommended for fee ledgers).
- [ ] Perform **one tested restore drill** into a temporary database before launch and verify:
  - Student count matches
  - Latest `Receipt.receiptNo` matches
  - Sum of active `Receipt.totalAmount` matches
- [ ] Store backup/recovery credentials in a secure password manager (not in the repo or chat).

---

## 4. Security & Dependency Notes

- [ ] `xlsx@0.18.5` has been replaced with `exceljs` in `Frontend/src/utils/exportUtils.js` (with CSV/Excel formula-injection neutralization).
- [ ] Run `npm audit --omit=dev` periodically on both `Backend` and `Frontend`.
  - **Known deferred upgrade**: `Backend` `npm audit` reports 2 critical advisories in the `mongodb` driver bundled inside `mongoose@8.x` (fix requires breaking upgrade to `mongoose@9.x`). Plan a dedicated staging-tested upgrade window before scaling to many schools.
- [ ] Create dedicated user accounts per staff member with **minimum required permissions** (never share one Admin login across accountant/teachers):
  - **Accountant**: `STUDENT_VIEW`, `CLASS_VIEW`, `SECTION_VIEW`, `FEE_VIEW`, `FEE_PAY`, `FEE_STRUCTURE_VIEW`, `FEE_DEFAULTER_VIEW`, `FEE_ASSIGN` (grant `FEE_RECEIPT_CANCEL` only to Head Accountant / Principal).
  - **Class Teacher**: `STUDENT_VIEW`, `CLASS_VIEW`, `SECTION_VIEW`, `ATTENDANCE_VIEW`, `ATTENDANCE_MARK`, `TEACHER_VIEW`.
  - **School Admin / Principal**: Full school permissions + `ACADEMIC_YEAR_*`, `USER_VIEW`, `USER_UPDATE`.

---

## 5. School Onboarding Checklist (First Day)

1. Log in as **SuperAdmin** -> create the school account (`Users > Accounts > Create Account`) with its Admin user.
2. Log in as **School Admin**:
   - **Settings > School Profile**: fill official school name, address, phone, PAN/Reg No., Board (`NEB` / etc.), logo URL (these print on every receipt & statement).
   - **Settings > Academic Years**: create the current Nepali session (e.g. `2082-83`) with exact AD start/end dates and mark **Set as current**.
   - Create **Classes** and **Sections** -> **Subjects** & **Class Subjects**.
   - Create **Fee Structures** (mark mandatory vs optional, frequency `Monthly`/`One-time`/`Annually`).
   - Add **Teachers** and **Students**, enroll students, and verify generated fee dues match the school's fee card.
   - Change default passwords via **Settings > Change Password**.

---

## 6. 2–4 Week Parallel Pilot Plan (Zero-Risk Rollout)

- [ ] **Week 1–2**: Run the ERP **in parallel** with the school's existing paper/Excel register. Do NOT discard paper receipts yet.
- [ ] **Every evening (Day Closing)**:
  - Accountant runs **Fees > Day Closing** for today's date (Nepal Time) and counts physical cash against **System Expected Cash**.
  - Investigate **any** shortage/excess or `"Changed after close"` badge immediately.
- [ ] **Weekly reconciliation**:
  - Compare **Fees > Collection Report** (Cash, eSewa, Khalti, ConnectIPS, Bank, Cheque) against bank/wallet statements and paper register.
  - Spot-check 5 random **Receipts** and **Student Statements** with parents/principal.
- [ ] **Cutover criteria**: After 1 full month with **zero unexplained cash/receipt discrepancies** and staff comfortable with daily attendance, fee collection, receipt cancellation, and defaulters reporting, transition fully off Excel/paper.

---

## 7. Known Post-Launch Roadmap (Phase 5+)

Not yet implemented in the current release — communicate clearly to schools during pilot:
- Exams, marks entry, grading & report cards
- Timetable, school holiday calendar & teacher/staff attendance/payroll
- Forgot/reset password by email/SMS (currently handled by School Admin)
- Bulk CSV/Excel student & opening-balance import
- SMS / WhatsApp / Email fee reminders and absentee alerts
- Parent & student login portals
- Live payment gateway webhooks (eSewa / Khalti / ConnectIPS currently recorded manually with Transaction ID)
- Immutable audit log viewer for all admin actions

