
// ============================================
// NOVAVEST APPLICATION
// Supabase Authentication & Dashboard
// ============================================

// 1. SUPABASE CONFIGURATION
const SUPABASE_URL = "https://dqwkykmfnueotkrzmali.supabase.co";

// Replace the placeholder with your Supabase publishable key.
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

// 2. APPLICATION SETTINGS
const addresses = {
  USDT: "TAruQxW9vVHfq3LNs93B7YpB5TUiX162yw",
  BTC: "bc1q3f99ceqhp5ykxmjz5xc08mye6fh3yk0c44228wyzcut0s80ad0vs7g0qt4"
};

let signup = false;
let user = null;
let currentAsset = "USDT";
let recoveryMode = false;

let demo = {
  deposits: [],
  withdrawals: [],
  wallets: [],
  ledger: []
};

// 3. HELPER FUNCTIONS
const $ = id => document.getElementById(id);

const money = value =>
  Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6
  });

function msg(id, text, error = false) {
  const element = $(id);
  if (!element) return;

  element.textContent = text;
  element.style.color = error ? "#c34c4c" : "#15966b";
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function setButtonBusy(button, busy, busyText, normalText) {
  if (!button) return;
  button.disabled = busy;
  button.textContent = busy ? busyText : normalText;
}

function resetLocalData() {
  demo = {
    deposits: [],
    withdrawals: [],
    wallets: [],
    ledger: []
  };
}

// 4. AUTHENTICATION SCREENS
function showAuth() {
  $("authScreen")?.classList.remove("hidden");
  $("app")?.classList.add("hidden");
}

function showApp() {
  if (recoveryMode || !user) return;

  $("authScreen")?.classList.add("hidden");
  $("app")?.classList.remove("hidden");

  if ($("userEmail")) {
    $("userEmail").textContent = user.email || "User";
  }

  if ($("avatar")) {
    $("avatar").textContent = (user.email || "U")[0].toUpperCase();
  }

  render();
  loadAccountData();
}

function showRecoveryForm() {
  recoveryMode = true;
  showAuth();

  $("authForm")?.classList.add("hidden");
  $("resetPasswordForm")?.classList.remove("hidden");
  $("authTitle").textContent = "Reset Your Password";

  $("switchAuth")?.classList.add("hidden");
  $("switchText")?.classList.add("hidden");
  $("forgotPassword")?.classList.add("hidden");
}


// ============================================
// 5. PAGE NAVIGATION
// ============================================

document.querySelectorAll("[data-page]").forEach(element => {
  element.addEventListener("click", () => go(element.dataset.page));
});

document.querySelectorAll("[data-goto]").forEach(element => {
  element.addEventListener("click", () => go(element.dataset.goto));
});

function go(page) {
  const pageElement = $("page-" + page);
  if (!pageElement) return;

  document.querySelectorAll(".page").forEach(element => {
    element.classList.remove("active");
  });

  pageElement.classList.add("active");

  document.querySelectorAll(".nav-link[data-page]").forEach(element => {
    element.classList.toggle("active", element.dataset.page === page);
  });

  if ($("crumb")) {
    $("crumb").textContent =
      page.charAt(0).toUpperCase() + page.slice(1);
  }
}

// ============================================
// 6. SWITCH SIGN IN / SIGN UP
// ============================================

$("switchAuth")?.addEventListener("click", () => {
  signup = !signup;

  $("authTitle").textContent =
    signup ? "Create your account" : "Welcome back";

  $("authSubmit").textContent =
    signup ? "Create account" : "Sign in";

  $("switchText").textContent =
    signup ? "Already registered?" : "New to NovaVest?";

  $("switchAuth").textContent =
    signup ? "Sign in" : "Create account";

  msg("authMessage", "");
});

// ============================================
// 7. REGISTRATION AND SIGN IN
// ============================================

$("authForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const email = $("email")?.value.trim();
  const password = $("password")?.value || "";
  const button = $("authSubmit");

  if (!email || password.length < 8) {
    msg(
      "authMessage",
      "Enter a valid email and a password of at least 8 characters.",
      true
    );
    return;
  }

  if (!sb) {
    msg(
      "authMessage",
      "Supabase is unavailable. Check your configuration.",
      true
    );
    return;
  }

  setButtonBusy(
    button,
    true,
    signup ? "Creating account..." : "Signing in...",
    signup ? "Create account" : "Sign in"
  );

  try {
    const result = signup
      ? await sb.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo:
              window.location.origin + window.location.pathname
          }
        })
      : await sb.auth.signInWithPassword({
          email,
          password
        });

    if (result.error) {
      msg("authMessage", result.error.message, true);
      return;
    }

    if (signup && !result.data.session) {
      msg(
        "authMessage",
        "Registration submitted. Check your email for the confirmation link. Email delivery depends on your SMTP configuration."
      );
      return;
    }

    if (result.data.session) {
      user = result.data.session.user;
      recoveryMode = false;
      showApp();
    } else {
      msg(
        "authMessage",
        "Authentication did not complete. Please try again.",
        true
      );
    }

  } catch (error) {
    console.error("Authentication error:", error);

    msg(
      "authMessage",
      "Unable to connect to authentication. Please try again.",
      true
    );

  } finally {
    setButtonBusy(
      button,
      false,
      "",
      signup ? "Create account" : "Sign in"
    );
  }
});

// ============================================
// 8. GOOGLE SIGN-IN
// ============================================

// Add a button with id="googleSignIn" in index.html.

$("googleSignIn")?.addEventListener("click", async () => {
  if (!sb) {
    msg("authMessage", "Supabase is unavailable.", true);
    return;
  }

  try {
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo:
          window.location.origin + window.location.pathname
      }
    });

    if (error) {
      msg("authMessage", error.message, true);
    }

  } catch (error) {
    console.error("Google sign-in error:", error);
    msg("authMessage", "Google sign-in could not be started.", true);
  }
});

// ============================================
// 9. SIGN OUT
// ============================================

$("signOut")?.addEventListener("click", async () => {
  if (sb) {
    const { error } = await sb.auth.signOut();

    if (error) {
      console.error("Sign-out error:", error);
      return;
    }
  }

  user = null;
  recoveryMode = false;

  resetLocalData();
  showAuth();
});


// ============================================
// 10. PASSWORD RESET FORM
// ============================================

const resetForm = document.createElement("section");

resetForm.id = "resetPasswordForm";
resetForm.className = "hidden";

resetForm.innerHTML = `
  <h3>Create New Password</h3>

  <p>Enter and confirm your new NovaVest account password.</p>

  <div class="form-group">
    <label for="newPassword">New Password</label>
    <input
      type="password"
      id="newPassword"
      minlength="8"
      required
      autocomplete="new-password"
      placeholder="At least 8 characters"
    >
  </div>

  <div class="form-group">
    <label for="confirmNewPassword">Confirm New Password</label>
    <input
      type="password"
      id="confirmNewPassword"
      minlength="8"
      required
      autocomplete="new-password"
      placeholder="Re-enter your password"
    >
  </div>

  <button
    type="button"
    id="saveNewPassword"
    class="primary full"
  >
    Update Password
  </button>

  <p id="resetMessage" aria-live="polite"></p>
`;

$("authForm")?.insertAdjacentElement("afterend", resetForm);

// ============================================
// 11. FORGOT PASSWORD
// ============================================

$("forgotPassword")?.addEventListener("click", async event => {
  event.preventDefault();

  const emailInput = $("email");
  const email = emailInput?.value.trim() || "";

  if (!email || !emailInput.checkValidity()) {
    msg(
      "authMessage",
      "Enter your registered email address first.",
      true
    );

    emailInput?.focus();
    return;
  }

  if (!sb) {
    msg(
      "authMessage",
      "Supabase authentication is unavailable.",
      true
    );
    return;
  }

  const link = $("forgotPassword");
  const originalText = link.textContent;

  link.style.pointerEvents = "none";
  link.textContent = "Sending...";

  try {
    const redirectTo =
      window.location.origin + window.location.pathname;

    const { error } = await sb.auth.resetPasswordForEmail(
      email,
      { redirectTo }
    );

    if (error) {
      console.error("Password reset error:", error);
      msg("authMessage", error.message, true);
    } else {
      msg(
        "authMessage",
        "Supabase accepted the reset request. If the address is registered, check your inbox and spam folder. This does not confirm email delivery."
      );
    }

  } catch (error) {
    console.error(error);

    msg(
      "authMessage",
      "Could not submit the password reset request. Please try again.",
      true
    );

  } finally {
    link.style.pointerEvents = "";
    link.textContent = originalText;
  }
});

// ============================================
// 12. SAVE NEW PASSWORD
// ============================================

$("saveNewPassword")?.addEventListener("click", async () => {
  const password = $("newPassword")?.value || "";
  const confirmPassword =
    $("confirmNewPassword")?.value || "";

  const button = $("saveNewPassword");

  if (password.length < 8) {
    msg(
      "resetMessage",
      "Password must contain at least 8 characters.",
      true
    );
    return;
  }

  if (password !== confirmPassword) {
    msg(
      "resetMessage",
      "The passwords do not match.",
      true
    );
    return;
  }

  if (!sb) {
    msg(
      "resetMessage",
      "Supabase authentication is unavailable.",
      true
    );
    return;
  }

  setButtonBusy(
    button,
    true,
    "Updating password...",
    "Update Password"
  );

  try {
    const { error } = await sb.auth.updateUser({
      password
    });

    if (error) {
      msg("resetMessage", error.message, true);
      return;
    }

    msg(
      "resetMessage",
      "Password updated successfully. You can now sign in."
    );

    await sb.auth.signOut();

    user = null;
    recoveryMode = false;

    window.setTimeout(() => {
      resetForm.classList.add("hidden");

      $("authForm")?.classList.remove("hidden");
      $("switchAuth")?.classList.remove("hidden");
      $("switchText")?.classList.remove("hidden");
      $("forgotPassword")?.classList.remove("hidden");

      $("authTitle").textContent = "Welcome back";
      $("password").value = "";
      $("authSubmit").textContent = "Sign in";

      signup = false;

      showAuth();
    }, 1200);

  } catch (error) {
    console.error("Password update error:", error);

    msg(
      "resetMessage",
      "Unable to update password. Reopen the reset link and try again.",
      true
    );

  } finally {
    setButtonBusy(
      button,
      false,
      "",
      "Update Password"
    );
  }
});


// ==========================================
// SECTION 4: ACCOUNT DATA AND DASHBOARD
// ==========================================

let accountData = {
  deposits: [],
  withdrawals: [],
  wallets: [],
  ledger: []
};

async function loadAccountData() {
  if (!sb || !user) return;

  const userId = user.id;

  try {
    const [deposits, withdrawals, wallets, ledger] =
      await Promise.all([
        sb.from("deposits")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),

        sb.from("withdrawals")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),

        sb.from("wallets")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),

        sb.from("ledger_entries")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
      ]);

    const results = [
      deposits, withdrawals, wallets, ledger
    ];

    for (const result of results) {
      if (result.error) throw result.error;
    }

    accountData.deposits = deposits.data || [];
    accountData.withdrawals = withdrawals.data || [];
    accountData.wallets = wallets.data || [];
    accountData.ledger = ledger.data || [];

    render();

  } catch (error) {
    console.error("Account data error:", error);
    msg("Could not load all account data. Please check your database tables and permissions.", "error");
  }
}

function allRows() {
  const rows = [
    ...accountData.deposits.map(item => ({
      ...item,
      type: "Deposit"
    })),
    ...accountData.withdrawals.map(item => ({
      ...item,
      type: "Withdrawal"
    }))
  ];

  return rows.sort((a, b) =>
    new Date(b.created_at || 0) - new Date(a.created_at || 0)
  );
}

function calculateBalance() {
  const verifiedDeposits = accountData.deposits
    .filter(item => item.status === "verified")
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const completedWithdrawals = accountData.withdrawals
    .filter(item => item.status === "completed")
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const ledgerTotal = accountData.ledger
    .filter(item => item.status === "posted")
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  return verifiedDeposits + ledgerTotal - completedWithdrawals;
}

function render() {
  const balance = calculateBalance();

  const balanceElement = $("accountBalance");
  if (balanceElement) {
    balanceElement.textContent = money(balance);
  }

  const depositElement = $("totalDeposits");
  if (depositElement) {
    depositElement.textContent = money(
      accountData.deposits
        .filter(item => item.status === "verified")
        .reduce((sum, item) => sum + Number(item.amount || 0), 0)
    );
  }

  const withdrawalElement = $("totalWithdrawals");
  if (withdrawalElement) {
    withdrawalElement.textContent = money(
      accountData.withdrawals
        .filter(item => item.status === "completed")
        .reduce((sum, item) => sum + Number(item.amount || 0), 0)
    );
  }

  const transactionBody = $("transactionHistory");
  if (transactionBody) {
    const rows = allRows();

    transactionBody.innerHTML = rows.length
      ? rows.map(item => `
          <tr>
            <td>${escapeHtml(item.type)}</td>
            <td>${money(item.amount)}</td>
            <td>${escapeHtml(item.currency || item.asset || "USDT")}</td>
            <td>${escapeHtml(item.status || "pending")}</td>
            <td>${escapeHtml(item.created_at ? new Date(item.created_at).toLocaleDateString() : "—")}</td>
          </tr>
        `).join("")
      : `<tr><td colspan="5">No transactions yet.</td></tr>`;
  }

  const walletBody = $("walletList");
  if (walletBody) {
    walletBody.innerHTML = accountData.wallets.length
      ? accountData.wallets.map(wallet => `
          <tr>
            <td>${escapeHtml(wallet.label || wallet.name || "Wallet")}</td>
            <td>${escapeHtml(wallet.asset || wallet.currency || "")}</td>
            <td>${escapeHtml(wallet.address || "")}</td>
            <td>
              <button type="button" data-remove-wallet="${escapeHtml(wallet.id)}">
                Remove
              </button>
            </td>
          </tr>
        `).join("")
      : `<tr><td colspan="4">No saved wallets.</td></tr>`;
  }

  const withdrawalWallet = $("withdrawalWallet");
  if (withdrawalWallet) {
    withdrawalWallet.innerHTML =
      `<option value="">Select a saved wallet</option>` +
      accountData.wallets.map(wallet => `
        <option value="${escapeHtml(wallet.id)}">
          ${escapeHtml(wallet.label || wallet.name || wallet.asset || "Wallet")}
        </option>
      `).join("");
  }
}

async function removeWallet(walletId) {
  if (!sb || !user || !walletId) return;

  if (!confirm("Remove this saved wallet?")) return;

  const { error } = await sb.from("wallets")
    .delete()
    .eq("id", walletId)
    .eq("user_id", user.id);

  if (error) {
    console.error(error);
    msg("Could not remove wallet.", "error");
    return;
  }

  msg("Saved wallet removed.");
  await loadAccountData();
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-remove-wallet]");
  if (button) {
    removeWallet(button.dataset.removeWallet);
  }
});


// ==========================================
// SECTION 5: ASSETS, DEPOSITS, WALLETS,
// WITHDRAWALS, EXPORT AND INITIALIZATION
// ==========================================

// Select cryptocurrency asset
document.addEventListener("click", event => {
  const assetButton = event.target.closest("[data-asset]");

  if (assetButton) {
    currentAsset = assetButton.dataset.asset;
    updateAddress();

    document.querySelectorAll("[data-asset]").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.asset === currentAsset
      );
    });
  }
});

// Display deposit address
function updateAddress() {
  const addressElement = $("depositAddress");
  const assetElement = $("depositAsset");

  const address = addresses[currentAsset] || "";

  if (addressElement) {
    addressElement.textContent = address;
  }

  if (assetElement) {
    assetElement.textContent = currentAsset;
  }
}

// Copy deposit address
document.addEventListener("click", async event => {
  const button = event.target.closest("#copyAddress");

  if (!button) return;

  const address = addresses[currentAsset];

  try {
    await navigator.clipboard.writeText(address);
    msg("Wallet address copied.");
  } catch (error) {
    msg("Unable to copy. Please select and copy the address manually.", "error");
  }
});

// Submit deposit request
const depositForm = $("depositForm");

if (depositForm) {
  depositForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!sb || !user) {
      msg("Please sign in first.", "error");
      return;
    }

    const amount = Number($("depositAmount")?.value);
    const reference = $("depositReference")?.value.trim() || "";
    const transactionHash = $("transactionHash")?.value.trim() || "";

    if (!Number.isFinite(amount) || amount <= 0) {
      msg("Enter a valid deposit amount.", "error");
      return;
    }

    const button = depositForm.querySelector('[type="submit"]');
    setButtonBusy(button, true);

    try {
      const { error } = await sb.from("deposits").insert({
        user_id: user.id,
        amount,
        currency: currentAsset,
        status: "pending",
        reference,
        transaction_hash: transactionHash
      });

      if (error) throw error;

      depositForm.reset();
      msg("Deposit request submitted. It is awaiting verification.");
      await loadAccountData();

    } catch (error) {
      console.error(error);
      msg("Deposit request failed. Check your database columns and permissions.", "error");
    } finally {
      setButtonBusy(button, false);
    }
  });
}

// Save a withdrawal wallet
const walletForm = $("walletForm");

if (walletForm) {
  walletForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!sb || !user) {
      msg("Please sign in first.", "error");
      return;
    }

    const label = $("walletLabel")?.value.trim() || "";
    const asset = $("walletAsset")?.value || currentAsset;
    const address = $("walletAddress")?.value.trim() || "";

    if (!address) {
      msg("Enter a wallet address.", "error");
      return;
    }

    const button = walletForm.querySelector('[type="submit"]');
    setButtonBusy(button, true);

    try {
      const { error } = await sb.from("wallets").insert({
        user_id: user.id,
        label,
        asset,
        address
      });

      if (error) throw error;

      walletForm.reset();
      msg("Wallet saved.");
      await loadAccountData();

    } catch (error) {
      console.error(error);
      msg("Could not save wallet. Check your database columns and permissions.", "error");
    } finally {
      setButtonBusy(button, false);
    }
  });
}

// Submit withdrawal request
const withdrawalForm = $("withdrawalForm");

if (withdrawalForm) {
  withdrawalForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!sb || !user) {
      msg("Please sign in first.", "error");
      return;
    }

    const amount = Number($("withdrawalAmount")?.value);
    const walletId = $("withdrawalWallet")?.value || "";

    if (!Number.isFinite(amount) || amount <= 0 || !walletId) {
      msg("Enter a valid amount and select a wallet.", "error");
      return;
    }

    const button = withdrawalForm.querySelector('[type="submit"]');
    setButtonBusy(button, true);

    try {
      const { error } = await sb.from("withdrawals").insert({
        user_id: user.id,
        amount,
        status: "pending",
        wallet_id: walletId
      });

      if (error) throw error;

      withdrawalForm.reset();
      msg("Withdrawal request submitted for review.");
      await loadAccountData();

    } catch (error) {
      console.error(error);
      msg("Withdrawal request failed. Check your database columns and permissions.", "error");
    } finally {
      setButtonBusy(button, false);
    }
  });
}

// Export transaction history to CSV
const exportButton = $("exportTransactions");

if (exportButton) {
  exportButton.addEventListener("click", () => {
    const rows = allRows();

    if (!rows.length) {
      msg("There are no transactions to export.", "error");
      return;
    }

    const columns = [
      "type",
      "amount",
      "currency",
      "status",
      "created_at"
    ];

    const csv = [
      columns.join(","),
      ...rows.map(row =>
        columns.map(column => {
          const value = row[column] ?? "";
          return `"${String(value).replace(/"/g, '""')}"`;
        }).join(",")
      )
    ].join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "novavest-transactions.csv";
    link.click();

    URL.revokeObjectURL(url);
  });
}

// Handle Supabase authentication state
if (sb) {
  sb.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      recoveryMode = true;
      showRecoveryForm();
      return;
    }

    if (session?.user) {
      user = session.user;

      if (!recoveryMode) {
        showApp();
      }
    } else if (event === "SIGNED_OUT") {
      user = null;
      accountData = {
        deposits: [],
        withdrawals: [],
        wallets: [],
        ledger: []
      };
      showAuth();
    }
  });

  sb.auth.getSession().then(({ data, error }) => {
    if (error) {
      console.error(error);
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
  console.error("Supabase is not configured.");
  showAuth();
}

// Initial page setup
updateAddress();
