NovaVest replacement files

Files:
- index.html
- app.js

Installation:
1. Back up your current files.
2. Replace index.html and app.js in the root of your GitHub repository.
3. Keep your existing styles.css.
4. Commit and push the changes.
5. Test on the published GitHub Pages URL.

Configuration:
- Supabase URL and publishable key are set in app.js.
- Google OAuth must separately be enabled in Supabase and configured in Google Cloud.
- Configure the website URL in Supabase Authentication URL Configuration.
- Email confirmations and password reset require functioning Supabase SMTP.
- This is a prototype, not a production financial platform.

Database assumptions:
deposits: user_id, amount, currency, status, transaction_hash, sender_wallet, created_at
withdrawals: user_id, amount, currency, status, wallet_id, created_at
wallets: id, user_id, label, asset, address, created_at
ledger_entries: user_id, amount, status, entry_type, created_at

Your actual schema may differ. If it does, update the JavaScript field names to match your Supabase tables.
Never expose a service-role key, Resend API key, SMTP password, wallet seed phrase or private key in frontend code.
