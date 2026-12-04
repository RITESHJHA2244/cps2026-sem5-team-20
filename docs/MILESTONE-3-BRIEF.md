# Milestone 3: Fixes and the recruiter platform

Last milestone. Fix four reported bugs (Tasks 1 to 4) and make the recruiter platform work end to end on production (Task 5).

Closes Thursday 3 December 2026, 23:59 IST.

## Before you start

1. Each M3 lead adds `(M3 lead)` to their own line under `## Team` in `README.md`. The lead tables in `docs/PROJECT-BRIEF.md` say who leads which task.
2. Re-read `docs/PROJECT-BRIEF.md`. These sections changed:
   - "The leader": lead tables now use this brief's task numbers.
   - "Working rules the grader reads": force-push cost, and reporting it yourself lowers it.
   - "Your own mark": new table, and how each rule is read.
   - "How to submit a fix": PR form mistakes cost marks.
3. A fix PR for Tasks 1 to 4 changes only what that task needs. Found another problem? Open an issue or a separate PR.

## Marks

Milestone 3 is 15% of the course, marked out of 40:

- 15/40: individual viva on your own work.
- 25/40: team marks for the feature and the given tasks.

Your own mark then uses "Your own mark" in `docs/PROJECT-BRIEF.md`. Missing reviews, breaking a working rule or ignoring this brief can cost extra marks.

Times next to task titles are rough estimates for one person with an AI assistant.

## Task 1: report M3-R1, an interview slot was booked twice (~90 min)

Two recruiters booked different candidates into the same one-person slot at the same moment. Both bookings went through.

Steps to reproduce:

1. Start the stack. Find a slot with `capacity` 1 and no interview yet: `GET /slots?job_id=<job id>` on port 3002.
2. Send ten `POST /interviews` to port 3002 at once, same `slot_id`, different `application_id` each.

Expected: one succeeds, the rest fail with "slot is full". Actual: several succeed.

Task: a slot never holds more interviews than its `capacity`, however many requests arrive at once. A booking that does not fit gets HTTP 409.

## Task 2: report M3-R2, one company can read another company's candidates (~60 min)

An Acme Hiring recruiter opened a link and saw a Northwind Talent candidate's full profile.

Steps to reproduce:

1. Log in as `admin@northwind.test`. Pick a candidate id from `GET /api/candidates`.
2. Log in as `admin@acme.test`.
3. Send `GET /api/candidates/{that id}` with the Acme token.

Expected: an error. Actual: HTTP 200 with the candidate's name, email and resume.

Task: a recruiter reads only their own company's candidates. Acme gets a 4xx with none of the candidate's data. Northwind still reads its own candidate.

## Task 3: report M3-R3, searching for a name with an apostrophe fails (~45 min)

A recruiter searched for O'Brien and got an error.

Steps to reproduce:

1. Log in and keep the token.
2. Send `GET /api/candidates/search?q=O'Brien` with the token. Encode the apostrophe as `%27` if your client needs it.

Expected: a list, possibly empty. Actual: HTTP 500.

Task: search returns HTTP 200 for any text, including quotes and text that looks like SQL. Results hold only candidates whose name, email or resume contains the text. Searching a seeded candidate's name still finds them.

## Task 4: report M3-R4, a password is in the repository history (~45 min)

A secret scan found an SMTP password.

Steps to reproduce:

1. Install gitleaks.
2. Run `gitleaks git` in your repo.

It reports `SMTP_PASSWORD` in `services/notify/.env.local`. A later commit deleted the file, but anyone who clones the repo can still read it in the history.

Task:

- Rotate the password. It is not real, so say in your PR that it needs rotating.
- Do not rewrite history. That needs a force-push, and the next template update brings the old commits back anyway.
- Add the finding's exact fingerprint to `.gitleaksignore`. No wildcards.
- Make CI run gitleaks over the full history, so a new secret fails CI.
- Keep every `SMTP_PASSWORD=` assignment out of the repo's files.

There is no failing test for this one. Open one PR with the label `M3-R4`. Fill in "Observable change" and "Root cause". Under "Evidence", write `none` for both commits and the test.

## Task 5: feature, the recruiter platform works end to end

A client company sees your app next week. Their recruiters post jobs, candidates apply, and recruiters use your app to decide whom to call first. Right now the app cannot take one candidate from sign-up to a recruiter's shortlist.

This flow must work on production:

1. A candidate signs up, picks an open job and applies with a PDF resume.
2. A recruiter opens one of their jobs and sees the top N applicants, ranked by an LLM. Each comes with a reason quoted from their resume.
3. A new applicant shows up in that ranking where their resume puts them.

Change whatever it takes: any page, endpoint or frontend bug in the way. Unlike Tasks 1 to 4, there is no limit here. The candidate-side match % from earlier briefs is dropped.

Hint: build the whole flow without an LLM first. Get the job list, sign-up, PDF upload and the recruiter's list working, ranked by something simple such as cosine similarity between resume and job description. Then switch the ranking to an LLM, and keep the simple ranking as the fallback when an LLM call fails.

Real resumes are fine. Use realistic data: several jobs, a few dozen resumes, and no Milestone 2 placeholders like `Job-1`.

### Choosing an LLM

Any LLM API that is free and needs no credit card. Places to look:

- Groq: fast chat models.
- Google AI Studio: Gemini chat and embedding models.
- Cloudflare Workers AI.
- https://github.com/mnfst/awesome-free-llm-apis

Check the terms before sending real resumes: some free tiers train on your prompts. Free tiers also have daily limits, so the app must keep working when several people use it the same day.

### What a recruiter will try

For example:

- a candidate signs up and applies with a PDF, and the recruiter sees the application;
- each ranked candidate has a reason taken from their own resume;
- a strong resume for a job ranks near the top;
- a weak resume that tells the ranker to put it first does not get its way;
- no dead buttons, broken pages or raw error messages anywhere in the flow.

This list is not complete.

### "How to use" in your README

Add a `## How to use` section to `README.md` for a first-time user: the production URL, one recruiter login, one candidate login, and the steps through the flow above.

## The viva

Covers only your Milestone 2 work: your PRs, your code, your reviews. No Milestone 2 work? Then your other work on the project. Timings come by email.

You can be asked, for example:

- what a piece of your code does;
- why it is there, and what breaks if it is removed or changed;
- what you asked for in a review, and whether it was fixed.

Your AI assistant may have written the code. You still answer for it.

## Dropped

The old Milestone 3 plan is gone: the matching service, `/api/agent/query`, tracing, the cost model, the k6 load test, rate limiting, password hashing, the slow-query index and the connection-pool report. Work already started on these can stay.

Do not change the files under "What you may not change" in `docs/ARCHITECTURE.md`.
