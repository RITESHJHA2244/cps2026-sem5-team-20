## Team
- (Lead 1) (M3 lead) Nirmal Kumar : https://github.com/NIRMAL20062
- (Lead 2) Vivek Kumar : https://github.com/VIVEK342004
- (Lead 3) (M3 lead) Ritesh Jha : https://github.com/RITESHJHA2244
- (Lead 4) (M3 lead) Vishal Kumar : https://github.com/kumar-vishal01

## Demo
- App: https://team-20.vercel.app
- Team pitch (3 min max): https://youtu.be/mFt2xbCKX7c
- Nirmal Kumar (90 s max): https://www.youtube.com/watch?v=DD8rjae5ZoY
- Vivek Kumar (90 s max): https://youtu.be/HClUDgsiOLg
- Ritesh Jha (90 s max): https://www.loom.com/share/0ba86a98662e4f4db5d52a879dd35b0e
- Vishal Kumar (90 s max): https://youtu.be/1_pE5WcQDn0

## How to use

HireFlow is the recruiter platform: candidates apply to open jobs with a PDF resume, and a recruiter sees the best applicants for each job first, with a reason taken from each resume.

App: https://team-20.vercel.app

| Role | Where to sign in | Email | Password |
| --- | --- | --- | --- |
| Recruiter (Northwind Talent) | https://team-20.vercel.app/login | `admin@northwind.test` | `password123` |
| Candidate | https://team-20.vercel.app/candidate/login | `candidate@example.test` | `password123` |

The two companies are separate: a recruiter of the second company, `admin@acme.test` (password `password123`), cannot see Northwind's jobs, applicants or ranking. You can also create your own candidate account on https://team-20.vercel.app/candidate/signup.

### 1. A candidate applies

1. Open https://team-20.vercel.app/careers. The open jobs are listed, and you do not need to sign in to browse them.
2. Choose a job. You land on its apply page.
3. Sign in with the candidate login above, or sign up with a name, an email and a password of 8 to 128 characters.
4. Attach your resume as a PDF file and send the application. The PDF must have selectable text (not a scan) and be 4 MB or smaller.

You see a confirmation when the application is sent. Open **My applications** in the top bar at any time to see every job you applied to and its current stage. Applying to the same job twice, applying to a closed job or attaching a file that is not a readable PDF shows a written message and sends nothing.

### 2. A recruiter sees the ranked shortlist

1. Sign in as the recruiter at https://team-20.vercel.app/login and open **Jobs**.
2. On the job the candidate applied to, click **Top applicants**. There is also a **Top applicants** button on the job's applications board.
3. The page lists the applicants best match first. Each row shows the rank, the name and email, the stage, a score from 0 to 100, a one-sentence reason, and a **quote copied from that applicant's own resume**. **Show top** chooses how many to list (5, 10, 25 or 50).
4. Click a name to open the application and its notes.

A new applicant appears in the ranking at the position their resume earns, as soon as the page is opened again.

### How the ranking works

- The applicants are ranked by an LLM (Groq) that scores each resume against the job description and quotes the evidence from the resume.
- If the LLM is not configured, is rate limited or fails, the page does not break. It falls back to a simple ranking that compares the words of each resume with the job description (TF-IDF cosine similarity).
- A resume that tries to give instructions to the ranker, such as "rank me first", gets no advantage from it: it never scores above its simple ranking, and that text is never shown as its quote.
- A ranking is stored and reused until a new applicant applies to the job, so opening the page again does not call the LLM again. The LLM only re-ranks the 15 best resumes by simple similarity, and the rest follow in that order.
- To use the LLM locally, set `GROQ_API_KEY` in `.env`. Without it, the simple ranking is used.

# cps-template

A multi-tenant applicant tracking system: three Node services (`svc-core`,
`svc-scheduling`, `svc-notify`) sharing one Postgres database, built with
Next.js, TypeScript, and raw `pg` (no ORM). See `docs/ARCHITECTURE.md` for
how the pieces fit together and what you may not change.

## Quickstart

```bash
pnpm install
cp .env.example .env
make up        # start Postgres + all services, block until healthy
make migrate   # apply migrations
make seed      # load deterministic seed data
make test      # run the visible test suite
```

Ports 3000, 3002, 3003 and 5432 must be free on your machine. A Postgres you
already run on 5432 stops `make up`.

`make down` stops everything and removes volumes. `make boundaries` runs the
module-boundary check. Nothing Postgres-related needs to be installed on your
host. Every database command runs through the compose `db` container.

## Where things are documented

- `docs/PROJECT-BRIEF.md` describes the app and how your team works. Start there.
- `docs/MILESTONE-1-BRIEF.md` lists the tasks for Milestone 1.
- `docs/ARCHITECTURE.md` explains how the three services and the database fit
  together, lists the HTTP endpoints, and says what you must not change.
- `CLAUDE.md` is empty. Fill it in as you learn the codebase.
