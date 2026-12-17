# How OpenAI and Anthropic run theirs

You have now walked the whole line: intake, workstation, knowledge, checks, evals, and review.
OpenAI and Anthropic both run factories like this for their own engineering, and both have written about them.

This lesson puts what they published side by side, station by station.
Every claim links to the post or page it comes from.

The main sources:

- **OpenAI, harness engineering:** a team that built and shipped an internal product with no manually written code, Codex doing all of it ([post](https://openai.com/index/harness-engineering/)).
- **OpenAI, Performance Factory:** the system that finds and fixes slowdowns in ChatGPT ([post](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)).
- **Anthropic, long-running agents:** two posts on harnesses that let Claude build whole applications over many sessions ([first](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents), [second](https://www.anthropic.com/research/harness-design-long-running-apps)), and one on 16 Claude agents building a C compiler ([post](https://www.anthropic.com/research/building-c-compiler)).
- **The two companies' product docs:** Codex ([docs](https://learn.chatgpt.com/docs)), Claude Code ([docs](https://code.claude.com/docs/en/best-practices)) and Claude Tag, Anthropic's agent in Slack ([docs](https://claude.com/docs/claude-tag/overview)).

> Everything here was read on **17 December 2026**.
> These are the companies' own descriptions of their own systems, and both change fast, so product names, defaults and numbers may have moved on.
> A dash (-) in a table means the sources read for this lesson do not cover it.

## Intake and work orders (lesson 1)

| | OpenAI | Anthropic |
| --- | --- | --- |
| A request from chat | Mention `@ChatGPT` in Slack; it can send repository work to a separate Codex cloud task and post the result in the thread ([docs](https://learn.chatgpt.com/docs/third-party/slack)) | Tag Claude in Slack with Claude Tag; each task runs in its own thread ([docs](https://claude.com/docs/claude-tag/users/good-habits)) |
| A request from a machine | A performance alert opens a task in the Performance Factory ([post](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)) | Cloud scheduled tasks start on a timer or a GitHub event ([docs](https://code.claude.com/docs/en/best-practices#start-runs-on-a-schedule-or-an-event)) |
| Definition of done | Engineers write a workflow's states, allowed moves and which steps need an engineer in a configuration file, with a Markdown prompt per step ([post](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)) | A table of end conditions and who closes each, such as "Done when CI is green" ([docs](https://claude.com/docs/claude-tag/users/good-habits#give-every-task-a-definition-of-done)) |
| Large work | Execution plans, with progress and decision logs, checked into the repository ([post](https://openai.com/index/harness-engineering/)) | A list of more than 200 features, each starting as failing ([post](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents)); a "sprint contract" agreeing what done means before each chunk of code ([post](https://www.anthropic.com/research/harness-design-long-running-apps)) |

## The workstation (lesson 2)

| | OpenAI | Anthropic |
| --- | --- | --- |
| A fresh workspace | Each Codex cloud task runs in its own workspace ([docs](https://learn.chatgpt.com/docs/environments/cloud-environments)) | Cloud sessions run in an isolated virtual machine that Anthropic manages ([docs](https://code.claude.com/docs/en/claude-code-on-the-web#security-and-isolation)) |
| Network and secrets | Each environment allows all public internet or only package managers and chosen domains; programs get a placeholder for a network secret, and a proxy puts in the real value for its allowed domains ([docs](https://learn.chatgpt.com/docs/environments/cloud-environments)) | Network limited by default; git credentials stay outside the sandbox, and a proxy signs in for the session ([docs](https://code.claude.com/docs/en/claude-code-on-the-web#security-and-isolation)) |
| On a laptop | The default `:workspace` profile allows writes in the workspace, keeps `.git` and `.codex` read-only, and turns the network off ([post](https://openai.com/index/inside-the-codex-sandbox/)) | An operating-system sandbox with writes only in the workspace and no network by default cut permission prompts by 84% ([post](https://www.anthropic.com/research/how-we-contain-claude)) |
| Who the agent is | Performance Factory agents run under a service identity, so their permissions can be scoped and their actions traced ([post](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)) | Claude Tag's connections are scoped to the agent's own identity ([docs](https://claude.com/docs/claude-tag/users/good-habits#work-in-the-open)) |
| How long a run lasts | Single Codex runs regularly work on one task for more than six hours, often while the humans sleep ([post](https://openai.com/index/harness-engineering/)) | The C compiler took nearly 2,000 Claude Code sessions over two weeks, with 16 agents in parallel, each in its own container ([post](https://www.anthropic.com/research/building-c-compiler)) |

## Dispatch: moving tasks along

The order of stations is plain code (lesson 0).
OpenAI has described theirs in the most detail: the Performance Factory has four parts, a task service with configurable workflows, a dispatch loop that assigns ready work to agents, Codex running in the cloud, and subscriptions that wake agents when something changes.
Anthropic's posts describe simpler loops.

| | OpenAI Performance Factory ([post](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)) | Anthropic C compiler ([post](https://www.anthropic.com/research/building-c-compiler)) |
| --- | --- | --- |
| Where tasks live | A task service; each task keeps its state and findings outside any one agent's context | A shared git repository; agents claim a task by writing a lock file |
| What starts an agent | A dispatch loop checks which tasks are ready and starts a Codex turn with the instructions for the task's current state | A shell loop starts a new Claude Code session in a fresh container as soon as the last one ends |
| Waiting | A task can subscribe to events, such as a review comment or a failed CI check, and becomes ready again when one arrives | - |

## The factory's knowledge (lesson 3)

| | OpenAI | Anthropic |
| --- | --- | --- |
| The notes file | `AGENTS.md`, roughly 100 lines, mostly a map to a `docs/` folder that is the system of record ([post](https://openai.com/index/harness-engineering/)) | A short `CLAUDE.md` with only what the agent can't find in the code ([docs](https://code.claude.com/docs/en/best-practices#keep-claude-md-short)) |
| Procedures | The performance team's investigation method, written as a skill and tested with evals on past cases ([post](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)) | Skills, loaded in full only when a task needs one ([docs](https://code.claude.com/docs/en/best-practices#put-team-procedures-in-skills)) |
| Rules that must hold | Custom linters and structural tests, with error messages written to tell the agent how to fix the problem ([post](https://openai.com/index/harness-engineering/)) | Hooks, deny rules and managed settings ([docs](https://code.claude.com/docs/en/best-practices#enforce-the-rules-that-cant-have-exceptions)) |
| Keeping it true | A recurring "doc-gardening" agent, and background tasks that find code breaking the team's "golden principles" ([post](https://openai.com/index/harness-engineering/)) | `/doctor` suggests lines to cut from `CLAUDE.md` ([docs](https://code.claude.com/docs/en/best-practices#keep-claude-md-short)) |

## Checking the work (lesson 4)

| | OpenAI | Anthropic |
| --- | --- | --- |
| Testing like a user | The app starts in each worktree, and the agent drives it through the browser's developer tools ([post](https://openai.com/index/harness-engineering/)) | Browser automation, testing as a person would ([post](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents)) |
| Seeing inside | Logs, metrics and traces per worktree, which the agent can query ([post](https://openai.com/index/harness-engineering/)) | - |
| Enforcing the check | - | A Stop hook sends the agent back until the check passes ([docs](https://code.claude.com/docs/en/best-practices#enforce-the-check-with-a-stop-hook)); CI so new commits can't break old features ([post](https://www.anthropic.com/research/building-c-compiler)) |
| A separate judge | A separate Codex session that tries to disprove each diagnosis and each fix ([post](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)) | A separate evaluator agent that clicks through the running app and fails the work if any criterion falls below its threshold ([post](https://www.anthropic.com/research/harness-design-long-running-apps)) |

## Evals (lessons 5 to 7)

| | OpenAI | Anthropic |
| --- | --- | --- |
| Testing changes to the agents | Backtests on past incidents, with the answer kept out of reach; the handoff summaries graded separately ([post](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)) | Claude Code evals, from narrow areas like concision to behaviors like over-engineering ([post](https://www.anthropic.com/research/demystifying-evals-for-ai-agents)); a broad eval suite for every system prompt change ([postmortem](https://www.anthropic.com/research/april-23-postmortem)) |
| Fixing a benchmark | SWE-bench Verified: 500 tasks kept after three developers checked each one ([post](https://openai.com/index/introducing-swe-bench-verified/)) | CORE-Bench: a score of 42% became 95% after grading bugs were fixed ([post](https://www.anthropic.com/research/demystifying-evals-for-ai-agents)) |
| Reading numbers | Calibrate model judges against people; watch for position and length bias ([docs](https://developers.openai.com/api/docs/guides/evaluation-best-practices)) | Report error bars ([post](https://www.anthropic.com/research/statistical-approach-to-model-evals)); be skeptical of differences under 3 points ([post](https://www.anthropic.com/research/infrastructure-noise)) |

## Review and handoff (lesson 8)

| | OpenAI | Anthropic |
| --- | --- | --- |
| Machine review | `@codex review`, flagging only P0 and P1 issues, with rules in `AGENTS.md` ([docs](https://learn.chatgpt.com/docs/third-party/github)) | Code Review: several agents find issues, a step verifies them, the rest are ranked and posted ([docs](https://code.claude.com/docs/en/code-review)) |
| What people do | "Prioritize work, translate user feedback into acceptance criteria, and validate outcomes" ([post](https://openai.com/index/harness-engineering/)) | Start the run, decide what done means, approve the merge ([docs](https://code.claude.com/docs/en/best-practices#let-claude-run-without-you)) |
| Merging | Minimal blocking merge gates; agents often squash and merge their own pull requests ([post](https://openai.com/index/harness-engineering/)) | A notes file is guidance, a required check is a gate; protect main with a rule the agent can't bypass ([docs](https://claude.com/docs/claude-tag/users/good-habits#teach-claude-something-that-sticks)) |
| Scale | 1,700+ investigations and 600+ root causes in just over three months ([post](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)) | From about 2,500 merged changes a day in May 2026 to over 30,000 a day by September ([post](https://www.anthropic.com/research/redesigning-source-control)) |

## What to take away

The two companies built their factories separately, and they arrived at the same shape:

- **A written definition of done** for every task, checked by something other than the agent's own word.
- **A fresh, contained workspace** per task, with secrets kept out and the network closed unless needed.
- **Short notes plus deeper docs**, and rules that must hold turned into checks.
- **Separate judges**: the agent that does the work is never the only one that grades it.
- **Evals on the factory itself**, built from real past work, read with care.
- **People at the decisions**, with reports built to save their attention.

Where they differ is mostly a matter of risk and throughput.
OpenAI's harness engineering team runs with minimal blocking merge gates and lets agents merge their own pull requests.
They are explicit that this would be irresponsible in a low-throughput environment, and right for theirs, where agent output far exceeds human attention and corrections are cheap ([post](https://openai.com/index/harness-engineering/)).
Anthropic's guidance leans the other way for most teams: start strict, check everything at first, and widen what an agent may close on its own as its work holds up ([docs](https://claude.com/docs/claude-tag/users/good-habits#give-every-task-a-definition-of-done)).
Neither is wrong.
Your factory's setting depends on how costly a mistake is, and how good your checks and evals have become.

The second course goes deeper into the parts this one kept simple: many agents working at once, long tasks across many sessions, agents reviewing and merging each other's work, and keeping a factory secure and fast as it grows.

## Exercises

### 1. Map your own factory

Pick a team you know.
For each station in this lesson's tables, write what that team does today: an agent, a script, a person, or nothing.

<details>
<summary>Show answer</summary>

There is no single right answer, but most teams starting out find:

- **Intake:** a person, in chat or the issue tracker, with no written definition of done.
- **Workstation:** a developer's laptop, with the agent asking for approval.
- **Knowledge:** a README and people's heads.
- **Checks:** a test suite and CI.
- **Evals:** none.
- **Review:** a person reads every change.

The usual first steps are a definition of done on every request, a contained workspace so runs can go unattended, a short notes file with the check commands, and a first eval of 20 to 50 tasks from past fixes.

</details>

### 2. Merge gates

OpenAI's harness engineering team lets agents merge their own pull requests with minimal blocking gates.
Under what conditions would you do the same, and what would you need in place first?

<details>
<summary>Show answer</summary>

When mistakes are cheap to undo and caught fast: a product with fast rollback, good monitoring, and users who can tolerate a brief problem.
And when the factory has earned it: strong required checks, a machine review measured against past human reviews, an eval suite that shows the agents' changes rarely cause problems, and a person still deciding what to build and checking outcomes.
For code that handles money, security or data that can't be recovered, keep a person at the merge.

</details>
