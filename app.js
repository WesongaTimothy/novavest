// ============================================================
// NOVAVEST — SUPABASE AUTHENTICATION AND ACCOUNT PROTOTYPE
// ============================================================
// IMPORTANT:
// 1. Use only a Supabase publishable/anon key in browser code.
// 2. Never place a service_role key, SMTP password or Resend API
//    key in this file.
// 3. Configure RLS policies and validate financial operations
//    on a trusted server before using real funds.
// 4. This prototype does not verify blockchain transactions,
//    execute withdrawals or calculate investment returns.

"use strict";

// -------------------------
// 1. SUPABASE CONFIGURATION
// -------------------------
const SUPABASE_URL = "https://dqwkykmfnueotkrzmali.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_R6G4ZvYWEzm_yCwxlIrPQg_KRja7mwt";

const supabaseReady =
  /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(SUPABASE_URL) &&
  SUPABASE_ANON_KEY.startsWith("sb_publishable_") &&
  typeof window.supabase !== "undefined";

const sb = supabaseReady
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;

// -------------------------
// 2. STATE AND HELPERS
// -------------------------
const $ = id => document.getElementById(id);

let signup = false;
let user = null;
let recoveryMode = false;
let authListenerRegistered = false;

let accountData = {
  deposits: [],
  withdrawals: [],
  wallets: [],
  ledger: []
};

const money = value => Number(value || 0).toLocaleString(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 6
});

function msg(id, text, error = false) {
  const el = $(id);
  if (!el) return;
  el.textContent = text || "";
  el.style.color = error ? "#c34c4c" : "#15966b";
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);
}

function setButtonBusy(button, busy, busyText, normalText) {
  if (!button) return;
  button.disabled = busy;
  if (busyText !== undefined && normalText !== undefined) {
    button.textContent = busy ? busyText : normalText;
  }
}

function resetAccountData() {
  accountData = { deposits: [], withdrawals: [], wallets: [], ledger: [] };
  render();
}

function showAuth() {
  $("authScreen")?.classList.remove("hidden");
  $("app")?.classList.add("hidden");
}

function showApp() {
  if (!user || recoveryMode) return;
  $("authScreen")?.classList.add("hidden");
  $("forgotModal")?.classList.add("hidden");
  $("app")?.classList.remove("hidden");

  if ($("userEmail")) $("userEmail").textContent = user.email || "User";
  if ($("avatar")) $("avatar").textContent = (user.email || "U").charAt(0).toUpperCase();

  render();
  loadAccountData();
}

function showRecoveryForm() {
  recoveryMode = true;
  showAuth();
  $("authTitle").textContent = "Reset Your Password";
  $("authForm")?.classList.add("hidden");
  $("oauthArea")?.classList.add("hidden");
  $("resetPasswordForm")?.classList.remove("hidden");
  $("switchArea")?.classList.add("hidden");
}

function showNormalAuth() {
  recoveryMode = false;
  signup = false;
  $("authTitle").textContent = "Welcome back";
  $("authForm")?.classList.remove("hidden");
  $("oauthArea")?.classList.remove("hidden");
  $("resetPasswordForm")?.classList.add("hidden");
  $("switchArea")?.classList.remove("hidden");
  $("signupFields")?.classList.add("hidden");
  $("switchText").textContent = "New to NovaVest?";
  $("switchAuth").textContent = "Create account";
  $("authSubmit").textContent = "Sign in";
  $("password").value = "";
  msg("authMessage", "");
  showAuth();
}

// -------------------------
// 3. NAVIGATION
// -------------------------
function go(page) {
  const target = $("page-" + page);
  if (!target) return;

  document.querySelectorAll(".page").forEach(el => el.classList.remove("active"));
  target.classList.add("active");

  document.querySelectorAll(".nav-link[data-page]").forEach(el => {
    el.classList.toggle("active", el.dataset.page === page);
  });

  if ($("crumb")) $("crumb").textContent = page.charAt(0).toUpperCase() + page.slice(1);
}

document.querySelectorAll("[data-page]").forEach(el => {
  el.addEventListener("click", () => go(el.dataset.page));
});
document.querySelectorAll("[data-goto]").forEach(el => {
  el.addEventListener("click", () => go(el.dataset.goto));
});

// -------------------------
// 4. SIGN IN / SIGN UP SWITCH
// -------------------------
$("switchAuth")?.addEventListener("click", () => {
  signup = !signup;
  $("authTitle").textContent = signup ? "Create your account" : "Welcome back";
  $("authSubmit").textContent = signup ? "Create account" : "Sign in";
  $("switchText").textContent = signup ? "Already registered?" : "New to NovaVest?";
  $("switchAuth").textContent = signup ? "Sign in" : "Create account";
  $("signupFields")?.classList.toggle("hidden", !signup);
  $("fullName").required = signup;
  // Phone is optional; actual phone verification needs a separate OTP flow.
  $("password").autocomplete = signup ? "new-password" : "current-password";
  msg("authMessage", "");
});

// -------------------------
// 5. REGISTRATION / SIGN IN
// -------------------------
$("authForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!sb) {
    msg("authMessage", "Supabase is unavailable. Check the project URL, publishable key and library connection.", true);
    return;
  }

  const email = $("email").value.trim();
  const password = $("password").value;
  const fullName = $("fullName").value.trim();
  const phone = $("phone").value.trim();

  if (!email || password.length < 8) {
    msg("authMessage", "Enter a valid email and a password of at least 8 characters.", true);
    return;
  }
  if (signup && !fullName) {
    msg("authMessage", "Please enter your full name.", true);
    $("fullName").focus();
    return;
  }

  const button = $("authSubmit");
  const normalText = signup ? "Create account" : "Sign in";
  setButtonBusy(button, true, signup ? "Creating account..." : "Signing in...", normalText);

  try {
    let result;
    if (signup) {
      result = await sb.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin + window.location.pathname,
          data: { full_name: fullName, phone }
        }
      });
    } else {
      result = await sb.auth.signInWithPassword({ email, password });
    }

    if (result.error) {
      msg("authMessage", result.error.message, true);
      return;
    }

    if (signup && !result.data.session) {
      msg("authMessage", "Registration submitted. Check your email for the confirmation link. Delivery depends on your Supabase SMTP configuration.");
      return;
    }

    if (result.data.session?.user) {
      user = result.data.session.user;
      recoveryMode = false;
      showApp();
    } else {
      msg("authMessage", "Authentication did not complete. Please try again.", true);
    }
  } catch (error) {
    console.error("Authentication error:", error);
    msg("authMessage", "Unable to complete authentication. Please try again.", true);
  } finally {
    setButtonBusy(button, false, "", normalText);
  }
});

// -------------------------
// 6. GOOGLE OAUTH
// -------------------------
$("googleSignIn")?.addEventListener("click", async () => {
  if (!sb) {
    msg("authMessage", "Supabase is unavailable.", true);
    return;
  }

  const button = $("googleSignIn");
  setButtonBusy(button, true, "Connecting to Google...", "G  Continue with Google");

  try {
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + window.location.pathname
      }
    });
    if (error) {
      msg("authMessage", error.message, true);
      setButtonBusy(button, false, "", "G  Continue with Google");
    }
    // On success, Supabase redirects the browser to Google.
  } catch (error) {
    console.error("Google OAuth error:", error);
    msg("authMessage", "Google sign-in could not be started.", true);
    setButtonBusy(button, false, "", "G  Continue with Google");
  }
});

// -------------------------
// 7. FORGOT PASSWORD MODAL
// -------------------------
$("forgotPassword")?.addEventListener("click", event => {
  event.preventDefault();
  $("forgotEmail").value = $("email").value.trim();
  msg("forgotMessage", "");
  $("forgotModal")?.classList.remove("hidden");
  $("forgotEmail")?.focus();
});

$("closeForgotModal")?.addEventListener("click", () => {
  $("forgotModal")?.classList.add("hidden");
});

$("forgotModal")?.addEventListener("click", event => {
  if (event.target === $("forgotModal")) $("forgotModal").classList.add("hidden");
});

$("forgotForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!sb) {
    msg("forgotMessage", "Supabase authentication is unavailable.", true);
    return;
  }

  const email = $("forgotEmail").value.trim();
  if (!email) {
    msg("forgotMessage", "Enter your email address.", true);
    return;
  }

  const button = $("sendResetLink");
  setButtonBusy(button, true, "Sending...", "Send Reset Link");

  try {
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname
    });

    if (error) {
      msg("forgotMessage", error.message, true);
    } else {
      msg("forgotMessage", "Request submitted. If the address is registered, check your inbox and spam folder. This message does not confirm delivery.");
    }
  } catch (error) {
    console.error("Password reset request error:", error);
    msg("forgotMessage", "Unable to submit the password reset request. Please try again.", true);
  } finally {
    setButtonBusy(button, false, "", "Send Reset Link");
  }
});

// -------------------------
// 8. COMPLETE PASSWORD RESET
// -------------------------
$("resetPasswordForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!sb) {
    msg("resetMessage", "Supabase authentication is unavailable.", true);
    return;
  }

  const password = $("newPassword").value;
  const confirmPassword = $("confirmNewPassword").value;

  if (password.length < 8) {
    msg("resetMessage", "Password must contain at least 8 characters.", true);
    return;
  }
  if (password !== confirmPassword) {
    msg("resetMessage", "The passwords do not match.", true);
    return;
  }

  const button = $("saveNewPassword");
  setButtonBusy(button, true, "Updating...", "Update Password");

  try {
    const { error } = await sb.auth.updateUser({ password });
    if (error) {
      msg("resetMessage", error.message, true);
      return;
    }

    msg("resetMessage", "Password updated successfully. You can now sign in.");
    await sb.auth.signOut();
    user = null;
    recoveryMode = false;

    window.setTimeout(showNormalAuth, 1400);
  } catch (error) {
    console.error("Password update error:", error);
    msg("resetMessage", "Password update failed. Reopen the reset link and try again.", true);
  } finally {
    setButtonBusy(button, false, "", "Update Password");
  }
});

// -------------------------
// 9. SIGN OUT
// -------------------------
$("signOut")?.addEventListener("click", async () => {
  if (!sb) return;
  const { error } = await sb.auth.signOut();
  if (error) {
    console.error("Sign out error:", error);
    alert("Unable to sign out. Please try again.");
    return;
  }
  user = null;
  resetAccountData();
  showNormalAuth();
});

// -------------------------
// 10. ACCOUNT DATA
// Assumed table columns:
// deposits: user_id, amount, currency, status, reference,
//           transaction_hash, sender_wallet, created_at
// withdrawals: user_id, amount, currency, status, wallet_id,
//              created_at
// wallets: user_id, label, asset, address, created_at
// ledger_entries: user_id, amount, status, entry_type, created_at
// -------------------------
async function loadAccountData() {
  if (!sb || !user) return;

  try {
    const [depositsRes, withdrawalsRes, walletsRes, ledgerRes] = await Promise.all([
      sb.from("deposits").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      sb.from("withdrawals").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      sb.from("wallets").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      sb.from("ledger_entries").select("*").eq("user_id", user.id).order("created_at", { ascending: false })
    ]);

    for (const result of [depositsRes, withdrawalsRes, walletsRes, ledgerRes]) {
      if (result.error) throw result.error;
    }

    accountData.deposits = depositsRes.data || [];
    accountData.withdrawals = withdrawalsRes.data || [];
    accountData.wallets = walletsRes.data || [];
    accountData.ledger = ledgerRes.data || [];
    render();
  } catch (error) {
    console.error("Account data loading error:", error);
    msg("authMessage", "Could not load account records. Check table names, columns and Row Level Security policies.", true);
  }
}

function allRows() {
  const deposits = accountData.deposits.map(item => ({
    ...item,
    recordType: "Deposit",
    asset: item.currency || item.asset || "—",
    referenceText: item.transaction_hash || item.reference || "—"
  }));
  const withdrawals = accountData.withdrawals.map(item => ({
    ...item,
    recordType: "Withdrawal",
    asset: item.currency || item.asset || "—",
    referenceText: item.reference || item.transaction_hash || "—"
  }));

  return [...deposits, ...withdrawals].sort((a, b) =>
    new Date(b.created_at || 0) - new Date(a.created_at || 0)
  );
}

function calculateBalance() {
  // Use posted ledger entries as the source of truth.
  // The backend must ensure each entry is posted once and cannot
  // be inserted or altered by ordinary users.
  return accountData.ledger
    .filter(entry => entry.status === "posted")
    .reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
}

function render() {
  const verifiedDeposits = accountData.deposits
    .filter(item => item.status === "verified")
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const completedWithdrawals = accountData.withdrawals
    .filter(item => item.status === "completed")
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const recordedEarnings = accountData.ledger
    .filter(item => item.status === "posted" && ["earning", "interest", "reward"].includes(String(item.entry_type || "").toLowerCase()))
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  if ($("balance")) $("balance").textContent = money(calculateBalance());
  if ($("depositsTotal")) $("depositsTotal").textContent = money(verifiedDeposits);
  if ($("withdrawalsTotal")) $("withdrawalsTotal").textContent = money(completedWithdrawals);
  if ($("earningsTotal")) $("earningsTotal").textContent = money(recordedEarnings);

  const rows = allRows();
  if ($("recentRows")) {
    $("recentRows").classList.toggle("empty", rows.length === 0);
    $("recentRows").innerHTML = rows.length
      ? rows.slice(0, 5).map(item => `
          <div class="row">
            <span><b>${escapeHtml(item.recordType)}</b><small>${escapeHtml(item.asset)} · ${escapeHtml(item.status || "pending")}</small></span>
            <strong>${money(item.amount)}</strong>
          </div>
        `).join("")
      : "No transactions recorded yet.";
  }

  if ($("statementRows")) {
    $("statementRows").innerHTML = rows.length
      ? rows.map(item => `
          <tr>
            <td>${escapeHtml(item.created_at ? new Date(item.created_at).toLocaleString() : "—")}</td>
            <td>${escapeHtml(item.recordType)}</td>
            <td>${escapeHtml(item.asset)}</td>
            <td>${money(item.amount)}</td>
            <td>${escapeHtml(item.status || "pending")}</td>
            <td>${escapeHtml(item.referenceText)}</td>
          </tr>
        `).join("")
      : '<tr><td colspan="6" class="empty">No activity yet.</td></tr>';
  }

  if ($("walletRows")) {
    $("walletRows").classList.toggle("empty", accountData.wallets.length === 0);
    $("walletRows").innerHTML = accountData.wallets.length
      ? accountData.wallets.map(wallet => `
          <div class="row wallet-row">
            <span><b>${escapeHtml(wallet.label || wallet.asset || "Wallet")}</b><small>${escapeHtml(wallet.asset || "")} · ${escapeHtml(wallet.address || "")}</small></span>
            <button type="button" class="text-btn" data-remove-wallet="${escapeHtml(wallet.id)}">Remove</button>
          </div>
        `).join("")
      : "No wallets saved.";
  }

  if ($("withdrawWallet")) {
    $("withdrawWallet").innerHTML =
      '<option value="">Select a saved wallet</option>' +
      accountData.wallets.map(wallet => `
        <option value="${escapeHtml(wallet.id)}">${escapeHtml(wallet.label || wallet.asset || "Wallet")} (${escapeHtml(wallet.asset || "")})</option>
      `).join("");
  }
}

// -------------------------
// 11. WALLET SAVE / REMOVE
// -------------------------
$("walletForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!sb || !user) {
    msg("walletMessage", "Please sign in first.", true);
    return;
  }

  const asset = $("walletAsset").value;
  const address = $("walletAddress").value.trim();
  const label = $("walletLabel").value.trim();

  if (!address) {
    msg("walletMessage", "Enter a wallet address.", true);
    return;
  }

  const button = $("walletForm").querySelector('[type="submit"]');
  setButtonBusy(button, true, "Saving...", "Save wallet");

  try {
    const { error } = await sb.from("wallets").insert({
      user_id: user.id,
      asset,
      address,
      label
    });
    if (error) throw error;

    $("walletForm").reset();
    msg("walletMessage", "Wallet saved.");
    await loadAccountData();
  } catch (error) {
    console.error("Wallet save error:", error);
    msg("walletMessage", "Could not save wallet. Check the wallets table columns and RLS insert policy.", true);
  } finally {
    setButtonBusy(button, false, "", "Save wallet");
  }
});

document.addEventListener("click", async event => {
  const button = event.target.closest("[data-remove-wallet]");
  if (!button || !sb || !user) return;

  if (!window.confirm("Remove this saved wallet?")) return;

  try {
    const { error } = await sb.from("wallets")
      .delete()
      .eq("id", button.dataset.removeWallet)
      .eq("user_id", user.id);
    if (error) throw error;
    await loadAccountData();
  } catch (error) {
    console.error("Wallet removal error:", error);
    alert("Could not remove wallet. Check the table permissions.");
  }
});

// -------------------------
// 12. SUBMIT DEPOSIT REQUEST
// -------------------------
$("depositForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!sb || !user) {
    msg("depositMessage", "Please sign in first.", true);
    return;
  }

  const amount = Number($("depositAmount").value);
  const currency = $("depositAsset").value;
  const transactionHash = $("depositTx").value.trim();
  const senderWallet = $("senderWallet").value.trim();

  if (!Number.isFinite(amount) || amount <= 0 || !transactionHash) {
    msg("depositMessage", "Enter a valid amount and transaction reference.", true);
    return;
  }

  const button = $("depositForm").querySelector('[type="submit"]');
  setButtonBusy(button, true, "Submitting...", "Submit deposit");

  try {
    const { error } = await sb.from("deposits").insert({
      user_id: user.id,
      amount,
      currency,
      status: "pending",
      transaction_hash: transactionHash,
      sender_wallet: senderWallet
    });
    if (error) throw error;

    $("depositForm").reset();
    msg("depositMessage", "Deposit request submitted for review. It has not been verified or credited.");
    await loadAccountData();
  } catch (error) {
    console.error("Deposit submission error:", error);
    msg("depositMessage", "Deposit request failed. Check deposits table columns and RLS insert policy.", true);
  } finally {
    setButtonBusy(button, false, "", "Submit deposit");
  }
});

// -------------------------
// 13. SUBMIT WITHDRAWAL REQUEST
// -------------------------
$("withdrawForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!sb || !user) {
    msg("withdrawMessage", "Please sign in first.", true);
    return;
  }

  const amount = Number($("withdrawAmount").value);
  const currency = $("withdrawAsset").value;
  const walletId = $("withdrawWallet").value;

  if (!Number.isFinite(amount) || amount <= 0 || !walletId) {
    msg("withdrawMessage", "Enter a valid amount and select a saved wallet.", true);
    return;
  }

  const button = $("withdrawForm").querySelector('[type="submit"]');
  setButtonBusy(button, true, "Submitting...", "Submit withdrawal request");

  try {
    const { error } = await sb.from("withdrawals").insert({
      user_id: user.id,
      amount,
      currency,
      status: "pending",
      wallet_id: walletId
    });
    if (error) throw error;

    $("withdrawForm").reset();
    msg("withdrawMessage", "Withdrawal request submitted for review. No funds have been transferred.");
    await loadAccountData();
  } catch (error) {
    console.error("Withdrawal submission error:", error);
    msg("withdrawMessage", "Withdrawal request failed. Check withdrawals table columns and RLS insert policy.", true);
  } finally {
    setButtonBusy(button, false, "", "Submit withdrawal request");
  }
});

// -------------------------
// 14. EXPORT CSV
// -------------------------
$("exportCsv")?.addEventListener("click", () => {
  const rows = allRows();
  if (!rows.length) {
    alert("There are no transactions to export.");
    return;
  }

  const columns = ["created_at", "recordType", "asset", "amount", "status", "referenceText"];
  const csvCell = value => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const csv = [
    columns.map(csvCell).join(","),
    ...rows.map(row => columns.map(column => csvCell(row[column])).join(","))
  ].join("\r\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "novavest-statement.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});

// -------------------------
// 15. AUTH STATE / INITIAL LOAD
// -------------------------
if (sb) {
  if (!authListenerRegistered) {
    authListenerRegistered = true;
    sb.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        recoveryMode = true;
        showRecoveryForm();
        return;
      }

      if (session?.user) {
        user = session.user;
        if (!recoveryMode) showApp();
      } else if (event === "SIGNED_OUT") {
        user = null;
        resetAccountData();
        showNormalAuth();
      }
    });
  }

  sb.auth.getSession().then(({ data, error }) => {
    if (error) {
      console.error("Session check error:", error);
      showAuth();
      return;
    }
    if (data.session?.user) {
      user = data.session.user;
      if (!recoveryMode) showApp();
    } else {
      showAuth();
    }
  });
} else {
  console.error("Supabase is not configured or the Supabase JS library did not load.");
  showAuth();
}
