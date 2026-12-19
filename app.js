// NovaVest prototype. Add your Supabase project URL and anon key to enable cloud auth/database.
// NovaVest Supabase Configuration

const SUPABASE_URL = "https://dqwkykmfnueotkrzmali.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_R6G4ZvYWEzm_yCwxlIrPQg_KRja7mwt";

const supabaseReady =
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("YOUR_") &&
  !SUPABASE_ANON_KEY.includes("YOUR_") &&
  !!window.supabase;

const sb = supabaseReady
  ? window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_ANON_KEY
    )
  : null;
const addresses={USDT:"TAruQxW9vVHfq3LNs93B7YpB5TUiX162yw",BTC:"bc1q3f99ceqhp5ykxmjz5xc08mye6fh3yk0c44228wyzcut0s80ad0vs7g0qt4"};
let signup=false, user=null, demo={deposits:[],withdrawals:[],wallets:[],ledger:[]}, currentAsset="USDT";
const $=id=>document.getElementById(id), money=n=>Number(n||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:6});
function msg(id,t,error=false){$(id).textContent=t;$(id).style.color=error?"#c34c4c":"#15966b"}
function showAuth(){ $("authScreen").classList.remove("hidden");$("app").classList.add("hidden")}
function showApp(){ $("authScreen").classList.add("hidden");$("app").classList.remove("hidden");$("userEmail").textContent=user?.email||"Demo user";$("avatar").textContent=(user?.email||"U")[0].toUpperCase();render()}
function go(page){document.querySelectorAll(".page").forEach(x=>x.classList.remove("active"));$("page-"+page).classList.add("active");document.querySelectorAll(".nav-link[data-page]").forEach(x=>x.classList.toggle("active",x.dataset.page===page));$("crumb").textContent=page.charAt(0).toUpperCase()+page.slice(1)}
document.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>go(b.dataset.page));
document.querySelectorAll("[data-goto]").forEach(b=>b.onclick=()=>go(b.dataset.goto));
$("switchAuth").onclick=()=>{signup=!signup;$("authTitle").textContent=signup?"Create your account":"Welcome back";$("authSubmit").textContent=signup?"Create account":"Sign in";$("switchText").textContent=signup?"Already registered?":"New to NovaVest?";$("switchAuth").textContent=signup?"Sign in":"Create account"};
$("authForm").onsubmit=async e=>{e.preventDefault();let email=$("email").value.trim(),password=$("password").value;if(sb){let r=signup?await sb.auth.signUp({email,password}):await sb.auth.signInWithPassword({email,password});if(r.error)return msg("authMessage",r.error.message,true);if(signup&&!r.data.session)return msg("authMessage","Check your email to confirm your account.");user=r.data.user;if(user)showApp()}else{if(!email||password.length<8)return msg("authMessage","Enter a valid email and password.",true);user={email};msg("authMessage","Demo account session started.");showApp()}};
$("signOut").onclick=async()=>{if(sb)await sb.auth.signOut();user=null;showAuth()};
if(sb)sb.auth.getSession().then(({data})=>{if(data.session){user=data.session.user;showApp()}});
function allRows(){return [...demo.deposits.map(x=>({...x,type:"Deposit"})),...demo.withdrawals.map(x=>({...x,type:"Withdrawal"}))].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at))}
function render(){let dep=demo.deposits.filter(x=>x.status==="verified").reduce((s,x)=>s+Number(x.amount),0),wd=demo.withdrawals.filter(x=>x.status==="completed").reduce((s,x)=>s+Number(x.amount),0),earn=demo.ledger.filter(x=>x.entry_type==="verified_earning").reduce((s,x)=>s+Number(x.amount),0);$("depositsTotal").textContent="$"+money(dep);$("withdrawalsTotal").textContent="$"+money(wd);$("earningsTotal").textContent="$"+money(earn);$("balance").textContent="$"+money(dep+earn-wd);
let rows=allRows();$("recentRows").className=rows.length?"rows":"rows empty";$("recentRows").innerHTML=rows.slice(0,5).map(x=>`<div class="quick-action"><span class="quick-icon">${x.type==="Deposit"?"↓":"↑"}</span><span><b>${x.type} · ${x.asset}</b><small>${new Date(x.created_at).toLocaleString()}</small></span><b>${money(x.amount)}</b><span class="status ${x.status}">${x.status}</span></div>`).join("")||"No transactions recorded yet.";
$("statementRows").innerHTML=rows.map(x=>`<tr><td>${new Date(x.created_at).toLocaleDateString()}</td><td>${x.type}</td><td>${x.asset}</td><td>${money(x.amount)}</td><td><span class="status ${x.status}">${x.status}</span></td><td>${(x.tx_hash||x.id||"—").slice(0,18)}</td></tr>`).join("")||'<tr><td colspan="6" class="empty">No activity yet.</td></tr>';
$("walletRows").className=demo.wallets.length?"rows":"rows empty";$("walletRows").innerHTML=demo.wallets.map(w=>`<div class="quick-action"><span class="quick-icon">◇</span><span><b>${w.asset} · ${w.label||"My wallet"}</b><small>${w.address}</small></span><button class="text-btn" data-remove="${w.id}">Remove</button></div>`).join("")||"No wallets saved.";document.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{demo.wallets=demo.wallets.filter(w=>w.id!==b.dataset.remove);render()});
$("withdrawWallet").innerHTML='<option value="">Select a saved wallet</option>'+demo.wallets.map(w=>`<option value="${w.id}">${w.asset} · ${w.label||w.address.slice(0,12)}</option>`).join("")}
document.querySelectorAll(".asset-tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".asset-tab").forEach(x=>x.classList.remove("active"));b.classList.add("active");currentAsset=b.dataset.asset;updateAddress()});
$("depositAsset").onchange=()=>{currentAsset=$("depositAsset").value;document.querySelectorAll(".asset-tab").forEach(x=>x.classList.toggle("active",x.dataset.asset===currentAsset));updateAddress()};
function updateAddress(){$("depositAddress").textContent=addresses[currentAsset];$("depositNetwork").textContent=currentAsset==="USDT"?"TRON (TRC20)":"BITCOIN"}
$("copyAddress").onclick=async()=>{await navigator.clipboard.writeText($("depositAddress").textContent);$("copyAddress").textContent="Copied"};
$("depositForm").onsubmit=async e=>{e.preventDefault();let row={id:crypto.randomUUID(),user_id:user?.id||"demo",asset:$("depositAsset").value,network:$("depositAsset").value==="USDT"?"TRC20":"BITCOIN",amount:Number($("depositAmount").value),tx_hash:$("depositTx").value.trim(),sender_address:$("senderWallet").value,status:"pending",created_at:new Date().toISOString()};if(sb){let {error}=await sb.from("deposits").insert(row);if(error)return msg("depositMessage",error.message,true)}else demo.deposits.push(row);e.target.reset();msg("depositMessage","Deposit submitted for review. It is not credited until verified.");render()};
$("walletForm").onsubmit=async e=>{e.preventDefault();let row={id:crypto.randomUUID(),user_id:user?.id||"demo",asset:$("walletAsset").value,network:$("walletAsset").value==="USDT"?"TRC20":"BITCOIN",address:$("walletAddress").value.trim(),label:$("walletLabel").value.trim(),created_at:new Date().toISOString()};if(sb){let {error}=await sb.from("wallets").upsert(row,{onConflict:"user_id,asset,address"});if(error)return msg("walletMessage",error.message,true)}demo.wallets.push(row);e.target.reset();msg("walletMessage","Wallet saved. Always double-check the address.");render()};
$("withdrawForm").onsubmit=async e=>{e.preventDefault();let wallet=demo.wallets.find(w=>w.id===$("withdrawWallet").value);if(!wallet)return msg("withdrawMessage","Save and select a destination wallet first.",true);if(wallet.asset!==$("withdrawAsset").value)return msg("withdrawMessage","Choose a wallet matching the selected asset.",true);let row={id:crypto.randomUUID(),user_id:user?.id||"demo",asset:$("withdrawAsset").value,network:wallet.network,amount:Number($("withdrawAmount").value),destination_address:wallet.address,status:"pending",created_at:new Date().toISOString()};if(sb){let {error}=await sb.from("withdrawals").insert(row);if(error)return msg("withdrawMessage",error.message,true)}else demo.withdrawals.push(row);e.target.reset();msg("withdrawMessage","Withdrawal request submitted as pending. No transfer has been made.");render()};
$("exportCsv").onclick=()=>{let rows=allRows(),csv=[["Date","Type","Asset","Amount","Status","Reference"],...rows.map(x=>[x.created_at,x.type,x.asset,x.amount,x.status,x.tx_hash||""])].map(r=>r.map(v=>`"${String(v??"").replaceAll('"','""')}"`).join(",")).join("\n"),a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="novavest-statement.csv";a.click();URL.revokeObjectURL(a.href)};

// =======================================
// NOVAVEST FORGOT PASSWORD FUNCTIONALITY
// =======================================

const forgotPasswordLink =
  document.getElementById("forgotPassword");

if (forgotPasswordLink) {

  forgotPasswordLink.addEventListener(
    "click",
    async function(event) {

      event.preventDefault();

      const emailInput =
        document.getElementById("email");

      const email = emailInput.value.trim();

      // Validate email address
      if (!email || !emailInput.checkValidity()) {

        alert(
          "Please enter a valid registered email address."
        );

        emailInput.focus();

        return;
      }

      // Check Supabase connection
      if (!sb) {

        alert(
          "Unable to connect to the authentication service."
        );

        return;
      }

      // Disable button during request
      forgotPasswordLink.style.pointerEvents = "none";

      forgotPasswordLink.textContent =
        "Sending reset request...";

      try {

        const { error } =
          await sb.auth.resetPasswordForEmail(
            email,
            {
              redirectTo:
                window.location.origin +
                window.location.pathname
            }
          );

        if (error) {

          console.error(
            "Password reset error:",
            error
          );

          alert(
            "Password reset request failed: " +
            error.message
          );

          return;
        }

        // Successful API request
        alert(
          "Password reset request submitted successfully!\n\n" +
          "If an account exists for this email, " +
          "a password reset link may be sent to:\n\n" +
          email +
          "\n\nPlease check your inbox and spam folder."
        );

        console.log(
          "Password reset request accepted."
        );

      } catch (error) {

        console.error(
          "Unexpected password reset error:",
          error
        );

        alert(
          "Something went wrong. Please try again."
        );

      } finally {

        forgotPasswordLink.style.pointerEvents = "auto";

        forgotPasswordLink.textContent =
          "Forgot password?";

      }

    }
  );
}

