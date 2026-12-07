# GizeX — Workforce & Shift Intelligence

GizeX is a full-stack Employee Attendance, Leave & Workforce Management System built with **React (Vite + Tailwind CSS)**, **Node.js (Express)**, and **MySQL 8+** (with automatic local SQLite fallback for instant zero-config previews).

It eliminates proxy check-ins, manual overtime math, and fragmented leave spreadsheets through shift-aware clock-ins, automated 1.5x overtime calculations, multi-file medical leave approvals, and payroll-ready CSV/PDF reporting.

## Key Features

### Landing & Interactive Showcase

- Centered focal hero layered over real-world workplace photography with direct Employee Portal and Employer Command Center access.
- Responsive Bento Grid showcasing live shift terminal previews, automated late/overtime math, medical document vaulting, workforce radar, payroll rollups, and atomic leave-balance sync.

### Employee Portal (`/employee/*`)

- **Employee Dashboard**: Live digital clock, one-click Clock-In / Clock-Out, active shift timer, monthly punctuality ring, paid leave balance, and company announcements.
- **Leave & Absence Request**: Submit Sick Leave, Annual Leave, or Emergency Absence requests with date ranges and multi-file attachments (PDF, JPG, PNG up to 5 files via Multer).
- **My Attendance & Leave History**: Responsive table and interactive monthly calendar view showing daily check-in/out times, late minutes, overtime hours, and HR review comments.
- **Profile & Payslip Estimator**: Monthly earnings breakdown calculating regular hours, paid leave hours, 1.5x overtime pay, punctuality bonus, and late arrival adjustments.

### Employer / HR Command Center (`/admin/*`)

- **Executive Analytics Dashboard**: Live "Who Is In Today" roster, daily absenteeism/attendance trend charts (Recharts), department punctuality metrics, pending leave alerts, and company announcement publishing.
- **Attendance Management (CRUD)**: Add, edit, filter, and delete employee attendance entries with automatic shift-based late and overtime recalculation.
- **Leave Approval Center**: Preview/download uploaded supporting documents and approve or reject requests inside a database transaction that marks attendance `On Leave` and deducts the leave quota automatically.
- **Employee Directory & Shift Management**: Add, edit, deactivate, or delete employees, assign departments/shifts/hourly rates, and set or reset employee login passwords.
- **Workforce Reports**: Weekly, monthly, and yearly department and employee rollups with UTF-8 CSV export and print-ready PDF stylesheets.

---

## Project Structure

```text
.
├── backend/
│   ├── database/
│   │   ├── schema.sql          # MySQL 8.0+ relational schema
│   │   └── seed.sql            # Initial HR Admin & workforce seed data
│   ├── middleware/
│   │   ├── auth.ts             # JWT verification & role guards
│   │   └── upload.ts           # Multer multi-file upload handler (PDF/JPG/PNG)
│   ├── routes/
│   │   ├── admin.ts            # HR dashboard, CRUD, leave review, reports
│   │   ├── auth.ts             # Sign-in, employee self-registration, profile
│   │   ├── employee.ts         # Clock-in/out, history, leave submit, payslip
│   │   └── files.ts            # Role-checked attachment streaming
│   ├── uploads/                # Uploaded leave documents (git-ignored)
│   ├── utils/
│   │   └── shiftMath.ts        # Late minutes, night-shift wrap, & overtime math
│   └── db.ts                   # Dual MySQL / SQLite database adapter & seeding
├── frontend/
│   └── src/
│       ├── components/         # Layout, ProtectedRoute, AttachmentModal, StatusBadge
│       ├── context/            # AuthContext (in-memory JWT session state)
│       ├── lib/                # Axios API client & blob file fetcher
│       ├── pages/              # Landing, Login/Sign-Up, Employee & Admin portals
│       ├── types/              # Shared TypeScript interfaces
│       ├── App.tsx             # Role-protected React Router configuration
│       ├── index.css           # Tailwind CSS v4 theme & print rules
│       └── main.tsx            # Application mount
├── index.html                  # Vite HTML entry point
├── package.json                # Unified dependencies & scripts
├── server.ts                   # Express + Vite middleware server (port 3000)
├── tsconfig.json               # TypeScript configuration
├── vite.config.ts              # Vite build configuration
└── .env.example                # Environment variable template
```

---

## Prerequisites

- **Node.js** `v20+` (Node `v22+` recommended for built-in `node:sqlite` fallback support)
- **npm** `v10+`
- **MySQL 8.0+** (optional for local preview; required when running against an external MySQL database)

---

## Installation & Setup

1. **Clone the repository and install dependencies:**

   ```bash
   git clone <your-repo-url>
   cd gizex-workforce
   npm install
   ```

2. **Create your environment file:**

   ```bash
   cp .env.example .env
   ```

   Open `.env` and fill in your configuration. Never commit `.env` to version control.

3. **Configure MySQL (Production / External Database):**
   Create the database and apply the schema & seed scripts using the MySQL CLI:

   ```bash
   mysql -u root -p < backend/database/schema.sql
   mysql -u root -p < backend/database/seed.sql
   ```

   Then set your MySQL connection variables inside `.env`:

   ```env
   MYSQL_HOST=127.0.0.1
   MYSQL_PORT=3306
   MYSQL_USER=your_mysql_user
   MYSQL_PASSWORD=your_mysql_password
   MYSQL_DATABASE=gizex_db
   JWT_SECRET=replace-with-a-strong-random-secret
   ```

   > **Note:** If `MYSQL_HOST` and `MYSQL_DATABASE` are left blank in `.env`, the backend automatically initializes a local SQLite database at `data/workforce.sqlite` and runs migrations and seeding on startup.

4. **Default HR Admin & Employee Accounts:**
   - You can customize the seeded HR Admin credentials via `DEFAULT_ADMIN_EMAIL` and `DEFAULT_ADMIN_PASSWORD` in `.env`, or use the seeded HR Admin account created on startup.
   - New employees can self-register directly from the **Create Employee Account** tab on `/login` with their name, email, department, and assigned shift, or be added by HR in the Employee Directory.

---

## Running Locally & Building for Production

### Development Mode (Express API + Vite HMR Middleware on Port 3000)

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Type Check & Production Build

```bash
npm run lint
npm run build
```

### Start Production Server

```bash
NODE_ENV=production npm start
```
