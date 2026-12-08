# UZYBANK API

Express 5 + MongoDB backend prototype. Copy `.env.example` to `.env`, set a MongoDB URI and a random `JWT_SECRET` of at least 32 characters, then run `npm run dev` (or `npm start`). The API defaults to port 5000; `GET /api/health` checks status.

Protected routes need `Authorization: Bearer <token>` from `POST /api/auth/register` or `/api/auth/login`. Registration and login accept JSON or Postman's `x-www-form-urlencoded` body format.

## Admin role and loan review

Public registration always creates a regular `user`. Create the first admin locally with `npm run create-admin`; it connects to the configured MongoDB and prompts for a name and email. If that email already belongs to a user, the command promotes that account. Otherwise it prompts for an admin password without echoing it (minimum 12 characters). It refuses to bootstrap a second admin; signed-in admins can promote or demote accounts through the role endpoint.

Admin-only routes use the same bearer token as other protected routes:

- `GET /api/admin/users` lists users and account balances.
- `PATCH /api/admin/users/:id/role` with `{ "role": "admin" }` or `{ "role": "user" }` changes a user's role. The last admin cannot demote themself or be removed.
- `GET /api/admin/loans` lists loan requests. Add `?status=pending_review` to filter.
- `PATCH /api/admin/loans/:id/review` with `{ "decision": "approved" }` or `{ "decision": "declined" }` reviews a pending loan. Approval credits the applicant's prototype account and writes a `loan_disbursement` ledger entry in one MongoDB transaction. This is simulated and does not represent real lending.

Routes: `GET /api/me`, `GET /api/transactions`; `POST /api/deposit` and `/api/withdraw` with `{ "amount": "1250.00" }`; `POST /api/transfers` with accountNumber, amount, optional bankName and note; `POST /api/transfers/:reference/cancel` cancels a pending simulated external transfer and returns the reserved funds; `GET /api/billers`; `POST /api/bills/pay` with category (`airtime`, `electricity`, `betting`), provider, customerReference, amount; `GET /api/rates`, `GET /api/savings`; `POST/GET /api/fixed-deposits`, `POST /api/fixed-deposits/:id/claim`; `POST/GET /api/loans`.

Amounts are stored in minor units. Account to account transfers and balance/ledger updates use MongoDB transactions, so MongoDB transaction support is required (Atlas supports it; local MongoDB must run as a replica set). Sample rates: savings 5%, fixed deposit 10%, simple interest. Fixed deposits can be claimed at maturity. Loan applications remain pending review.

This is a local simulation: no real deposits, withdrawals, inter-bank provider, airtime/utilities/betting provider, credit bureau, identity checks, or loan disbursement are connected. External bank transfers are recorded as pending and do not reach another bank. Do not use for real customer funds.
