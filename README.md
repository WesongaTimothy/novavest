# NovaVest prototype

A responsive cryptocurrency account-management prototype with:
- Supabase email/password authentication (after configuration)
- Deposit submission for USDT on TRC20 and Bitcoin
- User-managed withdrawal destination wallets
- Withdrawal requests with pending status
- Statement table and CSV export
- Supabase PostgreSQL schema with row-level security (RLS)
- Ledger table designed for verified, auditable postings

## Run locally
Open `index.html` in a browser for the front-end demo. In demo mode, data is held in browser memory and is lost on refresh. This mode does not transmit money or persist user data.

## Connect Supabase
1. Create a Supabase project.
2. In the SQL Editor, run `supabase_schema.sql`.
3. In Authentication > Providers, enable Email. Configure email confirmation and strong password policy.
4. In Project Settings > API, copy the Project URL and anon/public key.
5. Replace `YOUR_SUPABASE_PROJECT_URL` and `YOUR_SUPABASE_ANON_KEY` in `app.js`.
6. Host the files over HTTPS. Never put the service_role key in frontend code.

## Important prototype limitation
The browser client in this starter demonstrates signup/login and deposit, wallet and withdrawal request submissions. To make persistent records appear in every dashboard, add authenticated data-fetching queries and a trusted backend for review/ledger operations before production. The demo currently renders its in-memory records. Do not treat a transaction hash submitted by a user as proof of payment.

## Before any live-money launch
This is not a live exchange, broker, custodian or investment product. No live chain verification, custody, automated payouts, admin console, investment strategy or earnings engine is included. Do not advertise fixed or guaranteed returns or credit projected earnings as actual profits. Obtain jurisdiction-specific legal advice and required licences/approvals; implement KYC/AML and sanctions controls as applicable; use a secure custody/provider arrangement; independently verify deposits on-chain with confirmation thresholds; implement server-side withdrawal approvals, address allowlisting, limits, MFA, monitoring, immutable audit logs, incident response, backups and security testing. Use a qualified security review before handling customer funds.

## Deposit addresses supplied for prototype display
- USDT / TRC20: `TAruQxW9vVHfq3LNs93B7YpB5TUiX162yw`
- BTC / Bitcoin: `bc1q3f99ceqhp5ykxmjz5xc08mye6fh3yk0c44228wyzcut0s80ad0vs7g0qt4`

Verify ownership and network compatibility of these addresses independently before displaying them publicly. The application does not verify address ownership.
