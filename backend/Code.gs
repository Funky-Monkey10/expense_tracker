/**
 * Velora Personal Expense Tracker - Google Apps Script Backend API (Multi-User)
 *
 * Database: Google Sheets (6 sheets: Users, Sessions, Transactions, Categories, Budgets, Settings)
 * Deployment: Deploy as Web App -> Execute as: Me -> Who has access: Anyone
 *
 * Multi-User Data Isolation:
 * - Every user registers with a unique email + salted SHA-256 password hash.
 * - Login/Register issues a session token stored in the Sessions sheet.
 * - All financial endpoints require a valid session token and filter/verify ownership by userId.
 */

var SHEET_NAMES = {
  USERS: 'Users',
  SESSIONS: 'Sessions',
  TRANSACTIONS: 'Transactions',
  CATEGORIES: 'Categories',
  BUDGETS: 'Budgets',
  SETTINGS: 'Settings',
};

var HEADERS = {
  Users: ['userId', 'name', 'email', 'passwordHash', 'salt', 'createdAt'],
  Sessions: ['token', 'userId', 'expiresAt', 'createdAt'],
  Transactions: [
    'transactionId',
    'userId',
    'title',
    'amount',
    'type',
    'category',
    'paymentMethod',
    'date',
    'notes',
    'createdAt',
    'updatedAt',
  ],
  Categories: ['categoryId', 'userId', 'categoryName', 'type', 'icon', 'color', 'createdAt'],
  Budgets: ['budgetId', 'userId', 'month', 'year', 'category', 'budgetAmount', 'createdAt', 'updatedAt'],
  Settings: ['userId', 'settingKey', 'settingValue'],
};

var DEFAULT_CATEGORIES = [
  // Expense categories (13)
  { name: 'Food & Dining', type: 'Expense', icon: 'Utensils', color: '#F97316' },
  { name: 'Groceries', type: 'Expense', icon: 'ShoppingCart', color: '#22C55E' },
  { name: 'Transportation', type: 'Expense', icon: 'Car', color: '#3B82F6' },
  { name: 'Shopping', type: 'Expense', icon: 'ShoppingBag', color: '#EC4899' },
  { name: 'Entertainment', type: 'Expense', icon: 'Film', color: '#A855F7' },
  { name: 'Health', type: 'Expense', icon: 'HeartPulse', color: '#EF4444' },
  { name: 'Education', type: 'Expense', icon: 'GraduationCap', color: '#06B6D4' },
  { name: 'Bills & Utilities', type: 'Expense', icon: 'Zap', color: '#EAB308' },
  { name: 'Rent', type: 'Expense', icon: 'Home', color: '#8B5CF6' },
  { name: 'Travel', type: 'Expense', icon: 'Plane', color: '#14B8A6' },
  { name: 'Subscriptions', type: 'Expense', icon: 'Repeat', color: '#6366F1' },
  { name: 'Personal Care', type: 'Expense', icon: 'Sparkles', color: '#F43F5E' },
  { name: 'Other', type: 'Expense', icon: 'MoreHorizontal', color: '#71717A' },
  // Income categories (6)
  { name: 'Salary', type: 'Income', icon: 'Briefcase', color: '#22C55E' },
  { name: 'Freelance', type: 'Income', icon: 'Laptop', color: '#8B5CF6' },
  { name: 'Business', type: 'Income', icon: 'Building2', color: '#3B82F6' },
  { name: 'Investments', type: 'Income', icon: 'TrendingUp', color: '#10B981' },
  { name: 'Gifts', type: 'Income', icon: 'Gift', color: '#EC4899' },
  { name: 'Other Income', type: 'Income', icon: 'Coins', color: '#A78BFA' },
];

var DEFAULT_SETTINGS = {
  currency: 'INR',
  currencySymbol: '₹',
  theme: 'dark',
  defaultPaymentMethod: 'UPI',
};

function getSpreadsheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    var sheetId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
    if (!sheetId) {
      throw new Error('No active spreadsheet found. Bind this script to a Google Sheet or set SPREADSHEET_ID.');
    }
    ss = SpreadsheetApp.openById(sheetId);
  }
  return ss;
}

/**
 * Initializes all 6 sheets and ensures headers include userId for multi-user isolation.
 */
function initializeDatabase() {
  var ss = getSpreadsheet_();

  Object.keys(HEADERS).forEach(function (sheetName) {
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }
    var expectedHeaders = HEADERS[sheetName];
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, expectedHeaders.length).setFontWeight('bold');
    } else {
      // Upgrade single-user headers to multi-user headers if needed
      var currentHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
      if (
        (sheetName === 'Transactions' || sheetName === 'Categories' || sheetName === 'Budgets') &&
        currentHeaders.indexOf('userId') === -1
      ) {
        sheet.insertColumnAfter(1);
        sheet.getRange(1, 2).setValue('userId').setFontWeight('bold');
      } else if (sheetName === 'Settings' && currentHeaders.indexOf('userId') === -1) {
        sheet.insertColumnBefore(1);
        sheet.getRange(1, 1).setValue('userId').setFontWeight('bold');
      }
    }
  });

  return true;
}

function ensureInitialized_() {
  var ss = getSpreadsheet_();
  if (
    !ss.getSheetByName(SHEET_NAMES.USERS) ||
    !ss.getSheetByName(SHEET_NAMES.SESSIONS) ||
    !ss.getSheetByName(SHEET_NAMES.TRANSACTIONS)
  ) {
    initializeDatabase();
  }
}

function jsonResponse_(success, message, data, error) {
  var payload = {
    success: Boolean(success),
    message: message || '',
  };
  if (data !== undefined) payload.data = data;
  if (error !== undefined) payload.error = error;
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function readSheetObjects_(sheetName) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (row.join('').trim() === '') continue;
    var obj = { _rowIndex: i + 1 };
    for (var j = 0; j < headers.length; j++) {
      var val = row[j];
      if (val instanceof Date) val = formatDateIso_(val);
      obj[headers[j]] = val;
    }
    rows.push(obj);
  }
  return rows;
}

function formatDateIso_(dateObj) {
  var y = dateObj.getFullYear();
  var m = String(dateObj.getMonth() + 1).padStart(2, '0');
  var d = String(dateObj.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + d;
}

function normalizeDateStr_(val) {
  if (!val) return '';
  if (val instanceof Date) return formatDateIso_(val);
  var str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.substring(0, 10);
  var parsed = new Date(str);
  if (!isNaN(parsed.getTime())) return formatDateIso_(parsed);
  return '';
}

function generateId_(prefix) {
  var ts = new Date().getTime().toString(36).toUpperCase();
  var rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return prefix + '-' + ts + '-' + rand;
}

function stripInternal_(obj) {
  var copy = {};
  Object.keys(obj).forEach(function (k) {
    if (k !== '_rowIndex') copy[k] = obj[k];
  });
  return copy;
}

function hashPassword_(password, salt) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + password);
  return raw
    .map(function (b) {
      var v = b < 0 ? b + 256 : b;
      return ('0' + v.toString(16)).slice(-2);
    })
    .join('');
}

function createSession_(userId) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.SESSIONS);
  var token = Utilities.getUuid() + '-' + Utilities.getUuid();
  var now = new Date();
  var expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days
  sheet.appendRow([token, userId, expires.toISOString(), now.toISOString()]);
  return token;
}

function authenticate_(token) {
  if (!token) return null;
  var sessions = readSheetObjects_(SHEET_NAMES.SESSIONS);
  var nowIso = new Date().toISOString();
  var matched = null;
  for (var i = 0; i < sessions.length; i++) {
    if (sessions[i].token === token) {
      if (String(sessions[i].expiresAt) > nowIso) {
        matched = sessions[i];
      }
      break;
    }
  }
  if (!matched) return null;

  var users = readSheetObjects_(SHEET_NAMES.USERS);
  for (var j = 0; j < users.length; j++) {
    if (users[j].userId === matched.userId) {
      return {
        userId: users[j].userId,
        name: users[j].name,
        email: users[j].email,
        token: token,
      };
    }
  }
  return null;
}

function seedUserWorkspace_(user) {
  var ss = getSpreadsheet_();
  var now = new Date().toISOString();

  var catSheet = ss.getSheetByName(SHEET_NAMES.CATEGORIES);
  var catRows = DEFAULT_CATEGORIES.map(function (cat) {
    return [generateId_('CAT'), user.userId, cat.name, cat.type, cat.icon, cat.color, now];
  });
  if (catRows.length > 0) {
    catSheet.getRange(catSheet.getLastRow() + 1, 1, catRows.length, HEADERS.Categories.length).setValues(catRows);
  }

  var setSheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  var userSettings = {
    currency: DEFAULT_SETTINGS.currency,
    currencySymbol: DEFAULT_SETTINGS.currencySymbol,
    theme: DEFAULT_SETTINGS.theme,
    defaultPaymentMethod: DEFAULT_SETTINGS.defaultPaymentMethod,
    userName: user.name,
    userEmail: user.email,
  };
  var setRows = Object.keys(userSettings).map(function (k) {
    return [user.userId, k, String(userSettings[k])];
  });
  setSheet.getRange(setSheet.getLastRow() + 1, 1, setRows.length, HEADERS.Settings.length).setValues(setRows);
}

/**
 * HTTP GET handler
 */
function doGet(e) {
  try {
    ensureInitialized_();
    var params = (e && e.parameter) || {};
    var action = params.action || 'ping';

    if (action === 'ping' || action === 'health') {
      return jsonResponse_(true, 'Velora API is online', {
        timestamp: new Date().toISOString(),
        version: '2.0.0',
      });
    }

    var user = authenticate_(params.token);
    if (!user) {
      return jsonResponse_(false, 'Unauthorized. Please sign in.', undefined, 'UNAUTHORIZED');
    }

    switch (action) {
      case 'getMe':
        return jsonResponse_(true, 'User profile retrieved', {
          userId: user.userId,
          name: user.name,
          email: user.email,
        });
      case 'getTransactions':
        return handleGetTransactions_(params, user.userId);
      case 'getTransactionById':
        return handleGetTransactionById_(params, user.userId);
      case 'getCategories':
        return handleGetCategories_(params, user.userId);
      case 'getBudgets':
        return handleGetBudgets_(params, user.userId);
      case 'getDashboardSummary':
        return handleGetDashboardSummary_(params, user.userId);
      case 'getAnalytics':
        return handleGetAnalytics_(params, user.userId);
      case 'getSettings':
        return jsonResponse_(true, 'Settings retrieved', readSettingsMap_(user.userId));
      default:
        return jsonResponse_(false, 'Unknown GET action: ' + action, undefined, 'Invalid action');
    }
  } catch (err) {
    return jsonResponse_(false, 'Unable to process GET request', undefined, err.message || String(err));
  }
}

/**
 * HTTP POST handler
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    ensureInitialized_();

    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_(false, 'Missing request body', undefined, 'Validation error');
    }

    var body;
    try {
      body = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return jsonResponse_(false, 'Invalid JSON payload', undefined, parseErr.message);
    }

    var action = body.action || (e.parameter && e.parameter.action);
    if (!action) {
      return jsonResponse_(false, 'Missing action parameter', undefined, 'Validation error');
    }

    // Public auth endpoints
    if (action === 'register') return handleRegister_(body);
    if (action === 'login') return handleLogin_(body);
    if (action === 'logout') return handleLogout_(body);

    // Protected endpoints
    var user = authenticate_(body.token);
    if (!user) {
      return jsonResponse_(false, 'Unauthorized. Please sign in.', undefined, 'UNAUTHORIZED');
    }

    switch (action) {
      case 'addTransaction':
        return handleAddTransaction_(body, user.userId);
      case 'updateTransaction':
        return handleUpdateTransaction_(body, user.userId);
      case 'deleteTransaction':
        return handleDeleteTransaction_(body, user.userId);
      case 'addCategory':
        return handleAddCategory_(body, user.userId);
      case 'updateCategory':
        return handleUpdateCategory_(body, user.userId);
      case 'deleteCategory':
        return handleDeleteCategory_(body, user.userId);
      case 'saveBudget':
        return handleSaveBudget_(body, user.userId);
      case 'updateSettings':
        return handleUpdateSettings_(body, user.userId);
      default:
        return jsonResponse_(false, 'Unknown POST action: ' + action, undefined, 'Invalid action');
    }
  } catch (err) {
    return jsonResponse_(false, 'Unable to process POST request', undefined, err.message || String(err));
  } finally {
    try {
      lock.releaseLock();
    } catch (ignore) {}
  }
}

/* ============================================================================
 * AUTH HANDLERS
 * ============================================================================ */

function handleRegister_(body) {
  var name = String(body.name || '').trim();
  var email = String(body.email || '').trim().toLowerCase();
  var password = String(body.password || '');

  if (!name) return jsonResponse_(false, 'Full name is required', undefined, 'Validation error');
  if (!email || email.indexOf('@') === -1) {
    return jsonResponse_(false, 'Valid email address is required', undefined, 'Validation error');
  }
  if (password.length < 6) {
    return jsonResponse_(false, 'Password must be at least 6 characters', undefined, 'Validation error');
  }

  var users = readSheetObjects_(SHEET_NAMES.USERS);
  for (var i = 0; i < users.length; i++) {
    if (String(users[i].email).toLowerCase() === email) {
      return jsonResponse_(false, 'An account with this email already exists', undefined, 'Duplicate email');
    }
  }

  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.USERS);
  var userId = generateId_('USR');
  var salt = Utilities.getUuid();
  var passwordHash = hashPassword_(password, salt);
  var now = new Date().toISOString();

  sheet.appendRow([userId, name, email, passwordHash, salt, now]);

  var newUser = { userId: userId, name: name, email: email };
  seedUserWorkspace_(newUser);
  var token = createSession_(userId);

  return jsonResponse_(true, 'Account created successfully', {
    token: token,
    user: newUser,
  });
}

function handleLogin_(body) {
  var email = String(body.email || '').trim().toLowerCase();
  var password = String(body.password || '');

  if (!email || !password) {
    return jsonResponse_(false, 'Email and password are required', undefined, 'Validation error');
  }

  var users = readSheetObjects_(SHEET_NAMES.USERS);
  var target = null;
  for (var i = 0; i < users.length; i++) {
    if (String(users[i].email).toLowerCase() === email) {
      target = users[i];
      break;
    }
  }

  if (!target) {
    return jsonResponse_(false, 'Invalid email or password', undefined, 'Invalid credentials');
  }

  var computed = hashPassword_(password, target.salt);
  if (computed !== target.passwordHash) {
    return jsonResponse_(false, 'Invalid email or password', undefined, 'Invalid credentials');
  }

  var token = createSession_(target.userId);
  return jsonResponse_(true, 'Signed in successfully', {
    token: token,
    user: {
      userId: target.userId,
      name: target.name,
      email: target.email,
    },
  });
}

function handleLogout_(body) {
  var token = body.token;
  if (!token) return jsonResponse_(true, 'Signed out', {});
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.SESSIONS);
  var sessions = readSheetObjects_(SHEET_NAMES.SESSIONS);
  for (var i = sessions.length - 1; i >= 0; i--) {
    if (sessions[i].token === token) {
      sheet.deleteRow(sessions[i]._rowIndex);
    }
  }
  return jsonResponse_(true, 'Signed out successfully', {});
}

/* ============================================================================
 * READ HANDLERS (SCOPED BY userId)
 * ============================================================================ */

function readSettingsMap_(userId) {
  var rows = readSheetObjects_(SHEET_NAMES.SETTINGS).filter(function (r) {
    return r.userId === userId;
  });
  var map = {};
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
    map[k] = DEFAULT_SETTINGS[k];
  });
  rows.forEach(function (r) {
    if (r.settingKey) map[String(r.settingKey)] = r.settingValue;
  });
  return map;
}

function getUserTransactions_(userId) {
  return readSheetObjects_(SHEET_NAMES.TRANSACTIONS)
    .filter(function (t) {
      return t.userId === userId;
    })
    .map(function (t) {
      t.amount = Number(t.amount) || 0;
      t.date = normalizeDateStr_(t.date);
      return t;
    });
}

function getUserCategories_(userId) {
  return readSheetObjects_(SHEET_NAMES.CATEGORIES).filter(function (c) {
    return c.userId === userId;
  });
}

function getUserBudgets_(userId) {
  return readSheetObjects_(SHEET_NAMES.BUDGETS).filter(function (b) {
    return b.userId === userId;
  });
}

function handleGetTransactions_(params, userId) {
  var txns = getUserTransactions_(userId).map(stripInternal_);

  if (params.type && params.type !== 'All') {
    txns = txns.filter(function (t) { return t.type === params.type; });
  }
  if (params.category && params.category !== 'All') {
    txns = txns.filter(function (t) { return t.category === params.category; });
  }
  if (params.startDate) {
    txns = txns.filter(function (t) { return t.date >= params.startDate; });
  }
  if (params.endDate) {
    txns = txns.filter(function (t) { return t.date <= params.endDate; });
  }
  if (params.search) {
    var q = String(params.search).toLowerCase().trim();
    txns = txns.filter(function (t) {
      return (
        String(t.title || '').toLowerCase().indexOf(q) !== -1 ||
        String(t.category || '').toLowerCase().indexOf(q) !== -1 ||
        String(t.notes || '').toLowerCase().indexOf(q) !== -1 ||
        String(t.paymentMethod || '').toLowerCase().indexOf(q) !== -1
      );
    });
  }

  var sortBy = params.sortBy || 'newest';
  txns.sort(function (a, b) {
    if (sortBy === 'oldest') return (a.date || '').localeCompare(b.date || '');
    if (sortBy === 'highest') return b.amount - a.amount;
    if (sortBy === 'lowest') return a.amount - b.amount;
    var dateCmp = (b.date || '').localeCompare(a.date || '');
    if (dateCmp !== 0) return dateCmp;
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });

  var total = txns.length;
  if (params.page && params.limit) {
    var page = Math.max(1, parseInt(params.page, 10) || 1);
    var limit = Math.max(1, parseInt(params.limit, 10) || 20);
    var start = (page - 1) * limit;
    return jsonResponse_(true, 'Transactions retrieved', {
      items: txns.slice(start, start + limit),
      total: total,
      page: page,
      limit: limit,
      totalPages: Math.ceil(total / limit) || 1,
    });
  }

  return jsonResponse_(true, 'Transactions retrieved', { items: txns, total: total });
}

function handleGetTransactionById_(params, userId) {
  var id = params.transactionId;
  if (!id) return jsonResponse_(false, 'transactionId is required', undefined, 'Validation error');
  var txns = getUserTransactions_(userId);
  for (var i = 0; i < txns.length; i++) {
    if (txns[i].transactionId === id) {
      return jsonResponse_(true, 'Transaction retrieved', stripInternal_(txns[i]));
    }
  }
  return jsonResponse_(false, 'Transaction not found', undefined, 'Not found');
}

function handleGetCategories_(params, userId) {
  var cats = getUserCategories_(userId).map(stripInternal_);
  if (params.type && params.type !== 'All') {
    cats = cats.filter(function (c) { return c.type === params.type; });
  }
  return jsonResponse_(true, 'Categories retrieved', cats);
}

function handleGetBudgets_(params, userId) {
  var now = new Date();
  var month = parseInt(params.month, 10) || now.getMonth() + 1;
  var year = parseInt(params.year, 10) || now.getFullYear();

  var monthBudgets = getUserBudgets_(userId)
    .map(stripInternal_)
    .filter(function (b) { return Number(b.month) === month && Number(b.year) === year; });

  var txns = getUserTransactions_(userId);
  var monthPrefix = year + '-' + String(month).padStart(2, '0');
  var spentByCategory = {};
  var totalSpent = 0;

  txns.forEach(function (t) {
    if (t.type === 'Expense' && t.date && t.date.indexOf(monthPrefix) === 0) {
      totalSpent += t.amount;
      spentByCategory[t.category] = (spentByCategory[t.category] || 0) + t.amount;
    }
  });

  var overallBudgetObj = null;
  var categoryBudgets = [];

  monthBudgets.forEach(function (b) {
    var budgetAmt = Number(b.budgetAmount) || 0;
    if (b.category === 'OVERALL') {
      var pct = budgetAmt > 0 ? Math.round((totalSpent / budgetAmt) * 1000) / 10 : 0;
      overallBudgetObj = {
        budgetId: b.budgetId,
        month: month,
        year: year,
        category: 'OVERALL',
        budgetAmount: budgetAmt,
        spentAmount: totalSpent,
        remainingAmount: budgetAmt - totalSpent,
        utilizationPercent: pct,
        status: pct >= 100 ? 'exceeded' : pct >= 80 ? 'warning' : 'healthy',
      };
    } else {
      var catSpent = spentByCategory[b.category] || 0;
      var catPct = budgetAmt > 0 ? Math.round((catSpent / budgetAmt) * 1000) / 10 : 0;
      categoryBudgets.push({
        budgetId: b.budgetId,
        month: month,
        year: year,
        category: b.category,
        budgetAmount: budgetAmt,
        spentAmount: catSpent,
        remainingAmount: budgetAmt - catSpent,
        utilizationPercent: catPct,
        status: catPct >= 100 ? 'exceeded' : catPct >= 80 ? 'warning' : 'healthy',
      });
    }
  });

  return jsonResponse_(true, 'Budgets retrieved', {
    month: month,
    year: year,
    overallBudget: overallBudgetObj,
    categoryBudgets: categoryBudgets,
    totalSpent: totalSpent,
    spentByCategory: spentByCategory,
  });
}

function handleGetDashboardSummary_(params, userId) {
  var monthsCount = parseInt(params.months, 10) === 12 ? 12 : 6;
  var now = new Date();
  var curMonth = now.getMonth() + 1;
  var curYear = now.getFullYear();
  var prevDate = new Date(curYear, curMonth - 2, 1);
  var prevMonth = prevDate.getMonth() + 1;
  var prevYear = prevDate.getFullYear();

  var curPrefix = curYear + '-' + String(curMonth).padStart(2, '0');
  var prevPrefix = prevYear + '-' + String(prevMonth).padStart(2, '0');

  var txns = getUserTransactions_(userId).map(stripInternal_);
  var categories = getUserCategories_(userId).map(stripInternal_);
  var budgets = getUserBudgets_(userId).map(stripInternal_);
  var settings = readSettingsMap_(userId);

  var totalIncomeAll = 0;
  var totalExpenseAll = 0;
  var curIncome = 0;
  var curExpense = 0;
  var prevIncome = 0;
  var prevExpense = 0;
  var expenseByCategory = {};

  txns.forEach(function (t) {
    if (t.type === 'Income') {
      totalIncomeAll += t.amount;
      if (t.date.indexOf(curPrefix) === 0) curIncome += t.amount;
      else if (t.date.indexOf(prevPrefix) === 0) prevIncome += t.amount;
    } else if (t.type === 'Expense') {
      totalExpenseAll += t.amount;
      if (t.date.indexOf(curPrefix) === 0) {
        curExpense += t.amount;
        expenseByCategory[t.category] = (expenseByCategory[t.category] || 0) + t.amount;
      } else if (t.date.indexOf(prevPrefix) === 0) {
        prevExpense += t.amount;
      }
    }
  });

  var overallBudget = 0;
  budgets.forEach(function (b) {
    if (Number(b.month) === curMonth && Number(b.year) === curYear && b.category === 'OVERALL') {
      overallBudget = Number(b.budgetAmount) || 0;
    }
  });

  var remainingMonthlyBudget = overallBudget - curExpense;
  var budgetUtilization = overallBudget > 0 ? Math.round((curExpense / overallBudget) * 1000) / 10 : 0;

  var calcDelta = function (current, previous) {
    if (previous <= 0) return null;
    return Math.round(((current - previous) / previous) * 1000) / 10;
  };

  var monthlyOverview = [];
  var monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  for (var i = monthsCount - 1; i >= 0; i--) {
    var d = new Date(curYear, curMonth - 1 - i, 1);
    var m = d.getMonth() + 1;
    var y = d.getFullYear();
    var pfx = y + '-' + String(m).padStart(2, '0');
    var mInc = 0;
    var mExp = 0;
    txns.forEach(function (t) {
      if (t.date && t.date.indexOf(pfx) === 0) {
        if (t.type === 'Income') mInc += t.amount;
        else if (t.type === 'Expense') mExp += t.amount;
      }
    });
    monthlyOverview.push({
      monthKey: pfx,
      label: monthNames[m - 1] + ' ' + String(y).slice(-2),
      income: mInc,
      expense: mExp,
    });
  }

  var catMeta = {};
  categories.forEach(function (c) { catMeta[c.categoryName] = c; });

  var categoryBreakdown = Object.keys(expenseByCategory)
    .map(function (catName) {
      var amt = expenseByCategory[catName];
      return {
        category: catName,
        amount: amt,
        percentage: curExpense > 0 ? Math.round((amt / curExpense) * 1000) / 10 : 0,
        color: (catMeta[catName] && catMeta[catName].color) || '#8B5CF6',
        icon: (catMeta[catName] && catMeta[catName].icon) || 'Tag',
      };
    })
    .sort(function (a, b) { return b.amount - a.amount; });

  var recentTransactions = txns
    .slice()
    .sort(function (a, b) {
      var cmp = (b.date || '').localeCompare(a.date || '');
      if (cmp !== 0) return cmp;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    })
    .slice(0, 8);

  return jsonResponse_(true, 'Dashboard summary retrieved', {
    cards: {
      totalBalance: totalIncomeAll - totalExpenseAll,
      totalIncome: curIncome,
      totalExpenses: curExpense,
      remainingMonthlyBudget: remainingMonthlyBudget,
      monthlyBudget: overallBudget,
      allTimeIncome: totalIncomeAll,
      allTimeExpenses: totalExpenseAll,
      incomeChangePercent: calcDelta(curIncome, prevIncome),
      expenseChangePercent: calcDelta(curExpense, prevExpense),
      balanceChangePercent: calcDelta(curIncome - curExpense, prevIncome - prevExpense),
    },
    budgetProgress: {
      budgetAmount: overallBudget,
      spentAmount: curExpense,
      remainingAmount: remainingMonthlyBudget,
      utilizationPercent: budgetUtilization,
      isWarning: budgetUtilization >= 80 && budgetUtilization < 100,
      isExceeded: budgetUtilization >= 100 && overallBudget > 0,
    },
    monthlyOverview: monthlyOverview,
    categoryBreakdown: categoryBreakdown,
    recentTransactions: recentTransactions,
    settings: settings,
  });
}

function handleGetAnalytics_(params, userId) {
  var range = params.range || 'this_month';
  var now = new Date();
  var startDate = params.startDate || '';
  var endDate = params.endDate || formatDateIso_(now);

  if (range === 'this_week') {
    var day = now.getDay();
    var diff = now.getDate() - day + (day === 0 ? -6 : 1);
    startDate = formatDateIso_(new Date(now.getFullYear(), now.getMonth(), diff));
  } else if (range === 'this_month') {
    startDate = formatDateIso_(new Date(now.getFullYear(), now.getMonth(), 1));
  } else if (range === 'last_month') {
    startDate = formatDateIso_(new Date(now.getFullYear(), now.getMonth() - 1, 1));
    endDate = formatDateIso_(new Date(now.getFullYear(), now.getMonth(), 0));
  } else if (range === 'last_3_months') {
    startDate = formatDateIso_(new Date(now.getFullYear(), now.getMonth() - 2, 1));
  } else if (range === 'last_6_months') {
    startDate = formatDateIso_(new Date(now.getFullYear(), now.getMonth() - 5, 1));
  } else if (range === 'this_year') {
    startDate = now.getFullYear() + '-01-01';
  }

  var allTxns = getUserTransactions_(userId).map(stripInternal_);
  var categories = getUserCategories_(userId).map(stripInternal_);
  var catMeta = {};
  categories.forEach(function (c) { catMeta[c.categoryName] = c; });

  var filtered = allTxns.filter(function (t) {
    if (!t.date) return false;
    if (startDate && t.date < startDate) return false;
    if (endDate && t.date > endDate) return false;
    return true;
  });

  var totalIncome = 0;
  var totalExpenses = 0;
  var byCategory = {};
  var byMonth = {};
  var byDay = {};

  filtered.forEach(function (t) {
    var mKey = t.date.substring(0, 7);
    if (!byMonth[mKey]) byMonth[mKey] = { month: mKey, income: 0, expense: 0 };
    if (!byDay[t.date]) byDay[t.date] = { date: t.date, income: 0, expense: 0 };

    if (t.type === 'Income') {
      totalIncome += t.amount;
      byMonth[mKey].income += t.amount;
      byDay[t.date].income += t.amount;
    } else if (t.type === 'Expense') {
      totalExpenses += t.amount;
      byMonth[mKey].expense += t.amount;
      byDay[t.date].expense += t.amount;
      byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
    }
  });

  var totalSavings = totalIncome - totalExpenses;
  var savingsRate = totalIncome > 0 ? Math.round((totalSavings / totalIncome) * 1000) / 10 : 0;

  var dayDiff = 1;
  if (startDate && endDate) {
    var s = new Date(startDate);
    var e = new Date(endDate);
    dayDiff = Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1);
  }

  var categoryBreakdown = Object.keys(byCategory)
    .map(function (cat) {
      return {
        category: cat,
        amount: byCategory[cat],
        percentage: totalExpenses > 0 ? Math.round((byCategory[cat] / totalExpenses) * 1000) / 10 : 0,
        color: (catMeta[cat] && catMeta[cat].color) || '#8B5CF6',
      };
    })
    .sort(function (a, b) { return b.amount - a.amount; });

  return jsonResponse_(true, 'Analytics retrieved', {
    range: range,
    startDate: startDate,
    endDate: endDate,
    totalIncome: totalIncome,
    totalExpenses: totalExpenses,
    totalSavings: totalSavings,
    savingsRate: savingsRate,
    averageDailySpending: Math.round((totalExpenses / dayDiff) * 100) / 100,
    transactionCount: filtered.length,
    categoryBreakdown: categoryBreakdown,
    highestSpendingCategories: categoryBreakdown.slice(0, 5),
    monthlyIncomeVsExpense: Object.keys(byMonth).sort().map(function (k) { return byMonth[k]; }),
    dailyExpenseOverview: Object.keys(byDay).sort().map(function (k) { return byDay[k]; }),
  });
}

/* ============================================================================
 * WRITE HANDLERS (SCOPED & VERIFIED BY userId)
 * ============================================================================ */

function validateTransactionPayload_(body, isUpdate) {
  if (isUpdate && !body.transactionId) return 'transactionId is required for update';
  if (!body.title || String(body.title).trim().length === 0) return 'Transaction title is required';
  var amount = Number(body.amount);
  if (!isFinite(amount) || amount <= 0) return 'Amount must be a positive number';
  if (body.type !== 'Income' && body.type !== 'Expense') return 'Type must be Income or Expense';
  if (!body.category || String(body.category).trim().length === 0) return 'Category is required';
  if (!normalizeDateStr_(body.date)) return 'Valid transaction date (YYYY-MM-DD) is required';
  return null;
}

function handleAddTransaction_(body, userId) {
  var err = validateTransactionPayload_(body, false);
  if (err) return jsonResponse_(false, err, undefined, 'Validation error');

  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.TRANSACTIONS);
  var now = new Date().toISOString();
  var record = {
    transactionId: generateId_('TXN'),
    userId: userId,
    title: String(body.title).trim(),
    amount: Number(body.amount),
    type: body.type,
    category: String(body.category).trim(),
    paymentMethod: String(body.paymentMethod || 'UPI').trim(),
    date: normalizeDateStr_(body.date),
    notes: String(body.notes || '').trim(),
    createdAt: now,
    updatedAt: now,
  };

  sheet.appendRow([
    record.transactionId,
    record.userId,
    record.title,
    record.amount,
    record.type,
    record.category,
    record.paymentMethod,
    record.date,
    record.notes,
    record.createdAt,
    record.updatedAt,
  ]);

  return jsonResponse_(true, 'Transaction added successfully', record);
}

function handleUpdateTransaction_(body, userId) {
  var err = validateTransactionPayload_(body, true);
  if (err) return jsonResponse_(false, err, undefined, 'Validation error');

  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.TRANSACTIONS);
  var rows = getUserTransactions_(userId);
  var target = null;
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].transactionId === body.transactionId) {
      target = rows[i];
      break;
    }
  }
  if (!target) return jsonResponse_(false, 'Transaction not found', undefined, 'Not found');

  var now = new Date().toISOString();
  var updated = {
    transactionId: target.transactionId,
    userId: userId,
    title: String(body.title).trim(),
    amount: Number(body.amount),
    type: body.type,
    category: String(body.category).trim(),
    paymentMethod: String(body.paymentMethod || 'UPI').trim(),
    date: normalizeDateStr_(body.date),
    notes: String(body.notes || '').trim(),
    createdAt: target.createdAt || now,
    updatedAt: now,
  };

  sheet.getRange(target._rowIndex, 1, 1, HEADERS.Transactions.length).setValues([
    [
      updated.transactionId,
      updated.userId,
      updated.title,
      updated.amount,
      updated.type,
      updated.category,
      updated.paymentMethod,
      updated.date,
      updated.notes,
      updated.createdAt,
      updated.updatedAt,
    ],
  ]);

  return jsonResponse_(true, 'Transaction updated successfully', updated);
}

function handleDeleteTransaction_(body, userId) {
  if (!body.transactionId) return jsonResponse_(false, 'transactionId is required', undefined, 'Validation error');
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.TRANSACTIONS);
  var rows = getUserTransactions_(userId);
  var rowIndex = -1;
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].transactionId === body.transactionId) {
      rowIndex = rows[i]._rowIndex;
      break;
    }
  }
  if (rowIndex === -1) return jsonResponse_(false, 'Transaction not found', undefined, 'Not found');
  sheet.deleteRow(rowIndex);
  return jsonResponse_(true, 'Transaction deleted successfully', { transactionId: body.transactionId });
}

function handleAddCategory_(body, userId) {
  if (!body.categoryName || String(body.categoryName).trim().length === 0) {
    return jsonResponse_(false, 'Category name is required', undefined, 'Validation error');
  }
  if (body.type !== 'Income' && body.type !== 'Expense') {
    return jsonResponse_(false, 'Category type must be Income or Expense', undefined, 'Validation error');
  }

  var existing = getUserCategories_(userId);
  var nameLower = String(body.categoryName).trim().toLowerCase();
  for (var i = 0; i < existing.length; i++) {
    if (String(existing[i].categoryName).toLowerCase() === nameLower && existing[i].type === body.type) {
      return jsonResponse_(false, 'Category already exists for this type', undefined, 'Duplicate category');
    }
  }

  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.CATEGORIES);
  var now = new Date().toISOString();
  var record = {
    categoryId: generateId_('CAT'),
    userId: userId,
    categoryName: String(body.categoryName).trim(),
    type: body.type,
    icon: String(body.icon || 'Tag').trim(),
    color: String(body.color || '#8B5CF6').trim(),
    createdAt: now,
  };

  sheet.appendRow([
    record.categoryId,
    record.userId,
    record.categoryName,
    record.type,
    record.icon,
    record.color,
    record.createdAt,
  ]);

  return jsonResponse_(true, 'Category added successfully', record);
}

function handleUpdateCategory_(body, userId) {
  if (!body.categoryId) return jsonResponse_(false, 'categoryId is required', undefined, 'Validation error');
  if (!body.categoryName || String(body.categoryName).trim().length === 0) {
    return jsonResponse_(false, 'Category name is required', undefined, 'Validation error');
  }
  if (body.type !== 'Income' && body.type !== 'Expense') {
    return jsonResponse_(false, 'Category type must be Income or Expense', undefined, 'Validation error');
  }

  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.CATEGORIES);
  var rows = getUserCategories_(userId);
  var target = null;
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].categoryId === body.categoryId) {
      target = rows[i];
      break;
    }
  }
  if (!target) return jsonResponse_(false, 'Category not found', undefined, 'Not found');

  var updated = {
    categoryId: target.categoryId,
    userId: userId,
    categoryName: String(body.categoryName).trim(),
    type: body.type,
    icon: String(body.icon || target.icon || 'Tag').trim(),
    color: String(body.color || target.color || '#8B5CF6').trim(),
    createdAt: target.createdAt || new Date().toISOString(),
  };

  sheet.getRange(target._rowIndex, 1, 1, HEADERS.Categories.length).setValues([
    [
      updated.categoryId,
      updated.userId,
      updated.categoryName,
      updated.type,
      updated.icon,
      updated.color,
      updated.createdAt,
    ],
  ]);

  return jsonResponse_(true, 'Category updated successfully', updated);
}

function handleDeleteCategory_(body, userId) {
  if (!body.categoryId) return jsonResponse_(false, 'categoryId is required', undefined, 'Validation error');
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.CATEGORIES);
  var rows = getUserCategories_(userId);
  var rowIndex = -1;
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].categoryId === body.categoryId) {
      rowIndex = rows[i]._rowIndex;
      break;
    }
  }
  if (rowIndex === -1) return jsonResponse_(false, 'Category not found', undefined, 'Not found');
  sheet.deleteRow(rowIndex);
  return jsonResponse_(true, 'Category deleted successfully', { categoryId: body.categoryId });
}

function handleSaveBudget_(body, userId) {
  var month = parseInt(body.month, 10);
  var year = parseInt(body.year, 10);
  if (!month || month < 1 || month > 12 || !year || year < 2000) {
    return jsonResponse_(false, 'Valid month (1-12) and year are required', undefined, 'Validation error');
  }

  var items = Array.isArray(body.budgets)
    ? body.budgets
    : [{ category: body.category || 'OVERALL', budgetAmount: body.budgetAmount }];

  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.BUDGETS);
  var existing = getUserBudgets_(userId);
  var now = new Date().toISOString();
  var saved = [];

  items.forEach(function (item) {
    var cat = String(item.category || 'OVERALL').trim();
    var amt = Number(item.budgetAmount);
    if (!isFinite(amt) || amt < 0) {
      throw new Error('Budget amount must be 0 or greater for ' + cat);
    }

    var match = null;
    for (var i = 0; i < existing.length; i++) {
      if (
        Number(existing[i].month) === month &&
        Number(existing[i].year) === year &&
        existing[i].category === cat
      ) {
        match = existing[i];
        break;
      }
    }

    if (match) {
      sheet
        .getRange(match._rowIndex, 1, 1, HEADERS.Budgets.length)
        .setValues([[match.budgetId, userId, month, year, cat, amt, match.createdAt || now, now]]);
      saved.push({ budgetId: match.budgetId, month: month, year: year, category: cat, budgetAmount: amt });
    } else {
      var newId = generateId_('BDG');
      sheet.appendRow([newId, userId, month, year, cat, amt, now, now]);
      saved.push({ budgetId: newId, month: month, year: year, category: cat, budgetAmount: amt });
    }
  });

  return jsonResponse_(true, 'Budget saved successfully', saved);
}

function handleUpdateSettings_(body, userId) {
  var settingsObj = body.settings || body;
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  var existing = readSheetObjects_(SHEET_NAMES.SETTINGS).filter(function (r) {
    return r.userId === userId;
  });

  var indexByKey = {};
  existing.forEach(function (r) {
    indexByKey[String(r.settingKey)] = r._rowIndex;
  });

  Object.keys(settingsObj).forEach(function (key) {
    if (key === 'action' || key === 'settings' || key === 'token') return;
    var val = String(settingsObj[key] === undefined ? '' : settingsObj[key]);
    if (indexByKey[key]) {
      sheet.getRange(indexByKey[key], 1, 1, 3).setValues([[userId, key, val]]);
    } else {
      sheet.appendRow([userId, key, val]);
    }
  });

  return jsonResponse_(true, 'Settings updated successfully', readSettingsMap_(userId));
}
