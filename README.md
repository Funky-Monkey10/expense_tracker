# Velora — Personal Expense Tracker & Finance Dashboard

A production-quality Personal Expense Tracker built with **React + Vite + Tailwind CSS + Recharts + Lucide Icons**, powered by **Google Sheets** as the database and **Google Apps Script** as the serverless REST-style backend API.

---

## 1. Project Folder Structure

```text
e:\test
├── backend/
│   └── Code.gs                  # Google Apps Script REST API + DB initializer
├── src/
│   ├── components/
│   │   ├── ConfirmDialog.jsx    # Destructive action confirmation modal
│   │   ├── Layout.jsx           # Fixed sidebar, top bar, mobile bottom nav
│   │   ├── SetupBanner.jsx      # Quick-connect banner when API URL is unset
│   │   ├── Skeleton.jsx         # Loading skeletons for dashboard & tables
│   │   ├── ToastContainer.jsx   # Toast notifications
│   │   └── TransactionModal.jsx # Add / Edit transaction modal with validation
│   ├── context/
│   │   └── AppContext.jsx       # Global state, theme, currency, API sync
│   ├── pages/
│   │   ├── Analytics.jsx        # Cashflow trends, savings rate, CSV reports
│   │   ├── Budgets.jsx          # Overall & category monthly budgets
│   │   ├── Categories.jsx       # Custom income & expense categories
│   │   ├── Overview.jsx         # Executive dashboard & summary cards
│   │   ├── Settings.jsx         # Apps Script URL, currency, profile, theme
│   │   └── Transactions.jsx     # Full CRUD, search, filters, sort, pagination
│   ├── services/
│   │   └── api.js               # Centralized Fetch API client with deduplication
│   ├── utils/
│   │   ├── formatters.js        # Currency, date, greeting, CSV export helpers
│   │   └── icons.js             # Lucide icon registry & category color palette
│   ├── App.jsx                  # React Router configuration
│   ├── index.css                # Tailwind & CSS custom properties
│   └── main.jsx                 # Entry point
├── .env.example                 # Environment variable template
├── index.html                   # Google Fonts (Plus Jakarta Sans / Inter)
├── package.json
├── tailwind.config.js
└── vite.config.js
```

---

## 2. Google Sheets Database Setup

1. Create a new **Google Spreadsheet** in your Google Drive (keep sharing set to **Restricted** — never make personal financial spreadsheets public).
2. Open **Extensions → Apps Script**.
3. Replace the default `Code.gs` contents with the entire contents of `backend/Code.gs`.
4. Save the project (`Ctrl + S`).
5. In the Apps Script editor toolbar, select the function **`initializeDatabase`** from the function dropdown and click **Run**.
6. Grant the requested permissions to your Google account.

`initializeDatabase()` automatically creates and formats the 6 required sheets (and upgrades single-user headers to include `userId` if needed):

- **Users**: `userId | name | email | passwordHash | salt | createdAt`
- **Sessions**: `token | userId | expiresAt | createdAt`
- **Transactions**: `transactionId | userId | title | amount | type | category | paymentMethod | date | notes | createdAt | updatedAt`
- **Categories**: `categoryId | userId | categoryName | type | icon | color | createdAt`
- **Budgets**: `budgetId | userId | month | year | category | budgetAmount | createdAt | updatedAt`
- **Settings**: `userId | settingKey | settingValue`

When a new user registers, their workspace is automatically seeded with 19 default categories (13 Expense + 6 Income) and default settings (`INR / ₹`, `dark` theme). Every API request is authenticated via session token and isolated by `userId`.

---

## 3. Google Apps Script Web App Deployment

1. In the Apps Script editor, click **Deploy → New deployment**.
2. Click the gear icon next to *Select type* and choose **Web app**.
3. Configure:
   - **Description**: `Velora Finance API v1`
   - **Execute as**: `Me`
   - **Who has access**: `Anyone` *(for personal single-user frontend access from localhost or static hosting; see Security section below)*
4. Click **Deploy** and copy the generated **Web app URL** (ends with `/exec`).

### CORS & Apps Script Deployment Limitations
- Google Apps Script Web Apps do **not** allow setting custom `Access-Control-Allow-*` headers and reject `OPTIONS` CORS preflight requests.
- To prevent preflight failures in browsers, `src/services/api.js` sends `POST` requests with `Content-Type: text/plain;charset=utf-8` and `redirect: 'follow'`, while `backend/Code.gs` parses `e.postData.contents` with `JSON.parse()`.
- Apps Script executes with a 6-minute max execution time and ~30 concurrent executions per user; `LockService.getScriptLock()` is used on all `doPost` mutations to prevent race conditions.

---

## 4. Environment & Frontend Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure the backend URL using **either**:
   - Create a `.env` file from `.env.example`:
     ```env
     VITE_APPS_SCRIPT_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
     ```
   - **Or** start the app and paste your `/exec` URL directly in the **Setup Banner** or **Settings → Google Apps Script Web App URL**.
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

---

## 5. API Documentation

All responses follow a consistent JSON envelope:
- **Success**: `{ "success": true, "message": "...", "data": ... }`
- **Error**: `{ "success": false, "message": "...", "error": "..." }`

### GET Endpoints (`?action=...`)
| Action | Query Params | Description |
| :--- | :--- | :--- |
| `ping` | — | Health check returning API version & timestamp |
| `getDashboardSummary` | `months` (`6` or `12`) | Summary cards, MoM deltas, monthly chart, category donut, recent 8 txns, budget progress |
| `getTransactions` | `type`, `category`, `startDate`, `endDate`, `search`, `sortBy`, `page`, `limit` | Filtered & sorted transactions |
| `getTransactionById` | `transactionId` | Single transaction record |
| `getCategories` | `type` (`Income` or `Expense`) | Category list |
| `getBudgets` | `month`, `year` | Overall & category budgets with actual spending computed from `Transactions` |
| `getAnalytics` | `range`, `startDate`, `endDate` | Income, expenses, savings, savings rate, avg daily spend, daily/monthly series |
| `getSettings` | — | Key-value settings map |

### POST Endpoints (`{ "action": "...", ... }`)
| Action | Payload | Description |
| :--- | :--- | :--- |
| `addTransaction` | `title, amount, type, category, paymentMethod, date, notes` | Creates a transaction with auto-generated `TXN-...` ID |
| `updateTransaction` | `transactionId, title, amount, type, category, paymentMethod, date, notes` | Updates an existing transaction |
| `deleteTransaction` | `transactionId` | Deletes a transaction row |
| `addCategory` | `categoryName, type, icon, color` | Creates a custom category |
| `updateCategory` | `categoryId, categoryName, type, icon, color` | Updates an existing category |
| `deleteCategory` | `categoryId` | Deletes a category |
| `saveBudget` | `month, year, budgets: [{ category, budgetAmount }]` | Upserts overall (`OVERALL`) and category budgets |
| `updateSettings` | `settings: { currency, currencySymbol, userName, ... }` | Upserts settings in `Settings` sheet |

---

## 6. Security & Data Reliability

- **Private Spreadsheet**: Keep your Google Sheet restricted to your own Google account. The frontend never contains a spreadsheet ID or OAuth secret.
- **Concurrency Safety**: Every `doPost` write acquires `LockService.getScriptLock()` (`waitLock(15000)`) and releases it in a `finally` block.
- **Validation**: Both frontend forms and `backend/Code.gs` validate required fields, positive finite amounts, valid types (`Income`/`Expense`), and `YYYY-MM-DD` dates.
- **Single-User vs Multi-User**: This architecture is designed for a **single-user private deployment** where the Apps Script runs as you (`Execute as: Me`). If you ever expand to multiple users, add identity verification (e.g., Google Identity Services ID token verification in `doGet`/`doPost`) and filter all sheet rows by `userId` before returning data.

---

## 7. Testing Instructions

1. **Build Verification**: Run `npm run build` to ensure zero bundling or JSX syntax errors.
2. **Backend Connection**: Open **Settings**, paste your deployed `/exec` URL, and click **Test & Connect** (`ping` endpoint).
3. **CRUD Verification**:
   - Add an Expense and an Income transaction from **Overview** or **Transactions**.
   - Verify rows appear in your Google Sheet `Transactions` tab.
   - Edit a transaction, view its details, filter by category/date, export CSV, and delete a test transaction.
4. **Budgets & Analytics**:
   - Set an overall monthly budget and category budgets in **Budgets** and verify utilization bars update automatically when transactions change.
   - Switch date ranges in **Analytics** (`This Week`, `This Month`, `Last 6 Months`, `Custom`) and export reports to CSV.
