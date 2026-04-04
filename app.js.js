// assets/js/app.js
'use strict';

// ── API wrapper ───────────────────────────────────────────────
const API = {
  base: 'api',
  async call(endpoint, params = {}, method = 'GET', body = null) {
    const url = new URL(`${location.origin}/${this.base}/${endpoint}`);
    Object.entries(params).forEach(([k,v]) => url.searchParams.set(k, v));
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);
    const res  = await fetch(url, opts);
    const json = await res.json();
    if (!json.ok && json.error) throw new Error(json.error);
    return json;
  },
  login:   (d)     => API.call('auth.php',       { action:'login'  }, 'POST',   d),
  signup:  (d)     => API.call('auth.php',       { action:'signup' }, 'POST',   d),
  logout:  ()      => API.call('auth.php',       { action:'logout' }, 'POST'),
  me:      ()      => API.call('auth.php',       { action:'me'     }),
  listComplaints:    (p={})  => API.call('complaints.php', { action:'list',     ...p }),
  getComplaint:      (id)    => API.call('complaints.php', { action:'single',   id  }),
  createComplaint:   (d)     => API.call('complaints.php', { action:'create'        }, 'POST',   d),
  updateComplaint:   (id, d) => API.call('complaints.php', { action:'update',   id  }, 'PUT',    d),
  assignComplaint:   (id, d) => API.call('complaints.php', { action:'assign',   id  }, 'PUT',    d),
  feedbackComplaint: (id, d) => API.call('complaints.php', { action:'feedback', id  }, 'PUT',    d),
  rateComplaint:     (id, d) => API.call('complaints.php', { action:'rate',     id  }, 'PUT',    d),
  deleteComplaint:   (id)    => API.call('complaints.php', { action:'delete',   id  }, 'DELETE'  ),
  auditLog:          (d)     => API.call('users.php',      { action:'write-audit'   }, 'POST',   d),
  listUsers:   (p={}) => API.call('users.php', { action:'list',   ...p }),
  listAgents:  ()     => API.call('users.php', { action:'agents'       }),
  createUser:  (d)    => API.call('users.php', { action:'create'       }, 'POST',   d),
  updateUser:  (id,d) => API.call('users.php', { action:'update', id   }, 'PUT',    d),
  deleteUser:  (id)   => API.call('users.php', { action:'delete', id   }, 'DELETE'  ),
  getStats:        ()     => API.call('users.php', { action:'stats'        }),
  listAuditLog:    (p={}) => API.call('users.php', { action:'audit-log', ...p }),
  changePassword:  (d)    => API.call('auth.php',  { action:'change-password'  }, 'POST', d),
  forgotPassword:  (d)    => API.call('auth.php',  { action:'forgot-password'  }, 'POST', d),
  resetPassword:   (d)    => API.call('auth.php',  { action:'reset-password'   }, 'POST', d),
  updateProfile:   (d)    => API.call('auth.php',  { action:'update-profile'   }, 'POST', d),
  listCategories: () => API.call('categories.php', {}),
};

// ── App state ─────────────────────────────────────────────────
const State = {
  user:        null,
  page:        'login',
  activePage:  'dashboard',
  sidebarOpen: true,
  complaints:  [],
  users:       [],
  agents:      [],
  categories:  [],
  stats:       {},
  filters:     { status:'all', search:'' },
  userSearch:  '',
};

// ── Toast ─────────────────────────────────────────────────────
function toast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `show ${type}`;
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.className = ''; }, 3200);
}

// ── Password strength checker ─────────────────────────────────
function getPasswordStrength(password) {
  if (!password) return { score: 0, label: '', level: '' };
  let score = 0;
  if (password.length >= 6)             score++;
  if (password.length >= 10)            score++;
  if (/[A-Z]/.test(password))          score++;
  if (/[0-9]/.test(password))          score++;
  if (/[^A-Za-z0-9]/.test(password))   score++;
  if (score <= 1) return { score, label: 'Weak',   level: 'weak'   };
  if (score === 2) return { score, label: 'Fair',   level: 'fair'   };
  if (score === 3) return { score, label: 'Good',   level: 'good'   };
  return           { score, label: 'Strong', level: 'strong' };
}

function attachPasswordStrength(inputId, barId, labelId) {
  const input = document.getElementById(inputId);
  const bar   = document.getElementById(barId);
  const lbl   = document.getElementById(labelId);
  if (!input || !bar || !lbl) return;
  input.addEventListener('input', () => {
    const { level, label } = getPasswordStrength(input.value);
    bar.className  = 'strength-fill ' + (level || '');
    lbl.className  = 'strength-label ' + (level || '');
    lbl.textContent = label ? `Strength: ${label}` : '';
  });
}

function attachTogglePassword(btnId, inputId) {
  const btn   = document.getElementById(btnId);
  const input = document.getElementById(inputId);
  if (!btn || !input) return;
  btn.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type  = show ? 'text' : 'password';
    btn.textContent = show ? '🙈' : '👁';
  });
}

// ── Confirm dialog ────────────────────────────────────────────
function showConfirm(title, message, onConfirm) {
  document.getElementById('confirm-title').textContent   = title;
  document.getElementById('confirm-message').textContent = message;
  const overlay = document.getElementById('confirm-overlay');
  overlay.classList.add('open');
  const okBtn     = document.getElementById('confirm-ok');
  const cancelBtn = document.getElementById('confirm-cancel');
  const freshOk     = okBtn.cloneNode(true);
  const freshCancel = cancelBtn.cloneNode(true);
  okBtn.replaceWith(freshOk);
  cancelBtn.replaceWith(freshCancel);
  const close = () => overlay.classList.remove('open');
  document.getElementById('confirm-ok').addEventListener('click', () => { close(); onConfirm(); });
  document.getElementById('confirm-cancel').addEventListener('click', close);
}

// ── Router ────────────────────────────────────────────────────
function render() {
  const root = document.getElementById('root');
  if (State.page === 'login')           { root.innerHTML = renderLoginPage();          attachAuthHandlers();          return; }
  if (State.page === 'signup')          { root.innerHTML = renderSignupPage();         attachSignupHandlers();        return; }
  if (State.page === 'forgot-password') { root.innerHTML = renderForgotPasswordPage(); attachForgotHandlers();        return; }
  if (State.page === 'reset-password')  { root.innerHTML = renderResetPasswordPage();  attachResetHandlers();         return; }
  root.innerHTML = renderApp();
  attachAppHandlers();
  loadPageData();
}

// ── Shared helper: re-render full shell + reload data ─────────
function reRenderShell() {
  document.getElementById('root').innerHTML = renderApp();
  attachAppHandlers();
}

// ── LOGIN PAGE ────────────────────────────────────────────────
function renderLoginPage() {
  return `
  <div class="auth-wrap">
    <div class="auth-left">
      <div class="auth-brand">
        <div class="auth-logo"></div>
        <div>
          <div class="auth-brand-name">SoS CMS</div>
          <div class="auth-brand-sub">Complaint Management System</div>
        </div>
      </div>
      <h1 class="auth-headline">Your Voice,<br><span>Our Priority.</span></h1>
      <p class="auth-sub"> </p>
      <div class="auth-features">
        <div><div class="auth-feat-icon"></div><div class="auth-feat-title">Track Status</div><div class="auth-feat-desc">Real-time updates</div></div>
        <div><div class="auth-feat-icon"></div><div class="auth-feat-title">Get Feedback</div><div class="auth-feat-desc">Direct responses</div></div>
        <div><div class="auth-feat-icon"></div><div class="auth-feat-title">Fast Resolution</div><div class="auth-feat-desc">Priority handling</div></div>
      </div>
    </div>
    <div class="auth-right">
      <div class="auth-box">
        <h2>Welcome back</h2>
        <p>Sign in to your account to continue</p>
        <div id="auth-alert"></div>
        <div class="form-group">
          <label class="form-label">Email Address</label>
          <input id="login-email" type="email" class="form-input" placeholder="you@example.com" autocomplete="email">
        </div>
        <div class="form-group">
          <label class="form-label">Password</label>
          <div style="position:relative">
            <input id="login-pass" type="password" class="form-input" placeholder="••••••••" style="padding-right:42px">
            <button id="toggle-login-pass" type="button" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;font-size:16px;color:#8898bb;">👁</button>
          </div>
          <div class="strength-wrap" style="margin-top:6px">
            <div class="strength-track"><div class="strength-fill" id="login-strength-bar"></div></div>
            <span class="strength-label" id="login-strength-label"></span>
          </div>
        </div>
        <button id="login-btn" class="btn btn-primary btn-full" style="margin-top:6px">Sign In</button>
        <p style="text-align:center;margin-top:12px;font-size:13px">
          <a href="#" id="go-forgot" style="color:var(--text-muted)">Forgot your password?</a>
        </p>
        <p style="text-align:center;margin-top:8px;font-size:14px;color:var(--text-muted)">
          Don't have an account? <a href="#" id="go-signup" style="color:var(--red);font-weight:600">Create one</a>
        </p>
        
      </div>
    </div>
  </div>`;
}

// ── SIGNUP PAGE ───────────────────────────────────────────────
function renderSignupPage() {
  return `
  <div class="auth-wrap">
    <div class="auth-left">
      <div class="auth-brand">
        <div class="auth-logo"></div>
        <div>
          <div class="auth-brand-name">SoS CMS</div>
          <div class="auth-brand-sub">Complaint Management System</div>
        </div>
      </div>
      <h1 class="auth-headline">Join Our<br><span>Community.</span></h1>
      <p class="auth-sub">Create a free account to submit and track your complaints.</p>
    </div>
    <div class="auth-right">
      <div class="auth-box">
        <h2>Create account</h2>
        <p>Fill in your details to get started</p>
        <div id="auth-alert"></div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Full Name *</label>
            <input id="su-name" type="text" class="form-input" placeholder="Jane Doe">
          </div>
          <div class="form-group">
            <label class="form-label">Phone</label>
            <input id="su-phone" type="tel" class="form-input" placeholder="+254 700 000000">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Email Address *</label>
          <input id="su-email" type="email" class="form-input" placeholder="you@example.com">
        </div>
        <div class="form-group">
          <label class="form-label">Department / Area</label>
          <input id="su-dept" type="text" class="form-input" placeholder="e.g. Westlands, Nairobi">
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Password *</label>
            <div style="position:relative">
              <input id="su-pass" type="password" class="form-input" placeholder="Min 6 characters" style="padding-right:42px">
              <button id="toggle-su-pass" type="button" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;font-size:16px;color:#8898bb;">👁</button>
            </div>
            <div class="strength-wrap" style="margin-top:6px">
              <div class="strength-track"><div class="strength-fill" id="su-strength-bar"></div></div>
              <span class="strength-label" id="su-strength-label"></span>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Confirm Password *</label>
            <div style="position:relative">
              <input id="su-pass2" type="password" class="form-input" placeholder="Repeat password" style="padding-right:42px">
              <button id="toggle-su-pass2" type="button" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;font-size:16px;color:#8898bb;">👁</button>
            </div>
          </div>
        </div>
        <button id="signup-btn" class="btn btn-primary btn-full" style="margin-top:6px">Create Account</button>
        <p style="text-align:center;margin-top:18px;font-size:14px;color:var(--text-muted)">
          Already have an account? <a href="#" id="go-login" style="color:var(--red);font-weight:600">Sign in</a>
        </p>
      </div>
    </div>
  </div>`;
}

function attachAuthHandlers() {
  document.getElementById('go-signup')?.addEventListener('click', e => { e.preventDefault(); State.page = 'signup'; render(); });
  document.getElementById('go-forgot')?.addEventListener('click', e => { e.preventDefault(); State.page = 'forgot-password'; render(); });
  document.getElementById('login-btn')?.addEventListener('click', doLogin);
  document.getElementById('login-pass')?.addEventListener('keydown', e => e.key === 'Enter' && doLogin());
  attachPasswordStrength('login-pass', 'login-strength-bar', 'login-strength-label');
  attachTogglePassword('toggle-login-pass', 'login-pass');
}

function attachSignupHandlers() {
  document.getElementById('go-login')?.addEventListener('click', e => { e.preventDefault(); State.page = 'login'; render(); });
  document.getElementById('signup-btn')?.addEventListener('click', doSignup);
  attachPasswordStrength('su-pass', 'su-strength-bar', 'su-strength-label');
  attachTogglePassword('toggle-su-pass',  'su-pass');
  attachTogglePassword('toggle-su-pass2', 'su-pass2');
}

// ── FORGOT PASSWORD PAGE ──────────────────────────────────────
function renderForgotPasswordPage() {
  return `
  <div class="auth-wrap">
    <div class="auth-left">
      <div class="auth-brand">
        <div class="auth-logo"></div>
        <div>
          <div class="auth-brand-name">SoS CMS</div>
          <div class="auth-brand-sub">Complaint Management System</div>
        </div>
      </div>
      <h1 class="auth-headline">Reset Your<br><span>Password.</span></h1>
      <p class="auth-sub">Enter your email and we'll send you a reset link.</p>
    </div>
    <div class="auth-right">
      <div class="auth-box">
        <h2>Forgot password</h2>
        <p>We'll email you a link to reset your password</p>
        <div id="auth-alert"></div>
        <div class="form-group">
          <label class="form-label">Email Address</label>
          <input id="forgot-email" type="email" class="form-input" placeholder="you@example.com" autocomplete="email">
        </div>
        <button id="forgot-btn" class="btn btn-primary btn-full" style="margin-top:6px">Send Reset Link</button>
        <p style="text-align:center;margin-top:18px;font-size:14px;color:var(--text-muted)">
          Remembered it? <a href="#" id="go-login-from-forgot" style="color:var(--red);font-weight:600">Sign in</a>
        </p>
      </div>
    </div>
  </div>`;
}

function attachForgotHandlers() {
  document.getElementById('go-login-from-forgot')?.addEventListener('click', e => { e.preventDefault(); State.page = 'login'; render(); });
  document.getElementById('forgot-btn')?.addEventListener('click', doForgotPassword);
  document.getElementById('forgot-email')?.addEventListener('keydown', e => e.key === 'Enter' && doForgotPassword());
}

async function doForgotPassword() {
  const email   = document.getElementById('forgot-email').value.trim();
  const alertEl = document.getElementById('auth-alert');
  alertEl.innerHTML = '';
  if (!email) { alertEl.innerHTML = `<div class="alert alert-error">Please enter your email address.</div>`; return; }
  const btn = document.getElementById('forgot-btn');
  btn.innerHTML = '<span class="spinner"></span> Sending…';
  btn.disabled  = true;
  try {
    await API.forgotPassword({ email });
    alertEl.innerHTML = `<div class="alert alert-success">If that email exists, a reset link has been sent. Check your inbox.</div>`;
    document.getElementById('forgot-email').value = '';
  } catch(e) {
    alertEl.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
  } finally {
    btn.innerHTML = 'Send Reset Link';
    btn.disabled  = false;
  }
}

// ── RESET PASSWORD PAGE ───────────────────────────────────────
function renderResetPasswordPage() {
  const params = new URLSearchParams(location.search);
  const token  = params.get('token') || '';
  return `
  <div class="auth-wrap">
    <div class="auth-left">
      <div class="auth-brand">
        <div class="auth-logo"></div>
        <div>
          <div class="auth-brand-name">SoS CMS</div>
          <div class="auth-brand-sub">Complaint Management System</div>
        </div>
      </div>
      <h1 class="auth-headline">Choose a<br><span>New Password.</span></h1>
      <p class="auth-sub">Pick something strong and memorable.</p>
    </div>
    <div class="auth-right">
      <div class="auth-box">
        <h2>Reset password</h2>
        <p>Enter your new password below</p>
        <div id="auth-alert"></div>
        <input type="hidden" id="reset-token" value="${escHtml(token)}">
        <div class="form-group">
          <label class="form-label">New Password</label>
          <div style="position:relative">
            <input id="reset-pass" type="password" class="form-input" placeholder="Min 6 characters" style="padding-right:42px">
            <button id="toggle-reset-pass" type="button" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;font-size:16px;color:#8898bb;">👁</button>
          </div>
          <div class="strength-wrap" style="margin-top:6px">
            <div class="strength-track"><div class="strength-fill" id="reset-strength-bar"></div></div>
            <span class="strength-label" id="reset-strength-label"></span>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Confirm New Password</label>
          <div style="position:relative">
            <input id="reset-pass2" type="password" class="form-input" placeholder="Repeat password" style="padding-right:42px">
            <button id="toggle-reset-pass2" type="button" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;font-size:16px;color:#8898bb;">👁</button>
          </div>
        </div>
        <button id="reset-btn" class="btn btn-primary btn-full" style="margin-top:6px">Reset Password</button>
        <p style="text-align:center;margin-top:18px;font-size:14px;color:var(--text-muted)">
          <a href="#" id="go-login-from-reset" style="color:var(--red);font-weight:600">Back to sign in</a>
        </p>
      </div>
    </div>
  </div>`;
}

function attachResetHandlers() {
  document.getElementById('go-login-from-reset')?.addEventListener('click', e => { e.preventDefault(); State.page = 'login'; render(); });
  document.getElementById('reset-btn')?.addEventListener('click', doResetPassword);
  attachPasswordStrength('reset-pass', 'reset-strength-bar', 'reset-strength-label');
  attachTogglePassword('toggle-reset-pass',  'reset-pass');
  attachTogglePassword('toggle-reset-pass2', 'reset-pass2');
}

async function doResetPassword() {
  const token    = document.getElementById('reset-token').value;
  const password = document.getElementById('reset-pass').value;
  const confirm  = document.getElementById('reset-pass2').value;
  const alertEl  = document.getElementById('auth-alert');
  alertEl.innerHTML = '';

  if (!token)            { alertEl.innerHTML = `<div class="alert alert-error">Invalid or missing reset token. Please request a new link.</div>`; return; }
  if (!password)         { alertEl.innerHTML = `<div class="alert alert-error">Please enter a new password.</div>`; return; }
  if (password.length < 6) { alertEl.innerHTML = `<div class="alert alert-error">Password must be at least 6 characters.</div>`; return; }
  if (password !== confirm)  { alertEl.innerHTML = `<div class="alert alert-error">Passwords do not match.</div>`; return; }

  const btn = document.getElementById('reset-btn');
  btn.innerHTML = '<span class="spinner"></span> Resetting…';
  btn.disabled  = true;
  try {
    await API.resetPassword({ token, password });
    alertEl.innerHTML = `<div class="alert alert-success">Password reset! Redirecting to sign in…</div>`;
    setTimeout(() => { State.page = 'login'; render(); }, 2000);
  } catch(e) {
    alertEl.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
  } finally {
    btn.innerHTML = 'Reset Password';
    btn.disabled  = false;
  }
}

async function doLogin() {
  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-pass').value;
  const alertEl  = document.getElementById('auth-alert');
  alertEl.innerHTML = '';
  if (!email || !password) { alertEl.innerHTML = `<div class="alert alert-error">Please fill in all fields.</div>`; return; }
  if (password.length < 6) { alertEl.innerHTML = `<div class="alert alert-error">Password must be at least 6 characters.</div>`; return; }
  document.getElementById('login-btn').innerHTML = '<span class="spinner"></span> Signing in…';
  try {
    const res = await API.login({ email, password });
    State.user = res.user; State.page = 'app';
    render();
    toast(`Welcome back, ${State.user.full_name}!`);
  } catch(e) {
    alertEl.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    document.getElementById('login-btn').textContent = 'Sign In';
  }
}

async function doSignup() {
  const alertEl    = document.getElementById('auth-alert');
  alertEl.innerHTML = '';
  const full_name  = document.getElementById('su-name').value.trim();
  const email      = document.getElementById('su-email').value.trim();
  const password   = document.getElementById('su-pass').value;
  const pass2      = document.getElementById('su-pass2').value;
  const department = document.getElementById('su-dept').value.trim();
  const phone      = document.getElementById('su-phone').value.trim();
  if (!full_name || !email || !password) { alertEl.innerHTML = `<div class="alert alert-error">Name, email and password are required.</div>`; return; }
  if (password.length < 6) { alertEl.innerHTML = `<div class="alert alert-error">Password must be at least 6 characters long.</div>`; return; }
  const { level } = getPasswordStrength(password);
  if (level === 'weak') { alertEl.innerHTML = `<div class="alert alert-error">Password is too weak. Add uppercase letters, numbers or special characters.</div>`; return; }
  if (password !== pass2) { alertEl.innerHTML = `<div class="alert alert-error">Passwords do not match.</div>`; return; }
  document.getElementById('signup-btn').innerHTML = '<span class="spinner"></span> Creating…';
  try {
    const res = await API.signup({ full_name, email, password, department, phone });
    State.user = res.user; State.page = 'app';
    render();
    toast(`Welcome, ${State.user.full_name}!`);
  } catch(e) {
    alertEl.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    document.getElementById('signup-btn').textContent = 'Create Account';
  }
}

// ── APP SHELL ─────────────────────────────────────────────────
function renderApp() {
  const u     = State.user;
  const role  = u.role;
  const pages = getNavItems(role);
  const isMobile = window.innerWidth <= 768;
  const navHTML = pages.map(p => `
    <div class="nav-item ${State.activePage === p.id ? 'active' : ''}" data-page="${p.id}" title="${p.label}">
      <span class="nav-icon">${p.icon}</span>
      <span class="nav-label">${p.label}</span>
      ${p.badge ? `<span class="nav-badge">${p.badge}</span>` : ''}
    </div>`).join('');

  // On mobile, always collapsed; on desktop, respect State.sidebarOpen
  const sidebarCollapsed = isMobile ? true : !State.sidebarOpen;
  const mainExpanded     = isMobile ? true : !State.sidebarOpen;

  return `
  <div class="app-layout">
    <aside class="sidebar ${sidebarCollapsed ? 'collapsed' : ''}" id="sidebar">
      <div class="sidebar-header">
        <div class="sidebar-logo">🚨</div>
        <span class="sidebar-name"><span>SoS</span> CMS</span>
      </div>
      <nav class="sidebar-nav" id="sidebar-nav">${navHTML}</nav>
      <div class="sidebar-footer">
        <div class="sidebar-user">
          <div class="user-avatar ${role}">${u.avatar}</div>
          <div class="sidebar-user-info">
            <div class="sidebar-user-name">${escHtml(u.full_name)}</div>
            <div class="sidebar-user-role">${role}</div>
          </div>
        </div>
        <button id="logout-btn" class="btn btn-danger btn-sm" style="margin-top:10px;width:100%" title="Sign Out">Sign Out</button>
      </div>
    </aside>
    <div class="main-content ${mainExpanded ? 'expanded' : ''}" id="main-wrap">
      <header class="topbar">
        <div class="topbar-left">
          <button class="sidebar-toggle" id="toggle-sidebar">☰</button>
          <span class="breadcrumb"><span>SoS</span> / ${escHtml(pages.find(p => p.id === State.activePage)?.label || 'Dashboard')}</span>
        </div>
        <div class="topbar-right">
          <button id="theme-toggle" class="theme-btn" title="Toggle theme">${document.body.classList.contains('light') ? '🌙' : '☀️'}</button>
          <span class="role-badge ${role}">${role}</span>
          <span class="topbar-username">${escHtml(u.full_name)}</span>
        </div>
      </header>
      <main class="page-content" id="page-content"></main>
    </div>
  </div>
  `;
}

function getNavItems(role) {
  const openCount = State.complaints.filter(c => c.status === 'open').length;
  if (role === 'admin') return [
    { id: 'dashboard',    icon: '⊞',  label: 'Dashboard' },
    { id: 'complaints',   icon: '📋', label: 'All Complaints', badge: openCount || '' },
    { id: 'new-complaint',icon: '✚',  label: 'New Complaint' },
    { id: 'users',        icon: '👥', label: 'User Management' },
    { id: 'create-staff', icon: '➕', label: 'Create Staff' },
    { id: 'reports',      icon: '📊', label: 'Reports' },
    { id: 'my-account',   icon: '🔒', label: 'My Account' },
  ];
  if (role === 'agent') return [
    { id: 'dashboard',  icon: '⊞',  label: 'Dashboard' },
    { id: 'complaints', icon: '📋', label: 'My Assigned', badge: openCount || '' },
    { id: 'reports',    icon: '📊', label: 'Reports' },
    { id: 'my-account', icon: '🔒', label: 'My Account' },
  ];
  return [
    { id: 'dashboard',    icon: '⊞',  label: 'Dashboard' },
    { id: 'complaints',   icon: '📋', label: 'My Complaints' },
    { id: 'new-complaint',icon: '✚',  label: 'New Complaint' },
    { id: 'my-feedback',  icon: '💬', label: 'My Feedback' },
    { id: 'reports',      icon: '📊', label: 'Reports' },
    { id: 'my-account',   icon: '🔒', label: 'My Account' },
  ];
}

function attachAppHandlers() {
  // Sidebar toggle
  document.getElementById('toggle-sidebar').addEventListener('click', () => {
    const isMobile = window.innerWidth <= 768;
    if (isMobile) {
      // On mobile toggle the icon-bar visibility
      document.getElementById('sidebar').classList.toggle('collapsed');
      document.getElementById('main-wrap').classList.toggle('expanded');
    } else {
      State.sidebarOpen = !State.sidebarOpen;
      document.getElementById('sidebar').classList.toggle('collapsed', !State.sidebarOpen);
      document.getElementById('main-wrap').classList.toggle('expanded', !State.sidebarOpen);
    }
  });

  // Nav clicks — full re-render so active state + sidebar update
  document.getElementById('sidebar-nav').addEventListener('click', e => {
    const item = e.target.closest('.nav-item'); if (!item) return;
    if (item.dataset.page !== 'users') State.userSearch = ''; // reset search when leaving users page
    State.activePage = item.dataset.page;
    State.filters    = { status: 'all', search: '' };
    reRenderShell();
    loadPageData();
  });

  // Logout
  document.getElementById('logout-btn').addEventListener('click', async () => {
    await API.logout().catch(() => {});
    State.user = null; State.page = 'login'; render();
  });

  // Theme toggle
  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    document.body.classList.toggle('light');
    localStorage.setItem('theme', document.body.classList.contains('light') ? 'light' : 'dark');
    reRenderShell();
    loadPageData();
  });
}

async function loadPageData() {
  const pc = document.getElementById('page-content');
  pc.innerHTML = '<div style="padding:40px;text-align:center"><span class="spinner"></span></div>';
  try {
    switch (State.activePage) {
      case 'dashboard':     await renderDashboard(pc);   break;
      case 'complaints':    await renderComplaints(pc);  break;
      case 'new-complaint': renderNewComplaint(pc);      break;
      case 'users':         await renderUsers(pc);       break;
      case 'create-staff':  renderCreateStaff(pc);       break;
      case 'reports':       await renderReports(pc);     break;
      case 'my-feedback':   await renderMyFeedback(pc);  break;
      case 'audit-log':     await renderAuditLog(pc);    break;
      case 'my-account':    renderMyAccount(pc);         break;
    }
  } catch(e) {
    pc.innerHTML = `<div class="alert alert-error" style="margin:20px">${e.message}</div>`;
  }
}

// ── DASHBOARD ─────────────────────────────────────────────────
async function renderDashboard(el) {
  const [statsRes, listRes] = await Promise.all([API.getStats(), API.listComplaints({ limit: 6 })]);
  State.stats      = statsRes;
  State.complaints = listRes.complaints || [];
  const s    = statsRes;
  const role = State.user.role;
  const rows = State.complaints.slice(0, 6).map(c => complaintRow(c)).join('');

  el.innerHTML = `
  <div class="page-header">
    <h1 class="page-title">Dashboard</h1>
    <p class="page-subtitle">Welcome back, ${escHtml(State.user.full_name)}</p>
  </div>
  <div class="stats-grid">
    <div class="stat-card red">
      <div class="stat-icon">📋</div><div class="stat-value">${s.total || 0}</div><div class="stat-label">Total</div>
    </div>
 
    <div class="stat-card amber">
      <div class="stat-icon">🟡</div><div class="stat-value">${s.open || 0}</div><div class="stat-label">Open</div>
    </div>
    <div class="stat-card blue">
      <div class="stat-icon">🔄</div><div class="stat-value">${s.in_progress || 0}</div><div class="stat-label">In Progress</div>
    </div>
    <div class="stat-card green">
      <div class="stat-icon">✅</div><div class="stat-value">${s.resolved || 0}</div><div class="stat-label">Resolved</div>
    </div>
    ${role === 'admin' ? `
    <div class="stat-card blue" style="grid-column:span 2">
      <div class="stat-icon">👥</div><div class="stat-value">${s.total_users || 0}</div><div class="stat-label">Active Users</div>
    </div>
    <div class="stat-card purple" style="grid-column:span 2">
      <div class="stat-icon">🤝</div><div class="stat-value">${s.total_agents || 0}</div><div class="stat-label">Active Agents</div>
    </div>` : ''}
  </div>
  <div class="card">
    <div class="card-header">
      <span class="card-title">Recent Complaints</span>
      <button class="btn btn-ghost btn-sm" id="view-all-btn">View all →</button>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Ref #</th><th>Title</th><th>Category</th><th>Priority</th><th>Status</th><th>Date</th><th></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="7"><div class="empty-state"><p>No complaints yet.</p></div></td></tr>'}</tbody>
      </table>
    </div>
  </div>`;

  el.querySelector('#view-all-btn').addEventListener('click', () => {
    State.activePage = 'complaints';
    reRenderShell();
    loadPageData();
  });
  attachRowClicks(el);
}

// ── COMPLAINTS LIST ───────────────────────────────────────────
async function renderComplaints(el) {
  const params = { action: 'list' };
  if (State.filters.status !== 'all') params.status = State.filters.status;
  if (State.filters.search)           params.search = State.filters.search;
  const res = await API.listComplaints(params);
  State.complaints = res.complaints || [];

  el.innerHTML = `
  <div class="page-header">
    <h1 class="page-title">${State.user.role === 'user' ? 'My Complaints' : 'All Complaints'}</h1>
    <p class="page-subtitle">${State.complaints.length} complaint${State.complaints.length !== 1 ? 's' : ''} found</p>
  </div>
  <div class="filter-bar">
    <div class="search-box">
      <span>🔍</span>
      <input id="search-input" type="text" placeholder="Search by title, ref or category…" value="${escHtml(State.filters.search)}">
    </div>
    <div class="filter-tabs">
      ${['all','open','in_progress','resolved','closed'].map(s => `
        <button class="filter-tab ${State.filters.status === s ? 'active' : ''}" data-status="${s}">
          ${s === 'all' ? 'All' : statusLabel(s)}
        </button>`).join('')}
    </div>
    ${State.user.role === 'user' ? `<button class="btn btn-primary btn-sm" id="new-complaint-btn">+ New Complaint</button>` : ''}
  </div>
  <div class="card">
    <div class="table-wrap">
      <table>
        <thead><tr>
          <th>Ref #</th><th>Title</th>
          ${State.user.role !== 'user' ? '<th>Submitted By</th>' : ''}
          <th>Category</th><th>Priority</th><th>Status</th><th>Assigned</th><th>Date</th><th></th>
        </tr></thead>
        <tbody>
          ${State.complaints.length
            ? State.complaints.map(c => complaintRow(c, State.user.role !== 'user')).join('')
            : `<tr><td colspan="9"><div class="empty-state"><div class="empty-icon">📭</div><h3>No complaints found</h3><p>Try adjusting your filters.</p></div></td></tr>`}
        </tbody>
      </table>
    </div>
  </div>`;

  // ── Search: only refresh tbody — input keeps focus ──
  async function refreshComplaintsTable() {
    const params = { action: 'list' };
    if (State.filters.status !== 'all') params.status = State.filters.status;
    if (State.filters.search)           params.search = State.filters.search;
    const res = await API.listComplaints(params);
    State.complaints = res.complaints || [];
    const tbody = el.querySelector('tbody');
    const subtitle = el.querySelector('.page-subtitle');
    if (tbody) {
      if (State.complaints.length) {
        tbody.innerHTML = State.complaints.map(c => complaintRow(c, State.user.role !== 'user')).join('');
      } else {
        tbody.innerHTML = `<tr><td colspan="9"><div class="empty-state"><div class="empty-icon">📭</div><h3>No complaints found</h3><p>Try adjusting your filters.</p></div></td></tr>`;
      }
      attachRowClicks(el);
    }
    if (subtitle) subtitle.textContent = `${State.complaints.length} complaint${State.complaints.length !== 1 ? 's' : ''} found`;
  }

  let debounce;
  el.querySelector('#search-input')?.addEventListener('input', e => {
    clearTimeout(debounce);
    State.filters.search = e.target.value; // store immediately so value isn't lost
    debounce = setTimeout(() => refreshComplaintsTable(), 300);
  });
  el.querySelectorAll('.filter-tab').forEach(btn => {
    btn.addEventListener('click', async () => {
      State.filters.status = btn.dataset.status;
      // Update active tab UI without full re-render
      el.querySelectorAll('.filter-tab').forEach(b => b.classList.toggle('active', b.dataset.status === btn.dataset.status));
      await refreshComplaintsTable();
    });
  });
  el.querySelector('#new-complaint-btn')?.addEventListener('click', () => {
    State.activePage = 'new-complaint';
    reRenderShell();
    loadPageData();
  });
  attachRowClicks(el);
}

function complaintRow(c, showSubmitter = false) {
  const priorityColors = { low:'#6b7280', medium:'var(--amber)', high:'#ef4444', critical:'#dc2626' };
  return `
  <tr class="complaint-row" data-id="${c.id}">
    <td class="ref-cell">${escHtml(c.ref_no)}</td>
    <td><div class="title-cell">${escHtml(c.title)}</div></td>
    ${showSubmitter ? `<td class="dim-cell">${escHtml(c.user_name || '—')}</td>` : ''}
    <td class="dim-cell">${escHtml(c.category_name || '—')}</td>
    <td>
      <span class="priority-dot" style="background:${priorityColors[c.priority] || '#fff'}"></span>
      <span style="font-size:12px;font-weight:600;color:${priorityColors[c.priority]};text-transform:capitalize">${c.priority}</span>
    </td>
    <td><span class="status-badge ${c.status}">${statusLabel(c.status)}</span></td>
    <td class="dim-cell">${escHtml(c.agent_name || '—')}</td>
    <td class="date-cell">${(c.created_at || '').slice(0, 10)}</td>
    <td><button class="btn btn-ghost btn-sm view-btn" data-id="${c.id}">View</button></td>
  </tr>`;
}

function attachRowClicks(el) {
  el.querySelectorAll('.complaint-row, .view-btn').forEach(el => {
    el.addEventListener('click', e => {
      const id = parseInt(e.currentTarget.dataset.id);
      if (!isNaN(id)) openComplaintModal(id);
    });
  });
}

// ── COMPLAINT MODAL ───────────────────────────────────────────
async function openComplaintModal(id) {
  const overlay = document.getElementById('modal-overlay');
  const box     = document.getElementById('modal-box');
  box.innerHTML = '<div style="padding:40px;text-align:center"><span class="spinner"></span></div>';
  overlay.classList.add('open');

  const [res, agentsRes] = await Promise.all([API.getComplaint(id), API.listAgents()]);
  const c      = res.complaint;
  const agents = agentsRes.agents || [];
  const role   = State.user.role;
  const canManage = role === 'admin' || role === 'agent';
  const isOwner   = c.user_id === State.user.id;

  box.innerHTML = `
  <div class="modal-header">
    <div>
      <div class="modal-ref">${escHtml(c.ref_no)}</div>
      <div class="modal-title">${escHtml(c.title)}</div>
    </div>
    <button class="modal-close" id="close-modal">✕</button>
  </div>
  <div class="modal-body">
    <div class="detail-grid">
      <div class="detail-item"><div class="detail-key">Category</div><div class="detail-val">${escHtml(c.category_name)}</div></div>
      <div class="detail-item"><div class="detail-key">Priority</div><div class="detail-val" style="text-transform:capitalize">${c.priority}</div></div>
      <div class="detail-item"><div class="detail-key">Submitted By</div><div class="detail-val">${escHtml(c.user_name || '—')}</div></div>
      <div class="detail-item"><div class="detail-key">Assigned To</div><div class="detail-val">${escHtml(c.agent_name || 'Unassigned')}</div></div>
      <div class="detail-item"><div class="detail-key">Created</div><div class="detail-val">${(c.created_at || '').slice(0,10)}</div></div>
      <div class="detail-item"><div class="detail-key">Updated</div><div class="detail-val">${(c.updated_at || '').slice(0,10)}</div></div>
    </div>
    <div class="desc-block">
      <label>Description</label>
      <p>${escHtml(c.description)}</p>
    </div>
    <div class="section-label">Status</div>
    <div class="status-pills">
      ${['open','in_progress','resolved','closed'].map(s => `
        <button class="status-pill ${c.status === s ? 'active-' + s : ''}" data-status="${s}"
          ${!canManage ? 'disabled style="opacity:.45;cursor:default"' : ''}>${statusLabel(s)}</button>`).join('')}
    </div>
    ${role === 'admin' ? `
    <div class="section-label">Assign to Agent</div>
    <div class="assign-row">
      <select class="form-select" id="agent-select">
        <option value="">Select agent…</option>
        ${agents.map(a => `<option value="${a.id}" ${c.assigned_to == a.id ? 'selected' : ''}>${escHtml(a.full_name)} — ${escHtml(a.department || '')}</option>`).join('')}
      </select>
      <button class="btn btn-primary btn-sm" id="assign-btn">Assign</button>
    </div>` : ''}
    ${canManage ? `
    <div class="section-label">Send Feedback to User</div>
    <div style="margin-bottom:16px">
      <textarea class="form-textarea" id="feedback-text" placeholder="Write official response or resolution details…">${escHtml(c.feedback || '')}</textarea>
      <button class="btn btn-primary btn-sm" style="margin-top:8px" id="send-feedback-btn">✉ Send Feedback & Mark Resolved</button>
    </div>` : ''}
    ${isOwner ? `
    <div class="section-label">Official Feedback</div>
    ${c.feedback
      ? `<div class="feedback-received"><label>✅ Response from ${escHtml(c.agent_name || 'Staff')}</label><p>${escHtml(c.feedback)}</p></div>`
      : `<div class="feedback-empty">⏳ No feedback yet — staff will respond once your complaint is reviewed.</div>`}` : ''}
    ${isOwner && c.status === 'resolved' && c.feedback ? `
    <div class="section-label">Rate This Resolution</div>
    <div class="star-rating" id="star-area">
      ${[1,2,3,4,5].map(n => `<button class="star ${(c.rating || 0) >= n ? 'lit' : ''}" data-n="${n}">⭐</button>`).join('')}
      ${c.rating ? `<span style="font-size:13px;color:var(--amber);margin-left:6px">${c.rating}/5 — Thank you!</span>`
                 : `<span style="font-size:12px;color:var(--text-muted);margin-left:6px">Tap a star to rate</span>`}
    </div>` : ''}
    ${c.activity && c.activity.length ? `
    <div style="margin-top:16px">
      <div class="section-label">Activity Log</div>
      <div class="activity-log">
        ${c.activity.map(a => `
        <div class="activity-item">
          <div class="activity-dot"></div>
          <div>
            <div><strong>${escHtml(a.actor_name)}</strong> <span style="color:var(--text-dim)">${escHtml(a.action)}</span></div>
            ${a.note ? `<div style="font-size:12px;color:var(--text-muted);margin-top:2px">${escHtml(a.note)}</div>` : ''}
            <div style="font-size:11px;color:var(--text-muted);margin-top:3px;font-family:monospace">${a.created_at}</div>
          </div>
        </div>`).join('')}
      </div>
    </div>` : ''}
  </div>
  <div class="modal-footer">
    ${role === 'admin' ? `<button class="btn btn-danger btn-sm" id="delete-complaint-btn" style="margin-right:auto">🗑 Delete Complaint</button>` : ''}
    <button class="btn btn-ghost btn-sm" id="close-modal-2">Close</button>
  </div>`;

  document.getElementById('close-modal').addEventListener('click',   closeModal);
  document.getElementById('close-modal-2').addEventListener('click', closeModal);
  overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });

  if (canManage) {
    box.querySelectorAll('.status-pill').forEach(pill => {
      pill.addEventListener('click', async () => {
        await API.updateComplaint(id, { status: pill.dataset.status });
        toast(`Status updated to ${statusLabel(pill.dataset.status)}`);
        await openComplaintModal(id);
        loadPageData();
      });
    });
  }

  box.querySelector('#assign-btn')?.addEventListener('click', async () => {
    const agentId = document.getElementById('agent-select').value;
    if (!agentId) { toast('Please select an agent first', 'error'); return; }
    await API.assignComplaint(id, { agent_id: agentId });
    toast('Complaint assigned successfully!');
    await openComplaintModal(id);
    loadPageData();
  });

  box.querySelector('#send-feedback-btn')?.addEventListener('click', async () => {
    const feedback = document.getElementById('feedback-text').value.trim();
    if (!feedback) { toast('Please write feedback before sending', 'error'); return; }
    await API.feedbackComplaint(id, { feedback });
    toast('Feedback sent & complaint marked as resolved!');
    await openComplaintModal(id);
    loadPageData();
  });

  box.querySelector('#delete-complaint-btn')?.addEventListener('click', () => {
    showConfirm('Delete Complaint', `Permanently delete ${c.ref_no}? This cannot be undone.`, async () => {
      await API.deleteComplaint(id);
      // Audit log is now written server-side in complaints.php
      closeModal();
      toast('Complaint deleted successfully.', 'info');
      loadPageData();
    });
  });

  const starArea = box.querySelector('#star-area');
  if (starArea) {
    starArea.querySelectorAll('.star').forEach(star => {
      star.addEventListener('mouseenter', () => {
        const n = parseInt(star.dataset.n);
        starArea.querySelectorAll('.star').forEach(s => s.classList.toggle('lit', parseInt(s.dataset.n) <= n));
      });
      star.addEventListener('click', async () => {
        await API.rateComplaint(id, { rating: parseInt(star.dataset.n) });
        toast(`Rated ${star.dataset.n}/5 — thank you for your feedback!`);
        await openComplaintModal(id);
        loadPageData();
      });
    });
    starArea.addEventListener('mouseleave', () => {
      starArea.querySelectorAll('.star').forEach(s => s.classList.toggle('lit', parseInt(s.dataset.n) <= (c.rating || 0)));
    });
  }
}

function closeModal() {
  document.getElementById('modal-overlay')?.classList.remove('open');
}

// ── NEW COMPLAINT ─────────────────────────────────────────────
function renderNewComplaint(el) {
  el.innerHTML = `
  <div class="page-header">
    <h1 class="page-title">Submit New Complaint</h1>
    <p class="page-subtitle">Provide details and we'll route it to the right team.</p>
  </div>
  <div class="card" style="max-width:640px">
    <div class="card-body">
      <div id="new-alert"></div>
      <div class="form-group">
        <label class="form-label">Complaint Title *</label>
        <input id="nc-title" type="text" class="form-input" placeholder="Brief summary of your issue">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Category *</label>
          <select id="nc-category" class="form-select">
            <option value="">Select category…</option>
            ${State.categories.map(c => `<option value="${c.id}">${escHtml(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Priority</label>
          <select id="nc-priority" class="form-select">
            <option value="low">🟢 Low</option>
            <option value="medium" selected>🟡 Medium</option>
            <option value="high">🔴 High</option>
            <option value="critical">🚨 Critical</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Description *</label>
        <textarea id="nc-desc" class="form-textarea" placeholder="Include location, date, and any relevant details…"></textarea>
      </div>
      <div style="display:flex;gap:10px;margin-top:6px;flex-wrap:wrap">
        <button class="btn btn-primary" id="submit-complaint-btn">Submit Complaint</button>
        <button class="btn btn-ghost" id="clear-form-btn">Clear</button>
      </div>
    </div>
  </div>`;

  API.listCategories().then(res => {
    State.categories = res.categories || [];
    const sel = document.getElementById('nc-category');
    if (sel) sel.innerHTML = '<option value="">Select category…</option>' + State.categories.map(c => `<option value="${c.id}">${escHtml(c.name)}</option>`).join('');
  });

  el.querySelector('#submit-complaint-btn').addEventListener('click', async () => {
    const alertEl  = document.getElementById('new-alert');
    const title    = document.getElementById('nc-title').value.trim();
    const category = document.getElementById('nc-category').value;
    const priority = document.getElementById('nc-priority').value;
    const desc     = document.getElementById('nc-desc').value.trim();
    alertEl.innerHTML = '';
    if (!title || !category || !desc) { alertEl.innerHTML = `<div class="alert alert-error">Please fill in all required fields.</div>`; return; }
    try {
      const res = await API.createComplaint({ title, category_id: category, priority, description: desc });
      toast(`Complaint ${res.ref_no} submitted successfully!`);
      State.activePage = 'complaints';
      State.filters    = { status: 'all', search: '' };
      reRenderShell();
      loadPageData();
    } catch(e) {
      alertEl.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    }
  });

  el.querySelector('#clear-form-btn').addEventListener('click', () => {
    document.getElementById('nc-title').value    = '';
    document.getElementById('nc-category').value = '';
    document.getElementById('nc-priority').value = 'medium';
    document.getElementById('nc-desc').value     = '';
    document.getElementById('new-alert').innerHTML = '';
  });
}

// ── MY FEEDBACK ───────────────────────────────────────────────
async function renderMyFeedback(el) {
  const res = await API.listComplaints();
  const all = res.complaints || [];
  const withFeedback = all.filter(c => c.feedback);
  const pending      = all.filter(c => !c.feedback && c.status !== 'closed');

  el.innerHTML = `
  <div class="page-header">
    <h1 class="page-title">My Feedback</h1>
    <p class="page-subtitle">Official responses from staff on your complaints</p>
  </div>
  ${withFeedback.length ? withFeedback.map(c => `
  <div class="card" style="margin-bottom:14px">
    <div class="card-header">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <span class="ref-cell">${escHtml(c.ref_no)}</span>
        <span style="font-size:14px;font-weight:600">${escHtml(c.title)}</span>
      </div>
      <span class="status-badge ${c.status}">${statusLabel(c.status)}</span>
    </div>
    <div class="card-body">
      <div class="feedback-received">
        <label>✅ Response from ${escHtml(c.agent_name || 'Staff')} — ${(c.updated_at || '').slice(0,10)}</label>
        <p>${escHtml(c.feedback)}</p>
      </div>
      ${c.status === 'resolved' ? `
      <div style="margin-top:10px">
        <div class="section-label">Your Rating</div>
        <div class="star-rating" id="fb-stars-${c.id}">
          ${[1,2,3,4,5].map(n => `<button class="star ${(c.rating||0)>=n?'lit':''}" data-id="${c.id}" data-n="${n}">⭐</button>`).join('')}
          ${c.rating ? `<span style="font-size:12px;color:var(--amber);margin-left:6px">${c.rating}/5</span>`
                     : `<span style="font-size:12px;color:var(--text-muted);margin-left:6px">Tap to rate</span>`}
        </div>
      </div>` : ''}
    </div>
  </div>`).join('') : ''}
  ${pending.length ? `
  <div class="card">
    <div class="card-header"><span class="card-title">⏳ Awaiting Response</span></div>
    <div class="card-body">
      ${pending.map(c => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid var(--border-color);flex-wrap:wrap;gap:6px">
        <div>
          <span class="ref-cell" style="margin-right:8px">${escHtml(c.ref_no)}</span>
          <span style="font-size:13px">${escHtml(c.title)}</span>
        </div>
        <span class="status-badge ${c.status}">${statusLabel(c.status)}</span>
      </div>`).join('')}
    </div>
  </div>` : ''}
  ${!withFeedback.length && !pending.length ? `
  <div class="empty-state"><div class="empty-icon">💬</div><h3>No feedback yet</h3><p>Submit a complaint to get started.</p></div>` : ''}`;

  el.querySelectorAll('.star[data-id]').forEach(star => {
    star.addEventListener('click', async () => {
      await API.rateComplaint(parseInt(star.dataset.id), { rating: parseInt(star.dataset.n) });
      toast(`Rated ${star.dataset.n}/5 — thank you!`);
      await renderMyFeedback(el);
    });
    star.addEventListener('mouseenter', () => {
      const cId = star.dataset.id, n = parseInt(star.dataset.n);
      el.querySelectorAll(`.star[data-id="${cId}"]`).forEach(s => s.classList.toggle('lit', parseInt(s.dataset.n) <= n));
    });
  });
  el.querySelectorAll('.star-rating[id^="fb-stars-"]').forEach(area => {
    const cId = area.id.replace('fb-stars-', '');
    const c   = all.find(x => x.id == cId);
    area.addEventListener('mouseleave', () => {
      el.querySelectorAll(`.star[data-id="${cId}"]`).forEach(s => s.classList.toggle('lit', parseInt(s.dataset.n) <= (c?.rating || 0)));
    });
  });
}

// ── USERS ─────────────────────────────────────────────────────
function userTableRows() {
  return State.users.length ? State.users.map(u => `
  <tr>
    <td>
      <div style="display:flex;align-items:center;gap:10px">
        <div class="user-avatar ${u.role}">${escHtml(u.avatar)}</div>
        <span style="font-weight:500">${escHtml(u.full_name)}</span>
      </div>
    </td>
    <td class="dim-cell">${escHtml(u.email)}</td>
    <td class="dim-cell">${escHtml(u.department || '—')}</td>
    <td><span class="role-badge ${u.role}">${u.role}</span></td>
    <td class="dim-cell">${escHtml(u.phone || '—')}</td>
    <td><span class="status-badge ${u.is_active ? 'resolved' : 'closed'}">${u.is_active ? 'Active' : 'Inactive'}</span></td>
    <td class="date-cell">${(u.created_at || '').slice(0,10)}</td>
    <td>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
        ${u.id !== State.user.id ? `
        <button class="btn btn-ghost btn-sm toggle-user-btn" data-uid="${u.id}" data-active="${u.is_active}">
          ${u.is_active ? 'Deactivate' : 'Activate'}
        </button>
        <button class="btn btn-danger btn-sm delete-user-btn" data-uid="${u.id}" data-name="${escHtml(u.full_name)}">🗑 Delete</button>
        ` : '<span style="font-size:12px;color:var(--text-muted)">You</span>'}
      </div>
    </td>
  </tr>`).join('') :
  `<tr><td colspan="8"><div class="empty-state"><div class="empty-icon">👥</div><h3>No users found</h3><p>Try a different search term.</p></div></td></tr>`;
}

async function refreshUserTable() {
  const res = await API.listUsers(State.userSearch ? { search: State.userSearch } : {});
  State.users = res.users || [];
  const tbody = document.getElementById('user-tbody');
  const subtitle = document.getElementById('user-subtitle');
  if (tbody)    tbody.innerHTML = userTableRows();
  if (subtitle) subtitle.textContent = `${State.users.length} user${State.users.length !== 1 ? 's' : ''} found`;
  attachUserTableHandlers();
}

function attachUserTableHandlers() {
  document.querySelectorAll('.toggle-user-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const uid    = btn.dataset.uid;
      const active = btn.dataset.active === '1' || btn.dataset.active === 'true';
      await API.updateUser(uid, { is_active: active ? 0 : 1 });
      toast(`User ${active ? 'deactivated' : 'activated'} successfully.`);
      await refreshUserTable();
    });
  });
  document.querySelectorAll('.delete-user-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.uid, name = btn.dataset.name;
      showConfirm('Delete User', `Permanently delete "${name}"? All their complaints will also be removed.`, async () => {
        try {
          await API.deleteUser(uid);
          toast(`${name} has been deleted.`, 'info');
          await refreshUserTable();
        } catch(e) { toast(e.message, 'error'); }
      });
    });
  });
}

async function renderUsers(el) {
  // Render scaffold once — search only refreshes tbody, never replaces full DOM
  State.userSearch = State.userSearch || '';
  const res = await API.listUsers(State.userSearch ? { search: State.userSearch } : {});
  State.users = res.users || [];

  el.innerHTML = `
  <div class="page-header">
    <h1 class="page-title">User Management</h1>
    <p class="page-subtitle" id="user-subtitle">${State.users.length} user${State.users.length !== 1 ? 's' : ''} found</p>
  </div>
  <div class="filter-bar" style="margin-bottom:16px">
    <div class="search-box" style="max-width:340px">
      <span>🔍</span>
      <input id="user-search-input" type="text" placeholder="Search by name, email, role, department…" value="${escHtml(State.userSearch)}">
    </div>
  </div>
  <div class="card">
    <div class="table-wrap">
      <table>
        <thead><tr><th>User</th><th>Email</th><th>Department</th><th>Role</th><th>Phone</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead>
        <tbody id="user-tbody">${userTableRows()}</tbody>
      </table>
    </div>
  </div>`;

  // ── Search: update State.userSearch and only refresh tbody — input keeps focus ──
  let userDebounce;
  document.getElementById('user-search-input').addEventListener('input', e => {
    clearTimeout(userDebounce);
    State.userSearch = e.target.value; // store immediately so value isn't lost
    userDebounce = setTimeout(() => refreshUserTable(), 320);
  });

  // Reset search when leaving users page
  attachUserTableHandlers();
}

// ── CREATE STAFF ──────────────────────────────────────────────
function renderCreateStaff(el) {
  el.innerHTML = `
  <div class="page-header">
    <h1 class="page-title">Create Staff Account</h1>
    <p class="page-subtitle">Add agent or admin accounts for your team members.</p>
  </div>
  <div class="card" style="max-width:580px">
    <div class="card-body">
      <div id="staff-alert"></div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Full Name *</label>
          <input id="staff-name" type="text" class="form-input" placeholder="Jane Mwangi">
        </div>
        <div class="form-group">
          <label class="form-label">Phone</label>
          <input id="staff-phone" type="tel" class="form-input" placeholder="+254 700 000000">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Email Address *</label>
        <input id="staff-email" type="email" class="form-input" placeholder="staff@sos.gov">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Department</label>
          <input id="staff-dept" type="text" class="form-input" placeholder="e.g. Customer Service">
        </div>
        <div class="form-group">
          <label class="form-label">Role *</label>
          <select id="staff-role" class="form-select">
            <option value="agent"> staff</option>
            <option value="admin">Admin</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Temporary Password</label>
        <div style="position:relative">
          <input id="staff-pass" type="text" class="form-input" value="Staff@1234" style="padding-right:42px">
          <button id="toggle-staff-pass" type="button" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;font-size:16px;color:#8898bb;">🙈</button>
        </div>
        <div class="strength-wrap" style="margin-top:6px">
          <div class="strength-track"><div class="strength-fill" id="staff-strength-bar"></div></div>
          <span class="strength-label" id="staff-strength-label"></span>
        </div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:5px">Share this with the staff member. They should change it after first login.</div>
      </div>
      <div style="display:flex;gap:10px;margin-top:8px;flex-wrap:wrap">
        <button class="btn btn-primary" id="create-staff-btn">Create Staff Account</button>
        <button class="btn btn-ghost"   id="reset-staff-btn">Reset</button>
      </div>
      <div id="staff-result"></div>
    </div>
  </div>`;

  attachPasswordStrength('staff-pass', 'staff-strength-bar', 'staff-strength-label');
  attachTogglePassword('toggle-staff-pass', 'staff-pass');

  el.querySelector('#create-staff-btn').addEventListener('click', async () => {
    const alertEl    = document.getElementById('staff-alert');
    const full_name  = document.getElementById('staff-name').value.trim();
    const email      = document.getElementById('staff-email').value.trim();
    const password   = document.getElementById('staff-pass').value.trim();
    const role       = document.getElementById('staff-role').value;
    const department = document.getElementById('staff-dept').value.trim();
    const phone      = document.getElementById('staff-phone').value.trim();
    alertEl.innerHTML = '';
    if (!full_name || !email) { alertEl.innerHTML = `<div class="alert alert-error">Full name and email are required.</div>`; return; }
    try {
      await API.createUser({ full_name, email, password, role, department, phone });
      document.getElementById('staff-result').innerHTML = `
        <div class="alert alert-success" style="margin-top:14px">
          ✅ Account created for <strong>${escHtml(full_name)}</strong> as <strong>${role}</strong>.<br>
          Temporary password: <code style="background:rgba(255,255,255,.07);padding:2px 8px;border-radius:4px">${escHtml(password)}</code>
        </div>`;
      toast(`Staff account created for ${full_name}!`);
      ['staff-name','staff-email','staff-dept','staff-phone'].forEach(id => { document.getElementById(id).value = ''; });
      State.activePage = 'users';
      setTimeout(() => { reRenderShell(); loadPageData(); }, 1500);
    } catch(e) {
      alertEl.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    }
  });

  el.querySelector('#reset-staff-btn').addEventListener('click', () => {
    ['staff-name','staff-email','staff-dept','staff-phone'].forEach(id => { document.getElementById(id).value = ''; });
    document.getElementById('staff-pass').value       = 'Staff@1234';
    document.getElementById('staff-alert').innerHTML  = '';
    document.getElementById('staff-result').innerHTML = '';
  });
}

// ── REPORTS ───────────────────────────────────────────────────
async function renderReports(el) {
  const [statsRes, listRes] = await Promise.all([API.getStats(), API.listComplaints()]);
  const s    = statsRes;
  const all  = listRes.complaints || [];
  const tot  = all.length || 1;
  const role = State.user.role;

  const catMap = {};
  all.forEach(c => { catMap[c.category_name] = (catMap[c.category_name] || 0) + 1; });
  const byCat = Object.entries(catMap).sort((a,b) => b[1]-a[1]);

  const byStatus = [
    { label:'Open',        color:'var(--amber)', count: s.open        || 0 },
    { label:'In Progress', color:'var(--blue)',  count: s.in_progress || 0 },
    { label:'Resolved',    color:'var(--green)', count: s.resolved    || 0 },
    { label:'Closed',      color:'#6b7280',      count: s.closed      || 0 },
  ];
  const byPriority = ['critical','high','medium','low'].map(p => ({
    p, count: all.filter(c => c.priority === p).length,
    color: { critical:'#dc2626', high:'#ef4444', medium:'var(--amber)', low:'#6b7280' }[p],
  }));
  const rated   = all.filter(c => c.rating);
  const avgRate = rated.length ? (rated.reduce((sum,c) => sum + c.rating, 0) / rated.length).toFixed(1) : '—';

  // Cap all percentages at 100% to prevent overflow bugs
  const pct = (count) => Math.min(100, Math.round(count / tot * 100));

  el.innerHTML = `
  <div class="page-header" style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px">
    <div>
      <h1 class="page-title">Reports & Analytics</h1>
      <p class="page-subtitle">Complaint activity overview${role === 'user' ? ' for your submissions' : ''}</p>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn-ghost" id="print-report-btn" style="display:flex;align-items:center;gap:6px">🖨 Print Report</button>
      ${role === 'admin' ? `<button class="btn btn-ghost" id="export-csv-btn" style="display:flex;align-items:center;gap:6px">📥 Export CSV</button>` : ''}
    </div>
  </div>

  <div class="report-grid" id="report-content">
    <div class="card">
      <div class="card-header"><span class="card-title">Complaints by Status</span></div>
      <div class="card-body">
        ${byStatus.map(r => `
        <div class="progress-row">
          <div class="progress-meta">
            <span style="color:${r.color};font-weight:600">${r.label}</span>
            <span style="color:var(--text-muted)">${r.count} (${pct(r.count)}%)</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${pct(r.count)}%;background:${r.color}"></div>
          </div>
        </div>`).join('')}
      </div>
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title">Complaints by Category</span></div>
      <div class="card-body">
        ${byCat.length ? byCat.map(([cat, count]) => `
        <div class="progress-row">
          <div class="progress-meta">
            <span>${escHtml(cat)}</span>
            <span style="color:var(--text-muted)">${count} (${pct(count)}%)</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${pct(count)}%;background:linear-gradient(90deg,var(--red),#f97316)"></div>
          </div>
        </div>`).join('') : '<p style="color:var(--text-muted);font-size:13px">No data yet.</p>'}
      </div>
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title">Complaints by Priority</span></div>
      <div class="card-body">
        ${byPriority.map(r => `
        <div class="progress-row">
          <div class="progress-meta">
            <span style="color:${r.color};font-weight:600;text-transform:capitalize">${r.p}</span>
            <span style="color:var(--text-muted)">${r.count} (${pct(r.count)}%)</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${pct(r.count)}%;background:${r.color}"></div>
          </div>
        </div>`).join('')}
      </div>
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title">Summary</span></div>
      <div class="card-body">
        ${[
          ['Total Complaints', all.length],
          ['Resolution Rate',  all.length ? Math.min(100, Math.round(((s.resolved||0)+(s.closed||0)) / all.length * 100)) + '%' : '—'],
          ...(role === 'admin' ? [['Total Users', s.total_users||0], ['Active Agents', s.total_agents||0]] : []),
          ['Average Rating',   avgRate !== '—' ? avgRate + ' / 5' : '—'],
        ].map(([k,v]) => `
        <div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--border-color)">
          <span style="color:var(--text-dim)">${k}</span>
          <span style="font-weight:700">${v}</span>
        </div>`).join('')}
      </div>
    </div>
  </div>`;

  el.querySelector('#print-report-btn')?.addEventListener('click', () => window.print());
  el.querySelector('#export-csv-btn')?.addEventListener('click', () => {
    const headers = ['Ref','Title','Category','Priority','Status','Assigned To','Created'];
    const rows    = all.map(c => [c.ref_no, c.title, c.category_name, c.priority, c.status, c.agent_name || 'Unassigned', (c.created_at||'').slice(0,10)]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const a   = document.createElement('a');
    a.href    = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    a.download = `sos-report-${today()}.csv`;
    a.click();
    toast('CSV exported successfully!');
  });
}

// ── AUDIT LOG (Admin) ─────────────────────────────────────────
async function renderAuditLog(el) {
  const res  = await API.listAuditLog({ limit: 100 });
  const logs = res.logs || [];

  const actionMeta = {
    user_created:       { icon: '➕', color: 'var(--green)',  label: 'User Created'       },
    user_deleted:       { icon: '🗑',  color: 'var(--red)',    label: 'User Deleted'       },
    user_activated:     { icon: '✅', color: 'var(--green)',  label: 'User Activated'     },
    user_deactivated:   { icon: '🚫', color: 'var(--amber)',  label: 'User Deactivated'   },
    complaint_deleted:  { icon: '📋', color: 'var(--red)',    label: 'Complaint Deleted'  },
  };

  el.innerHTML = `
  <div class="page-header">
    <h1 class="page-title">Admin Audit Log</h1>
    <p class="page-subtitle">Record of all admin actions on user accounts</p>
  </div>
  <div class="card">
    <div class="card-header">
      <span class="card-title">Recent Activity</span>
      <span style="font-size:12px;color:var(--text-muted)">${logs.length} record${logs.length !== 1 ? 's' : ''}</span>
    </div>
    ${logs.length ? `
    <div class="card-body" style="padding:0">
      <div class="audit-list">
        ${logs.map(log => {
          const meta = actionMeta[log.action] || { icon: '📝', color: 'var(--blue)', label: log.action };
          return `
          <div class="audit-item">
            <div class="audit-icon" style="background:${meta.color}20;color:${meta.color}">${meta.icon}</div>
            <div class="audit-body">
              <div class="audit-title">
                <span class="audit-action" style="color:${meta.color}">${meta.label}</span>
                <span style="color:var(--text-muted);font-size:11px;margin-left:8px;font-family:monospace">${log.created_at}</span>
              </div>
              <div class="audit-note">${escHtml(log.note || '—')}</div>
              <div class="audit-actor">
                <div class="user-avatar ${log.admin_role || 'admin'}" style="width:20px;height:20px;font-size:9px">${escHtml(log.admin_avatar || 'A')}</div>
                <span>${escHtml(log.admin_name || 'Admin')}</span>
              </div>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>` : `
    <div class="empty-state">
      <div class="empty-icon">🔎</div>
      <h3>No audit records yet</h3>
      <p>Admin actions on user accounts will appear here.</p>
    </div>`}
  </div>`;
}

// ── MY ACCOUNT (All roles — change password) ──────────────────
function renderMyAccount(el) {
  const u = State.user;
  el.innerHTML = `
  <div class="page-header">
    <h1 class="page-title">My Account</h1>
    <p class="page-subtitle">Manage your profile and security settings</p>
  </div>

  <div style="display:grid;grid-template-columns:1fr;gap:16px;max-width:480px" id="account-grid">

    <!-- Profile info card (editable) -->
    <div class="card">
      <div class="card-header"><span class="card-title">👤 Profile Info</span></div>
      <div class="card-body">
        <div style="display:flex;align-items:center;gap:16px;margin-bottom:20px">
          <div class="user-avatar ${u.role}" style="width:56px;height:56px;font-size:20px;border-radius:14px">${escHtml(u.avatar)}</div>
          <div>
            <div style="font-size:13px;color:var(--text-muted);margin-top:2px">${escHtml(u.email)}</div>
            <span class="role-badge ${u.role}" style="margin-top:6px;display:inline-block">${u.role}</span>
          </div>
        </div>
        <div id="profile-alert"></div>
        <div class="form-group">
          <label class="form-label">Full Name *</label>
          <input id="profile-name" type="text" class="form-input" value="${escHtml(u.full_name)}">
        </div>
        <div class="form-group">
          <label class="form-label">Phone</label>
          <input id="profile-phone" type="tel" class="form-input" value="${escHtml(u.phone || '')}" placeholder="+254 700 000000">
        </div>
        <div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--border-color)">
          <span style="color:var(--text-muted);font-size:13px">Department</span>
          <span style="font-weight:500;font-size:13px">${escHtml(u.department || '—')}</span>
        </div>
        <div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--border-color)">
          <span style="color:var(--text-muted);font-size:13px">Member since</span>
          <span style="font-weight:500;font-size:13px">${(u.created_at || '').slice(0,10)}</span>
        </div>
        <button class="btn btn-primary" id="save-profile-btn" style="width:100%;margin-top:16px">Save Changes</button>
      </div>
    </div>
  </div>`;

  // Attach password strength + toggles

  // Save profile handler
  el.querySelector('#save-profile-btn').addEventListener('click', async () => {
    const alertEl  = document.getElementById('profile-alert');
    const full_name = document.getElementById('profile-name').value.trim();
    const phone     = document.getElementById('profile-phone').value.trim();
    alertEl.innerHTML = '';
    if (!full_name) { alertEl.innerHTML = `<div class="alert alert-error">Full name is required.</div>`; return; }
    const btn = document.getElementById('save-profile-btn');
    btn.innerHTML = '<span class="spinner"></span> Saving…';
    btn.disabled  = true;
    try {
      const res = await API.updateProfile({ full_name, phone });
      // Update local state so sidebar + topbar reflect the new name
      State.user.full_name = res.user.full_name;
      State.user.phone     = res.user.phone;
      State.user.avatar    = res.user.avatar;
      alertEl.innerHTML = `<div class="alert alert-success">✅ Profile updated successfully!</div>`;
      toast('Profile updated!');
      // Re-render shell so sidebar name updates
      reRenderShell();
      loadPageData();
    } catch(e) {
      alertEl.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    } finally {
      btn.innerHTML = 'Save Changes';
      btn.disabled  = false;
    }
  });

}

// ── HELPERS ───────────────────────────────────────────────────
function escHtml(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function statusLabel(s) {
  return { open:'Open', in_progress:'In Progress', resolved:'Resolved', closed:'Closed' }[s] || s;
}
function today() { return new Date().toISOString().slice(0,10); }

// ── INIT ──────────────────────────────────────────────────────
(async () => {
  // Restore saved theme
  if (localStorage.getItem('theme') === 'light') document.body.classList.add('light');

  // If a password reset token is in the URL, go straight to reset page
  const urlParams = new URLSearchParams(location.search);
  if (urlParams.has('token')) {
    State.page = 'reset-password';
    render();
    return;
  }

  try {
    const res = await API.me();
    if (!res.ok || !res.user) {
      State.page = 'login';
    } else {
      State.user = res.user;
      State.page = 'app';
      const cats = await API.listCategories();
      State.categories = cats.categories || [];
    }
  } catch(_) {
    State.page = 'login';
  }
  render();
})();
