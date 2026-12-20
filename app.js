// ============================================
// NOVAVEST APPLICATION
// Supabase Authentication & Dashboard
// ============================================

// ============================================
// 1. SUPABASE CONFIGURATION
// ============================================

const SUPABASE_URL =
  "https://dqwkykmfnueotkrzmali.supabase.co";

const SUPABASE_ANON_KEY =
  "sb_publishable_R6G4ZvYWEzm_yCwxlIrPQg_KRja7mwt";

const supabaseReady =
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("YOUR_") &&
  !SUPABASE_ANON_KEY.includes("YOUR_") &&
  typeof window.supabase !== "undefined";

const sb = supabaseReady
  ? window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_ANON_KEY
    )
  : null;


// ============================================
// 2. APPLICATION SETTINGS
// ============================================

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


// ============================================
// 3. HELPER FUNCTIONS
// ============================================

const $ = id => document.getElementById(id);

const money = n =>
  Number(n || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6
  });

function msg(id, text, error = false) {
  const element = $(id);

  if (!element) return;

  element.textContent = text;

  element.style.color = error
    ? "#c34c4c"
    : "#15966b";
}

// Safely display user-provided information
function escapeHtml(value) {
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


// ============================================
// 4. AUTHENTICATION SCREENS
// ============================================

function showAuth() {

  $("authScreen").classList.remove("hidden");

  $("app").classList.add("hidden");

}

function showApp() {

  if (recoveryMode || !user) return;

  $("authScreen").classList.add("hidden");

  $("app").classList.remove("hidden");

  $("userEmail").textContent =
    user.email || "User";

  $("avatar").textContent =
    (user.email || "U")[0].toUpperCase();

  render();

}


// ============================================
// 5. PAGE NAVIGATION
// ============================================

function go(page) {

  const pageElement = $("page-" + page);

  if (!pageElement) return;

  document.querySelectorAll(".page")
    .forEach(element => {
      element.classList.remove("active");
    });

  pageElement.classList.add("active");

  document.querySelectorAll(
    ".nav-link[data-page]"
  ).forEach(element => {

    element.classList.toggle(
      "active",
      element.dataset.page === page
    );

  });

  $("crumb").textContent =
    page.charAt(0).toUpperCase() +
    page.slice(1);

}

document.querySelectorAll("[data-page]")
  .forEach(button => {

    button.onclick = () =>
      go(button.dataset.page);

  });

document.querySelectorAll("[data-goto]")
  .forEach(button => {

    button.onclick = () =>
      go(button.dataset.goto);

  });


// ============================================
// 6. SWITCH BETWEEN SIGN IN AND SIGN UP
// ============================================

$("switchAuth").onclick = () => {

  signup = !signup;

  $("authTitle").textContent = signup
    ? "Create your account"
    : "Welcome back";

  $("authSubmit").textContent = signup
    ? "Create account"
    : "Sign in";

  $("switchText").textContent = signup
    ? "Already registered?"
    : "New to NovaVest?";

  $("switchAuth").textContent = signup
    ? "Sign in"
    : "Create account";

  msg("authMessage", "");

};


// ============================================
// 7. USER REGISTRATION AND SIGN IN
// ============================================

$("authForm").onsubmit = async event => {

  event.preventDefault();

  const email = $("email").value.trim();

  const password = $("password").value;

  const button = $("authSubmit");

  if (!email || password.length < 8) {

    msg(
      "authMessage",
      "Enter a valid email and a password containing at least 8 characters.",
      true
    );

    return;
  }

  if (!sb) {

    msg(
      "authMessage",
      "Authentication service unavailable. Check your Supabase configuration.",
      true
    );

    return;
  }

  button.disabled = true;

  button.textContent = signup
    ? "Creating account..."
    : "Signing in...";

  try {

    let result;

    if (signup) {

      result = await sb.auth.signUp({
        email,
        password
      });

    } else {

      result =
        await sb.auth.signInWithPassword({
          email,
          password
        });

    }

    if (result.error) {

      msg(
        "authMessage",
        result.error.message,
        true
      );

      return;
    }

    if (signup && !result.data.session) {

      msg(
        "authMessage",
        "Registration request accepted. Check your email for a confirmation link if email verification is enabled."
      );

      return;
    }

    if (result.data.session) {

      user = result.data.session.user;

      showApp();

    } else {

      msg(
        "authMessage",
        "Authentication was not completed.",
        true
      );

    }

  } catch (error) {

    console.error(error);

    msg(
      "authMessage",
      "Unable to connect. Please try again.",
      true
    );

  } finally {

    button.disabled = false;

    button.textContent = signup
      ? "Create account"
      : "Sign in";

  }

};


// ============================================
// 8. SIGN OUT
// ============================================

$("signOut").onclick = async () => {

  if (sb) {

    const { error } = await sb.auth.signOut();

    if (error) {
      console.error("Sign-out error:", error);
      return;
    }

  }

  user = null;

  recoveryMode = false;

  demo = {
    deposits: [],
    withdrawals: [],
    wallets: [],
    ledger: []
  };

  showAuth();

};


// ============================================
// 9. PASSWORD RECOVERY FORM
// ============================================

// Create the password-reset form dynamically.

const resetForm = document.createElement("div");

resetForm.id = "resetPasswordForm";

resetForm.className = "hidden";

resetForm.innerHTML = `

  <h3>Create New Password</h3>

  <p>
    Enter your new NovaVest account password.
  </p>

  <div class="form-group">

    <label for="newPassword">
      New Password
    </label>

    <input
      type="password"
      id="newPassword"
      minlength="8"
      required
      autocomplete="new-password"
      placeholder="Enter new password"
    >

  </div>

  <div class="form-group">

    <label for="confirmNewPassword">
      Confirm New Password
    </label>

    <input
      type="password"
      id="confirmNewPassword"
      minlength="8"
      required
      autocomplete="new-password"
      placeholder="Confirm new password"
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

// Insert near the existing sign-in form
$("authForm").insertAdjacentElement(
  "afterend",
  resetForm
);


// ============================================
// 10. SHOW PASSWORD RECOVERY SCREEN
// ============================================

function showRecoveryForm() {

  recoveryMode = true;

  showAuth();

  $("authForm").classList.add("hidden");

  resetForm.classList.remove("hidden");

  $("authTitle").textContent =
    "Reset Your Password";

  // Hide the authentication switch while resetting
  $("switchAuth").classList.add("hidden");

  if ($("switchText")) {
    $("switchText").classList.add("hidden");
  }

}


// ============================================
// 11. SUPABASE SESSION HANDLING
// ============================================

if (sb) {

  sb.auth.onAuthStateChange(
    (event, session) => {

      if (event === "PASSWORD_RECOVERY") {

        user = session?.user || null;

        showRecoveryForm();

        return;
      }

      // Never open the dashboard during recovery
      if (recoveryMode) return;

      if (event === "SIGNED_OUT") {

        user = null;

        showAuth();

      }

    }
  );

  sb.auth.getSession().then(
    ({ data, error }) => {

      if (error) {
        console.error("Session error:", error);
        return;
      }

      if (data.session) {

        user = data.session.user;

        if (!recoveryMode) showApp();

      }

    }
  );

}


// ============================================
// 12. FORGOT PASSWORD FUNCTIONALITY
// ============================================

const forgotPasswordLink = $("forgotPassword");

if (forgotPasswordLink) {

  forgotPasswordLink.addEventListener(
    "click",
    async event => {

      event.preventDefault();

      const emailInput = $("email");

      const email = emailInput.value.trim();

      if (!email || !emailInput.checkValidity()) {

        msg(
          "authMessage",
          "Please enter a valid email address first.",
          true
        );

        emailInput.focus();

        return;
      }

      if (!sb) {

        msg(
          "authMessage",
          "Unable to connect to Supabase authentication.",
          true
        );

        return;
      }

      forgotPasswordLink.style.pointerEvents =
        "none";

      forgotPasswordLink.textContent =
        "Sending request...";

      msg("authMessage", "");

      try {

        // Return to the same published page
        const redirectUrl =
          window.location.origin +
          window.location.pathname;

        const { error } =
          await sb.auth.resetPasswordForEmail(
            email,
            {
              redirectTo: redirectUrl
            }
          );

        if (error) {

          console.error(
            "Password recovery error:",
            error
          );

          msg(
            "authMessage",
            "Password reset request failed: " +
            error.message,
            true
          );

          return;
        }

        // Supabase accepted the request.
        // This does not confirm email delivery.

        msg(
          "authMessage",
          "Password reset request submitted successfully! If an account exists for this email, please check your inbox and spam folder."
        );

        alert(
          "Password reset request submitted successfully!\n\n" +
          "If your email is registered, please check your inbox or spam folder for the password reset link."
        );

      } catch (error) {

        console.error(error);

        msg(
          "authMessage",
          "Unable to submit the password reset request. Please try again.",
          true
        );

      } finally {

        forgotPasswordLink.style.pointerEvents =
          "auto";

        forgotPasswordLink.textContent =
          "Forgot password?";

      }

    }
  );

}


// ============================================
// 13. SAVE NEW PASSWORD
// ============================================

$("saveNewPassword").onclick = async () => {

  const password =
    $("newPassword").value;

  const confirmPassword =
    $("confirmNewPassword").value;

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
      "Passwords do not match.",
      true
    );

    return;
  }

  if (!sb) {

    msg(
      "resetMessage",
      "Authentication service unavailable.",
      true
    );

    return;
  }

  const button = $("saveNewPassword");

  button.disabled = true;

  button.textContent = "Updating password...";

  try {

    const { error } =
      await sb.auth.updateUser({
        password
      });

    if (error) {

      msg(
        "resetMessage",
        error.message,
        true
      );

      return;
    }

    msg(
      "resetMessage",
      "Password updated successfully! You can now sign in."
    );

    await sb.auth.signOut();

    user = null;

    recoveryMode = false;

    setTimeout(() => {

      resetForm.classList.add("hidden");

      $("authForm").classList.remove("hidden");

      $("switchAuth").classList.remove("hidden");

      if ($("switchText")) {
        $("switchText").classList.remove("hidden");
      }

      $("authTitle").textContent =
        "Welcome back";

      $("password").value = "";

      $("authSubmit").textContent =
        "Sign in";

      signup = false;

      showAuth();

    }, 1500);

  } catch (error) {

    console.error(error);

    msg(
      "resetMessage",
      "Unable to update password.",
      true
    );

  } finally {

    button.disabled = false;

    button.textContent = "Update Password";

  }

};


// ============================================
// 14. TRANSACTION HISTORY
// ============================================

function allRows() {

  return [

    ...demo.deposits.map(item => ({
      ...item,
      type: "Deposit"
    })),

    ...demo.withdrawals.map(item => ({
      ...item,
      type: "Withdrawal"
    }))

  ].sort(
    (a, b) =>
      new Date(b.created_at) -
      new Date(a.created_at)
  );

}


// ============================================
// 15. DASHBOARD RENDERING
// ============================================

function render() {

  const dep = demo.deposits
    .filter(item => item.status === "verified")
    .reduce(
      (sum, item) =>
        sum + Number(item.amount),
      0
    );

  const wd = demo.withdrawals
    .filter(item => item.status === "completed")
    .reduce(
      (sum, item) =>
        sum + Number(item.amount),
      0
    );

  const earn = demo.ledger
    .filter(
      item =>
        item.entry_type === "verified_earning"
    )
    .reduce(
      (sum, item) =>
        sum + Number(item.amount),
      0
    );

  $("depositsTotal").textContent =
    "$" + money(dep);

  $("withdrawalsTotal").textContent =
    "$" + money(wd);

  $("earningsTotal").textContent =
    "$" + money(earn);

  $("balance").textContent =
    "$" + money(dep + earn - wd);

  const rows = allRows();

  $("recentRows").className =
    rows.length ? "rows" : "rows empty";

  $("recentRows").innerHTML =
    rows.slice(0, 5).map(item => `

      <div class="quick-action">

        <span class="quick-icon">
          ${item.type === "Deposit" ? "↓" : "↑"}
        </span>

        <span>

          <b>
            ${escapeHtml(item.type)} ·
            ${escapeHtml(item.asset)}
          </b>

          <small>
            ${new Date(item.created_at).toLocaleString()}
          </small>

        </span>

        <b>
          ${money(item.amount)}
        </b>

        <span class="status ${escapeHtml(item.status)}">
          ${escapeHtml(item.status)}
        </span>

      </div>

    `).join("") || "No transactions recorded yet.";

  $("statementRows").innerHTML =
    rows.map(item => `

      <tr>

        <td>
          ${new Date(item.created_at).toLocaleDateString()}
        </td>

        <td>${escapeHtml(item.type)}</td>

        <td>${escapeHtml(item.asset)}</td>

        <td>${money(item.amount)}</td>

        <td>
          <span class="status ${escapeHtml(item.status)}">
            ${escapeHtml(item.status)}
          </span>
        </td>

        <td>
          ${escapeHtml(
            String(item.tx_hash || item.id || "—").slice(0, 18)
          )}
        </td>

      </tr>

    `).join("") || `

      <tr>
        <td colspan="6" class="empty">
          No activity yet.
        </td>
      </tr>

    `;

  $("walletRows").className =
    demo.wallets.length ? "rows" : "rows empty";

  $("walletRows").innerHTML =
    demo.wallets.map(wallet => `

      <div class="quick-action">

        <span class="quick-icon">◇</span>

        <span>

          <b>
            ${escapeHtml(wallet.asset)} ·
            ${escapeHtml(wallet.label || "My wallet")}
          </b>

          <small>
            ${escapeHtml(wallet.address)}
          </small>

        </span>

        <button
          type="button"
          class="text-btn"
          data-remove="${escapeHtml(wallet.id)}"
        >
          Remove
        </button>

      </div>

    `).join("") || "No wallets saved.";

  document.querySelectorAll("[data-remove]")
    .forEach(button => {

      button.onclick = () => {

        demo.wallets =
          demo.wallets.filter(
            wallet =>
              wallet.id !== button.dataset.remove
          );

        render();

      };

    });

  $("withdrawWallet").innerHTML = `
    <option value="">
      Select a saved wallet
    </option>
  ` + demo.wallets.map(wallet => `

    <option value="${escapeHtml(wallet.id)}">
      ${escapeHtml(wallet.asset)} ·
      ${escapeHtml(
        wallet.label || wallet.address.slice(0, 12)
      )}
    </option>

  `).join("");

}


// ============================================
// 16. ASSET SELECTION
// ============================================

document.querySelectorAll(".asset-tab")
  .forEach(button => {

    button.onclick = () => {

      document.querySelectorAll(".asset-tab")
        .forEach(element => {
          element.classList.remove("active");
        });

      button.classList.add("active");

      currentAsset = button.dataset.asset;

      updateAddress();

    };

  });

$("depositAsset").onchange = () => {

  currentAsset = $("depositAsset").value;

  document.querySelectorAll(".asset-tab")
    .forEach(element => {

      element.classList.toggle(
        "active",
        element.dataset.asset === currentAsset
      );

    });

  updateAddress();

};


// ============================================
// 17. DEPOSIT ADDRESS
// ============================================

function updateAddress() {

  $("depositAddress").textContent =
    addresses[currentAsset];

  $("depositNetwork").textContent =
    currentAsset === "USDT"
      ? "TRON (TRC20)"
      : "BITCOIN";

}

$("copyAddress").onclick = async () => {

  try {

    await navigator.clipboard.writeText(
      $("depositAddress").textContent
    );

    $("copyAddress").textContent = "Copied";

  } catch (error) {

    console.error(error);

    $("copyAddress").textContent =
      "Copy failed";

  }

};


// ============================================
// 18. DEPOSIT REQUESTS
// ============================================

$("depositForm").onsubmit = async event => {

  event.preventDefault();

  if (!sb || !user?.id) {
    msg("depositMessage", "Please sign in first.", true);
    return;
  }

  const asset = $("depositAsset").value;

  const amount = Number($("depositAmount").value);

  if (!Number.isFinite(amount) || amount <= 0) {
    msg("depositMessage", "Enter a valid deposit amount.", true);
    return;
  }

  const row = {

    id: crypto.randomUUID(),

    user_id: user.id,

    asset,

    network:
      asset === "USDT" ? "TRC20" : "BITCOIN",

    amount,

    tx_hash: $("depositTx").value.trim(),

    sender_address: $("senderWallet").value.trim(),

    status: "pending",

    created_at: new Date().toISOString()

  };

  const { error } =
    await sb.from("deposits").insert(row);

  if (error) {

    msg(
      "depositMessage",
      error.message,
      true
    );

    return;
  }

  demo.deposits.push(row);

  event.target.reset();

  msg(
    "depositMessage",
    "Deposit request submitted for review. Funds are not credited until independently verified."
  );

  render();

};


// ============================================
// 19. SAVE WALLET
// ============================================

$("walletForm").onsubmit = async event => {

  event.preventDefault();

  if (!sb || !user?.id) {
    msg("walletMessage", "Please sign in first.", true);
    return;
  }

  const asset = $("walletAsset").value;

  const row = {

    id: crypto.randomUUID(),

    user_id: user.id,

    asset,

    network:
      asset === "USDT" ? "TRC20" : "BITCOIN",

    address: $("walletAddress").value.trim(),

    label: $("walletLabel").value.trim(),

    created_at: new Date().toISOString()

  };

  if (!row.address) {
    msg("walletMessage", "Enter a wallet address.", true);
    return;
  }

  const { error } =
    await sb.from("wallets").insert(row);

  if (error) {

    msg(
      "walletMessage",
      error.message,
      true
    );

    return;
  }

  demo.wallets.push(row);

  event.target.reset();

  msg(
    "walletMessage",
    "Wallet saved. Always double-check the address."
  );

  render();

};


// ============================================
// 20. WITHDRAWAL REQUESTS
// ============================================

$("withdrawForm").onsubmit = async event => {

  event.preventDefault();

  if (!sb || !user?.id) {
    msg("withdrawMessage", "Please sign in first.", true);
    return;
  }

  const wallet = demo.wallets.find(
    item =>
      item.id === $("withdrawWallet").value
  );

  if (!wallet) {

    msg(
      "withdrawMessage",
      "Save and select a destination wallet first.",
      true
    );

    return;
  }

  if (wallet.asset !== $("withdrawAsset").value) {

    msg(
      "withdrawMessage",
      "Choose a wallet matching the selected asset.",
      true
    );

    return;
  }

  const amount = Number($("withdrawAmount").value);

  if (!Number.isFinite(amount) || amount <= 0) {
    msg("withdrawMessage", "Enter a valid withdrawal amount.", true);
    return;
  }

  const row = {

    id: crypto.randomUUID(),

    user_id: user.id,

    asset: $("withdrawAsset").value,

    network: wallet.network,

    amount,

    destination_address: wallet.address,

    status: "pending",

    created_at: new Date().toISOString()

  };

  const { error } =
    await sb.from("withdrawals").insert(row);

  if (error) {

    msg(
      "withdrawMessage",
      error.message,
      true
    );

    return;
  }

  demo.withdrawals.push(row);

  event.target.reset();

  msg(
    "withdrawMessage",
    "Withdrawal request submitted as pending. No transfer has been made."
  );

  render();

};


// ============================================
// 21. EXPORT ACCOUNT STATEMENTS
// ============================================

$("exportCsv").onclick = () => {

  const rows = allRows();

  const csv = [

    [
      "Date",
      "Type",
      "Asset",
      "Amount",
      "Status",
      "Reference"
    ],

    ...rows.map(item => [
      item.created_at,
      item.type,
      item.asset,
      item.amount,
      item.status,
      item.tx_hash || item.id || ""
    ])

  ].map(row =>

    row.map(value => {

      const safeValue =
        String(value ?? "").replace(
          /^[\t\r\n ]*[=+\-@]/,
          "'$&"
        );

      return `"${safeValue.replaceAll('"', '""')}"`;

    }).join(",")

  ).join("\n");

  const blob = new Blob(
    [csv],
    {
      type: "text/csv;charset=utf-8"
    }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;

  link.download =
    "novavest-statement.csv";

  document.body.appendChild(link);

  link.click();

  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

};


// ============================================
// 22. INITIALIZE APPLICATION
// ============================================

updateAddress();

showAuth();

if (!sb) {

  console.error(
    "NovaVest: Supabase connection unavailable."
  );

  msg(
    "authMessage",
    "Supabase is not configured or its JavaScript library failed to load.",
    true
  );

}

console.log(
  "NovaVest application initialized."
);
sb.auth.signInWithOAuth({
  provider: "google",
  options: {
    redirectTo: window.location.origin + window.location.pathname
  }
});
