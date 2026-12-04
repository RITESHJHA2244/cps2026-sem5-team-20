# Project brief

You will work on one system for the whole semester. This page describes the system and how a team works on it. Each milestone brief then lists that milestone's tasks. Everything here applies to every milestone.

## What you are building

A hiring app used by several companies at once. Each company has its own recruiters, interviewers and admins, and sees only its own data.

- A company posts jobs. A job is open or closed and has a headcount.
- Candidates apply to jobs. An application moves through stages: applied, screening, interview, offer, then hired or rejected.
- Interviews are booked into time slots. Recruiters keep notes on applications.
- The app sends notifications, such as an interview confirmation.

Three services run together. Core is the main API, scheduling owns interview slots and bookings, and notify sends notifications. They share one Postgres database. `README.md` has the quickstart, and `docs/ARCHITECTURE.md` explains how the pieces fit and lists the few things you may not change. Everything else is yours to change.

Over the semester you will run the system on your own machine, deploy it, restructure it, and add LLM ranking of applicants to it. Each milestone covers one stage of that work.

## How your team works

### The leader

Each member has a lead number: Lead 1 to Lead 3, or Lead 1 to Lead 4 in a team of four. Lead 1 is the member who led Milestone 1. The team chooses Lead 2 onward in Milestone 2, Task 0.

Each lead runs the tasks listed against their number in the tables below. The lead for a task approves and merges its pull requests. When that lead opened the pull request, a teammate approves it and the lead merges it. Everyone opens pull requests and reviews their teammates' pull requests.

Teams of 3:

| Lead | Leads | Tasks |
| --- | --- | --- |
| Lead 1 | Milestone 1 (done), then Milestone 3 Tasks 4 and 5 | 5 |
| Lead 2 | Milestone 2 Tasks 1 to 7, then frontend Tasks 1 and 2 | 9 |
| Lead 3 | Frontend Tasks 3 and 4, then Milestone 3 Tasks 1 to 3 | 5 |

Teams of 4:

| Lead | Leads | Tasks |
| --- | --- | --- |
| Lead 1 | Milestone 1 (done), then Milestone 3 Task 5 | 4 |
| Lead 2 | Milestone 2 Tasks 1 to 5, then frontend Tasks 1 and 2 | 7 |
| Lead 3 | Milestone 2 Tasks 6 and 7, frontend Tasks 3 and 4, then Milestone 3 Task 1 | 5 |
| Lead 4 | Milestone 3 Tasks 2 to 4 | 3 |

### Splitting the work

1. Turn each task into a GitHub issue. A task is one item from a milestone brief, or a smaller piece you split off it.
2. Assign each issue to one teammate. Split a large task into several issues so that everyone on the team has one.
3. Make one branch and one pull request per issue. Write "Closes #12" in the pull request description, with your own issue number, so the issue closes when the pull request merges.
4. Teammates review the pull request. The task's lead approves and merges it once CI is green.

### Working rules the grader reads

The grader reads your GitHub history. History cannot be repaired afterwards, so follow these from your first commit.

- Every change reaches `main` through a pull request. Nobody pushes straight to `main`, and nobody force-pushes.
- The email on every commit is linked to a GitHub account, so each commit shows a real profile.
- No secret appears in any commit. Every value you commit is safe for local development.
- CI is green on `main`.
- Every student has at least one pull request merged and gives at least one review on a teammate's pull request. If one teammate has not, the team loses those points together.

A force-push has always cost marks. Reporting it yourself lowers the cost. If you force-push, email the instructor within 24 hours with the repo, the branch, the pull request link, and the commit ids before and after the push. A teammate who sees a force-push should report it too. This is what a force-push usually costs, as a share of the milestone mark:

| If you force-push and | Each teammate loses | You lose |
| --- | --- | --- |
| you report it within 24 hours | nothing | 5% |
| you report it after 24 hours | 2.5% | 9.8% |
| a teammate reports it and you don't | 5% | 15% |
| nobody reports it | 7.5% | 20% |

A team carries one team penalty, however many of its members force-pushed. The instructor decides each case.

### Your own mark

In each milestone, everyone in a team starts from the same team mark. Your own mark is that team mark multiplied by a number from the table below. The number depends on how many of these four rules you meet during the milestone:

1. At least one of your pull requests is merged, and it changes code, not only docs or `.md` files.
2. You give at least two reviews, on pull requests from at least two different teammates.
3. Every pull request you open gets at least one review from a teammate. Every review you give that has text is 15 words or longer.
4. You have at least one commit on `main`, and every commit you made there is linked to your GitHub account.

| Rules you meet | Your mark is the team mark times |
| --- | --- |
| 4 | 1.00 |
| 3 | 0.95 |
| 2 | 0.90 |
| 1 | 0.75 |
| 0 | 0.50 |

This table applies from Milestone 3. In Milestones 1 and 2, meeting 3 rules gave 1.00.

How the grader reads the rules:

- Only pull requests merged during the milestone count, and only reviews on those pull requests.
- An approval you give before CI is green on the commit you approved is not a review you gave. It still counts as the review your teammate's pull request needs.
- You meet rule 3 only if you have at least one merged pull request or one review with text. A bare approval on its own is not enough.
- Rule 4 counts a commit inside a merged pull request, matched to your GitHub account. Pressing the merge button does not make a commit yours.

### AI assistants

You may use AI assistants for all of it. Start by having your assistant read the repo, then fill in the empty headings in `CLAUDE.md` with what it needs to know. If your tool reads `AGENTS.md` instead, put the content in `AGENTS.md` and make `CLAUDE.md` the single line `@AGENTS.md`. You answer for what you merge, and the task's lead reads a pull request before approving it.

## How to submit a fix

Each reported problem gets its own pull request, built in this order.

1. Make a branch and open a draft pull request for it. CI runs only on branches with an open pull request.
2. Write a test that reproduces the problem. Commit it, push, and let CI finish. CI must fail on that commit because of that test, not because of a lint error or a broken build.
3. Commit the fix on top of it, push, and let CI finish again. The same test must pass.
4. Mark the pull request ready for review and fill in every section of the PR form: the report label from the milestone brief (for example `M1-R1`), what changed for a user, the file and line of the cause, the failing commit, the passing commit, and the name of the test.
5. The task's lead merges it with a merge commit. Squash and rebase merges are switched off.

The grader checks each field against GitHub, including that the file you name is one your pull request changes. Each mistake in the form costs marks. A pull request that does not name its report, or whose evidence does not hold, does not count as a fix for that report. Leave the history as merged. The grader reads the two commits you named, and a rewrite hides them.
