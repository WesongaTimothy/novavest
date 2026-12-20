
"use strict";

/* =========================================================
   NOVAVEST
   Supabase authentication, customer workspace and admin UI

   Admin identity:
   public.novavest_admins

   Customer data:
   profiles, wallets, deposits, withdrawals

   IMPORTANT:
   Financial approvals and account administration must be
   performed by protected server-side database functions.
   ========================================================= */

/* 1. CONFIGURATION */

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

/* 2. APPLICATION STATE */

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

/* 3. GENERAL UTILITIES */

function message(id, text, error = false) {
  const element = $(id);
  if (!element) return;

  element.textContent = text;
  element.classList.toggle("error", error);
  element.classList.toggle("success", !error && !!text);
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

function formatAmount(value, asset) {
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
    button.dataset.originalText =
      button.dataset.originalText || button.textContent;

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

function dateFormat(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString();
}

/* 4. AUTHENTICATION SCREEN */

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

  $("adminNav")?.classList.toggle(
    "hidden",
    !isAdmin
  );

  $("authScreen")?.classList.add("hidden");
  $("app")?.classList.remove("hidden");

  go("overview");
}

function updateAuthInterface() {
  if (!$("signupFields")) return;

  $("signupFields").classList.toggle(
    "hidden",
    !signup
  );

  $("fullName").required = signup;
  $("phone").required = signup;

  $("authTitle").textContent = signup
    ? "Create your NovaVest account"
    : "Welcome back";

  $("authDescription").textContent = signup
    ? "Create your secure digital asset account."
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

  $("forgotPassword")?.parentElement.classList.toggle(
    "hidden",
    signup
  );
}

function setRecovery(active) {
  recoveryMode = active;

  showAuth();

  $("authForm")?.classList.toggle("hidden", active);

  $("resetPasswordForm")?.classList.toggle(
    "hidden",
    !active
  );

  $("googleSignIn")?.classList.toggle("hidden", active);
  $("switchText")?.classList.toggle("hidden", active);
  $("switchAuth")?.classList.toggle("hidden", active);

  if ($("authTitle")) {
    $("authTitle").textContent = active
      ? "Reset your password"
      : "Welcome back";
  }

  if (!active) updateAuthInterface();
}

$("switchAuth")?.addEventListener("click", () => {
  signup = !signup;
  updateAuthInterface();
  message("authMessage", "");
});

/* 5. VERIFY CUSTOMER PROFILE */

async function verifyProfile(authUser) {
  const { data, error } = await sb
    .from("profiles")
    .select("id, full_name, account_status")
    .eq("id", authUser.id)
    .maybeSingle();

  if (error) {
    throw new Error(
      "Unable to verify your profile. " + error.message
    );
  }

  if (!data) {
    throw new Error(
      "Your account profile has not been created. Contact support."
    );
  }

  if (data.account_status !== "active") {
    throw new Error(
      "Your account is inactive or suspended. Contact support."
    );
  }

  return data;
}

/* 6. VERIFY ADMINISTRATOR IDENTITY */

async function verifyAdministrator(authUser) {
  /*
    Administrator identity is checked against the protected
    novavest_admins table, not a client-editable profile role.

    RLS must permit an administrator to read their own row.
  */

  const { data, error } = await sb
    .from("novavest_admins")
    .select("user_id")
    .eq("user_id", authUser.id)
    .maybeSingle();

  if (error) {
    console.error("Administrator check:", error);

    throw new Error(
      "Administrator verification failed. Check your administrator permissions."
    );
  }

  return Boolean(data);
}

/* 7. OPEN ACCOUNT */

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

  const operation = (async () => {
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

      if (version !== authVersion) return;

      message(
        "appMessage",
        isAdmin
          ? "Administrator access verified."
          : "Welcome to your NovaVest account."
      );

    } catch (error) {
      if (version !== authVersion) return;

      resetAccount();
      showAuth();

      message(
        "authMessage",
        error.message || "Account verification failed.",
        true
      );

      await sb.auth.signOut({
        scope: "local"
      });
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

/* 8. REGISTRATION AND LOGIN */

$("authForm")?.addEventListener(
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

    if (signup && (!fullName || !phone)) {
      return message(
        "authMessage",
        "Enter your full name and phone number.",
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
          throw new Error("Account creation failed.");
        }

        clearPasswords();

        if (!data.session) {
          message(
            "authMessage",
            "Registration received. Check your email to confirm your account before signing in."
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
          throw new Error("Unable to establish your login session.");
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

/* 9. GOOGLE SIGN-IN */

$("googleSignIn")?.addEventListener(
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
        error.message || "Google sign-in failed.",
        true
      );

      busy(button, false);
    }
  }
);

/* 10. PASSWORD RECOVERY */

$("forgotPassword")?.addEventListener(
  "click",
  async event => {
    event.preventDefault();

    const email = $("email").value.trim();

    if (!email || !$("email").checkValidity()) {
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
        "If this email is registered, a password reset link will be sent."
      );

    } catch (error) {
      message(
        "authMessage",
        error.message || "Unable to request password reset.",
        true
      );
    }
  }
);

$("resetPasswordForm")?.addEventListener(
  "submit",
  async event => {
    event.preventDefault();

    const password = $("newPassword").value;
    const confirmation = $("confirmNewPassword").value;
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
      const { error } = await sb.auth.updateUser({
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
        "Password updated. You can now sign in."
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

/* 11. SIGN OUT */

$("signOut")?.addEventListener(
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

/* 12. NAVIGATION */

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

  if ($("crumb")) {
    $("crumb").textContent =
      page === "admin"
        ? "Administration"
        : page.charAt(0).toUpperCase() + page.slice(1);
  }

  if (page === "withdraw") {
    fillWithdrawalWallets();
  }

  if (page === "admin") {
    loadAdminData();
  }
}

document.querySelectorAll(
  "[data-page], [data-goto]"
).forEach(element => {
  element.addEventListener("click", () => {
    go(element.dataset.page || element.dataset.goto);
  });
});

/* 13. CUSTOMER DATA */

async function loadAccountData() {
  if (!accountReady()) return false;

  const uid = user.id;
  const version = ++dataVersion;

  const tables = [
    "deposits",
    "withdrawals",
    "wallets"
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

    records.deposits = results[0].data || [];
    records.withdrawals = results[1].data || [];
    records.wallets = results[2].data || [];

    renderCustomer();
    return true;

  } catch (error) {
    if (version !== dataVersion || user?.id !== uid) {
      return false;
    }

    resetRecords();
    renderCustomer();

    message(
      "appMessage",
      "Unable to load records: " + error.message,
      true
    );

    return false;
  }
}

/* 14. TRANSACTION HISTORY */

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

/* 15. CUSTOMER DASHBOARD */

function renderCustomer() {
  /*
    Do not manufacture account balances from unverified
    customer-submitted deposit records.

    A production balance should come from a trusted,
    reconciled server-side ledger calculation.
  */

  if ($("balanceUSDT")) {
    $("balanceUSDT").textContent = "Not reconciled";
  }

  if ($("balanceBTC")) {
    $("balanceBTC").textContent = "Not reconciled";
  }

  if ($("depositsTotal")) {
    $("depositsTotal").textContent =
      records.deposits.filter(
        row => row.status === "verified"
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
            <td>${escapeHTML(row.status)}</td>
            <td>${escapeHTML(row.transaction_hash || row.id)}</td>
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
            · ${escapeHTML(row.status)}
          </div>
        `).join("")
      : "No transactions recorded yet.";
  }

  renderWallets();
  fillWithdrawalWallets();
}

/* 16. WALLET MANAGEMENT */

function renderWallets() {
  if (!$("walletRows")) return;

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
}

function fillWithdrawalWallets() {
  if (!$("withdrawAsset") || !$("withdrawWallet")) return;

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

$("withdrawAsset")?.addEventListener(
  "change",
  fillWithdrawalWallets
);

$("walletRows")?.addEventListener(
  "click",
  async event => {
    const button = event.target.closest(
      "[data-remove-wallet]"
    );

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
        error.message || "Unable to remove wallet.",
        true
      );
    }
  }
);

$("walletForm")?.addEventListener(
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
        "Wallet saved. Always verify the network before requesting a payout."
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

/* 17. DEPOSIT NETWORK DISPLAY */

function updateAddress() {
  if (!$("depositNetwork")) return;

  $("depositNetwork").textContent =
    currentAsset === "USDT"
      ? "TRON (TRC20)"
      : "Bitcoin network";

  $("depositAddress").textContent = "Not configured";

  if ($("copyAddress")) {
    $("copyAddress").disabled = true;
  }

  if ($("depositAsset")) {
    $("depositAsset").value = currentAsset;
  }
}

document.querySelectorAll("[data-asset]").forEach(
  button => {
    button.addEventListener("click", () => {
      const asset = button.dataset.asset;

      if (!validAsset(asset)) return;

      currentAsset = asset;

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

$("depositAsset")?.addEventListener(
  "change",
  () => {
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
  }
);

/* 18. SUBMIT PENDING CUSTOMER REQUEST */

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
        user_id: uid,
        status: "pending"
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
        error.message || "Unable to submit request.",
        true
      );
    }

  } finally {
    busy(button, false);
  }
}

/* 19. DEPOSIT SUBMISSION */

$("depositForm")?.addEventListener(
  "submit",
  async event => {
    event.preventDefault();

    const rawAmount = $("depositAmount").value.trim();
    const amount = Number(rawAmount);
    const asset = $("depositAsset").value;
    const transactionHash = $("depositTx").value.trim();

    if (
      !rawAmount ||
      !validAmount(amount) ||
      !validAsset(asset) ||
      !transactionHash
    ) {
      return message(
        "depositMessage",
        "Enter a valid amount, asset and transaction reference.",
        true
      );
    }

    await insertPendingRequest(
      "deposits",
      {
        asset,
        amount,
        transaction_hash: transactionHash,
        sender_wallet: $("senderWallet").value.trim()
      },
      "depositMessage",
      event.currentTarget
    );
  }
);

/* 20. WITHDRAWAL SUBMISSION */

$("withdrawForm")?.addEventListener(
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
        "Enter a valid amount and select a matching saved wallet.",
        true
      );
    }

    /*
      The database must independently check available funds
      and reserve them atomically. This browser check is
      not a financial authorization.
    */

    await insertPendingRequest(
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

/* 21. CSV EXPORT */

$("exportCsv")?.addEventListener(
  "click",
  () => {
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
  }
);

/* =========================================================
   22. ADMINISTRATOR WORKSPACE
   ========================================================= */

function createAdminWorkspace() {
  if ($("page-admin")) return;

  const nav = document.querySelector(".sidebar nav");
  const main = document.querySelector(".main");

  if (!nav || !main) return;

  const adminButton = document.createElement("button");

  adminButton.type = "button";
  adminButton.id = "adminNav";
  adminButton.className = "nav-link hidden";
  adminButton.dataset.page = "admin";
  adminButton.textContent = "⚙ Administration";

  nav.appendChild(adminButton);

  adminButton.addEventListener("click", () => {
    go("admin");
  });

  const section = document.createElement("section");

  section.className = "page";
  section.id = "page-admin";

  section.innerHTML = `
    <div class="page-heading">
      <div class="eyebrow">NOVAVEST MANAGEMENT</div>
      <h1>Administrator workspace</h1>
      <p class="muted">
        Secure management of customer accounts and transaction requests.
      </p>
    </div>

    <div class="notice">
      <b>Administrator access</b>
      <span>
        All financial approvals and account-management changes
        must be authorised and recorded by the server.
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
        <button class="secondary" id="adminRefresh" type="button">
          Refresh
        </button>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Customer ID</th>
              <th>Name</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody id="adminUsersRows">
            <tr><td colspan="4">Loading accounts...</td></tr>
          </tbody>
        </table>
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
            <tr><td colspan="7">Loading deposits...</td></tr>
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
            <tr><td colspan="6">Loading withdrawals...</td></tr>
          </tbody>
        </table>
      </div>
    </article>
  `;

  main.appendChild(section);

  $("adminRefresh")?.addEventListener(
    "click",
    loadAdminData
  );

  section.addEventListener(
    "click",
    handleAdminAction
  );
}

/* 23. LOAD ADMIN DATA */

async function loadAdminData() {
  if (!accountReady() || !isAdmin) return;

  const button = $("adminRefresh");

  busy(button, true, "Refreshing...");

  try {
    /*
      These queries require administrator SELECT policies
      on profiles, deposits and withdrawals.
    */

    const [usersResult, depositsResult, withdrawalsResult] =
      await Promise.all([
        sb
          .from("profiles")
          .select("id, full_name, account_status, created_at")
          .order("created_at", { ascending: false })
          .limit(200),

        sb
          .from("deposits")
          .select("id, user_id, asset, amount, status, transaction_hash, created_at")
          .order("created_at", { ascending: false })
          .limit(200),

        sb
          .from("withdrawals")
          .select("id, user_id, asset, amount, status, wallet_id, created_at")
          .order("created_at", { ascending: false })
          .limit(200)
      ]);

    if (usersResult.error) throw usersResult.error;
    if (depositsResult.error) throw depositsResult.error;
    if (withdrawalsResult.error) throw withdrawalsResult.error;

    if (!accountReady() || !isAdmin) return;

    adminRecords.users = usersResult.data || [];
    adminRecords.deposits = depositsResult.data || [];
    adminRecords.withdrawals = withdrawalsResult.data || [];

    renderAdmin();

  } catch (error) {
    console.error("Admin dashboard:", error);

    message(
      "appMessage",
      "Administrator data could not be loaded. Check the administrator RLS policies: " + error.message,
      true
    );

  } finally {
    busy(button, false);
  }
}

/* 24. RENDER ADMIN DATA */

function renderAdmin() {
  const users = adminRecords.users;
  const deposits = adminRecords.deposits;
  const withdrawals = adminRecords.withdrawals;

  $("adminUserCount").textContent = users.length;

  $("adminDepositCount").textContent =
    deposits.filter(row => row.status === "pending").length;

  $("adminWithdrawalCount").textContent =
    withdrawals.filter(row => row.status === "pending").length;

  $("adminUsersRows").innerHTML = users.length
    ? users.map(account => `
        <tr>
          <td>${escapeHTML(account.id)}</td>
          <td>${escapeHTML(account.full_name || "Customer")}</td>
          <td>${escapeHTML(account.account_status || "unknown")}</td>
          <td>
            ${
              account.account_status === "active"
                ? `<button class="text-btn" data-admin-action="suspend" data-user-id="${escapeHTML(account.id)}">Suspend</button>`
                : `<button class="text-btn" data-admin-action="reactivate" data-user-id="${escapeHTML(account.id)}">Reactivate</button>`
            }
          </td>
        </tr>
      `).join("")
    : `<tr><td colspan="4">No customer accounts found.</td></tr>`;

  $("adminDepositsRows").innerHTML = deposits.length
    ? deposits.map(row => `
        <tr>
          <td>${escapeHTML(dateFormat(row.created_at))}</td>
          <td>${escapeHTML(row.user_id)}</td>
          <td>${escapeHTML(row.asset)}</td>
          <td>${escapeHTML(formatAmount(row.amount, row.asset))}</td>
          <td>${escapeHTML(row.status)}</td>
          <td>${escapeHTML(row.transaction_hash || "—")}</td>
          <td>
            ${
              row.status === "pending"
                ? `
                  <button class="text-btn" data-admin-action="verify-deposit" data-record-id="${escapeHTML(row.id)}">Review</button>
                `
                : "—"
            }
          </td>
        </tr>
      `).join("")
    : `<tr><td colspan="7">No deposit records.</td></tr>`;

  $("adminWithdrawalsRows").innerHTML = withdrawals.length
    ? withdrawals.map(row => `
        <tr>
          <td>${escapeHTML(dateFormat(row.created_at))}</td>
          <td>${escapeHTML(row.user_id)}</td>
          <td>${escapeHTML(row.asset)}</td>
          <td>${escapeHTML(formatAmount(row.amount, row.asset))}</td>
          <td>${escapeHTML(row.status)}</td>
          <td>
            ${
              row.status === "pending"
                ? `
                  <button class="text-btn" data-admin-action="review-withdrawal" data-record-id="${escapeHTML(row.id)}">Review</button>
                `
                : "—"
            }
          </td>
        </tr>
      `).join("")
    : `<tr><td colspan="6">No withdrawal requests.</td></tr>`;
}

/* 25. SECURE ADMIN ACTIONS */

async function callAdminFunction(name, parameters) {
  if (!accountReady() || !isAdmin) {
    throw new Error("Administrator access required.");
  }

  /*
    The corresponding PostgreSQL functions must verify
    the authenticated administrator again on the server.
  */

  const { data, error } = await sb.rpc(name, parameters);

  if (error) throw error;

  return data;
}

async function handleAdminAction(event) {
  const button = event.target.closest("[data-admin-action]");

  if (!button || !accountReady() || !isAdmin) return;

  const action = button.dataset.adminAction;
  const userId = button.dataset.userId;
  const recordId = button.dataset.recordId;

  try {
    if (action === "suspend" || action === "reactivate") {
      const status = action === "suspend" ? "suspended" : "active";

      if (!confirm(
        `Are you sure you want to set this account to ${status}?`
      )) return;

      await callAdminFunction(
        "novavest_admin_set_account_status",
        {
          p_user_id: userId,
          p_status: status
        }
      );

      message("appMessage", `Account status changed to ${status}.`);
    }

    if (action === "verify-deposit") {
      const decision = prompt(
        "Enter VERIFIED to approve after independent transaction verification, or REJECT to reject:"
      );

      if (!decision) return;

      const normalized = decision.trim().toUpperCase();

      if (!["VERIFIED", "REJECT"].includes(normalized)) {
        throw new Error("Enter VERIFIED or REJECT.");
      }

      const note = prompt("Enter your review note:") || "";

      await callAdminFunction(
        "novavest_admin_review_deposit",
        {
          p_deposit_id: recordId,
          p_decision: normalized,
          p_note: note
        }
      );

      message("appMessage", "Deposit review submitted.");
    }

    if (action === "review-withdrawal") {
      const decision = prompt(
        "Enter APPROVE or REJECT:"
      );

      if (!decision) return;

      const normalized = decision.trim().toUpperCase();

      if (!["APPROVE", "REJECT"].includes(normalized)) {
        throw new Error("Enter APPROVE or REJECT.");
      }

      const note = prompt("Enter your review note:") || "";

      await callAdminFunction(
        "novavest_admin_review_withdrawal",
        {
          p_withdrawal_id: recordId,
          p_decision: normalized,
          p_note: note
        }
      );

      message("appMessage", "Withdrawal review submitted.");
    }

    await loadAdminData();

    if (user?.id) {
      await loadAccountData();
    }

  } catch (error) {
    console.error("Admin action:", error);

    message(
      "appMessage",
      error.message || "Administrator action failed.",
      true
    );
  }
}

/* 26. AUTHENTICATION SESSION EVENTS */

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

/* 27. START APPLICATION */

initializeAuthentication();
