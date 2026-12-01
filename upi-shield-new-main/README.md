# UPI Shield 3

UPI Shield is a consent-based educational risk-advisory prototype. The React app uses **Supabase Auth and Postgres with RLS** for accounts and application data. Flask is retained only as a local Random Forest inference/report service; SQLite is no longer the active UI datastore.

## Windows 10 setup

Requirements: Node.js 20.19+ or 22.12+. For Windows Command Prompt, run `run-windows.bat` from the project folder; it installs frontend packages if needed, starts the app, and opens the browser. The Supabase project is already connected and the application tables/policies have been configured. In Supabase Auth URL Configuration, make sure the local preview origin and `/auth/callback` are allowed for email confirmation.

Phone SMS OTP is not used for sign-up or sign-in. Account creation still requires the Supabase email confirmation code.

In a VS Code PowerShell terminal:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
py -m pip install -r requirements.txt
```

Place the provided synthetic CSV at `backend\data\upi_shield_synthetic_training_data.csv`. **The file was not present in this project checkout.** It must contain the `is_fraud` label and all required model fields in `backend\ml\train_model.py`. No records or model metrics are fabricated.

Train the model once to generate the persisted model and local model/preprocessing reports:

```powershell
py backend\ml\train_model.py
```

Start the local inference service in one terminal:

```powershell
py backend\app.py
```

Start the React/Vite app as usual in a second terminal. The frontend signs in through Supabase and stores profile, assessment, consent, and audit records in Supabase; the local Flask service supplies only model probability and local reports. Keep Flask running for risk assessments. Account creation checks username availability through the `register` Supabase Edge Function, then creates the account with Supabase email/password authentication and email confirmation. Sign-in requires only email and password; phone SMS OTP is not used. Apply `supabase/migrations/20261112165000_unique_profiles_username.sql` to the connected database to enforce case-insensitive username uniqueness. Resolve any existing usernames that differ only by letter case before applying it. To grant an administrator role, update that user's `profiles.role` to `admin` through a trusted project-admin workflow—public sign-up cannot grant administrator privileges.

Run backend tests:

```powershell
py -m pytest backend\tests -q
```

## Data and privacy

Supabase Row Level Security restricts profiles, assessments, consent requests, and audit rows. A receiver's selected transaction summary is shared only after an explicit acceptance; withdrawal clears the shared snapshot. Receiver verification is optional at assessment time: users can uncheck the request, and the risk score is still calculated and saved from the submitted transaction features. A decline, unavailable receiver, or absent response does not alter that score. During assessment, enter the receiver's UPI Shield username to look it up; if omitted, the app uses the UPI ID prefix before `@`. A missing username match adds 10 risk points (capped at 100). This check does not verify bank-side ownership. Receiver handles resolve through an authenticated database function without public profile listing. Never enter UPI PINs, payment OTPs, bank passwords, or payment credentials. The project does not connect to or execute UPI payments. Risk bands are prototype thresholds, not bank-approved rules. Synthetic metrics do not represent real-world UPI performance.

Most SQL setup changed the connected Supabase database directly; the username uniqueness migration is now included in the repository. The signup rate limiter uses a private RLS-enabled table, and the Edge Function relies on Supabase-managed `SUPABASE_SERVICE_ROLE_KEY` server-side only. Existing records in an earlier local SQLite database are not automatically imported. See `backend/README.md` for the original Python model and test details.

The React app passes workspace TypeScript checks and a production Vite build. Python tests and model training were not run here because the CSV and Python runtime are unavailable in this workspace.
