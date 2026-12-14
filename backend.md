# NichePeek backend: database design

Supabase Postgres. Every change is a migration in `supabase/migrations`. Row-level security (RLS) is on for every table.

The finished report is stored as one JSON document in `reports.result`, in exactly the shape of `reportSchema` in `lib/schemas/report.ts`. The 13 form answers are stored in `reports.intake`, in the shape of `intakeFormSchema` / `Intake` in `lib/schemas/intake.ts`.

## Tables

### profiles
One row per user. Created automatically by a trigger when a user signs up.

| Column | Type | Rules |
| --- | --- | --- |
| id | uuid | Primary key, references `auth.users(id)` on delete cascade |
| email | text | Copied from `auth.users.email` at signup |
| full_name | text | Nullable. From the sign-in provider's metadata if available |
| credits | integer | Not null, default 1, check `credits >= 0` |
| plan | text | Not null, default `'free'`, check in (`'free'`, `'paid'`) |
| created_at | timestamptz | Not null, default `now()` |
| updated_at | timestamptz | Not null, default `now()`, updated by trigger |

### reports
One row per report.

| Column | Type | Rules |
| --- | --- | --- |
| id | uuid | Primary key, default `gen_random_uuid()` |
| user_id | uuid | Not null, references `profiles(id)` on delete cascade |
| status | text | Not null, default `'queued'`, check in (`'queued'`, `'running'`, `'done'`, `'failed'`) |
| business_name | text | Not null. Copy of `intake.name`, for listing reports quickly |
| intake | jsonb | Not null. The 13 answers |
| result | jsonb | Nullable. The finished report; set when status is `'done'` |
| error | text | Nullable. A plain-language error when status is `'failed'` |
| share_token | text | Nullable, unique. Set when the user creates a share link |
| credit_refunded | boolean | Not null, default false. Prevents refunding twice |
| created_at | timestamptz | Not null, default `now()` |
| started_at | timestamptz | Nullable |
| finished_at | timestamptz | Nullable |

Indexes: `(user_id, created_at desc)`, unique on `share_token`.

### report_events
One progress line while a report runs.

| Column | Type | Rules |
| --- | --- | --- |
| id | bigint | Primary key, generated always as identity |
| report_id | uuid | Not null, references `reports(id)` on delete cascade |
| stage | text | Not null. One of the values in `ANALYZE_STAGES` (`lib/schemas/report.ts`) |
| message | text | Not null |
| created_at | timestamptz | Not null, default `now()` |

Index: `(report_id, id)`.

### usage
One counted action, for cost tracking and daily limits.

| Column | Type | Rules |
| --- | --- | --- |
| id | bigint | Primary key, generated always as identity |
| user_id | uuid | Nullable (signed-out quick checks), references `profiles(id)` on delete set null |
| report_id | uuid | Nullable, references `reports(id)` on delete set null |
| kind | text | Not null, check in (`'report'`, `'search'`, `'page_fetch'`, `'ai_call'`) |
| provider | text | Nullable, e.g. `'serper'`, `'tavily'`, `'gemini'`, `'anthropic'` |
| amount | integer | Not null, default 1 |
| cost_estimate_inr | numeric(10,4) | Nullable |
| created_at | timestamptz | Not null, default `now()` |

Index: `(user_id, created_at desc)`.

### payments
One Razorpay payment.

| Column | Type | Rules |
| --- | --- | --- |
| id | uuid | Primary key, default `gen_random_uuid()` |
| user_id | uuid | Not null, references `profiles(id)` on delete cascade |
| razorpay_order_id | text | Not null, unique |
| razorpay_payment_id | text | Nullable, unique (prevents double credit) |
| amount_inr | integer | Not null. In paise, as Razorpay sends it |
| credits_added | integer | Not null, check `credits_added > 0` |
| status | text | Not null, default `'created'`, check in (`'created'`, `'paid'`, `'failed'`, `'refunded'`) |
| created_at | timestamptz | Not null, default `now()` |
| paid_at | timestamptz | Nullable |

### search_cache
One saved search result, reused for 30 days.

| Column | Type | Rules |
| --- | --- | --- |
| query_hash | text | Primary key. sha256 of `provider + country + lowercased trimmed query` |
| provider | text | Not null |
| query | text | Not null |
| country | text | Nullable |
| results | jsonb | Not null |
| created_at | timestamptz | Not null, default `now()` |

### page_cache
One saved competitor page, reused for 30 days.

| Column | Type | Rules |
| --- | --- | --- |
| url | text | Primary key |
| title | text | Not null |
| text | text | Not null |
| content_hash | text | Not null |
| pricing_url | text | Nullable |
| features_url | text | Nullable |
| fetched_at | timestamptz | Not null, default `now()` |

## Row-level security

| Table | Signed-in user can | Nobody in the browser can |
| --- | --- | --- |
| profiles | select and update their own row, but only `full_name` | change `credits` or `plan`, insert, delete |
| reports | select their own rows | insert, update `status`, `result`, `error`, `credit_refunded`; read others' reports |
| report_events | select events of their own reports | insert, update, delete |
| usage | select their own rows | insert, update, delete |
| payments | select their own rows | insert, update, delete |
| search_cache | nothing | anything (server only) |
| page_cache | nothing | anything (server only) |

Reports are created only by server code using the service-role key, after `use_credit()` succeeds. The analyze API route creates a `running` row before analysis, saves a completed result, or marks a failed report and calls `refund_credit()`. Report listings and details use the signed-in user's session so RLS restricts reads to that user. The import route writes existing browser reports as `done` without using credits.

Shared reports: a server route reads a report by `share_token` with the service-role key and returns only `result`. There is no public RLS policy for this.

## Database functions

- `handle_new_user()`: trigger on `auth.users` insert. Creates the `profiles` row with 1 credit.
- `use_credit(p_user_id uuid) returns boolean`: in one transaction, subtracts 1 credit if `credits > 0` and returns true; otherwise returns false. Security definer, callable only by the service role.
- `refund_credit(p_report_id uuid)`: adds 1 credit back to the report's owner if the report failed and `credit_refunded` is false, then sets `credit_refunded = true`. Security definer, service role only.
- `set_updated_at()`: trigger that keeps `profiles.updated_at` current.

## Retention

A daily job deletes `search_cache` and `page_cache` rows older than 30 days.
