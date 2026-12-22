-- High School LMS, first schema.
-- Every school-owned table has tenant_id and a row-level security policy (end of file).
-- The app connects as a role that does not own the tables, so it cannot skip those policies.

create table tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null,
  timezone text not null default 'Asia/Kolkata',
  -- Lumi limits and chat retention live here so the school can change them without a code change.
  settings jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table classes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  grade int not null check (grade in (9, 10)),
  section text not null,
  unique (tenant_id, grade, section)
);

create table users (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  login_id text not null,
  email text,
  name text not null,
  role text not null check (role in ('student', 'teacher', 'admin')),
  class_id uuid references classes(id),
  roll_no text,
  avatar text not null default 'kavin',
  guardian text not null default '',
  phone text not null default '',
  password_hash text not null,
  must_change boolean not null default true,
  active boolean not null default true,
  -- Receives wellbeing concerns raised in Lumi. Other teachers never see them.
  wellbeing_lead boolean not null default false,
  created_at timestamptz not null default now(),
  check (role <> 'student' or class_id is not null)
);
create unique index users_login on users (tenant_id, lower(login_id));
create unique index users_email on users (tenant_id, lower(email)) where email is not null;
create index users_class on users (class_id);

-- Looked up before the school is known, by the hash of a 256-bit random token.
create table sessions (
  token_hash text primary key,
  tenant_id uuid not null references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_user on sessions (user_id);

create table password_resets (
  token_hash text primary key,
  tenant_id uuid not null references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz
);

create table rate_limits (
  key text primary key,
  hits int not null,
  resets_at timestamptz not null
);

create table audit_log (
  id bigint generated always as identity primary key,
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid,
  action text not null,
  target text not null default '',
  detail jsonb not null default '{}',
  at timestamptz not null default now()
);
create index audit_at on audit_log (tenant_id, at desc);

create table subjects (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  grade int not null check (grade in (9, 10)),
  code text not null,
  name text not null,
  short text not null,
  note text,
  position int not null,
  unique (tenant_id, grade, code)
);
create table chapters (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  subject_id uuid not null references subjects(id),
  n int not null,
  title text not null,
  unique (subject_id, n)
);
-- What each teacher may see and change.
create table teaching (
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  teacher_id uuid not null references users(id) on delete cascade,
  class_id uuid not null references classes(id),
  subject_id uuid not null references subjects(id),
  primary key (teacher_id, class_id, subject_id)
);

create table files (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  owner_id uuid not null references users(id),
  purpose text not null check (purpose in ('submission', 'resource')),
  name text not null,
  mime text not null,
  size bigint not null,
  sha256 text not null,
  scan text not null check (scan in ('clean', 'not_scanned')),
  created_at timestamptz not null default now()
);

-- A lesson, video or PDF. Students see only approved ones.
create table resources (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  chapter_id uuid not null references chapters(id),
  kind text not null check (kind in ('lesson', 'video', 'pdf')),
  title text not null,
  content jsonb not null default '{}',
  file_id uuid references files(id),
  -- Lesson pages, PDF pages, or video seconds.
  units int not null check (units > 0),
  status text not null default 'draft' check (status in ('draft', 'review', 'approved', 'withdrawn')),
  position int not null default 100,
  created_by uuid references users(id),
  reviewed_by uuid references users(id),
  created_at timestamptz not null default now()
);
create index resources_chapter on resources (chapter_id, status);

-- Searchable text of approved resources. This is all Lumi is allowed to answer from.
create table chunks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  resource_id uuid not null references resources(id) on delete cascade,
  label text not null,
  body text not null,
  tsv tsvector generated always as (to_tsvector('english', body)) stored
);
create index chunks_tsv on chunks using gin (tsv);
create index chunks_resource on chunks (resource_id);

create table resource_progress (
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  resource_id uuid not null references resources(id) on delete cascade,
  -- Merged [from, to] ranges of pages or seconds actually seen.
  seen jsonb not null default '[]',
  position numeric not null default 0,
  pct int not null default 0 check (pct between 0 and 100),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);
create table chapter_visits (
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  chapter_id uuid not null references chapters(id),
  path text not null,
  at timestamptz not null default now(),
  primary key (user_id, chapter_id)
);
create table chapter_completions (
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  chapter_id uuid not null references chapters(id),
  at timestamptz not null default now(),
  primary key (user_id, chapter_id)
);
create table points (
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  key text not null,
  points int not null,
  at timestamptz not null default now(),
  primary key (user_id, key)
);
create table activity (
  id bigint generated always as identity primary key,
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  kind text not null,
  title text not null,
  place text not null default '',
  result text not null default '',
  -- One line per item per day: repeat work updates the same line.
  key text not null,
  day date not null,
  at timestamptz not null default now(),
  unique (user_id, key, day)
);
create table bookmarks (
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  resource_id uuid not null references resources(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (user_id, resource_id)
);
create table notes (
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  chapter_id uuid not null references chapters(id),
  body text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, chapter_id)
);

create table questions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  chapter_id uuid not null references chapters(id),
  type text not null check (type in ('single', 'multi', 'truefalse', 'number', 'written')),
  category text not null default 'Concept',
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  marks int not null default 1 check (marks between 1 and 50),
  -- {text, options[], answer, tolerance, why, guide}. `answer` and `guide` never leave the server for students.
  body jsonb not null,
  use_in text not null default 'both' check (use_in in ('practice', 'exam', 'both')),
  -- Part of the chapter's own practice step, which counts towards finishing the chapter.
  core_position int,
  status text not null default 'draft' check (status in ('draft', 'review', 'approved', 'withdrawn')),
  review_note text,
  version int not null default 1,
  created_by uuid references users(id),
  reviewed_by uuid references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index questions_chapter on questions (chapter_id, status);

create table practice_solved (
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  question_id uuid not null references questions(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (user_id, question_id)
);
create table practice_sets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  chapter_id uuid references chapters(id),
  subject_id uuid not null references subjects(id),
  question_ids uuid[] not null,
  answers jsonb not null default '{}',
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create table exams (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  kind text not null check (kind in ('chapter_test', 'exam')),
  title text not null,
  subject_id uuid not null references subjects(id),
  chapter_id uuid references chapters(id),
  instructions text not null default '',
  opens_at timestamptz,
  closes_at timestamptz,
  minutes int not null check (minutes between 1 and 300),
  -- 0 means any number.
  attempts_allowed int not null default 1,
  pass_mark int not null default 80 check (pass_mark between 0 and 100),
  shuffle boolean not null default false,
  release text not null default 'auto' check (release in ('auto', 'manual')),
  released_at timestamptz,
  certificate boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published', 'withdrawn')),
  created_by uuid references users(id),
  created_at timestamptz not null default now(),
  check (closes_at is null or opens_at is null or closes_at > opens_at),
  check (kind <> 'chapter_test' or chapter_id is not null)
);
create unique index one_test_per_chapter on exams (chapter_id) where kind = 'chapter_test' and status = 'published';
create table exam_classes (
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  exam_id uuid not null references exams(id) on delete cascade,
  class_id uuid not null references classes(id),
  primary key (exam_id, class_id)
);
create table exam_questions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  exam_id uuid not null references exams(id) on delete cascade,
  question_id uuid not null references questions(id),
  position int not null,
  marks int not null,
  -- Copy taken when the exam is published, so later edits to the bank never change a live exam.
  type text,
  body jsonb,
  unique (exam_id, question_id)
);

create table attempts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  exam_id uuid not null references exams(id),
  user_id uuid not null references users(id) on delete cascade,
  n int not null,
  question_order jsonb not null,
  started_at timestamptz not null default now(),
  deadline timestamptz not null,
  status text not null default 'in_progress' check (status in ('in_progress', 'marking', 'marked')),
  submitted_at timestamptz,
  submitted_by text check (submitted_by in ('student', 'timer')),
  score numeric,
  max_score numeric not null,
  recheck_note text,
  unique (exam_id, user_id, n)
);
create unique index one_open_attempt on attempts (exam_id, user_id) where status = 'in_progress';
create index attempts_due on attempts (deadline) where status = 'in_progress';
create index attempts_user on attempts (user_id);
create table answers (
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  attempt_id uuid not null references attempts(id) on delete cascade,
  exam_question_id uuid not null references exam_questions(id),
  value jsonb,
  flagged boolean not null default false,
  -- Client counter. An older save that arrives late never replaces a newer one.
  seq bigint not null default 0,
  saved_at timestamptz not null default now(),
  marks numeric,
  feedback text,
  marked_by uuid references users(id),
  primary key (attempt_id, exam_question_id)
);

create table assignments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  class_id uuid not null references classes(id),
  subject_id uuid not null references subjects(id),
  title text not null,
  icon text not null default 'clipboard' check (icon in ('sheet', 'clipboard', 'essay', 'map')),
  brief jsonb not null,
  marks int not null check (marks between 1 and 500),
  due_at timestamptz not null,
  created_by uuid references users(id),
  created_at timestamptz not null default now()
);
create index assignments_class on assignments (class_id, due_at);
create table submissions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  assignment_id uuid not null references assignments(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  body text not null default '',
  status text not null default 'draft' check (status in ('draft', 'submitted', 'returned', 'graded')),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  late boolean not null default false,
  marks numeric,
  feedback text,
  marked_by uuid references users(id),
  marked_at timestamptz,
  unique (assignment_id, user_id)
);
create table submission_files (
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  submission_id uuid not null references submissions(id) on delete cascade,
  file_id uuid not null references files(id) on delete cascade,
  primary key (submission_id, file_id)
);

create table live_sessions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  class_id uuid not null references classes(id),
  subject_id uuid not null references subjects(id),
  teacher_id uuid not null references users(id),
  title text not null,
  topic text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  -- Given to a student only when they join a class that is live.
  join_url text not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'ended', 'cancelled')),
  started_at timestamptz,
  ended_at timestamptz,
  recording_url text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index live_class on live_sessions (class_id, starts_at);
create table live_reminders (
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  session_id uuid not null references live_sessions(id) on delete cascade,
  primary key (user_id, session_id)
);
create table attendance (
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  session_id uuid not null references live_sessions(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  first_joined timestamptz,
  last_joined timestamptz,
  joins int not null default 0,
  -- The teacher can correct what the join record shows.
  teacher_mark text check (teacher_mark in ('present', 'late', 'absent')),
  marked_by uuid references users(id),
  primary key (session_id, user_id)
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  type text not null check (type in ('live', 'assignment', 'exam', 'result', 'reply', 'weekly')),
  title text not null,
  body text not null default '',
  link text not null default '/',
  -- The same event is never announced twice.
  key text not null,
  in_app boolean not null default true,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (user_id, key)
);
create index notifications_user on notifications (user_id, created_at desc);
create table deliveries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  notification_id uuid not null references notifications(id) on delete cascade,
  channel text not null check (channel in ('email')),
  status text not null default 'waiting' check (status in ('waiting', 'sent', 'failed')),
  tries int not null default 0,
  next_try timestamptz not null default now(),
  error text
);
create index deliveries_waiting on deliveries (next_try) where status = 'waiting';
create table notification_prefs (
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  type text not null,
  in_app boolean not null,
  email boolean not null,
  primary key (user_id, type)
);

create table lumi_messages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('me', 'buddy')),
  body text not null,
  input text not null default 'text' check (input in ('text', 'voice', 'picture')),
  outcome text check (outcome in ('answered', 'lessons', 'no_source', 'off_topic', 'unsafe', 'wellbeing')),
  sources jsonb not null default '[]',
  feedback text check (feedback in ('helpful', 'wrong')),
  cleared boolean not null default false,
  created_at timestamptz not null default now()
);
create index lumi_user on lumi_messages (user_id, created_at);
create table lumi_questions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  user_id uuid not null references users(id) on delete cascade,
  subject_id uuid references subjects(id),
  kind text not null check (kind in ('help', 'report', 'wellbeing')),
  question text not null,
  lumi_answer text not null default '',
  reply text,
  replied_by uuid references users(id),
  created_at timestamptz not null default now(),
  replied_at timestamptz
);

create table certificates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_setting('app.tenant')::uuid references tenants(id),
  public_id text not null unique,
  user_id uuid not null references users(id) on delete cascade,
  key text not null,
  holder text not null,
  title text not null,
  issued_on date not null,
  signature text not null,
  issued_by uuid references users(id),
  revoked_at timestamptz,
  revoke_reason text,
  unique (user_id, key)
);

-- The public check page has no school in its session, so it goes through this one
-- function, which returns only what a certificate already shows.
create function check_certificate(code text)
returns table (public_id text, holder text, title text, issued_on date, signature text, revoked_at timestamptz, school text)
language sql stable security definer set search_path = public as $$
  select c.public_id, c.holder, c.title, c.issued_on, c.signature, c.revoked_at, t.name
  from certificates c join tenants t on t.id = c.tenant_id where c.public_id = code
$$;

do $$
declare t text;
begin
  for t in select c.table_name from information_schema.columns c
           where c.table_schema = 'public' and c.column_name = 'tenant_id' and c.table_name not in ('sessions', 'password_resets')
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy school on %I using (tenant_id = current_setting(''app.tenant'')::uuid) with check (tenant_id = current_setting(''app.tenant'')::uuid)', t);
  end loop;
end $$;

grant usage on schema public to lms_app;
grant select, insert, update, delete on all tables in schema public to lms_app;
grant usage on all sequences in schema public to lms_app;
revoke insert, update, delete on tenants from lms_app;
revoke update, delete on audit_log from lms_app;
revoke all on function check_certificate(text) from public;
grant execute on function check_certificate(text) to lms_app;
