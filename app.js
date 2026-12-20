/* =========================================================
   NOVAVEST — RESPONSIVE ACCOUNT INTERFACE
   Matches the current index.html structure.
   ========================================================= */

:root {
  --navy: #10283a;
  --navy-2: #17394d;
  --teal: #07866f;
  --teal-dark: #056b5a;
  --teal-soft: #e8f6f2;
  --gold: #e4ad45;
  --ink: #172b3d;
  --muted: #687b8c;
  --line: #e2eaf0;
  --surface: #ffffff;
  --background: #f4f7fa;
  --danger: #b42318;
  --success: #087a55;
  --radius: 16px;
}

* { box-sizing: border-box; }
html { min-width: 320px; scroll-behavior: smooth; }
body {
  margin: 0; min-height: 100vh; color: var(--ink);
  background: var(--background);
  font-family: "DM Sans", Arial, sans-serif;
  font-size: 15px; line-height: 1.55;
}
button, input, select { font: inherit; }
button { cursor: pointer; }
button:disabled { cursor: not-allowed; opacity: .55; }
a { color: var(--teal-dark); text-decoration: none; }
a:hover { text-decoration: underline; }
.hidden { display: none !important; }
.muted { color: var(--muted); }

.eyebrow, .side-label, .address-label {
  color: #6c8796; font-size: .72rem; font-weight: 800;
  letter-spacing: .13em; text-transform: uppercase;
}
h1, h2, h3 {
  margin: .25rem 0 .8rem; color: var(--ink);
  font-family: "Manrope", Arial, sans-serif; line-height: 1.2;
}
h1 { font-size: clamp(1.7rem, 3vw, 2.35rem); letter-spacing: -.035em; }
h2 { font-size: 1.12rem; letter-spacing: -.015em; }
p { margin-top: .45rem; }
label { color: #30475a; font-size: .88rem; font-weight: 700; }

input, select {
  width: 100%; min-height: 46px; margin-top: 7px; padding: 11px 13px;
  color: var(--ink); background: #fff; border: 1px solid #cbd7e0;
  border-radius: 10px; outline: none;
  transition: border-color .18s ease, box-shadow .18s ease;
}
input::placeholder { color: #9aa8b4; }
input:hover, select:hover { border-color: #9db2bf; }
input:focus, select:focus {
  border-color: var(--teal); box-shadow: 0 0 0 3px rgba(7,134,111,.12);
}
button:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible {
  outline: 3px solid rgba(228,173,69,.85); outline-offset: 3px;
}

.primary, .secondary, .text-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 43px; padding: 10px 16px; border: 1px solid transparent;
  border-radius: 10px; font-weight: 700; text-align: center;
  transition: transform .16s ease, background .16s ease,
    border-color .16s ease, box-shadow .16s ease;
}
.primary {
  color: #fff; background: var(--teal);
  box-shadow: 0 5px 13px rgba(7,134,111,.15);
}
.primary:hover {
  background: var(--teal-dark);
  box-shadow: 0 7px 17px rgba(7,134,111,.2); transform: translateY(-1px);
}
.secondary { color: var(--navy-2); background: #fff; border-color: #cbd8e1; }
.secondary:hover { background: #f5f9fb; border-color: #9eb3c0; }
.text-btn { min-height: 34px; padding: 5px 8px; color: var(--teal-dark); background: transparent; }
.text-btn:hover { background: var(--teal-soft); }
.full { width: 100%; }
.stack { display: flex; flex-direction: column; gap: 13px; }
.stack label { display: block; margin: 0; }
.stack button { align-self: flex-start; }

.message {
  min-height: 1.45em; margin: 10px 0; color: var(--muted);
  font-size: .88rem; overflow-wrap: anywhere;
}
.message:empty { display: none; }
.message.error, .message.is-error { color: var(--danger); }
.message.success, .message.is-success { color: var(--success); }
.empty { padding: 20px 12px; color: #82919d; text-align: center; }

/* Authentication */
.auth-wrap {
  display: grid; min-height: 100vh; align-content: center; justify-items: center;
  padding: 30px 18px;
  background:
    radial-gradient(circle at 12% 15%, rgba(7,134,111,.09), transparent 28%),
    radial-gradient(circle at 88% 85%, rgba(228,173,69,.10), transparent 28%),
    linear-gradient(145deg, #edf5f6, #f7f9fc 55%, #eef3f7);
}
.auth-brand, .brand {
  display: flex; align-items: center; gap: 11px; color: var(--navy);
  font-family: "Manrope", Arial, sans-serif; font-size: 1.35rem;
  font-weight: 800; letter-spacing: -.035em;
}
.auth-brand { margin: 0 0 22px; }
.logo-mark {
  display: grid; width: 42px; height: 42px; flex: 0 0 42px; place-items: center;
  color: #fff; background: linear-gradient(145deg, #0a9c80, #056b5a);
  border: 1px solid rgba(255,255,255,.3); border-radius: 13px;
  box-shadow: 0 7px 17px rgba(5,107,90,.2);
  font-family: "Manrope", Arial, sans-serif; font-size: 1.25rem; font-weight: 800;
}
.auth-card {
  width: min(100%, 450px); padding: 34px; background: var(--surface);
  border: 1px solid rgba(207,220,228,.85); border-radius: 20px;
  box-shadow: 0 22px 65px rgba(16,40,58,.11);
}
.auth-card h1 { margin-top: 9px; }
.auth-card > .muted { margin: 0 0 23px; font-size: .93rem; }
.auth-card label { display: block; margin: 0; }
.auth-card form { gap: 15px; }
.auth-card .forgot-password { margin-top: -5px; text-align: right; font-size: .85rem; }
.auth-card .primary, .auth-card .secondary { min-height: 47px; }
.google-button { margin-top: 9px; }
.switch-auth { margin: 22px 0 8px; color: var(--muted); text-align: center; font-size: .9rem; }
.switch-auth .text-btn { display: inline-flex; min-height: 30px; padding: 2px 5px; }
.legal-small {
  max-width: 460px; margin: 20px auto 0; color: #758694;
  font-size: .78rem; text-align: center;
}

/* Application shell */
.app { display: flex; min-height: 100vh; }
.sidebar {
  position: sticky; top: 0; display: flex; width: 258px; min-width: 258px;
  height: 100vh; flex-direction: column; align-self: flex-start;
  padding: 25px 17px 18px; color: #e9f2f5;
  background: linear-gradient(180deg, #102b3e 0%, #102638 100%);
  box-shadow: 5px 0 24px rgba(16,40,58,.05);
}
.sidebar .brand { margin: 0 8px 30px; color: #fff; }
.sidebar .side-label { margin: 0 10px 12px; color: #91aab6; font-size: .66rem; }
.sidebar nav { display: flex; flex-direction: column; gap: 5px; }
.nav-link {
  display: flex; width: 100%; min-height: 45px; align-items: center; gap: 12px;
  padding: 11px 13px; color: #c9d9e0; background: transparent;
  border: 0; border-radius: 10px; font-size: .9rem; font-weight: 600;
  text-align: left; transition: color .16s ease, background .16s ease;
}
.nav-link:hover { color: #fff; background: rgba(255,255,255,.08); }
.nav-link.active {
  color: #fff; background: linear-gradient(100deg, #087e6b, #096c65);
  box-shadow: 0 6px 15px rgba(0,0,0,.12);
}
.nav-link span { width: 20px; color: #a8d7cc; font-size: 1.05rem; text-align: center; }
.nav-link.active span { color: #fff; }
.side-bottom { margin-top: auto; }
.secure {
  display: flex; align-items: flex-start; gap: 10px; margin: 15px 2px;
  padding: 13px 10px; color: #e5f0f3; background: rgba(255,255,255,.055);
  border: 1px solid rgba(255,255,255,.07); border-radius: 11px; font-size: .8rem;
}
.secure b, .secure small { display: block; }
.secure small { margin-top: 3px; color: #9eb4bf; font-size: .72rem; line-height: 1.4; }
.green-dot {
  width: 9px; height: 9px; flex: 0 0 9px; margin-top: 5px;
  background: #32d39a; border-radius: 50%; box-shadow: 0 0 0 4px rgba(50,211,154,.12);
}

.main { min-width: 0; flex: 1; padding: 0 34px; }
.topbar {
  display: flex; min-height: 78px; align-items: center; justify-content: space-between;
  gap: 16px; border-bottom: 1px solid var(--line);
}
.breadcrumb { font-size: .88rem; }
.user-chip { display: flex; min-width: 0; align-items: center; gap: 10px; font-size: .82rem; }
.user-chip > div:last-child { min-width: 0; }
.user-chip b {
  display: block; max-width: 240px; overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap;
}
.user-chip small { display: block; margin-top: 2px; color: var(--muted); font-size: .75rem; }
.avatar {
  display: grid; width: 38px; height: 38px; flex: 0 0 38px; place-items: center;
  color: #075d4f; background: #d9f1e9; border: 1px solid #c2e7da;
  border-radius: 50%; font-weight: 800;
}
#appMessage { margin: 8px 0 0; }

/* Pages and headings */
.page { display: none; padding: 30px 0 38px; }
.page.active { display: block; }
.welcome, .page-heading { margin-bottom: 22px; }
.welcome { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.welcome h1, .page-heading h1 { margin-top: 7px; margin-bottom: 8px; }
.welcome p, .page-heading p { max-width: 720px; margin-bottom: 0; }
.page-heading { margin-bottom: 25px; }

/* Notices */
.notice, .warning {
  display: grid; gap: 5px; margin: 19px 0; padding: 15px 17px;
  border: 1px solid; border-radius: 12px; font-size: .88rem;
}
.notice { color: #235b51; background: #eaf7f3; border-color: #c9e9df; }
.notice b, .warning b { font-weight: 800; }
.warning { color: #765319; background: #fff8e9; border-color: #f0dfb7; }
.warning p { margin: 2px 0; }

/* Dashboard cards */
.stats {
  display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px; margin: 22px 0;
}
.stat-card, .panel {
  min-width: 0; padding: 21px; background: var(--surface);
  border: 1px solid var(--line); border-radius: var(--radius);
  box-shadow: 0 4px 16px rgba(16,40,58,.025);
}
.stat-card { position: relative; overflow: hidden; }
.stat-card::before {
  position: absolute; top: 0; left: 0; width: 100%; height: 3px;
  background: linear-gradient(90deg, var(--teal), #8bcdbb); content: "";
}
.stat-head { color: #637889; font-size: .82rem; font-weight: 700; }
.stat-card strong {
  display: block; margin: 15px 0 8px; color: var(--navy);
  font-family: "Manrope", Arial, sans-serif;
  font-size: clamp(1.15rem, 2vw, 1.55rem); font-weight: 800;
  letter-spacing: -.035em; overflow-wrap: anywhere;
}
.stat-card small { color: #8795a1; font-size: .74rem; }
.content-grid {
  display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(280px, 1fr);
  gap: 19px; margin-top: 20px;
}
.panel-title { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 14px; }
.panel-title h2 { margin-bottom: 4px; }
.panel-title p { margin: 0; font-size: .83rem; }
.panel > h2 { margin-bottom: 17px; }
.quick-panel { display: flex; flex-direction: column; }
.quick-action {
  display: flex; width: 100%; min-height: 49px; align-items: center; gap: 10px;
  margin: 6px 0; padding: 12px 14px; color: #175d53;
  background: #f1f8f6; border: 1px solid #e1efeb; border-radius: 10px;
  font-weight: 700; text-align: left; transition: background .16s ease, border-color .16s ease;
}
.quick-action:hover { background: #e6f4ef; border-color: #c9e5db; }

/* Transaction rows */
.rows { min-width: 0; overflow-wrap: anywhere; }
.transaction-row {
  display: flex; align-items: center; justify-content: space-between;
  gap: 14px; padding: 13px 2px; border-bottom: 1px solid #edf1f4;
}
.transaction-row:last-child { border-bottom: 0; }
.transaction-row small { display: block; margin-top: 3px; color: var(--muted); }
.transaction-row strong { white-space: nowrap; }

/* Deposit tabs and address */
.asset-tabs { display: flex; flex-wrap: wrap; gap: 9px; margin: 15px 0; }
.asset-tab {
  min-height: 40px; padding: 9px 13px; color: #38566a; background: #fff;
  border: 1px solid #cbd9e1; border-radius: 9px; font-size: .85rem; font-weight: 700;
}
.asset-tab:hover { background: #f3f8f7; }
.asset-tab.active { color: #fff; background: var(--teal); border-color: var(--teal); }
.address-box { padding: 17px; background: #f3f7f9; border: 1px solid #e5edf1; border-radius: 12px; }
.address-label { letter-spacing: .08em; }
.address-box code {
  display: block; margin: 13px 0; padding: 11px; color: #173c4c;
  background: #fff; border: 1px solid #e0e8ed; border-radius: 8px;
  font-size: .85rem; overflow-wrap: anywhere; white-space: normal;
}
.address-box .secondary { min-height: 38px; }

/* Forms and process */
.stack { display: flex; flex-direction: column; gap: 14px; }
.stack label { display: block; }
.stack button[type="submit"] { width: 100%; margin-top: 4px; }
.process > div {
  display: flex; align-items: flex-start; gap: 13px;
  padding: 15px 2px; border-bottom: 1px solid #edf1f4; font-size: .9rem;
}
.process > div:last-child { border-bottom: 0; }
.process b {
  display: grid; width: 34px; height: 34px; flex: 0 0 34px;
  place-items: center; color: var(--teal-dark); background: var(--teal-soft);
  border-radius: 9px; font-size: .8rem;
}

/* Statement table */
.table-wrap { width: 100%; overflow-x: auto; border: 1px solid #e8eef2; border-radius: 10px; }
table { width: 100%; border-collapse: collapse; font-size: .84rem; white-space: nowrap; }
thead { background: #f5f8fa; }
th { color: #526b7d; font-size: .73rem; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; }
th, td { padding: 13px 14px; border-bottom: 1px solid #e9eff3; text-align: left; }
tbody tr:last-child td { border-bottom: 0; }
tbody tr:hover { background: #fafcfd; }
td.empty { padding: 25px; color: #84939e; text-align: center; white-space: normal; }

/* Footer */
.app-footer {
  padding: 24px 0 28px; color: #81909c;
  border-top: 1px solid var(--line); font-size: .78rem; text-align: center;
}

/* Tablet */
@media (max-width: 1100px) {
  .sidebar { width: 230px; min-width: 230px; }
  .main { padding-right: 24px; padding-left: 24px; }
  .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .content-grid { grid-template-columns: minmax(0, 1fr); }
}

/* Mobile */
@media (max-width: 720px) {
  .app { display: block; }
  .sidebar {
    position: relative; width: 100%; min-width: 0; height: auto;
    padding: 12px 13px;
  }
  .sidebar .brand { margin: 0 5px 12px; font-size: 1.15rem; }
  .sidebar .logo-mark { width: 36px; height: 36px; flex-basis: 36px; }
  .sidebar .side-label, .side-bottom { display: none; }
  .sidebar nav {
    flex-direction: row; gap: 6px; padding-bottom: 3px;
    overflow-x: auto; scrollbar-width: thin;
  }
  .sidebar .nav-link {
    width: auto; min-width: max-content; min-height: 40px;
    padding: 9px 12px; font-size: .8rem;
  }
  .main { padding: 0 17px; }
  .topbar { min-height: 68px; }
  .page { padding-top: 24px; }
  .welcome { align-items: flex-start; flex-direction: column; }
  .welcome > button { width: 100%; }
  .panel, .stat-card { padding: 17px; }
  .content-grid { gap: 14px; margin-top: 15px; }
  .panel-title { align-items: flex-start; flex-direction: column; }
  .panel-title .text-btn { padding-left: 0; }
}

@media (max-width: 480px) {
  body { font-size: 14px; }
  .auth-wrap { padding: 22px 13px; }
  .auth-card { padding: 23px 19px; border-radius: 16px; }
  .auth-brand { margin-bottom: 17px; }
  .main { padding-right: 13px; padding-left: 13px; }
  .topbar {
    align-items: flex-start; flex-direction: column;
    justify-content: center; gap: 7px; padding: 12px 0;
  }
  .user-chip b { max-width: 260px; }
  .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .stat-card { padding: 14px 12px; }
  .stat-card strong { font-size: 1.05rem; }
  .stat-card small { font-size: .68rem; }
  .notice, .warning { padding: 13px; }
  .asset-tabs { flex-direction: column; }
  .asset-tab { width: 100%; }
  .stack button[type="submit"] { min-height: 46px; }
  .table-wrap { margin-right: -2px; }
}

@media (max-width: 350px) {
  .stats { grid-template-columns: 1fr; }
  .auth-card { padding: 20px 15px; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    scroll-behavior: auto !important;
    transition-duration: .01ms !important;
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
  }
}
