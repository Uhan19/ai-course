# Review and handoff

The work is done and the checks pass.
One station is left: a person decides whether the change ships.

That person's attention is the scarcest thing in the factory, because agents can open more pull requests than people can read.
So this station has one goal: **spend people's attention only on decisions**, and give them what they need to decide quickly and well.

## What still belongs to people

OpenAI's guide for engineering teams splits review three ways ([OpenAI](https://learn.chatgpt.com/guides/build-ai-native-engineering-team)):

| | Who | What |
| --- | --- | --- |
| **Delegate** | Agents | The first review, possibly several rounds, before a teammate looks. |
| **Review** | People | Read the pull request, with more weight on architecture, conventions, and whether it does what was asked. |
| **Own** | People | The code that runs in production, and making sure it works. |


## The handoff report

A factory's pull request is not just a diff; it is a **report** to a busy person.
OpenAI's Performance Factory learned that the raw output of an investigation could be a wall of text, and engineers had to dig to work out what the agent was claiming and whether the data backed it.
Now each task has a summary of the problem, its impact, the root cause and the proposed fix, tuned to be easy to scan, with graphs and traces attached.
Engineers can edit the pull request or write their own fix, and their review comments wake an agent to address them ([OpenAI](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)).

A good handoff report answers five questions:

| Question | Example |
| --- | --- |
| What was asked? | A link back to the request (lesson 1). |
| What changed? | "Exports now stream rows in pages instead of loading all rows at once." |
| How do we know it works? | The new test, the command that ran it, and its output. |
| What is uncertain? | "Not tested with production-sized data." |
| What decision is needed? | "Approve and merge," or "Choose A or B." |

Claude Tag's bug-fixing example builds two of these into the request itself: "reproduce the bug in this thread, fix it, and open a draft PR. Done means CI is green and the PR links back here" ([Claude docs](https://claude.com/docs/claude-tag/users/use-cases/fix-bugs)).

## A first review by a machine

Before a person reads the change, a reviewer agent can:

- **Codex code review** runs when someone comments `@codex review`, or automatically. On GitHub it flags only P0 and P1 issues, the two highest priorities, so comments stay focused. Teams add a `## Code Review Rules` section to `AGENTS.md` for checks specific to their code ([OpenAI docs](https://learn.chatgpt.com/docs/third-party/github)).
- **Claude Code's Code Review** has several agents examine the change in parallel, then a verification step checks each finding against the code to filter out false alarms, and the rest are ranked by severity and posted ([Claude Code docs](https://code.claude.com/docs/en/code-review)).

The shared design is **few, verified, important findings**.
OpenAI's guide explains that long reviews are ignored as easily as noisy lint warnings, and suggests measuring review tools with an eval made of pull requests your best engineers reviewed.

Both companies are clear about what machine review is **not**:

- "Code review rules guide Codex; they don't replace tests, branch protections, or required approvals." ([OpenAI docs](https://learn.chatgpt.com/docs/third-party/github))
- "A review with no findings doesn't mean your code is error-free or secure." ([Claude Code docs](https://code.claude.com/docs/en/code-review))

A review can also try to **prove the work wrong**.
In the Performance Factory, agents sometimes stopped at the first plausible cause of a slowdown, so a separate Codex session now tries to disprove each diagnosis, for example by asking whether similar requests that didn't get the suspect change stayed healthy.
When the team checked 100 root causes by hand, they graded 70% accurate and 30% as needing more work ([OpenAI](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)).

## The last gate is enforced

The merge decision must not depend on anyone remembering a rule.
Use **branch protection** on the main branch, **required checks** in CI (lesson 4), and, when an agent did the work, a **second approver** other than the person who asked for the change ([Claude docs](https://claude.com/docs/claude-tag/users/good-habits#teach-claude-something-that-sticks)).

## Layers, because every layer has holes

Anthropic's eval guide borrows a picture from safety engineering, the **Swiss cheese model**: each layer of defense has holes, and failures that slip through one are caught by another ([Anthropic](https://www.anthropic.com/research/demystifying-evals-for-ai-agents)).

```flow
Change -[holes]-> Checks -[holes]-> Review -[holes]-> Evals -[holes]-> Rollout
```

Anthropic's own postmortem from April 2026 shows why ([Anthropic](https://www.anthropic.com/research/april-23-postmortem)).
Users reported Claude Code had gotten worse, and the team traced it to three separate changes.
Two are lessons for any factory:

- **A bug that passed every layer.** A change meant to clear old reasoning once, from sessions idle for over an hour, cleared it on every turn instead. It passed multiple human and automated code reviews, unit tests, end-to-end tests, automated verification and the team's own daily use, because it only happened in a corner case.
- **A change that passed the evals that were run.** One line in the system prompt limited the length of replies. It showed no regressions in weeks of testing. Later, the team removed lines one at a time and tested on a broader set of evals; one of them showed a 3% drop, and they reverted the line.

Their follow-ups make a good checklist: a broad eval suite for every system prompt change, testing the effect of each line, more staff using the exact public build, and waiting periods, broader evals and gradual rollouts for changes that might cost quality.

## Close the loop

The last station feeds the first.
Every problem a person catches is something the factory should keep:

```flow
Review -[a miss]-> Lesson -[new task]-> Evals
Lesson -[new rule]-> Notes
Lesson -[new test]-> Checks
```

- **A bug that escaped** becomes a regression test and an eval task.
- **A correction reviewers keep repeating** becomes a line in the notes, a review rule, or a lint.
- **A broken tool** becomes a task. The Performance Factory runs an agent every day that reads recent runs' logs for tool failures and access errors, and opens tasks to fix them.
- **The gap between the agent's fix and the person's fix** is data: the same team compares the fixes agents propose with what engineers merge, to build evals ([OpenAI](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)).

And don't outrun your reviewers.
Agents run as many tasks as you start, but people review one at a time.
Batch reviews into one sitting, and keep the number of open tasks matched to how fast people can review them ([Claude docs](https://claude.com/docs/claude-tag/users/good-habits#keep-thread-count-and-review-rate-matched)).

## Exercises

### 1. Fix the handoff

An agent's pull request says: "Fixed the export bug. All tests pass. Let me know if you need anything else."
Rewrite it as a handoff report.

<details>
<summary>Show answer</summary>

- **Request:** link to the thread reporting failed exports for large accounts.
- **Change:** exports now stream rows in pages instead of loading every row into memory.
- **Evidence:** a new test exports a large account and passes; the `make test` output is attached.
- **Uncertain:** not tried on production-sized data; export time not measured.
- **Decision:** approve and merge, or ask for a timing test first.

Each line answers a question the reviewer would otherwise have to ask.

</details>

### 2. Which layer?

For each problem, name the layer that should have caught it, and what to add:

1. A pull request broke an unrelated page, and CI didn't notice.
2. An agent's correct fix made a public API change nobody wanted.
3. After a change to the notes file, agents made slightly worse fixes across many tasks.

<details>
<summary>Show answer</summary>

1. **Checks.** Add a test or an end-to-end check that covers the page.
2. **The work order and review.** Say that API changes come back to a person (lesson 1), and add a review rule or an API-compatibility check.
3. **Evals.** Run the suite before and after every change to the factory's notes, skills or tools, and compare in pairs (lesson 7).

</details>
