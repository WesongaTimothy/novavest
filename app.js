"use strict";
// NovaVest client-only prototype. All financial confirmations MUST be server-controlled.
const SUPABASE_URL = 'https://dqwkykmfnueotkrzmali.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_R6G4ZvYWEzm_yCwxlIrPQg_KRja7mwt';
const SITE_URL = 'https://wesongatimothy.github.io/novavest/';
const $ = id => document.getElementById(id);
const sb = window.supabase?.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession:true, autoRefreshToken:true, detectSessionInUrl:true, flowType:'pkce' }
});
let user = null, signup = false, recoveryMode = false, currentAsset = 'USDT';
let data = {deposits:[],withdrawals:[],wallets:[],ledger:[]};
function message(id, text, bad=false) {
  const el=$(id);if (!el) return;
  el.textContent=text;el.style.color=bad?'#bc3545':'#147c54';
}
function escapeHTML(v) {return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function amountFmt(v,asset){return Number(v||0).toLocaleString('en-US',{maximumFractionDigits:asset==='BTC'?8:6,minimumFractionDigits:asset==='BTC'?0:2});}
function resetData(){data={deposits:[],withdrawals:[],wallets:[],ledger:[]};}
function busy(btn,on,text){if(!btn)return; if(!btn.dataset.original)btn.dataset.original=btn.textContent;btn.disabled=on;btn.textContent=on?text:btn.dataset.original;}
function showAuth(){ $('authScreen').classList.remove('hidden');$('app').classList.add('hidden'); }
function showApp(){if(!user||recoveryMode)return; $('authScreen').classList.add('hidden');$('app').classList.remove('hidden');$('userEmail').textContent=user.email||'User';$('avatar').textContent=(user.email||'U')[0].toUpperCase();loadAccountData();}
function setRecovery(active){recoveryMode=active;showAuth();$('authForm').classList.toggle('hidden',active);$('resetPasswordForm').classList.toggle('hidden',!active);$('googleSignIn').classList.toggle('hidden',active);$('switchText').classList.toggle('hidden',active);$('switchAuth').classList.toggle('hidden',active);$('authTitle').textContent=active?'Reset your password':signup?'Create your account':'Welcome back';}
function go(page){const target=$('page-'+page);if(!target)return;document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));target.classList.add('active');document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===page));$('crumb').textContent=page[0].toUpperCase()+page.slice(1);if(page==='withdraw')fillWithdrawalWallets();}
document.querySelectorAll('[data-page],[data-goto]').forEach(el=>el.addEventListener('click',()=>go(el.dataset.page||el.dataset.goto)));
$('switchAuth').addEventListener('click',()=>{signup=!signup;$('signupFields').classList.toggle('hidden',!signup);$('fullName').required=signup;$('authTitle').textContent=signup?'Create your account':'Welcome back';$('authSubmit').textContent=signup?'Create account':'Sign in';$('switchText').textContent=signup?'Already registered?':'New to NovaVest?';$('switchAuth').textContent=signup?'Sign in':'Create account';$('password').autocomplete=signup?'new-password':'current-password';message('authMessage','');});
$('authForm').addEventListener('submit',async e=>{
 e.preventDefault();const email=$('email').value.trim(),password=$('password').value,btn=$('authSubmit');
 if(!sb)return message('authMessage','Supabase library unavailable.',true);
 if(!email||password.length<8)return message('authMessage','Enter a valid email and password of at least eight characters.',true);
 busy(btn,true,signup?'Creating account...':'Signing in...');
 try {
  const r=signup?await sb.auth.signUp({email,password,options:{emailRedirectTo:SITE_URL,data:{full_name:$('fullName').value.trim(),phone:$('phone').value.trim()}}}):await sb.auth.signInWithPassword({email,password});
  if(r.error)throw r.error;
  if(signup&&!r.data.session)message('authMessage','Check your email to confirm the registration.');
  else if(r.data.session){user=r.data.session.user;showApp();}
 }catch(err){message('authMessage',err.message||'Authentication failed.',true);}finally{busy(btn,false);}
});
$('googleSignIn').addEventListener('click',async()=>{
 if(!sb)return message('authMessage','Supabase unavailable.',true);
 const btn=$('googleSignIn');busy(btn,true,'Redirecting to Google...');
 try{const {error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:SITE_URL}});if(error)throw error;}
 catch(err){message('authMessage',err.message||'Google sign-in failed.',true);busy(btn,false);}
});
$('forgotPassword').addEventListener('click',async e=>{
 e.preventDefault();const email=$('email').value.trim();if(!$('email').checkValidity()||!email)return message('authMessage','Enter your email address first.',true);
 if(!sb)return message('authMessage','Supabase unavailable.',true);
 try{const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:SITE_URL});if(error)throw error;message('authMessage','If your email is registered, check your inbox for the reset link.');}
 catch(err){message('authMessage',err.message||'Unable to request reset.',true);}
});
$('resetPasswordForm').addEventListener('submit',async e=>{
 e.preventDefault();const pass=$('newPassword').value,confirm=$('confirmNewPassword').value,btn=$('saveNewPassword');
 if(pass.length<8||pass!==confirm)return message('resetMessage','Passwords must match and contain at least eight characters.',true);
 busy(btn,true,'Updating...');
 try{const {error}=await sb.auth.updateUser({password:pass});if(error)throw error;await sb.auth.signOut();user=null;resetData();signup=false;setRecovery(false);$('password').value='';message('authMessage','Password updated. Sign in with your new password.');}
 catch(err){message('resetMessage',err.message||'Update failed.',true);}finally{busy(btn,false);}
});
$('signOut').addEventListener('click',async()=>{if(!sb)return;const {error}=await sb.auth.signOut();if(error)return message('appMessage',error.message,true);user=null;resetData();showAuth();});
async function loadAccountData(){
 if(!sb||!user)return;const uid=user.id;
 try{
  const names=['deposits','withdrawals','wallets','ledger_entries'];
  const results=await Promise.all(names.map(t=>sb.from(t).select('*').eq('user_id',uid).order('created_at',{ascending:false})));
  results.forEach((r,i)=>{if(r.error)throw Error(names[i]+': '+r.error.message);});
  if(!user||user.id!==uid)return;
  [data.deposits,data.withdrawals,data.wallets,data.ledger]=results.map(r=>r.data||[]);
  message('appMessage','');render();
 }catch(err){message('appMessage','Data unavailable: '+err.message,true);resetData();render();}
}
function sum(rows,asset){return rows.filter(r=>r.asset===asset).reduce((s,r)=>s+Number(r.amount||0),0);}
function balance(asset){return sum(data.deposits.filter(r=>r.status==='verified'),asset)+sum(data.ledger.filter(r=>r.status==='posted'),asset)-sum(data.withdrawals.filter(r=>r.status==='completed'),asset);}
function allRows(){return [...data.deposits.map(r=>({...r,type:'Deposit'})),...data.withdrawals.map(r=>({...r,type:'Withdrawal'}))].sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));}
function render(){
 $('balanceUSDT').textContent=amountFmt(balance('USDT'),'USDT')+' USDT';$('balanceBTC').textContent=amountFmt(balance('BTC'),'BTC')+' BTC';
 $('depositsTotal').textContent=data.deposits.filter(r=>r.status==='verified').length;
 $('withdrawalsTotal').textContent=data.withdrawals.filter(r=>r.status==='completed').length;
 const rows=allRows();
 $('statementRows').innerHTML=rows.length?rows.map(r=>`<tr><td>${escapeHTML(r.created_at?new Date(r.created_at).toLocaleDateString():'')}</td><td>${escapeHTML(r.type)}</td><td>${escapeHTML(r.asset)}</td><td>${escapeHTML(amountFmt(r.amount,r.asset))}</td><td>${escapeHTML(r.status)}</td><td>${escapeHTML(r.transaction_hash||r.id)}</td></tr>`).join(''):'<tr><td colspan="6" class="empty">No activity yet.</td></tr>';
 $('recentRows').innerHTML=rows.length?rows.slice(0,5).map(r=>`<div class="transaction-row"><b>${escapeHTML(r.type)}</b> ${escapeHTML(amountFmt(r.amount,r.asset))} ${escapeHTML(r.asset)} · ${escapeHTML(r.status)}</div>`).join(''):'No transactions recorded yet.';
 $('walletRows').innerHTML=data.wallets.length?data.wallets.map(w=>`<div class="transaction-row"><b>${escapeHTML(w.label||'Wallet')}</b> (${escapeHTML(w.asset)})<br><small>${escapeHTML(w.address)}</small> <button type="button" class="text-btn" data-remove-wallet="${escapeHTML(w.id)}">Remove</button></div>`).join(''):'No wallets saved.';
 fillWithdrawalWallets();
}
function fillWithdrawalWallets(){const asset=$('withdrawAsset').value,select=$('withdrawWallet'),old=select.value;select.replaceChildren(new Option('Select a saved wallet',''));data.wallets.filter(w=>w.asset===asset).forEach(w=>select.add(new Option((w.label||w.address)+' ('+w.asset+')',w.id)));if([...select.options].some(o=>o.value===old))select.value=old;}
$('withdrawAsset').addEventListener('change',fillWithdrawalWallets);
$('walletRows').addEventListener('click',async e=>{
 const btn=e.target.closest('[data-remove-wallet]');if(!btn||!user||!confirm('Remove this wallet?'))return;
 const id=btn.dataset.removeWallet;try{const {error}=await sb.from('wallets').delete().eq('id',id).eq('user_id',user.id);if(error)throw error;await loadAccountData();}catch(err){message('appMessage',err.message,true);}
});
// No live deposit address is supplied in this educational prototype.
function updateAddress(){ $('depositNetwork').textContent=currentAsset==='USDT'?'TRON (TRC20)':'Bitcoin network';$('depositAddress').textContent='Not configured';$('depositAsset').value=currentAsset; }
document.querySelectorAll('[data-asset]').forEach(btn=>btn.addEventListener('click',()=>{currentAsset=btn.dataset.asset;document.querySelectorAll('[data-asset]').forEach(e=>e.classList.toggle('active',e===btn));updateAddress();}));
$('depositAsset').addEventListener('change',()=>{currentAsset=$('depositAsset').value;document.querySelectorAll('[data-asset]').forEach(e=>e.classList.toggle('active',e.dataset.asset===currentAsset));updateAddress();});
async function insertDraft(table,payload,messageId,form){
 if(!sb||!user)return message(messageId,'Sign in first.',true);
 const button=form.querySelector('[type="submit"]');busy(button,true,'Submitting...');
 try{const {error}=await sb.from(table).insert({...payload,user_id:user.id,status:'pending'});if(error)throw error;form.reset();message(messageId,'Submitted for review. This does not confirm a transfer.');await loadAccountData();}
 catch(err){message(messageId,err.message||'Could not submit.',true);}finally{busy(button,false);}
}
function validAmount(v){return Number.isFinite(v)&&v>0&&v<=1000000000000;}
$('depositForm').addEventListener('submit',async e=>{
 e.preventDefault();const amount=Number($('depositAmount').value),asset=$('depositAsset').value,tx=$('depositTx').value.trim();
 if(!validAmount(amount)||!tx)return message('depositMessage','Enter a valid amount and transaction hash.',true);
 await insertDraft('deposits',{asset,amount,transaction_hash:tx,sender_wallet:$('senderWallet').value.trim()},'depositMessage',e.currentTarget);
});
$('walletForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!user)return message('walletMessage','Sign in first.',true);
 const address=$('walletAddress').value.trim(),asset=$('walletAsset').value,label=$('walletLabel').value.trim();
 if(address.length<16)return message('walletMessage','Enter a valid wallet address.',true);
 const btn=e.currentTarget.querySelector('[type="submit"]');busy(btn,true,'Saving...');
 try{const {error}=await sb.from('wallets').insert({user_id:user.id,asset,address,label});if(error)throw error;e.currentTarget.reset();message('walletMessage','Wallet saved. Verify the network before use.');await loadAccountData();}
 catch(err){message('walletMessage',err.message,true);}finally{busy(btn,false);}
});
$('withdrawForm').addEventListener('submit',async e=>{
 e.preventDefault();const amount=Number($('withdrawAmount').value),asset=$('withdrawAsset').value,wallet_id=$('withdrawWallet').value;
 if(!validAmount(amount)||!data.wallets.some(w=>w.id===wallet_id&&w.asset===asset))return message('withdrawMessage','Enter a valid amount and matching saved wallet.',true);
 // Front-end check is UX only; backend must atomically enforce available funds.
 if(amount>balance(asset))return message('withdrawMessage','Amount exceeds the recorded available balance.',true);
 await insertDraft('withdrawals',{amount,asset,wallet_id},'withdrawMessage',e.currentTarget);
});
$('exportCsv').addEventListener('click',()=>{
 const rows=allRows();if(!rows.length)return message('appMessage','No transactions to export.',true);
 const fields=['created_at','type','asset','amount','status','transaction_hash'];
 const clean=v=>{const s=String(v??'');return '"'+(/^[=+@\-\t\r]/.test(s)?"'":"")+s.replace(/"/g,'""')+'"';};
 const csv=[fields.join(','),...rows.map(r=>fields.map(f=>clean(r[f])).join(','))].join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='novavest-statement.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
// Initialize once. No manual location redirects: Supabase handles OAuth callback.
updateAddress();
if(!sb){showAuth();message('authMessage','Supabase library could not load. Check connection and browser console.',true);}
else{
 sb.auth.onAuthStateChange((event,session)=>{
   if(event==='PASSWORD_RECOVERY'){user=session?.user||null;setRecovery(true);return;}
   if(event==='SIGNED_OUT'){user=null;resetData();showAuth();return;}
   if(session?.user){user=session.user;if(!recoveryMode)showApp();}
 });
 sb.auth.getSession().then(({data:result,error})=>{
   if(error){showAuth();message('authMessage',error.message,true);return;}
   if(result.session?.user){user=result.session.user;if(!recoveryMode)showApp();}
   else showAuth();
 }).catch(err=>{showAuth();message('authMessage',err.message,true);});
}
