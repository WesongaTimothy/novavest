"use strict";

/* =====================================================
   NOVAVEST APPLICATION
   Authentication and account management
   ===================================================== */

const SUPABASE_URL =
  "https://dqwkykmfnueotkrzmali.supabase.co";

const SUPABASE_ANON_KEY =
  "sb_publishable_R6G4ZvYWEzm_yCwxlIrPQg_KRja7mwt";

const SITE_URL =
  "https://wesongatimothy.github.io/novavest/";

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

/* =====================================================
   APPLICATION STATE
   ===================================================== */

let user = null;
let profile = null;
let signup = false;
let recoveryMode = false;
let isAdmin = false;
let currentAsset = "USDT";

let authVersion = 0;
let dataVersion = 0;
let openingAccount = null;
let openingUserId = null;

let records = {
  deposits: [],
  withdrawals: [],
  wallets: [],
  ledger: []
};

/* =====================================================
   UTILITIES
   ===================================================== */

function message(id, text, error = false) {
  const element = $(id);
  if (!element) return;

  element.textContent = text;
  element.classList.toggle("error", error);
  element.classList.toggle(
    "success",
    !error && Boolean(text)
  );
}

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]
  );
}

function amountFmt(value, asset) {
  const number = Number(value);

  if (!Number.isFinite(number)) return "0";

  return number.toLocaleString("en-US", {
    minimumFractionDigits: asset === "BTC" ? 0 : 2,
    maximumFractionDigits: asset === "BTC" ? 8 : 6
  });
}

function validAmount(value) {
  return Number.isFinite(value) &&
    value > 0 &&
    value <= 1000000000000;
}

function validAsset(asset) {
  return ["USDT", "BTC"].includes(asset);
}

function busy(button, loading, text) {
  if (!button) return;

  if (loading) {
    button.dataset.original =
      button.dataset.original || button.textContent;

    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    button.textContent = text;
  } else {
    button.disabled = false;
    button.setAttribute("aria-busy", "false");

    if (button.dataset.original) {
      button.textContent = button.dataset.original;
      delete button.dataset.original;
    }
  }
}

function resetRecords() {
  records = {
    deposits: [],
    withdrawals: [],
    wallets: [],
    ledger: []
  };
}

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
  return Boolean(
    sb &&
    user &&
    profile &&
    profile.account_status === "active"
  );
}

function clearPasswords() {
  ["password", "newPassword", "confirmNewPassword"]
    .forEach(id => {
      if ($(id)) $(id).value = "";
    });
}

/* =====================================================
   AUTHENTICATION SCREEN
   ===================================================== */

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

  $("userEmail").textContent = name;
  $("avatar").textContent =
    name.charAt(0).toUpperCase();

  $("adminNav")?.classList.toggle(
    "hidden",
    !isAdmin
  );

  $("authScreen").classList.add("hidden");
  $("app").classList.remove("hidden");

  go("overview");
}

function updateAuthInterface() {
  $("signupFields").classList.toggle(
    "hidden",
    !signup
  );

  $("fullName").required = signup;

  $("authTitle").textContent = signup
    ? "Create your NovaVest account"
    : "Welcome back";

  $("authDescription").textContent = signup
    ? "Create your account to access NovaVest services."
    : "Sign in securely to access your account.";

  $("authSubmit").textContent = signup
    ? "Create account"
    : "Sign in";

  $("switchText").textContent = signup
    ? "Already have an account?"
    : "New to NovaVest?";

  $("switchAuth").textContent = signup
    ? "Sign in"
    : "Create account";

  $("password").autocomplete = signup
    ? "new-password"
    : "current-password";

  $("forgotPassword").parentElement.classList.toggle(
    "hidden",
    signup
  );
}

function setRecovery(active) {
  recoveryMode = active;

  showAuth();

  $("authForm").classList.toggle("hidden", active);
  $("resetPasswordForm").classList.toggle(
    "hidden",
    !active
  );
  $("googleSignIn").classList.toggle("hidden", active);
  $("switchText").classList.toggle("hidden", active);
  $("switchAuth").classList.toggle("hidden", active);

  $("authTitle").textContent = active
    ? "Reset your password"
    : "Welcome back";

  if (!active) updateAuthInterface();
}

$("switchAuth").addEventListener("click", () => {
  signup = !signup;
  updateAuthInterface();
  message("authMessage", "");
});

/* =====================================================
   VERIFY ACCOUNT AND ADMIN ROLE
   ===================================================== */

async function verifyAccount(authUser) {
  const { data, error } = await sb
    .from("profiles")
    .select("id, full_name, role, account_status")
    .eq("id", authUser.id)
    .single();

  if (error || !data) {
    throw new Error(
      "Your account profile is unavailable. Please contact support."
    );
  }

  if (data.account_status !== "active") {
    throw new Error(
      "Your account is suspended or inactive. Please contact support."
    );
  }

  return data;
}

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
    user.id === authUser.id
  ) {
    return;
  }

  const version = ++authVersion;

  user = authUser;
  showAuth();

  const operation = (async () => {
    try {
      const account = await verifyAccount(authUser);

      if (
        version !== authVersion ||
        user?.id !== authUser.id ||
        recoveryMode
      ) {
        return;
      }

      profile = account;
      isAdmin = account.role === "admin";

      showDashboard();

      const loaded = await loadAccountData();

      if (version !== authVersion) return;

      if (loaded) {
        message(
          "appMessage",
          isAdmin
            ? "Welcome to NovaVest. Administrator access verified."
            : "Welcome to your NovaVest account."
        );
      }

    } catch (error) {
      if (version !== authVersion) return;

      resetAccount();
      showAuth();

      message(
        "authMessage",
        error.message || "Account verification failed.",
        true
      );

      const result = await sb.auth.signOut({
        scope: "local"
      });

      if (result.error) {
        console.error(
          "Session cleanup failed:",
          result.error
        );
      }
    }
  })();

  openingAccount = operation;
  openingUserId = authUser.id;

  try {
    await operation;
  } finally {
    if (openingAccount === operation) {
      openingAccount = null;
      openingUserId = null;
    }
  }
}

/* =====================================================
   REGISTRATION AND LOGIN
   ===================================================== */

$("authForm").addEventListener(
  "submit",
  async event => {
    event.preventDefault();

    if (!sb) {
      return message(
        "authMessage",
        "Authentication service unavailable.",
        true
      );
    }

    const email = $("email").value.trim();
    const password = $("password").value;
    const fullName = $("fullName").value.trim();
    const phone = $("phone").value.trim();

    const button = $("authSubmit");

    if (
      !$("email").checkValidity() ||
      password.length < 8
    ) {
      return message(
        "authMessage",
        "Enter a valid email and password of at least eight characters.",
        true
      );
    }

    if (signup && !fullName) {
      return message(
        "authMessage",
        "Please enter your full name.",
        true
      );
    }

    busy(
      button,
      true,
      signup ? "Creating account..." : "Signing in..."
    );

    try {
      if (signup) {
        const { data, error } = await sb.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: SITE_URL,
            data: {
              full_name: fullName,
              phone
            }
          }
        });

        if (error) throw error;

        if (!data.user) {
          throw new Error(
            "Registration could not be processed."
          );
        }

        clearPasswords();

        if (!data.session) {
          message(
            "authMessage",
            "Registration request received. Check your email for confirmation if required, then sign in."
          );
          return;
        }

        await openAccount(data.session.user);

      } else {
        const { data, error } =
          await sb.auth.signInWithPassword({
            email,
            password
          });

        if (error) throw error;

        if (!data.session?.user) {
          throw new Error(
            "Unable to establish a login session."
          );
        }

        clearPasswords();
        await openAccount(data.session.user);
      }

    } catch (error) {
      message(
        "authMessage",
        error.message || "Authentication failed.",
        true
      );

    } finally {
      busy(button, false);
    }
  }
);

/* =====================================================
   GOOGLE LOGIN
   ===================================================== */

$("googleSignIn").addEventListener(
  "click",
  async () => {
    if (!sb) {
      return message(
        "authMessage",
        "Authentication service unavailable.",
        true
      );
    }

    const button = $("googleSignIn");

    busy(button, true, "Connecting to Google...");

    try {
      const { error } =
        await sb.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: SITE_URL
          }
        });

      if (error) throw error;

    } catch (error) {
      message(
        "authMessage",
        error.message || "Google sign-in failed.",
        true
      );

      busy(button, false);
    }
  }
);

/* =====================================================
   PASSWORD RECOVERY
   ===================================================== */

$("forgotPassword").addEventListener(
  "click",
  async event => {
    event.preventDefault();

    const email = $("email").value.trim();

    if (
      !email ||
      !$("email").checkValidity()
    ) {
      return message(
        "authMessage",
        "Enter your email address first.",
        true
      );
    }

    try {
      const { error } =
        await sb.auth.resetPasswordForEmail(email, {
          redirectTo: SITE_URL
        });

      if (error) throw error;

      message(
        "authMessage",
        "If your email is registered, check your inbox for the password reset link."
      );

    } catch (error) {
      message(
        "authMessage",
        error.message || "Unable to request reset.",
        true
      );
    }
  }
);

$("resetPasswordForm").addEventListener(
  "submit",
  async event => {
    event.preventDefault();

    const password = $("newPassword").value;
    const confirmation =
      $("confirmNewPassword").value;

    const button = $("saveNewPassword");

    if (
      password.length < 8 ||
      password !== confirmation
    ) {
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
      const { error } =
        await sb.auth.updateUser({
          password
        });

      if (error) throw error;

      const result = await sb.auth.signOut();

      if (result.error) throw result.error;

      resetAccount();
      signup = false;
      setRecovery(false);
      clearPasswords();

      message(
        "authMessage",
        "Password updated successfully. Sign in with your new password."
      );

    } catch (error) {
      message(
        "resetMessage",
        error.message || "Password update failed.",
        true
      );

    } finally {
      busy(button, false);
    }
  }
);

/* =====================================================
   SIGN OUT
   ===================================================== */

$("signOut").addEventListener(
  "click",
  async () => {
    if (!sb) return;

    try {
      const { error } = await sb.auth.signOut();

      if (error) throw error;

      resetAccount();
      clearPasswords();
      showAuth();

      message(
        "authMessage",
        "You have signed out successfully."
      );

    } catch (error) {
      message(
        "appMessage",
        error.message || "Sign-out failed.",
        true
      );
    }
  }
);

/* =====================================================
   NAVIGATION
   ===================================================== */

function go(page) {
  if (!accountReady()) return;

  if (page === "admin" && !isAdmin) {
    return message(
      "appMessage",
      "Administrator access required.",
      true
    );
  }

  const target = $("page-" + page);
  if (!target) return;

  document.querySelectorAll(".page").forEach(
    element => element.classList.remove("active")
  );

  target.classList.add("active");

  document.querySelectorAll("[data-page]").forEach(
    button => {
      button.classList.toggle(
        "active",
        button.dataset.page === page
      );
    }
  );

  $("crumb").textContent =
    page.charAt(0).toUpperCase() + page.slice(1);

  if (page === "withdraw") {
    fillWithdrawalWallets();
  }
}

document.querySelectorAll(
  "[data-page], [data-goto]"
).forEach(element => {
  element.addEventListener("click", () => {
    go(element.dataset.page || element.dataset.goto);
  });
});

/* =====================================================
   ACCOUNT DATA
   ===================================================== */

async function loadAccountData() {
  if (!accountReady()) return false;

  const uid = user.id;
  const version = ++dataVersion;

  const tables = [
    "deposits",
    "withdrawals",
    "wallets",
    "ledger_entries"
  ];

  try {
    const results = await Promise.all(
      tables.map(table =>
        sb
          .from(table)
          .select("*")
          .eq("user_id", uid)
          .order("created_at", {
            ascending: false
          })
      )
    );

    results.forEach((result, index) => {
      if (result.error) {
        throw new Error(
          tables[index] + ": " + result.error.message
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

    [
      records.deposits,
      records.withdrawals,
      records.wallets,
      records.ledger
    ] = results.map(result => result.data || []);

    render();
    return true;

  } catch (error) {
    if (
      version !== dataVersion ||
      user?.id !== uid
    ) {
      return false;
    }

    resetRecords();
    render();

    message(
      "appMessage",
      "Unable to load account records: " + error.message,
      true
    );

    return false;
  }
}

/* =====================================================
   ACCOUNT BALANCES
   ===================================================== */

/*
   Display-only calculation.

   IMPORTANT:
   Confirm your ledger accounting model before using
   these values for financial decisions.

   If ledger_entries duplicates deposit credits,
   this calculation will double-count funds.
*/

function sum(rows, asset) {
  return rows
    .filter(row => row.asset === asset)
    .reduce(
      (total, row) => total + Number(row.amount || 0),
      0
    );
}

function balance(asset) {
  const deposits = sum(
    records.deposits.filter(
      row => row.status === "verified"
    ),
    asset
  );

  const ledger = sum(
    records.ledger.filter(
      row => row.status === "posted"
    ),
    asset
  );

  const withdrawals = sum(
    records.withdrawals.filter(
      row => row.status === "completed"
    ),
    asset
  );

  return deposits + ledger - withdrawals;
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

/* =====================================================
   DASHBOARD
   ===================================================== */

function render() {
  $("balanceUSDT").textContent =
    amountFmt(balance("USDT"), "USDT") + " USDT";

  $("balanceBTC").textContent =
    amountFmt(balance("BTC"), "BTC") + " BTC";

  $("depositsTotal").textContent =
    records.deposits.filter(
      row => row.status === "verified"
    ).length;

  $("withdrawalsTotal").textContent =
    records.withdrawals.filter(
      row => row.status === "completed"
    ).length;

  const rows = allRows();

  $("statementRows").innerHTML = rows.length
    ? rows.map(row => `
        <tr>
          <td>${escapeHTML(
            row.created_at
              ? new Date(row.created_at).toLocaleDateString()
              : ""
          )}</td>
          <td>${escapeHTML(row.type)}</td>
          <td>${escapeHTML(row.asset)}</td>
          <td>${escapeHTML(amountFmt(row.amount, row.asset))}</td>
          <td>${escapeHTML(row.status)}</td>
          <td>${escapeHTML(row.transaction_hash || row.id)}</td>
        </tr>
      `).join("")
    : `
        <tr>
          <td colspan="6" class="empty">
            No transactions recorded yet.
          </td>
        </tr>
      `;

  $("recentRows").innerHTML = rows.length
    ? rows.slice(0, 5).map(row => `
        <div class="transaction-row">
          <b>${escapeHTML(row.type)}</b>
          ${escapeHTML(amountFmt(row.amount, row.asset))}
          ${escapeHTML(row.asset)}
          · ${escapeHTML(row.status)}
        </div>
      `).join("")
    : "No transactions recorded yet.";

  $("walletRows").innerHTML = records.wallets.length
    ? records.wallets.map(wallet => `
        <div class="transaction-row">
          <b>${escapeHTML(wallet.label || "Wallet")}</b>
          (${escapeHTML(wallet.asset)})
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

  fillWithdrawalWallets();
}

/* =====================================================
   WALLET MANAGEMENT
   ===================================================== */

function fillWithdrawalWallets() {
  const asset = $("withdrawAsset").value;
  const select = $("withdrawWallet");
  const previous = select.value;

  select.replaceChildren(
    new Option("Select a saved wallet", "")
  );

  records.wallets
    .filter(wallet => wallet.asset === asset)
    .forEach(wallet => {
      select.add(
        new Option(
          `${wallet.label || wallet.address} (${wallet.asset})`,
          wallet.id
        )
      );
    });

  if (
    [...select.options].some(
      option => option.value === previous
    )
  ) {
    select.value = previous;
  }
}

$("withdrawAsset").addEventListener(
  "change",
  fillWithdrawalWallets
);

$("walletRows").addEventListener(
  "click",
  async event => {
    const button = event.target.closest(
      "[data-remove-wallet]"
    );

    if (!button || !accountReady()) return;

    if (!confirm("Remove this wallet address?")) return;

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
        error.message || "Unable to remove wallet.",
        true
      );
    }
  }
);

$("walletForm").addEventListener(
  "submit",
  async event => {
    event.preventDefault();

    if (!accountReady()) {
      return message(
        "walletMessage",
        "Sign in with an active account.",
        true
      );
    }

    const address = $("walletAddress").value.trim();
    const asset = $("walletAsset").value;
    const label = $("walletLabel").value.trim();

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
          address,
          label
        });

      if (error) throw error;

      if (user?.id !== uid) return;

      form.reset();

      message(
        "walletMessage",
        "Wallet saved successfully. Verify the network before use."
      );

      await loadAccountData();

    } catch (error) {
      if (user?.id === uid) {
        message(
          "walletMessage",
          error.message || "Unable to save wallet.",
          true
        );
      }

    } finally {
      busy(button, false);
    }
  }
);

/* =====================================================
   DEPOSIT ADDRESS
   ===================================================== */

function updateAddress() {
  $("depositNetwork").textContent =
    currentAsset === "USDT"
      ? "TRON (TRC20)"
      : "Bitcoin network";

  $("depositAddress").textContent = "Not configured";
  $("copyAddress").disabled = true;
  $("depositAsset").value = currentAsset;
}

document.querySelectorAll("[data-asset]").forEach(
  button => {
    button.addEventListener("click", () => {
      currentAsset = button.dataset.asset;

      document.querySelectorAll("[data-asset]").forEach(
        element => {
          element.classList.toggle(
            "active",
            element === button
          );
        }
      );

      updateAddress();
    });
  }
);

$("depositAsset").addEventListener("change", () => {
  currentAsset = $("depositAsset").value;

  document.querySelectorAll("[data-asset]").forEach(
    element => {
      element.classList.toggle(
        "active",
        element.dataset.asset === currentAsset
      );
    }
  );

  updateAddress();
});

/* =====================================================
   PENDING FINANCIAL REQUESTS
   ===================================================== */

/*
   These submissions create pending records only.

   They do not verify deposits, transfer cryptocurrency,
   reserve balances or approve withdrawals.

   Financial authorization must be enforced by the backend.
*/

async function insertDraft(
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
        user_id: uid,
        status: "pending"
      });

    if (error) throw error;

    if (user?.id !== uid) return;

    form.reset();

    message(
      messageId,
      "Request submitted for review. This does not confirm a transfer or credit."
    );

    await loadAccountData();

  } catch (error) {
    if (user?.id === uid) {
      message(
        messageId,
        error.message || "Unable to submit request.",
        true
      );
    }

  } finally {
    busy(button, false);
  }
}

/* =====================================================
   DEPOSITS
   ===================================================== */

$("depositForm").addEventListener(
  "submit",
  async event => {
    event.preventDefault();

    const rawAmount = $("depositAmount").value.trim();
    const amount = Number(rawAmount);
    const asset = $("depositAsset").value;
    const tx = $("depositTx").value.trim();

    if (
      !rawAmount ||
      !validAmount(amount) ||
      !validAsset(asset) ||
      !tx
    ) {
      return message(
        "depositMessage",
        "Enter a valid amount, asset and transaction hash.",
        true
      );
    }

    await insertDraft(
      "deposits",
      {
        asset,
        amount,
        transaction_hash: tx,
        sender_wallet: $("senderWallet").value.trim()
      },
      "depositMessage",
      event.currentTarget
    );
  }
);

/* =====================================================
   WITHDRAWALS
   ===================================================== */

$("withdrawForm").addEventListener(
  "submit",
  async event => {
    event.preventDefault();

    const rawAmount = $("withdrawAmount").value.trim();
    const amount = Number(rawAmount);
    const asset = $("withdrawAsset").value;
    const walletId = $("withdrawWallet").value;

    const walletExists = records.wallets.some(
      wallet =>
        wallet.id === walletId &&
        wallet.asset === asset
    );

    if (
      !rawAmount ||
      !validAmount(amount) ||
      !validAsset(asset) ||
      !walletExists
    ) {
      return message(
        "withdrawMessage",
        "Enter a valid amount and select a matching wallet.",
        true
      );
    }

    // UX check only. The backend must verify balances
    // and reserve funds atomically.

    if (amount > balance(asset)) {
      return message(
        "withdrawMessage",
        "Amount exceeds the displayed account balance.",
        true
      );
    }

    await insertDraft(
      "withdrawals",
      {
        asset,
        amount,
        wallet_id: walletId
      },
      "withdrawMessage",
      event.currentTarget
    );
  }
);

/* =====================================================
   CSV STATEMENT EXPORT
   ===================================================== */

$("exportCsv").addEventListener("click", () => {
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
    "transaction_hash"
  ];

  function csvValue(value) {
    const text = String(value ?? "");

    const safe = /^[=+@\-\t\r\n]/.test(text)
      ? "'" + text
      : text;

    return '"' + safe.replace(/"/g, '""') + '"';
  }

  const csv = [
    fields.join(","),
    ...rows.map(row =>
      fields.map(field => csvValue(row[field])).join(",")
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

/* =====================================================
   AUTHENTICATION SESSION EVENTS
   ===================================================== */

function initializeAuthentication() {
  updateAddress();
  updateAuthInterface();
  showAuth();

  if (!sb) {
    message(
      "authMessage",
      "Unable to connect to Supabase. Check your internet connection.",
      true
    );
    return;
  }

  sb.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      authVersion++;
      user = session?.user || null;
      setRecovery(true);
      return;
    }

    if (event === "SIGNED_OUT") {
      resetAccount();
      showAuth();
      return;
    }

    if (
      event === "INITIAL_SESSION" ||
      event === "SIGNED_IN" ||
      event === "USER_UPDATED"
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

/* =====================================================
   START NOVAVEST
   ===================================================== */

initializeAuthentication();
