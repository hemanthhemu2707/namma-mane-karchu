# Functional Requirements Document (FRD)
# ನಮ್ಮ ಮನೆ ಖರ್ಚು (Namma Mane Karchu) — Family Expense Tracker & Settlement Suite

---

## 1. Document Control & Metadata
- **Project Name**: ನಮ್ಮ ಮನೆ ಖರ್ಚು (Namma Mane Karchu) — Family Expense Tracker
- **System Classification**: Collaborative Household Expense Management, Splitwise-Style Split Engine & Debt Settlement Suite
- **Architecture**: Monorepo (`shared`, `server`, `client`, `mobile`)
- **Technology Stack**: React 18 Mobile-First Fintech SPA (Vite), React Native (Expo), Node.js / Express Serverless, PostgreSQL 18.7 (Alpine on Zoophost), Vercel Edge Infrastructure
- **Dedicated Database**: `family_expense` on PostgreSQL 18.7 (`5.231.2.131:10241` / Internal `diouheruohjrwtu8quagqcdk:5432`)
- **Document Version**: 1.0.0 (Master Development Reference)
- **Status**: Approved Specification Baseline

---

## 2. System Overview & Core Objectives

**ನಮ್ಮ ಮನೆ ಖರ್ಚು (Namma Mane Karchu)** is a pure mobile-first, high-performance collaborative fintech application designed for families, roommates, and flatmates sharing household living costs. 

### Key Business Problems Solved:
1. **Automated Split Tracking**: Eliminates manual spreadsheets and dispute-prone math when one member pays for groceries, rent, water, or utilities.
2. **Exact Penny Equal & Custom Splits**: Disburses bill amounts among participating members with zero rounding error or IEEE 754 precision drift.
3. **Optimal Pairwise Debt Minimization**: Collapses complex inter-member balances into the absolute minimum number of direct payments.
4. **Settlement Verification & Receipt Upload**: Full accountability with UPI UTR tracking, screenshot upload, and receiver acknowledgment.
5. **Household Intelligence & Vault**: Centralized storage for electricity meter accounts, rental lease contracts, water tanker records, and appliance warranty cards.

---

## 3. User Roles & Permission Matrix

| Capability / Feature | Household Member | Household Admin |
| :--- | :---: | :---: |
| View Personal & Family Spending Dashboard | ✅ | ✅ |
| Add / Edit / Delete Expenses (Own bills) | ✅ | ✅ |
| View Expense Ledger with Slice-and-Dice Filters | ✅ | ✅ |
| Generate & Export PDF / Excel Ledger Reports | ✅ | ✅ |
| Settle Up via UPI QR & Upload Payment Screenshot | ✅ | ✅ |
| Acknowledge / Confirm Received Payment Receipts | ✅ | ✅ |
| Share Infographic Receipt Cards on WhatsApp | ✅ | ✅ |
| Send Direct WhatsApp Debt Reminders | ✅ | ✅ |
| Access Home Vault & Upload Appliance Warranties | ✅ | ✅ |
| Update Personal Profile, Phone & Receiving UPI ID | ✅ | ✅ |
| **Switch to Dedicated Admin Console** | ❌ | ✅ |
| **Edit Household Particulars (Door, Floor, Landlord, Map)** | ❌ | ✅ |
| **Configure Billing Cycle (10th-9th vs 1st-31st)** | ❌ | ✅ |
| **Approve / Reject New Member Join Requests** | ❌ | ✅ |
| **Activate / Deactivate / Suspend Member Accounts** | ❌ | ✅ |
| **Regenerate Household 5-Character Access Key (`fam_ref_key`)** | ❌ | ✅ |
| **Manage Master Categories (Add/Edit/Delete 10 Categories)** | ❌ | ✅ |
| **Configure SMTP Server & Automated Email Digest Rules** | ❌ | ✅ |

---

## 4. Module-by-Module Functional Requirements

### 4.1 Module 1: Authentication & Household Onboarding (`AUTH`)

#### FR-AUTH-001: User Registration
- The system shall allow users to register with **Full Name**, **Email Address**, **Phone Number**, and **Password**.
- Registration supports two distinct onboarding paths:
  1. **New Household Admin**: User creates a new household group (e.g. `ಶ್ರೀ ರಾಮ್ ನಿಲಯ`), becoming the Admin and receiving an auto-generated 5-character referral key.
  2. **Roommate Join Request**: User enters the 5-character **Access Key** (`fam_ref_key`, e.g., `CV0GE`).
     - If the Admin configured auto-approval: The user is immediately activated and assigned to the household (`us_approve_status = 1`, `us_isactive = 1`).
     - If approval is required: The request routes to the Admin's **Approval Inbox** (`us_approve_status = 0`).

#### FR-AUTH-002: Login & Role Detection
- Authenticate via **Username OR Email Address** + Password.
- Support password verification with backward compatibility for legacy accounts and salted bcrypt/argon2 hashing for updated credentials.
- Inactive or suspended members (`us_isactive = 0`) shall be blocked with an informative native message: *"Your account is currently inactive. Please contact your Family Admin."*
- If the logged-in user has `us_is_admin = 1`, display the **`🛡️ Admin`** mode switcher pill in the top header.

#### FR-AUTH-003: Password Reset & 6-Digit Email OTP
- Allow users to request a password reset by providing their registered email address.
- Dispatch a 6-digit verification code via SMTP (`tbl_email_otp`).
- Verify code within 15 minutes validity window and allow setting a new password.

#### FR-AUTH-004: Profile, UPI ID & WhatsApp Configuration
- Every member shall be able to configure:
  1. **Receiving UPI ID** (e.g., `7618725751@ybl`, `hemanth@oksbi`) used to generate dynamic settlement QR codes.
  2. **Mobile & WhatsApp Number** used for one-click reminder redirects.
  3. **Display Name** and profile avatar initials.

---

### 4.2 Module 2: Household & Family Profile Management (`FAMILY`)

#### FR-FAM-001: Residence Particulars
- The system shall store and display comprehensive household attributes:
  - `fam_name`: Home name in Kannada & English (e.g., `ಶ್ರೀ ರಾಮ್ ನಿಲಯ (Sri Raam Nilaya)`).
  - `fam_door_no`: Flat / door number (e.g., `Door #204`).
  - `fam_floor_no`: Floor level (e.g., `2nd Floor`).
  - `fam_electric_bill_number`: BESCOM / Utility Consumer Account ID (e.g., `#696897`).
  - `fam_home_owner_name`: Landlord / owner name (e.g., `Jayalaxmi`).
  - `fam_home_owner_mobile`: Landlord phone number.
  - `fam_location_map`: Google Maps URL (e.g., `https://maps.app.goo.gl/C9awjagKytZQxiRc6`).
  - `fam_description`: Notes regarding trash collection, tanker timings, building rules.

#### FR-FAM-002: 5-Character Family Access Key Engine
- The system shall maintain a unique, shareable 5-character uppercase alphanumeric code (`fam_ref_key`, e.g., `CV0GE`, `K905Y`).
- Provide a one-click **"Copy Key"** button and direct **"Share on WhatsApp"** invite generator.
- The Admin shall have the ability to **Regenerate Access Key** at any time to invalidate old links.

#### FR-FAM-003: Member Roster & Account State Control
- The Admin can view all household members with contact numbers and roles.
- The Admin can toggle any member between `ACTIVE ✓` and `INACTIVE ✕`. Inactive members are excluded from future split selections.

#### FR-FAM-004: Member Approval Inbox
- The Admin Console shall display a dedicated **Approval Inbox** badge with pending counts.
- For each applicant: display Name, Phone, Email, Requested Key, and Submission Timestamp.
- The Admin can **Approve (✓)** (links member to household) or **Reject (✕)**.

---

### 4.3 Module 3: Expense Ledger & Advanced Split Engine (`EXPENSE`)

#### FR-EXP-001: Expense Ingestion (Elevated '+' FAB)
- Recording an expense requires:
  - `amount`: Monetary value in ₹ (`NUMERIC(10, 2)`).
  - `name`: Title / short description (e.g., *"Dmart monthly supplies"*, *"Payed Rent"*, *"Water can"*).
  - `category_id`: Category selection (from 10 seed categories).
  - `e_date`: Date expense occurred.
  - `e_us_id`: Member who paid (defaults to current user, selectable by Admin).
  - Participating members checklist.

#### FR-EXP-002: Zero-Drift Equal Split Formula
- When splitting total amount $P$ among $N$ active participating members:
  $$\text{Base Share} = \left\lfloor \frac{P \times 100}{N} \right\rfloor \div 100$$
  $$\text{Remainder Cents} = \text{round}\left((P - \text{Base Share} \times N) \times 100\right)$$
- Allocate $\text{Base Share} + 0.01$ to the first $\text{Remainder Cents}$ members and $\text{Base Share}$ to the rest.
- Guarantees $\sum \text{Split}_i \equiv P$ exact to the penny. Zero precision loss.

#### FR-EXP-003: Custom Amount Split Mode
- When custom mode is toggled, users can enter exact custom shares for each member.
- The system validates that $\sum \text{Custom Shares} = \text{Total Amount} \pm 0.05$. If unbalanced, display a clear indicator pill: `Total: ₹3,100 / ₹3,000 (Mismatch ⚠️)` and disable submission.

#### FR-EXP-004: Selective Opt-Out / Zero Splits
- Members who did not participate in a specific expense can be unchecked.
- The system stores their split record with `expd_exp_price = 0.00`, preserving historical participation audit without charging the user (e.g. historical Expense #1123 where Sandeepa owed ₹0.00).

#### FR-EXP-005: Expense Editing & Cascading Deletion
- Editing an expense atomically updates `tblexpencemaster` and replaces line-items in `tblexpence_details`.
- Deleting an expense triggers a mobile-first confirmation bottom sheet and cascades deletion to all split detail rows (`ON DELETE CASCADE`).

---

### 4.4 Module 4: Settlements, Debt Radar & Payment Verification (`SETTLEMENT`)

#### FR-SET-001: Pairwise Debt Calculation
- For any financial cycle, the system calculates each member's net position:
  $$\text{Net Balance}_u = \sum \text{Amount Paid By } u - \sum \text{Split Shares Owed By } u$$
- Positive Net Balance: User is a **Net Creditor** (money to receive).
- Negative Net Balance: User is a **Net Debtor** (money to pay).

#### FR-SET-002: Greedy Debt Minimization Algorithm
- The system shall eliminate circular debts and collapse payments into minimal direct transactions ($N - 1$ maximum):
  1. Sort Creditors descending by amount.
  2. Sort Debtors descending by magnitude.
  3. Greedily match maximum debtor with maximum creditor for $\min(|\text{Debt}|, \text{Credit})$.
- Generates clear, human-readable instructions: e.g., *"Siddu needs to pay ₹5,625.00 to Hemanth"*.

#### FR-SET-003: Dynamic UPI QR Code Generation
- Clicking **"Settle UPI"** on any debt card launches the payment modal.
- Generates a real UPI payment link & QR code:
  $$\texttt{upi://pay?pa=RECEIVER\_UPI\&pn=RECEIVER\_NAME\&am=AMOUNT\&cu=INR\&tn=NammaManeKarchu\_Settlement}$$
- Displays receiver's registered UPI ID (e.g. `7618725751@ybl`).

#### FR-SET-004: Payment Screenshot & UTR Submission
- The paying member enters the **UPI Transaction Reference (UTR)** (e.g., `432578901234`).
- The paying member uploads a **Payment Screenshot / Receipt Slip** (PNG, JPG, or PDF up to 5 MB).
- The payment submission status becomes `PENDING_CONFIRMATION`.

#### FR-SET-005: Receiver Acknowledgment & Balance Clearance
- The receiving member's dashboard displays a pending receipt alert: *"Sandeepa submitted payment of ₹2,525.00 via PhonePe UPI"*.
- The receiver can click **`👁️ View Slip`** to inspect the rendered receipt with UTR and timestamp.
- Clicking **`✓ Confirm & Clear Balance`** officially marks the debt as cleared and logs a permanent record in `tbl_settlement_history`.
- Clicking **`✕ Reject`** notifies the sender to re-verify the payment.

---

### 4.5 Module 5: Analytics, Trends & Slicing/Dicing (`ANALYTICS`)

#### FR-ANA-001: Dual Timeframe Velocity Trends
- **Monthly Trend**: Bar graph comparing **Family Total Spending** vs. **Personal Share** across the last 6 months.
- **Weekly Trend**: Weekly spending velocity bars across the current month (W1, W2, W3, W4).

#### FR-ANA-002: Category-Wise Usage Analytics
- Visual category progress bars with monetary amount and percentage of total budget:
  - 🏠 Rent (`₹24,800.00` — 58%)
  - 🛒 Dmart (`₹8,450.00` — 20%)
  - 🥦 Vegetables (`₹3,290.00` — 8%)
  - ⚡ Electricity (`₹2,120.00` — 5%)
  - 💧 Water (`₹1,840.00` — 4%)
  - 📦 Other (`₹1,900.00` — 5%)

#### FR-ANA-003: Member Contribution Distribution
- Pie / bar distribution of total funds paid by each roommate (e.g., Hemanth 53%, Sandeepa 19%, Manohara 16%, Siddu 12%).

#### FR-ANA-004: Slice-and-Dice Ledger Filtering
- Users can filter transactions using multiple simultaneous dimensions:
  1. **Custom Date Range**: `From Date` to `To Date`.
  2. **Roommate / Member Filter**: Only transactions paid by or split with a specific member.
  3. **Category Filter**: Single or multi-category selection.
  4. **Keyword Search**: Real-time filtering across expense titles and notes.
- Each transaction card displays category icon, date, paid-by member, total amount, and member abbreviations.
- Tapping any card opens the **Detailed Transaction Inspector Modal** showing full line-item splits.

---

### 4.6 Module 6: Home Vault & Useful Documents Repository (`VAULT`)

#### FR-VAU-001: Centralized Household Documents Storage
- The system provides a digital repository categorized into 4 essential home categories:
  1. ⚡ **Electricity Bill (Current Bill)**: Consumer meter account `#696897`, tariff LT-2a, sub-division S4, due date reminder, and bill PDF attachments.
  2. 📜 **Rental Agreement**: Deposit amount (₹1,50,000), monthly rent (₹24,800), lease duration (11 months), landlord Jayalaxmi terms, signed agreement PDF.
  3. 💧 **Water Bills & Supply**: Tanker vendor contacts, schedule, water can delivery costs.
  4. 🛡️ **Appliance Warranty Cards & Invoices**: IFB washing machine, AO Smith geyser, refrigerator, WiFi router serial numbers, toll-free support lines, invoice slips.

#### FR-VAU-002: Document Ingestion & Attributes
- Adding a document supports:
  - Document Title & Category.
  - Text metadata (Account numbers, expiry dates, contact numbers).
  - File Attachment (PDF, PNG, JPG).
- Download / view attached files directly from the app.

---

### 4.7 Module 7: Reports, Reminders & Infographic Card Sharing (`REPORTS`)

#### FR-REP-001: PDF Monthly Statement Generation
- Generate structured monthly billing statements containing:
  - Household Header & Cycle Dates.
  - Total Family Spend & Category Breakdown.
  - Member Summaries (Paid vs Owed vs Net Balance).
  - Exact Pairwise Settlement Payment Instructions.

#### FR-REP-002: Excel (CSV / XLSX) Ledger Export
- One-click export of the currently filtered ledger into CSV / Excel format (`Expense ID, Date, Title, Category, Amount, Paid By, Split Details`).

#### FR-REP-003: PhonePe / Cred Style Infographic Share Card
- Tapping **"Share Card"** generates a styled, branded fintech receipt card:
  - Card Heading (Household Summary or Split Receipt).
  - High-contrast typography with currency value.
  - Member breakdown and verified seal (`Verified by Namma Mane Karchu #SriRaamNilaya`).
- One-click **"WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಿ"** action sends the receipt and UPI payment link directly to teammates.

#### FR-REP-004: Direct WhatsApp Roommate Reminders
- Tapping **"💬 Remind"** next to any debtor generates a pre-formatted polite WhatsApp message:
  *"Hi [Name], kindly settle your household expense balance of ₹[Amount] for Sri Raam Nilaya. UPI ID: [UPI_ID]. Thank you! 🙏"*

---

### 4.8 Module 8: Admin Console, Bill Cycle & SMTP Automation (`ADMIN`)

#### FR-ADM-001: Dedicated Admin Mode Switcher
- Admins can toggle between Member View and Admin Console via the header pill (`🛡️ Admin`).
- Admin Console presents a dedicated executive bento grid (Members count, Pending Approvals, 10 Categories).

#### FR-ADM-002: Bill Cycle Configuration Engine
- Admins can configure the household's billing schedule:
  - Mode 1: **Salary / Rent Cycle** (e.g. 10th of current month to 9th of next month).
  - Mode 2: **Calendar Month** (1st to 31st).
  - Mode 3: **Custom Start Day** (1 to 28).
- The entire dashboard, settlement radar, and PDF reports automatically re-align to the configured cycle dates.

#### FR-ADM-003: Expense Category Studio
- Admins can view all 10 seed categories, add new custom categories with icons, and edit or deactivate categories.

#### FR-ADM-004: SMTP Server Configuration
- The Admin Console allows configuring custom SMTP parameters:
  - `SMTP_HOST`: Hostname (e.g., `smtp.gmail.com`).
  - `SMTP_PORT`: Port (587 for TLS, 465 for SSL).
  - `SMTP_USER`: Sender email (e.g., `nammamanekarchu@gmail.com`).
  - `SMTP_PASS`: Application-specific password.
  - Security mode toggle (`STARTTLS` / `SSL`).

#### FR-ADM-005: Automated Digest & Reminder Schedule Rules
- Configurable background automation toggles:
  - Rule 1: Auto-send monthly bill PDF digest to all members on billing cycle date.
  - Rule 2: Auto-send reminder notification to members with unsettled balances 3 days before cycle end.

---

### 4.9 Module 9: Mobile-First UX, Haptics & Dialogs (`UX`)

#### FR-UX-001: PhonePe Fintech Visual System
- Palette: PhonePe deep purple canvas (`#0f0520`), layered card surfaces (`#1a0a33`, `#250f46`), neon purple FAB glow.
- Quick Actions Circle Grid: 48px circular gradient buttons with icons.
- Bilingual Typography: Standardized English (Inter) and Kannada (Noto Sans Kannada).

#### FR-UX-002: Native Bottom Sheets (Zero Alert / Zero Swal)
- Generic browser `alert()` and third-party alert popups are strictly prohibited.
- All confirmations (delete, reject, approve) shall use smooth, native slide-up bottom sheets (`sheet-enter`) with explicit Confirm and Cancel buttons.

#### FR-UX-003: Success Animations & Feedback
- Submitting an expense or confirming a settlement triggers:
  - An animated green checkmark pulse.
  - Confetti particle burst celebration.
  - Non-blocking bottom toast confirmation.

---

## 5. Target Database Schema (PostgreSQL 18.7)

```sql
CREATE SCHEMA IF NOT EXISTS expance;

-- 1. Household Group
CREATE TABLE expance.tblfamily (
    fam_id INT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    fam_name VARCHAR(100) NOT NULL,
    fam_description TEXT DEFAULT 'NA',
    fam_entry_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fam_home_name VARCHAR(100) DEFAULT 'NA',
    fam_home_location VARCHAR(255) DEFAULT 'NA',
    fam_home_photo TEXT DEFAULT 'NA',
    fam_electric_bill_number INT DEFAULT 0,
    fam_location_map TEXT DEFAULT 'NA',
    fam_home_owner_name VARCHAR(100) DEFAULT 'NA',
    fam_home_owner_mobile VARCHAR(15) DEFAULT 'NA',
    fam_door_no INT DEFAULT 0,
    fam_floor_no INT DEFAULT 0,
    fam_ref_key VARCHAR(50) DEFAULT 'NA' UNIQUE,
    bill_cycle_day INT DEFAULT 10
);

-- 2. Users & Authentication
CREATE TABLE expance.tbluser (
    us_id INT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    us_name VARCHAR(100) NOT NULL,
    us_pswd VARCHAR(255) NOT NULL DEFAULT 'NA',
    us_phone_number VARCHAR(15) NOT NULL,
    us_email_add VARCHAR(255) NOT NULL,
    us_is_admin INT NOT NULL DEFAULT 0,
    us_approve_status INT NOT NULL DEFAULT 0,
    us_family_id INT REFERENCES expance.tblfamily(fam_id) ON DELETE SET NULL,
    us_isactive INT DEFAULT 1,
    us_login_name VARCHAR(100),
    us_upi_id VARCHAR(100) DEFAULT '7618725751@ybl',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 3. Categories
CREATE TABLE expance.tblexpencecategory (
    exp_id INT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    exp_name VARCHAR(100) NOT NULL UNIQUE,
    exp_desc TEXT,
    icon VARCHAR(50) DEFAULT '📦'
);

-- 4. Master Expenses Header
CREATE TABLE expance.tblexpencemaster (
    expense_id INT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    e_date TIMESTAMPTZ NOT NULL,
    e_price NUMERIC(10, 2) NOT NULL,
    e_us_id INT NOT NULL REFERENCES expance.tbluser(us_id) ON DELETE CASCADE,
    e_catergory_id INT NOT NULL REFERENCES expance.tblexpencecategory(exp_id),
    e_fam_id INT NOT NULL REFERENCES expance.tblfamily(fam_id) ON DELETE CASCADE,
    exp_name VARCHAR(255),
    e_desc TEXT,
    e_entry_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    is_active INT DEFAULT 1
);

-- 5. Split Breakdown Line Items
CREATE TABLE expance.tblexpence_details (
    expd_id INT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    expd_expe_id INT NOT NULL REFERENCES expance.tblexpencemaster(expense_id) ON DELETE CASCADE,
    e_us_id INT NOT NULL REFERENCES expance.tbluser(us_id),
    expd_exp_price NUMERIC(10, 2) NOT NULL,
    expd_fam_id INT NOT NULL REFERENCES expance.tblfamily(fam_id) ON DELETE CASCADE,
    expd_entry_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expd_to_user INT NOT NULL REFERENCES expance.tbluser(us_id)
);

-- 6. Settlement Records with Payment Receipt Uploads
CREATE TABLE expance.tbl_settlement_history (
    settle_id INT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    fam_id INT NOT NULL REFERENCES expance.tblfamily(fam_id) ON DELETE CASCADE,
    from_user_id INT NOT NULL REFERENCES expance.tbluser(us_id),
    to_user_id INT NOT NULL REFERENCES expance.tbluser(us_id),
    amount NUMERIC(10, 2) NOT NULL,
    payment_mode VARCHAR(50) DEFAULT 'UPI',
    transaction_ref VARCHAR(100),
    receipt_image_url TEXT,
    status VARCHAR(30) DEFAULT 'CONFIRMED', -- 'PENDING', 'CONFIRMED', 'REJECTED'
    confirmed_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. Home Vault & Documents
CREATE TABLE expance.tbl_home_documents (
    doc_id INT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    fam_id INT NOT NULL REFERENCES expance.tblfamily(fam_id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES expance.tbluser(us_id),
    title VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL, -- 'Electric', 'Agreement', 'Water', 'Warranty', 'Other'
    account_number VARCHAR(100),
    notes TEXT,
    file_name VARCHAR(255),
    file_data TEXT, -- Base64 or storage URL
    file_type VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. Email OTP Verification
CREATE TABLE expance.tbl_email_otp (
    otp_id INT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    otp VARCHAR(100) NOT NULL, -- bcrypt hash of the 6-digit code
    last_sent_time TIMESTAMPTZ NOT NULL,
    is_verified BOOLEAN DEFAULT FALSE,
    expires_at TIMESTAMPTZ,
    attempt_count INT NOT NULL DEFAULT 0
);

-- 9. Admin SMTP & Automation Rules
CREATE TABLE expance.tbl_admin_email_config (
    id INT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    fam_id INT NOT NULL REFERENCES expance.tblfamily(fam_id) ON DELETE CASCADE UNIQUE,
    smtp_host VARCHAR(150),
    smtp_port INT DEFAULT 587,
    smtp_user VARCHAR(150),
    smtp_password VARCHAR(255),
    enable_ssl BOOLEAN DEFAULT TRUE,
    auto_monthly_digest BOOLEAN DEFAULT TRUE,
    auto_reminders BOOLEAN DEFAULT TRUE,
    reminder_days_before INT DEFAULT 3
);

-- Performance Indexes
CREATE INDEX idx_user_family ON expance.tbluser(us_family_id);
CREATE INDEX idx_user_email ON expance.tbluser(us_email_add);
CREATE INDEX idx_expense_fam_date ON expance.tblexpencemaster(e_fam_id, e_date DESC);
CREATE INDEX idx_details_expense ON expance.tblexpence_details(expd_expe_id);
CREATE INDEX idx_details_user_balances ON expance.tblexpence_details(e_us_id, expd_to_user, expd_fam_id);
CREATE INDEX idx_settlement_fam ON expance.tbl_settlement_history(fam_id, created_at DESC);
CREATE INDEX idx_documents_fam ON expance.tbl_home_documents(fam_id, category);
```

---

## 6. Mathematical Formulas & Algorithmic Specifications

### 6.1 Equal Split Rounding Formula
$$\text{Base Share} = \left\lfloor \frac{P \times 100}{N} \right\rfloor \div 100$$
$$\text{Remainder Cents} = \text{round}\left((P - \text{Base Share} \times N) \times 100\right)$$
- The first $\text{Remainder Cents}$ users are credited $\text{Base Share} + 0.01$.
- All remaining users are credited $\text{Base Share}$.

### 6.2 Net Position & Minimization Algorithm
$$\text{Net Balance}_u = \sum_{e \in \text{Paid}} \text{Amount}_e - \sum_{d \in \text{Owed}} \text{SplitShare}_d$$
- Partition into Creditors ($C$) and Debtors ($D$).
- Match $\max(C)$ with $\max(D)$ for payment $\min(C_i, |D_j|)$.
- Reduces transaction graph complexity to $\le N - 1$ steps.

---

## 7. Development Checklist & Implementation Verification

- [ ] **Database Setup**: Connect to dedicated Zoophost PostgreSQL (`5.231.2.131:10241`) and run `schema_postgres.sql`.
- [ ] **Data Migration**: Migrate 790 expenses, 2,527 splits, 7 users, 2 families, 10 categories from `expance.sql`.
- [ ] **Shared Core**: Compile `@family-expense-tracker/shared` with master interfaces and split/debt math.
- [ ] **Backend Services**: Build Express serverless controllers (`auth`, `expense`, `settlement`, `vault`, `admin`, `reports`).
- [ ] **Frontend Views**: Implement PhonePe theme, 5-slot bottom dock, bento cards, slice-and-dice ledger, and home vault.
- [ ] **Native Bottom Sheets**: Implement mobile slide-up sheets for add expense, settle up receipt upload, and delete confirmation.
- [ ] **Vercel Deployment**: Configure `api/index.ts` and `vercel.json` for serverless production deployment.
