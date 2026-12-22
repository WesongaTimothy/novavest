/* =========================================================
   NOVAVEST — SECURE SUPABASE CLIENT APPLICATION
   Customer authentication, account access and shared helpers.

   IMPORTANT:
   - Never put Supabase service-role keys in frontend code.
   - Financial approvals and balance changes must be server-side.
   - A submitted deposit or withdrawal is not proof of settlement.
========================================================= */

"use strict";

/* =========================
   SUPABASE CONFIGURATION
========================= */

const SUPABASE_URL = "https://dqwkykmfnueotkrzmali.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_R6G4ZvYWEzm_yCwxlIrPQg_KRja7mwt";
const SITE_URL = "https://wesongatimothy.github.io/novavest/";

const $ = id => document.getElementById(id);

const sb = window.supabase?.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce"
    }
  }
);

/* =========================
   APPLICATION STATE
========================= */

let user = null;
let profile = null;
let isAdmin = false;

let signup = false;
let recoveryMode = false;
let currentAsset = "USDT";

let authVersion = 0;
let dataVersion = 0;

let openingAccount = null;
let openingUserId = null;

let records = {
  deposits: [],
  withdrawals: [],
  wallets: []
};

let adminRecords = {
  users: [],
  deposits: [],
  withdrawals: []
};

/* =========================
   SHARED HELPERS
========================= */

function message(id, text, error = false) {
  const el = $(id);
  if (!el) return;

  el.textContent = text || "";
  el.classList.toggle("error", !!error);
  el.classList.toggle("success", !error && !!text);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function formatAmount(value, asset) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return "0";

  return amount.toLocaleString("en-US", {
    minimumFractionDigits: asset === "BTC" ? 0 : 2,
    maximumFractionDigits: asset === "BTC" ? 8 : 6
  });
}

function validAmount(amount) {
  return Number.isFinite(amount) &&
    amount > 0 &&
    amount <= 1e12;
}

function validAsset(asset) {
  return ["USDT", "BTC"].includes(asset);
}

function networkForAsset(asset) {
  if (asset === "USDT") return "TRC20";
  if (asset === "BTC") return "BITCOIN";
  return "";
}

function busy(button, loading, text) {
  if (!button) return;

  if (loading) {
    button.dataset.originalText ||= button.textContent;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");

    if (text) button.textContent = text;
  } else {
    button.disabled = false;
    button.removeAttribute("aria-busy");

    if (button.dataset.originalText) {
      button.textContent = button.dataset.originalText;
      delete button.dataset.originalText;
    }
  }
}

function dateFormat(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString();
}

function friendlyError(error, fallback) {
  return error?.message ||
    fallback ||
    "An unexpected error occurred.";
}

function resetRecords() {
  records = {
    deposits: [],
    withdrawals: [],
    wallets: []
  };

  adminRecords = {
    users: [],
    deposits: [],
    withdrawals: []
  };
}

function clearPasswords() {
  [
    "password",
    "newPassword",
    "confirmNewPassword"
  ].forEach(id => {
    if ($(id)) $(id).value = "";
  });
}

/* =========================
   ACCOUNT STATE
========================= */

function resetAccount() {
  authVersion++;
  dataVersion++;

  user = null;
  profile = null;
  isAdmin = false;

  openingAccount = null;
  openingUserId = null;

  resetRecords();

  $("adminNav")?.classList.add("hidden");
}

function accountReady() {
  return !!(
    sb &&
    user?.id &&
    profile &&
    profile.account_status === "active"
  );
}

/* =========================
   AUTHENTICATION SCREENS
========================= */

function showAuth() {
  $("authScreen")?.classList.remove("hidden");
  $("app")?.classList.add("hidden");
}

function showDashboard() {
  if (!accountReady() || recoveryMode) {
    showAuth();
    return;
  }

  const name =
    profile.full_name ||
    user.email ||
    "NovaVest User";

  if ($("userEmail")) {
    $("userEmail").textContent = name;
  }

  if ($("avatar")) {
    $("avatar").textContent =
      name.charAt(0).toUpperCase();
  }

  $("adminNav")?.classList.toggle("hidden", !isAdmin);

  $("authScreen")?.classList.add("hidden");
  $("app")?.classList.remove("hidden");

  go("overview");
}

function updateAuthInterface() {
  if (!$("signupFields")) return;

  $("signupFields").classList.toggle("hidden", !signup);

  if ($("fullName")) {
    $("fullName").required = signup;
  }

  if ($("phone")) {
    $("phone").required = signup;
  }

  if ($("username")) {
    $("username").required = signup;
  }

  if ($("authTitle")) {
    $("authTitle").textContent = signup
      ? "Create your NovaVest account"
      : "Welcome back";
  }

  if ($("authDescription")) {
    $("authDescription").textContent = signup
      ? "Create your secure digital asset account."
      : "Sign in securely to access your account.";
  }

  if ($("authSubmit")) {
    $("authSubmit").textContent = signup
      ? "Create account"
      : "Sign in";
  }

  if ($("switchText")) {
    $("switchText").textContent = signup
      ? "Already have an account?"
      : "New to NovaVest?";
  }

  if ($("switchAuth")) {
    $("switchAuth").textContent = signup
      ? "Sign in"
      : "Create account";
  }

  if ($("password")) {
    $("password").autocomplete = signup
      ? "new-password"
      : "current-password";
  }

  $("forgotPassword")
    ?.parentElement
    ?.classList.toggle("hidden", signup);
}

function setRecovery(active) {
  recoveryMode = active;

  showAuth();

  $("authForm")?.classList.toggle("hidden", active);
  $("resetPasswordForm")?.classList.toggle("hidden", !active);
  $("googleSignIn")?.classList.toggle("hidden", active);
  $("switchText")?.classList.toggle("hidden", active);
  $("switchAuth")?.classList.toggle("hidden", active);

  if ($("authTitle")) {
    $("authTitle").textContent = active
      ? "Reset your password"
      : "Welcome back";
  }

  if (!active) {
    updateAuthInterface();
  }
}

/* =========================
   SWITCH SIGN-IN / SIGN-UP
========================= */

$("switchAuth")?.addEventListener("click", () => {
  signup = !signup;

  updateAuthInterface();
  message("authMessage", "");
});

/* =========================
   PROFILE VERIFICATION
========================= */

async function verifyProfile(authUser) {
  const { data, error } = await sb
    .from("profiles")
    .select("id, full_name, username, account_status")
    .eq("id", authUser.id)
    .maybeSingle();

  if (error) {
    throw new Error(
      "Unable to verify your profile. " + error.message
    );
  }

  if (!data) {
    throw new Error(
      "Your account profile has not been created. Check the profile creation trigger."
    );
  }

  if (data.account_status !== "active") {
    throw new Error(
      "Your account is inactive or suspended. Contact support."
    );
  }

  return data;
}

/* =========================
   ADMINISTRATOR VERIFICATION
========================= */

async function verifyAdministrator(authUser) {
  if (!authUser?.id) return false;

  const { data, error } = await sb.rpc(
    "is_novavest_admin"
  );

  if (error) {
    console.error(
      "Administrator verification failed:",
      error
    );

    return false;
  }

  return data === true;
}

/* =========================
   OPEN CUSTOMER ACCOUNT
========================= */

async function openAccount(authUser) {
  if (!authUser?.id || recoveryMode) return;

  if (
    openingAccount &&
    openingUserId === authUser.id
  ) {
    return openingAccount;
  }

  if (
    accountReady() &&
    user?.id === authUser.id
  ) {
    return;
  }

  const version = ++authVersion;

  user = authUser;
  showAuth();

  const task = (async () => {
    try {
      const account = await verifyProfile(authUser);

      if (
        version !== authVersion ||
        user?.id !== authUser.id ||
        recoveryMode
      ) {
        return;
      }

      const admin = await verifyAdministrator(authUser);

      if (
        version !== authVersion ||
        user?.id !== authUser.id ||
        recoveryMode
      ) {
        return;
      }

      profile = account;
      isAdmin = admin;

      showDashboard();

      await loadAccountData();

      if (version === authVersion) {
        message(
          "appMessage",
          isAdmin
            ? "Administrator access verified."
            : "Welcome to your NovaVest account."
        );
      }

    } catch (error) {
      if (version !== authVersion) return;

      resetAccount();
      showAuth();

      message(
        "authMessage",
        friendlyError(
          error,
          "Account verification failed."
        ),
        true
      );

      await sb.auth.signOut({
        scope: "local"
      });
    }
  })();

  openingAccount = task;
  openingUserId = authUser.id;

  try {
    await task;
  } finally {
    if (openingAccount === task) {
      openingAccount = null;
      openingUserId = null;
    }
  }
}
/* =========================================
   SIGNUP AND LOGIN
========================================= */

$("authForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!sb) {
    return message("authMessage", "Authentication service unavailable.", true);
  }

  const email = $("email")?.value.trim() || "";
  const password = $("password")?.value || "";
  const fullName = $("fullName")?.value.trim() || "";
  const phone = $("phone")?.value.trim() || "";
  const username = $("username")?.value.trim() || "";
  const button = $("authSubmit");

  if (!email || !password || password.length < 8) {
    return message(
      "authMessage",
      "Enter a valid email and password of at least eight characters.",
      true
    );
  }

  if (signup && (!fullName || !phone)) {
    return message(
      "authMessage",
      "Enter your full name and phone number.",
      true
    );
  }

  if (signup && !/^[A-Za-z0-9]{1,10}$/.test(username)) {
    return message(
      "authMessage",
      "Username must contain 1–10 letters or numbers, without spaces.",
      true
    );
  }

  busy(button, true, signup ? "Creating account..." : "Signing in...");

  try {
    if (signup) {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            phone,
            username
          },
          emailRedirectTo: SITE_URL
        }
      });

      if (error) {
        const errorText = error.message?.toLowerCase() || "";

        if (
          errorText.includes("profiles_username_unique") ||
          errorText.includes("duplicate key") ||
          errorText.includes("unique constraint")
        ) {
          throw new Error(
            "This username is already taken. Please choose another."
          );
        }

        throw error;
      }

      if (!data.user) {
        throw new Error("Account creation failed.");
      }

      clearPasswords();

      if (!data.session) {
        message(
          "authMessage",
          "Your NovaVest account has been created. Please check your email and click the verification link before signing in."
        );
        return;
      }

      await openAccount(data.session.user);

    } else {
      const { data, error } = await sb.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      if (!data.session?.user) {
        throw new Error("Unable to establish your login session.");
      }

      clearPasswords();
      await openAccount(data.session.user);
    }

  } catch (error) {
    message(
      "authMessage",
      friendlyError(error, "Authentication failed."),
      true
    );
  } finally {
    busy(button, false);
  }
});


/* =========================================
   GOOGLE SIGN-IN
========================================= */

$("googleSignIn")?.addEventListener("click", async () => {
  if (!sb) {
    return message("authMessage", "Authentication service unavailable.", true);
  }

  const button = $("googleSignIn");
  busy(button, true, "Connecting to Google...");

  try {
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: SITE_URL
      }
    });

    if (error) throw error;

  } catch (error) {
    message(
      "authMessage",
      friendlyError(error, "Google sign-in failed."),
      true
    );

    busy(button, false);
  }
});


/* =========================================
   REQUEST PASSWORD RESET
========================================= */

$("forgotPassword")?.addEventListener("click", async event => {
  event.preventDefault();

  if (!sb) {
    return message("authMessage", "Authentication service unavailable.", true);
  }

  const email = $("email")?.value.trim() || "";

  if (!email || !$("email")?.checkValidity()) {
    return message("authMessage", "Enter your email address first.", true);
  }

  try {
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: SITE_URL
    });

    if (error) throw error;

    message(
      "authMessage",
      "If this email is registered, a password reset link will be sent."
    );

  } catch (error) {
    message(
      "authMessage",
      friendlyError(error, "Unable to request password reset."),
      true
    );
  }
});


/* =========================================
   SAVE NEW PASSWORD
========================================= */

$("resetPasswordForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const password = $("newPassword")?.value || "";
  const confirmation = $("confirmNewPassword")?.value || "";
  const button = $("saveNewPassword");

  if (password.length < 8 || password !== confirmation) {
    return message(
      "resetMessage",
      "Passwords must match and contain at least eight characters.",
      true
    );
  }

  if (!sb || !recoveryMode) {
    return message(
      "resetMessage",
      "Open a valid password recovery link first.",
      true
    );
  }

  busy(button, true, "Updating password...");

  try {
    const { error } = await sb.auth.updateUser({ password });

    if (error) throw error;

    const result = await sb.auth.signOut();

    if (result.error) throw result.error;

    resetAccount();
    signup = false;
    setRecovery(false);
    clearPasswords();

    message("authMessage", "Password updated. You can now sign in.");

  } catch (error) {
    message(
      "resetMessage",
      friendlyError(error, "Password update failed."),
      true
    );
  } finally {
    busy(button, false);
  }
});


/* =========================================
   SIGN OUT
========================================= */

$("signOut")?.addEventListener("click", async () => {
  if (!sb) return;

  try {
    const { error } = await sb.auth.signOut();

    if (error) throw error;

    resetAccount();
    clearPasswords();
    showAuth();

    message("authMessage", "You have signed out successfully.");

  } catch (error) {
    message(
      "appMessage",
      friendlyError(error, "Sign-out failed."),
      true
    );
  }
});

/* =========================================
   NAVIGATION
========================================= */

function go(page) {
  if (!accountReady()) return;

  if (page === "admin" && !isAdmin) {
    return message("appMessage", "Administrator access required.", true);
  }

  const target = $("page-" + page);
  if (!target) return;

  document.querySelectorAll(".page").forEach(el => {
    el.classList.remove("active");
  });

  target.classList.add("active");

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  if ($("crumb")) {
    $("crumb").textContent =
      page === "admin"
        ? "Administration"
        : page.charAt(0).toUpperCase() + page.slice(1);
  }

  if (page === "withdraw") fillWithdrawalWallets();
  if (page === "admin") loadAdminData();
}

document.querySelectorAll("[data-page], [data-goto]").forEach(element => {
  element.addEventListener("click", () => {
    go(element.dataset.page || element.dataset.goto);
  });
});


/* =========================================
   CUSTOMER DATA
========================================= */

async function loadAccountData() {
  if (!accountReady()) return false;

  const uid = user.id;
  const version = ++dataVersion;

  const tables = ["deposits", "withdrawals", "wallets"];

  try {
    const results = await Promise.all(
      tables.map(table =>
        sb.from(table)
          .select("*")
          .eq("user_id", uid)
          .order("created_at", { ascending: false })
      )
    );

    results.forEach((result, index) => {
      if (result.error) {
        throw new Error(
          `${tables[index]}: ${result.error.message}`
        );
      }
    });

    if (
      version !== dataVersion ||
      user?.id !== uid ||
      !accountReady()
    ) {
      return false;
    }

    records.deposits = results[0].data || [];
    records.withdrawals = results[1].data || [];
    records.wallets = results[2].data || [];

    renderCustomer();
    return true;

  } catch (error) {
    if (version !== dataVersion || user?.id !== uid) {
      return false;
    }

    records = {
      deposits: [],
      withdrawals: [],
      wallets: []
    };

    renderCustomer();

    message(
      "appMessage",
      "Unable to load records: " + error.message,
      true
    );

    return false;
  }
}


function allRows() {
  return [
    ...records.deposits.map(row => ({
      ...row,
      type: "Deposit"
    })),
    ...records.withdrawals.map(row => ({
      ...row,
      type: "Withdrawal"
    }))
  ].sort(
    (a, b) =>
      new Date(b.created_at || 0) -
      new Date(a.created_at || 0)
  );
}


function txReference(row) {
  return (
    row.tx_hash ||
    row.transaction_hash ||
    row.id ||
    "—"
  );
}


/* =========================================
   CUSTOMER DASHBOARD
========================================= */

function renderCustomer() {
  // Balances must come from a trusted server-side
  // reconciliation process, not browser calculations.

  if ($("balanceUSDT")) {
    $("balanceUSDT").textContent = "Not reconciled";
  }

  if ($("balanceBTC")) {
    $("balanceBTC").textContent = "Not reconciled";
  }

  if ($("depositsTotal")) {
    $("depositsTotal").textContent =
      records.deposits.filter(row =>
        ["verified", "completed"].includes(row.status)
      ).length;
  }

  if ($("withdrawalsTotal")) {
    $("withdrawalsTotal").textContent =
      records.withdrawals.filter(
        row => row.status === "completed"
      ).length;
  }

  const rows = allRows();

  if ($("statementRows")) {
    $("statementRows").innerHTML = rows.length
      ? rows.map(row => `
          <tr>
            <td>${escapeHTML(dateFormat(row.created_at))}</td>
            <td>${escapeHTML(row.type)}</td>
            <td>${escapeHTML(row.asset)}</td>
            <td>${escapeHTML(formatAmount(row.amount, row.asset))}</td>
            <td>${escapeHTML(row.status || "pending")}</td>
            <td>${escapeHTML(txReference(row))}</td>
          </tr>
        `).join("")
      : `
          <tr>
            <td colspan="6" class="empty">
              No activity recorded yet.
            </td>
          </tr>
        `;
  }

  if ($("recentRows")) {
    $("recentRows").innerHTML = rows.length
      ? rows.slice(0, 5).map(row => `
          <div class="transaction-row">
            <b>${escapeHTML(row.type)}</b>
            ${escapeHTML(formatAmount(row.amount, row.asset))}
            ${escapeHTML(row.asset)}
            · ${escapeHTML(row.status || "pending")}
          </div>
        `).join("")
      : "No transactions recorded yet.";
  }

  renderWallets();
  fillWithdrawalWallets();
}


/* =========================================
   DISPLAY SAVED WALLETS
========================================= */

function renderWallets() {
  if (!$("walletRows")) return;

  $("walletRows").innerHTML = records.wallets.length
    ? records.wallets.map(wallet => `
        <div class="transaction-row">
          <b>${escapeHTML(wallet.label || "Wallet")}</b>
          (${escapeHTML(wallet.asset)} ·
          ${escapeHTML(wallet.network || "")})

          <br>
          <small>${escapeHTML(wallet.address)}</small>

          <button
            type="button"
            class="text-btn"
            data-remove-wallet="${escapeHTML(wallet.id)}"
          >
            Remove
          </button>
        </div>
      `).join("")
    : "No wallets saved.";
}


/* =========================================
   LOAD WITHDRAWAL WALLETS
========================================= */

async function fillWithdrawalWallets() {
  const select = $("withdrawWallet");
  const assetSelect = $("withdrawAsset");

  if (!select || !assetSelect || !accountReady()) return;

  const asset = assetSelect.value;
  const uid = user.id;

  select.replaceChildren(
    new Option("Loading saved wallets...", "")
  );

  select.disabled = true;

  try {
    const { data, error } = await sb
      .from("wallets")
      .select("id, asset, network, address, label")
      .eq("user_id", uid)
      .eq("asset", asset);

    if (error) throw error;

    if (user?.id !== uid || assetSelect.value !== asset) {
      return;
    }

    records.wallets = [
      ...records.wallets.filter(wallet => wallet.asset !== asset),
      ...(data || [])
    ];

    select.replaceChildren();

    if (!data || data.length === 0) {
      select.add(
        new Option(
          `No ${asset} wallet saved — visit Wallet settings`,
          ""
        )
      );

      select.disabled = true;
      return;
    }

    select.add(
      new Option("Select your destination wallet", "")
    );

    data.forEach(wallet => {
      const label = wallet.label || wallet.address;

      select.add(
        new Option(
          `${label} (${wallet.network || asset})`,
          String(wallet.id)
        )
      );
    });

    select.disabled = false;

  } catch (error) {
    console.error("Withdrawal wallet loading:", error);

    select.replaceChildren(
      new Option("Unable to load wallets. Please retry.", "")
    );

    select.disabled = true;

    message(
      "withdrawMessage",
      "Unable to load saved wallets: " + error.message,
      true
    );
  }
}


/* =========================================
   WITHDRAWAL ASSET CHANGE
========================================= */

$("withdrawAsset")?.addEventListener(
  "change",
  fillWithdrawalWallets
);


/* =========================================
   REMOVE SAVED WALLET
========================================= */

$("walletRows")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-remove-wallet]");

  if (!button || !accountReady()) return;

  if (!confirm("Remove this saved wallet?")) return;

  const uid = user.id;

  try {
    const { error } = await sb
      .from("wallets")
      .delete()
      .eq("id", button.dataset.removeWallet)
      .eq("user_id", uid);

    if (error) throw error;

    if (user?.id === uid) {
      await loadAccountData();
    }

  } catch (error) {
    message(
      "walletMessage",
      friendlyError(error, "Unable to remove wallet."),
      true
    );
  }
});


/* =========================================
   SAVE NEW WALLET
========================================= */

$("walletForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!accountReady()) {
    return message(
      "walletMessage",
      "Sign in with an active account.",
      true
    );
  }

  const address = $("walletAddress")?.value.trim() || "";
  const asset = $("walletAsset")?.value || "";
  const label = $("walletLabel")?.value.trim() || "";

  if (!validAsset(asset) || address.length < 16) {
    return message(
      "walletMessage",
      "Enter a valid wallet address and asset.",
      true
    );
  }

  const form = event.currentTarget;
  const button = form.querySelector('[type="submit"]');
  const uid = user.id;

  busy(button, true, "Saving wallet...");

  try {
    const { error } = await sb
      .from("wallets")
      .insert({
        user_id: uid,
        asset,
        network: networkForAsset(asset),
        address,
        label
      });

    if (error) throw error;

    if (user?.id !== uid) return;

    form.reset();

    message(
      "walletMessage",
      "Wallet saved. Confirm the network before requesting a payout."
    );

    await loadAccountData();

  } catch (error) {
    if (user?.id === uid) {
      message(
        "walletMessage",
        friendlyError(error, "Unable to save wallet."),
        true
      );
    }

  } finally {
    busy(button, false);
  }
});

/* =========================================
   DEPOSIT ADDRESSES
========================================= */

const DEPOSIT_ADDRESSES = {
  USDT: "TAruQxW9vVHfq3LNs93B7YpB5TUiX162yw",
  BTC: "bc1q3f99ceqhp5ykxmjz5xc08mye6fh3yk0c44228wyzcut0s80ad0vs7g0qt4"
};


/* =========================================
   UPDATE DEPOSIT ADDRESS DISPLAY
========================================= */

function updateAddress() {
  if (!validAsset(currentAsset)) return;

  const address = DEPOSIT_ADDRESSES[currentAsset];

  if ($("depositNetwork")) {
    $("depositNetwork").textContent =
      currentAsset === "USDT"
        ? "TRON (TRC20)"
        : "Bitcoin network";
  }

  if ($("depositAddress")) {
    $("depositAddress").textContent = address;
  }

  if ($("copyAddress")) {
    $("copyAddress").disabled = !address;
  }

  if ($("depositAsset")) {
    $("depositAsset").value = currentAsset;
  }
}


/* =========================================
   DEPOSIT ASSET BUTTONS
========================================= */

document.querySelectorAll("[data-asset]").forEach(button => {
  button.addEventListener("click", () => {
    const asset = button.dataset.asset;

    if (!validAsset(asset)) return;

    currentAsset = asset;

    document.querySelectorAll("[data-asset]").forEach(element => {
      element.classList.toggle("active", element === button);
    });

    updateAddress();
  });
});


/* =========================================
   DEPOSIT ASSET SELECT
========================================= */

$("depositAsset")?.addEventListener("change", () => {
  const asset = $("depositAsset").value;

  if (!validAsset(asset)) return;

  currentAsset = asset;

  document.querySelectorAll("[data-asset]").forEach(element => {
    element.classList.toggle(
      "active",
      element.dataset.asset === currentAsset
    );
  });

  updateAddress();
});


/* =========================================
   COPY DEPOSIT ADDRESS
========================================= */

$("copyAddress")?.addEventListener("click", async () => {
  const address = DEPOSIT_ADDRESSES[currentAsset];

  if (!address) {
    return message(
      "depositMessage",
      "Deposit address unavailable.",
      true
    );
  }

  try {
    await navigator.clipboard.writeText(address);

    message(
      "depositMessage",
      "Deposit address copied successfully."
    );

  } catch (error) {
    message(
      "depositMessage",
      "Unable to copy address. Please copy it manually.",
      true
    );
  }
});


/* =========================================
   INSERT CUSTOMER REQUEST
   Status is omitted intentionally.
   Database default should create pending.
========================================= */

async function insertPendingRequest(
  table,
  payload,
  messageId,
  form
) {
  if (!accountReady()) {
    return message(
      messageId,
      "Sign in with an active account.",
      true
    );
  }

  const uid = user.id;
  const button = form.querySelector('[type="submit"]');

  busy(button, true, "Submitting...");

  try {
    const { error } = await sb
      .from(table)
      .insert({
        ...payload,
        user_id: uid
      });

    if (error) throw error;

    if (user?.id !== uid) return;

    form.reset();

    message(
      messageId,
      "Your request has been submitted for review. Submission is not confirmation of a transfer or credit."
    );

    await loadAccountData();

  } catch (error) {
    if (user?.id === uid) {
      message(
        messageId,
        friendlyError(error, "Unable to submit request."),
        true
      );
    }

  } finally {
    busy(button, false);
  }
}


/* =========================================
   DEPOSIT REQUEST
   Uses tx_hash, sender_address and network.
========================================= */

$("depositForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const rawAmount = $("depositAmount")?.value.trim() || "";
  const amount = Number(rawAmount);
  const asset = $("depositAsset")?.value || "";
  const txHash = $("depositTx")?.value.trim() || "";
  const senderAddress = $("senderWallet")?.value.trim() || "";

  if (
    !rawAmount ||
    !validAmount(amount) ||
    !validAsset(asset) ||
    !txHash
  ) {
    return message(
      "depositMessage",
      "Enter a valid amount, asset and transaction hash.",
      true
    );
  }

  await insertPendingRequest(
    "deposits",
    {
      asset,
      network: networkForAsset(asset),
      amount,
      tx_hash: txHash,
      sender_address: senderAddress || null
    },
    "depositMessage",
    event.currentTarget
  );
});


/* =========================================
   WITHDRAWAL REQUEST
   Destination comes from a saved wallet.
========================================= */

$("withdrawForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!accountReady()) {
    return message(
      "withdrawMessage",
      "Sign in with an active account.",
      true
    );
  }

  const rawAmount = $("withdrawAmount")?.value.trim() || "";
  const amount = Number(rawAmount);
  const asset = $("withdrawAsset")?.value || "";
  const walletId = $("withdrawWallet")?.value || "";

  const wallet = records.wallets.find(
    item =>
      String(item.id) === String(walletId) &&
      item.asset === asset
  );

  if (
    !rawAmount ||
    !validAmount(amount) ||
    !validAsset(asset) ||
    !wallet
  ) {
    return message(
      "withdrawMessage",
      "Enter a valid amount and select a matching saved wallet.",
      true
    );
  }

  await insertPendingRequest(
    "withdrawals",
    {
      asset,
      amount,
      destination_address: wallet.address,
      network: wallet.network || networkForAsset(asset)
    },
    "withdrawMessage",
    event.currentTarget
  );
});


/* =========================================
   INITIAL DEPOSIT ADDRESS
========================================= */

updateAddress();
/* =========================================
   CSV STATEMENT EXPORT
========================================= */

$("exportCsv")?.addEventListener("click", () => {
  if (!accountReady()) return;

  const rows = allRows();

  if (!rows.length) {
    return message(
      "appMessage",
      "No transactions available to export.",
      true
    );
  }

  const fields = [
    "created_at",
    "type",
    "asset",
    "amount",
    "status",
    "reference"
  ];

  const csvValue = value => {
    let text = String(value ?? "");

    // Prevent spreadsheet formula injection.
    if (/^[=+\-@\t\r\n]/.test(text)) {
      text = "'" + text;
    }

    return '"' + text.replace(/"/g, '""') + '"';
  };

  const csv = [
    fields.join(","),
    ...rows.map(row =>
      fields.map(field =>
        csvValue(
          field === "reference"
            ? txReference(row)
            : row[field]
        )
      ).join(",")
    )
  ].join("\r\n");

  const blob = new Blob(
    [csv],
    { type: "text/csv;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "novavest-statement.csv";

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
});


/* =========================================
   PDF / PRINT STATEMENT EXPORT
========================================= */

$("exportPdf")?.addEventListener("click", async () => {
  if (!accountReady()) return;
  const startValue = $("statementStartDate")?.value || "";
  const endValue = $("statementEndDate")?.value || "";
  if (!startValue || !endValue || startValue > endValue) {
    return message("statementMessage", "Select a valid start and end date.", true);
  }
  const startDate = new Date(`${startValue}T00:00:00`);
  const endDate = new Date(`${endValue}T23:59:59.999`);
  const rows = allRows().filter(row => {
    const date = new Date(row.created_at);
    return !Number.isNaN(date.getTime()) && date >= startDate && date <= endDate;
  });
  if (!rows.length) {
    return message("statementMessage", "No transactions found in this date range.", true);
  }
  const button = $("exportPdf");
  busy(button, true, "Generating PDF...");
  try {
    // Include jsPDF in index.html before app.js (see delivery instructions).
    const JsPDF = window.jspdf?.jsPDF;
    if (!JsPDF) throw new Error("PDF library missing. Add the jsPDF script to index.html.");
    const pdf = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const margin = 14;
    const columns = [14, 49, 82, 119, 149, 178];
    const widths = [33, 31, 35, 28, 27, 104];
    let y = 0;
    const header = () => {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(18);
      pdf.text("NovaVest Account Transaction Statement", margin, 17);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.text(`Name: ${String(profile?.full_name || "Not provided")}`, margin, 25);
      pdf.text(`Username: ${String(profile?.username || "Not provided")}`, margin, 31);
      pdf.text(`Email: ${String(user?.email || "Not provided")}`, margin, 37);
      pdf.text(`Period: ${startValue} to ${endValue} | Transactions: ${rows.length}`, margin, 43);
      pdf.text(`Generated: ${new Date().toLocaleString()}`, margin, 49);
      pdf.setFillColor(0, 59, 117);
      pdf.rect(margin, 55, pageWidth - margin * 2, 9, "F");
      pdf.setTextColor(255, 255, 255);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(9);
      ["Date", "Type", "Asset", "Amount", "Status", "Reference"].forEach((label, i) => {
        pdf.text(label, columns[i] + 2, 61);
      });
      pdf.setTextColor(30, 30, 30);
      pdf.setFont("helvetica", "normal");
      y = 69;
    };
    header();
    const printable = value => String(value ?? "-").replace(/[\r\n\t]+/g, " ");
    rows.forEach((row, index) => {
      const values = [
        dateFormat(row.created_at), row.type, row.asset,
        formatAmount(row.amount, row.asset), row.status || "pending", txReference(row)
      ];
      pdf.setFontSize(8);
      const cells = values.map((value, i) =>
        pdf.splitTextToSize(printable(value), widths[i] - 4)
      );
      const height = Math.max(9, ...cells.map(lines => lines.length * 4 + 3));
      if (y + height > 185) {
        pdf.addPage();
        header();
      }
      if (index % 2 === 0) {
        pdf.setFillColor(242, 246, 251);
        pdf.rect(margin, y - 4, pageWidth - margin * 2, height, "F");
      }
      cells.forEach((lines, i) => pdf.text(lines, columns[i] + 2, y));
      y += height;
    });
    const totalPages = pdf.internal.getNumberOfPages();
    for (let page = 1; page <= totalPages; page++) {
      pdf.setPage(page);
      pdf.setFontSize(8);
      pdf.setTextColor(90, 90, 90);
      pdf.text("Transaction records only; not proof of settlement or reconciliation.", margin, 199);
      pdf.text(`Page ${page} of ${totalPages}`, pageWidth - margin, 199, { align: "right" });
    }
    const accountName = String(
      profile?.full_name || profile?.username || user?.email?.split("@")[0] || "account"
    ).normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "")
      .slice(0, 60) || "account";
    pdf.save(`novavest-${accountName}-statement-${startValue}-to-${endValue}.pdf`);
    message("statementMessage", "PDF statement downloaded successfully.");
  } catch (error) {
    message("statementMessage", friendlyError(error, "Unable to generate PDF."), true);
  } finally {
    busy(button, false);
  }
});

/* =========================================
   CREATE ADMINISTRATOR WORKSPACE
========================================= */

function createAdminWorkspace() {
  $("page-admin")?.remove();
  $("adminNav")?.remove();

  const nav = document.querySelector(".sidebar nav");
  const main = document.querySelector(".main");

  if (!nav || !main) {
    console.error("Admin workspace: sidebar or main container not found.");
    return;
  }

  const navButton = document.createElement("button");

  navButton.type = "button";
  navButton.id = "adminNav";
  navButton.className = "nav-link hidden";
  navButton.dataset.page = "admin";
  navButton.textContent = "⚙ Administration";

  nav.appendChild(navButton);

  navButton.addEventListener("click", () => go("admin"));

  const section = document.createElement("section");

  section.className = "page";
  section.id = "page-admin";

  section.innerHTML = `
    <div class="page-heading">
      <div class="eyebrow">NOVAVEST MANAGEMENT</div>
      <h1>Administrator workspace</h1>
      <p class="muted">
        Review customer accounts and transaction requests.
      </p>
    </div>

    <div class="notice">
      <b>Administrator access</b>
      <span>
        Approvals and account changes must be performed
        by protected server-side functions.
      </span>
    </div>

    <div class="stats">
      <article class="stat-card">
        <div class="stat-head">Customer accounts</div>
        <strong id="adminUserCount">—</strong>
        <small>Registered accounts</small>
      </article>

      <article class="stat-card">
        <div class="stat-head">Pending deposits</div>
        <strong id="adminDepositCount">—</strong>
        <small>Awaiting review</small>
      </article>

      <article class="stat-card">
        <div class="stat-head">Pending withdrawals</div>
        <strong id="adminWithdrawalCount">—</strong>
        <small>Awaiting review</small>
      </article>
    </div>

    <article class="panel">
      <div class="panel-title">
        <h2>Customer accounts</h2>
        <button
          class="secondary"
          id="adminRefresh"
          type="button"
        >
          Refresh
        </button>
      </div>

      <div class="form-group" style="margin:15px 0;">
        <label for="adminCustomerSearch">Search users by username</label>
        <input
          type="search"
          id="adminCustomerSearch"
          placeholder="Enter username..."
          aria-label="Search users by username"
          autocomplete="off"
        >
        <small id="adminSearchCount" aria-live="polite"></small>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Customer ID</th>
              <th>Name</th>
              <th>Username</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody id="adminUsersRows">
            <tr>
              <td colspan="5">Loading accounts...</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        id="adminCustomerDeposits"
        class="table-wrap"
        style="margin-top:20px;"
      >
        <p class="muted">
          Select a customer's deposit history to view their deposits.
        </p>
      </div>
    </article>

    <article class="panel">
      <h2>Deposit review queue</h2>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Customer</th>
              <th>Asset</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Reference</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody id="adminDepositsRows">
            <tr>
              <td colspan="7">Loading deposits...</td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>

    <article class="panel">
      <h2>Withdrawal review queue</h2>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Customer</th>
              <th>Asset</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody id="adminWithdrawalsRows">
            <tr>
              <td colspan="6">Loading withdrawals...</td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>
  `;

  main.appendChild(section);

  $("adminRefresh")?.addEventListener("click", loadAdminData);

  $("adminCustomerSearch")?.addEventListener("input", renderAdmin);

  section.addEventListener("click", event => {
    const depositButton = event.target.closest(
      '[data-admin-action="view-customer-deposits"]'
    );

    if (depositButton) {
      void renderCustomerDeposits(depositButton.dataset.userId);
      return;
    }

    handleAdminAction(event);
  });
}
/* =========================================
   ADMIN DATA LOADING
========================================= */

async function loadAdminData() {
  if (!accountReady() || !isAdmin) return;

  const button = $("adminRefresh");
  const adminUserId = user.id;

  busy(button, true, "Refreshing...");

  try {
    const [
      usersResult,
      depositsResult,
      withdrawalsResult
    ] = await Promise.all([
      sb.rpc("novavest_admin_customer_directory"),

      sb.from("deposits")
        .select("id, user_id, asset, amount, status, tx_hash, created_at")
        .order("created_at", { ascending: false })
        .limit(200),

      sb.from("withdrawals")
        .select("id, user_id, asset, amount, status, destination_address, created_at")
        .order("created_at", { ascending: false })
        .limit(200)
    ]);

    if (usersResult.error) throw usersResult.error;
    if (depositsResult.error) throw depositsResult.error;
    if (withdrawalsResult.error) throw withdrawalsResult.error;

    if (
      !accountReady() ||
      !isAdmin ||
      user.id !== adminUserId
    ) {
      return;
    }

    adminRecords.users = usersResult.data || [];
    adminRecords.deposits = depositsResult.data || [];
    adminRecords.withdrawals = withdrawalsResult.data || [];

    renderAdmin();

  } catch (error) {
    console.error("Admin dashboard:", error);

    message(
      "appMessage",
      "Administrator data could not be loaded. Check administrator permissions, RPC access and actual database columns: " + error.message,
      true
    );

  } finally {
    busy(button, false);
  }
}


/* =========================================
   RENDER ADMIN DASHBOARD
========================================= */

function renderAdmin() {
  if (!accountReady() || !isAdmin) return;

  const {
    users,
    deposits,
    withdrawals
  } = adminRecords;

  if ($("adminUserCount")) {
    $("adminUserCount").textContent = users.length;
  }

  if ($("adminDepositCount")) {
    $("adminDepositCount").textContent =
      deposits.filter(row => row.status === "pending").length;
  }

  if ($("adminWithdrawalCount")) {
    $("adminWithdrawalCount").textContent =
      withdrawals.filter(row => row.status === "pending").length;
  }


  /* CUSTOMER SEARCH */

  const search = (
    $("adminCustomerSearch")?.value || ""
  ).trim().toLowerCase();

  const filteredUsers = users.filter(account =>
    String(account.username || "").toLowerCase().includes(search)
  );

  if ($("adminSearchCount")) {
    $("adminSearchCount").textContent =
      `${filteredUsers.length} user(s) found`;
  }

  /* CUSTOMER TABLE */

  if ($("adminUsersRows")) {
    $("adminUsersRows").innerHTML = filteredUsers.length
      ? filteredUsers.map(account => `
          <tr>
            <td>${escapeHTML(account.user_id)}</td>

            <td>
              <strong>
                ${escapeHTML(account.full_name || "Customer")}
              </strong>
              <br>
              <small>${escapeHTML(account.email || "")}</small>
              <br>
              <small>${escapeHTML(account.phone || "")}</small>
            </td>

            <td>
              <strong>
                ${escapeHTML(account.username || "Not set")}
              </strong>
            </td>

            <td>
              ${escapeHTML(account.account_status || "unknown")}
            </td>

            <td>
              <button
                type="button"
                class="text-btn"
                data-admin-action="view-customer-deposits"
                data-user-id="${escapeHTML(account.user_id)}"
              >
                View deposits
              </button>

              ${
                account.account_status === "active"
                  ? `
                    <button
                      type="button"
                      class="text-btn"
                      data-admin-action="suspend"
                      data-user-id="${escapeHTML(account.user_id)}"
                    >
                      Suspend
                    </button>
                  `
                  : `
                    <button
                      type="button"
                      class="text-btn"
                      data-admin-action="reactivate"
                      data-user-id="${escapeHTML(account.user_id)}"
                    >
                      Reactivate
                    </button>
                  `
              }
            </td>
          </tr>
        `).join("")
      : `
          <tr>
            <td colspan="5">
              No matching customer accounts found.
            </td>
          </tr>
        `;
  }


  function customerLabel(customerId) {
    const account = users.find(item => String(item.user_id) === String(customerId));
    return account?.username || account?.full_name || String(customerId || "Unknown");
  }

  /* DEPOSIT REVIEW TABLE */

  if ($("adminDepositsRows")) {
    $("adminDepositsRows").innerHTML = deposits.length
      ? deposits.map(row => `
          <tr>
            <td>
              ${escapeHTML(dateFormat(row.created_at))}
            </td>

            <td>
              ${escapeHTML(customerLabel(row.user_id))}
            </td>

            <td>
              ${escapeHTML(row.asset)}
            </td>

            <td>
              ${escapeHTML(formatAmount(row.amount, row.asset))}
            </td>

            <td>
              ${escapeHTML(row.status || "pending")}
            </td>

            <td>
              ${escapeHTML(row.tx_hash || "—")}
            </td>

            <td>
              ${
                row.status === "pending"
                  ? `
                    <button
                      type="button"
                      class="text-btn"
                      data-admin-action="verify-deposit"
                      data-record-id="${escapeHTML(row.id)}"
                    >
                      Review
                    </button>

                    <button
                      type="button"
                      class="text-btn"
                      data-admin-action="cancel-deposit"
                      data-record-id="${escapeHTML(row.id)}"
                    >
                      Cancel
                    </button>
                  `
                  : "—"
              }
            </td>
          </tr>
        `).join("")
      : `
          <tr>
            <td colspan="7">No deposit records.</td>
          </tr>
        `;
  }


  /* WITHDRAWAL REVIEW TABLE */

  if ($("adminWithdrawalsRows")) {
    $("adminWithdrawalsRows").innerHTML = withdrawals.length
      ? withdrawals.map(row => `
          <tr>
            <td>
              ${escapeHTML(dateFormat(row.created_at))}
            </td>

            <td>
              ${escapeHTML(customerLabel(row.user_id))}
            </td>

            <td>
              ${escapeHTML(row.asset)}
            </td>

            <td>
              ${escapeHTML(formatAmount(row.amount, row.asset))}
            </td>

            <td>
              ${escapeHTML(row.status || "pending")}
            </td>

            <td>
              ${
                row.status === "pending"
                  ? `
                    <button
                      type="button"
                      class="text-btn"
                      data-admin-action="review-withdrawal"
                      data-record-id="${escapeHTML(row.id)}"
                    >
                      Review
                    </button>

                    <button
                      type="button"
                      class="text-btn"
                      data-admin-action="cancel-withdrawal"
                      data-record-id="${escapeHTML(row.id)}"
                    >
                      Cancel
                    </button>
                  `
                  : "—"
              }
            </td>
          </tr>
        `).join("")
      : `
          <tr>
            <td colspan="6">No withdrawal requests.</td>
          </tr>
        `;
  }
}


/* =========================================
   VIEW CUSTOMER DEPOSIT HISTORY
========================================= */

async function renderCustomerDeposits(customerId) {
  if (!accountReady() || !isAdmin) return;
  const container = $("adminCustomerDeposits");
  if (!container) return;
  const account = adminRecords.users.find(item => String(item.user_id) === String(customerId));
  if (!account) { container.textContent = "Customer not found."; return; }
  const adminId = user.id;
  container.textContent = "Loading deposit history...";
  try {
    // Query the selected customer's full history, not the 200-row admin queue.
    const deposits = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await sb.from("deposits")
        .select("id, user_id, created_at, asset, amount, status, tx_hash")
        .eq("user_id", customerId)
        .order("created_at", { ascending: false })
        .range(offset, offset + 499);
      if (error) throw error;
      deposits.push(...(data || []));
      if (!data || data.length < 500) break;
    }
    if (!accountReady() || !isAdmin || user.id !== adminId) return;
    container.innerHTML = `
      <h3>Customer deposit history</h3>
      <p><strong>${escapeHTML(account.full_name || "Customer")}</strong><br>
      Username: ${escapeHTML(account.username || "Not set")}<br>
      Email: ${escapeHTML(account.email || "")}</p>
      <div class="table-wrap"><table><thead><tr>
        <th>Date</th><th>Asset</th><th>Amount</th><th>Status</th><th>Reference</th>
      </tr></thead><tbody>
        ${deposits.length ? deposits.map(row => `<tr>
          <td>${escapeHTML(dateFormat(row.created_at))}</td>
          <td>${escapeHTML(row.asset)}</td>
          <td>${escapeHTML(formatAmount(row.amount, row.asset))}</td>
          <td>${escapeHTML(row.status || "pending")}</td>
          <td>${escapeHTML(row.tx_hash || "—")}</td>
        </tr>`).join("") : '<tr><td colspan="5">No deposit records for this customer.</td></tr>'}
      </tbody></table></div>`;
  } catch (error) {
    if (user?.id === adminId) {
      container.textContent = "Unable to load customer deposits: " + error.message;
    }
  }
}

/* =========================================
   SECURE ADMINISTRATOR RPC CALLER
========================================= */

async function callAdminFunction(name, parameters) {
  if (!accountReady() || !isAdmin) {
    throw new Error("Administrator access required.");
  }

  const { data, error } = await sb.rpc(name, parameters);

  if (error) throw error;

  return data;
}


/* =========================================
   ADMINISTRATOR ACTION HANDLER
========================================= */

async function handleAdminAction(event) {
  const button = event.target.closest("[data-admin-action]");

  if (!button || !accountReady() || !isAdmin) return;

  const action = button.dataset.adminAction;
  const userId = button.dataset.userId;
  const recordId = button.dataset.recordId;

  const adminUserId = user.id;

  if (
    ["suspend", "reactivate", "view-customer-deposits"].includes(action) &&
    !userId
  ) {
    return message("appMessage", "Customer ID is missing.", true);
  }

  if (
    [
      "cancel-deposit",
      "cancel-withdrawal",
      "verify-deposit",
      "review-withdrawal"
    ].includes(action) &&
    !recordId
  ) {
    return message("appMessage", "Transaction ID is missing.", true);
  }

  if (action === "view-customer-deposits") {
    await renderCustomerDeposits(userId);
    return;
  }

  const confirmAction = async () => {
    /* CANCEL DEPOSIT */

    if (action === "cancel-deposit") {
      if (!confirm("Cancel this pending deposit?")) return false;

      const reason = prompt("Enter the reason for cancellation:");

      if (!reason || !reason.trim()) {
        throw new Error("Cancellation reason is required.");
      }

      await callAdminFunction(
        "novavest_admin_cancel_deposit",
        {
          p_deposit_id: recordId,
          p_reason: reason.trim()
        }
      );

      message("appMessage", "Deposit cancellation submitted.");
      return true;
    }


    /* CANCEL WITHDRAWAL */

    if (action === "cancel-withdrawal") {
      if (!confirm("Cancel this pending withdrawal?")) return false;

      const reason = prompt("Enter the reason for cancellation:");

      if (!reason || !reason.trim()) {
        throw new Error("Cancellation reason is required.");
      }

      await callAdminFunction(
        "novavest_admin_cancel_withdrawal",
        {
          p_withdrawal_id: recordId,
          p_reason: reason.trim()
        }
      );

      message("appMessage", "Withdrawal cancellation submitted.");
      return true;
    }


    /* SUSPEND OR REACTIVATE CUSTOMER */

    if (action === "suspend" || action === "reactivate") {
      const status =
        action === "suspend" ? "suspended" : "active";

      if (
        !confirm(
          `Are you sure you want to set this customer account to ${status}?`
        )
      ) {
        return false;
      }

      await callAdminFunction(
        "novavest_admin_set_account_status",
        {
          p_user_id: userId,
          p_status: status
        }
      );

      message(
        "appMessage",
        `Account status change to ${status} submitted.`
      );

      return true;
    }


    /* REVIEW DEPOSIT */

    if (action === "verify-deposit") {
      const answer = prompt(
        "Enter VERIFIED after independent blockchain verification, or REJECT:"
      );

      if (!answer) return false;

      const decision = answer.trim().toUpperCase();

      if (!["VERIFIED", "REJECT"].includes(decision)) {
        throw new Error("Enter VERIFIED or REJECT.");
      }

      if (
        decision === "VERIFIED" &&
        !confirm(
          "Have you independently verified the transaction on the correct blockchain network, including amount, recipient address and confirmations?"
        )
      ) {
        return false;
      }

      const note = prompt("Enter your review note:") || "";

      await callAdminFunction(
        "novavest_admin_review_deposit",
        {
          p_deposit_id: recordId,
          p_decision: decision,
          p_note: note.trim()
        }
      );

      message(
  "appMessage",
  decision === "VERIFIED"
    ? "Deposit verified successfully."
    : "Deposit rejected successfully."
);
      return true;
    }


    /* REVIEW WITHDRAWAL */

    if (action === "review-withdrawal") {
      const answer = prompt("Enter APPROVE or REJECT:");

      if (!answer) return false;

      const decision = answer.trim().toUpperCase();

      if (!["APPROVE", "REJECT"].includes(decision)) {
        throw new Error("Enter APPROVE or REJECT.");
      }

      if (
        decision === "APPROVE" &&
        !confirm(
          "Confirm that this withdrawal has passed all required server-side checks and is authorized for processing?"
        )
      ) {
        return false;
      }

      const note = prompt("Enter your review note:") || "";

      await callAdminFunction(
        "novavest_admin_review_withdrawal",
        {
          p_withdrawal_id: recordId,
          p_decision: decision,
          p_note: note.trim()
        }
      );

      message("appMessage", "Withdrawal review submitted.");
      return true;
    }

    return false;
  };


  /* EXECUTE ADMIN ACTION */

  busy(button, true, "Processing...");

  try {
    const completed = await confirmAction();

    if (!completed) return;

    if (
      !accountReady() ||
      !isAdmin ||
      user.id !== adminUserId
    ) {
      return;
    }

    await loadAdminData();

    if (accountReady() && user?.id === adminUserId) {
      await loadAccountData();
    }

  } catch (error) {
    console.error("Administrator action:", error);

    message(
      "appMessage",
      friendlyError(error, "Administrator action failed."),
      true
    );

  } finally {
    busy(button, false);
  }
}
/* =========================================
   AUTHENTICATION SESSION EVENTS
========================================= */

function initializeAuthentication() {
  updateAddress();
  updateAuthInterface();
  createAdminWorkspace();
  showAuth();

  if (!sb) {
    message(
      "authMessage",
      "Unable to connect to Supabase. Check your configuration.",
      true
    );
    return;
  }

  sb.auth.onAuthStateChange((event, session) => {

    /* PASSWORD RECOVERY */

    if (event === "PASSWORD_RECOVERY") {
      authVersion++;
      user = session?.user || null;
      setRecovery(true);
      return;
    }


    /* SIGN OUT */

    if (event === "SIGNED_OUT") {
      resetAccount();
      clearPasswords();
      showAuth();
      return;
    }


    /* RESTORE OR OPEN ACCOUNT */

    if (
      ["INITIAL_SESSION", "SIGNED_IN", "USER_UPDATED"].includes(event)
    ) {
      if (session?.user && !recoveryMode) {
        const sessionUser = session.user;

        setTimeout(() => {
          if (!recoveryMode) {
            openAccount(sessionUser);
          }
        }, 0);

      } else if (!session?.user) {
        resetAccount();
        showAuth();
      }
    }
  });
}


/* =========================================
   START NOVAVEST APPLICATION
========================================= */

initializeAuthentication();
