# Work orders: from a request to a task

Everything in a factory starts with a request: a message in team chat, an issue, an alert.
Most requests are not ready for an agent.
"The export is weird again" is a real request, but nobody can finish it, because nobody knows what finished looks like.

In a real factory, nothing goes onto the line without a **work order**: a short form that says what to make and to what standard.
This lesson builds the software version.

## Why it matters more without you

When you sat next to your harness agent, a vague request cost you one more message.
An agent in a factory runs alone.
Anthropic's guide to unattended runs puts it plainly: in a run you started before bed, nobody corrects a wrong assumption, and you find out the next morning that the agent spent the whole night building on it ([Claude Code docs](https://code.claude.com/docs/en/best-practices#let-claude-run-without-you)).

## The parts of a work order

| Part | The question it answers | Example |
| --- | --- | --- |
| **Outcome** | What should be true when this is finished? | "Exports of more than 10,000 rows finish without a timeout." |
| **Definition of done** | How will anyone know, without reading every step? | "A new test exports 50,000 rows and passes. The full suite passes." |
| **Context** | What does the agent need that is not in the code? | A link to the customer's report and the failing export ID. |
| **Constraints** | What must the change respect or leave alone? | "No change to the file format. Don't touch billing." |
| **Decisions that come back** | Which choices need a person first? | "Ask before adding a dependency or changing a public API." |
| **Where the result goes** | What is handed over, and to whom? | "A draft pull request linked from this thread, with the test output." |

## Name the outcome, not the activity

Anthropic's guide for Claude Tag, their agent that people tag in Slack, starts here.
"Post the project status and tag me when it's up" has an end state the agent can check.
"Look at this" does not, and invites an open-ended report ([Claude docs](https://claude.com/docs/claude-tag/users/good-habits)).

| Activity (no end) | Outcome (has an end) |
| --- | --- |
| "Look into the slow dashboard." | "Find what made the dashboard slower since Monday, and post the cause with evidence." |
| "Check the flaky test." | "Make `test_upload_retry` pass 50 runs in a row, or explain why it can't." |

## The definition of done

The definition of done is the most important line, because it decides **who can close the task**.
Claude Tag's guide has a table for this that fits any factory ([Claude docs](https://claude.com/docs/claude-tag/users/good-habits#give-every-task-a-definition-of-done)):

| End condition | Who closes it | Example |
| --- | --- | --- |
| An objective check passes | The agent, on its own | "Done when CI is green." |
| You approve a prepared result | You, one click | "Draft the status memo and post it here for approval." |
| You choose between options | You, one word | "Research approaches A and B and recommend one." |
| No checkable condition exists | No one | Turn it into a question instead of a task. |

A factory wants as much of the top row as it can get: if a check decides, the agent keeps working until it passes, and nobody has to watch.
Lesson 4 is about those checks.

The agent must be able to **see** the condition: "done when CI is green" only works if it can read CI.
For tasks it closes itself, ask it to attach **proof**, such as the test output or the diff.

### A definition of done for big work

For a large job, one line is not enough.
Anthropic's team building long-running coding agents had an agent first write every feature the finished app needed, more than 200 for a chat app, each one a record that started as failing ([Anthropic](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents)):

```json
{
  "category": "functional",
  "description": "New chat button creates a fresh conversation",
  "steps": [
    "Navigate to main interface",
    "Click the 'New Chat' button",
    "Verify a new conversation is created",
    "Check that chat area shows welcome state",
    "Verify conversation appears in sidebar"
  ],
  "passes": false
}
```

Later agents worked one feature at a time and could only flip `passes` to `true`, which stopped them from calling the project finished too early.

## Give context the code can't give

Don't repeat what is written down elsewhere: if the background is in a thread or an issue the agent can reach, link to it ([Claude docs](https://claude.com/docs/claude-tag/users/good-habits#how-much-detail-to-give)).
Do include what the agent **cannot** find: a decision made in a meeting, a preference between two reasonable approaches, the symptom a user saw.
Claude Code's guide shows the difference ([Claude Code docs](https://code.claude.com/docs/en/best-practices#write-a-specific-prompt)):

| Instead of | Try |
| --- | --- |
| "fix the login bug" | "users report login fails after the session times out. look at token refresh in src/auth/, write a failing test that reproduces it, then fix it" |

The better version says where to look, what the symptom is, and what fixed means.

When the requester hasn't decided yet, the first task is the work order itself: the same guide suggests having the agent interview you until it can write a spec file, then building from that file in a fresh session.

## Constraints steer, controls stop

Write limits into the work order when a mistake would be costly: "no behavior change", "don't touch billing".
But know what a written limit can do.
Claude Tag's guide is direct: constraints in a task steer the agent but don't stop it from taking an action, because anything typed goes into its working context, where it can be forgotten or overridden.
Actions that must never happen need controls outside the conversation: repository permissions, branch protection and required checks ([Claude docs](https://claude.com/docs/claude-tag/users/good-habits#how-much-detail-to-give)).

Also say **which decisions come back** to a person, such as "come back to me before changing any public interface".
Otherwise the agent judges each case itself.
Start strict, and widen what the agent may decide as its work holds up under review ([Claude docs](https://claude.com/docs/claude-tag/users/good-habits#say-which-decisions-come-back-to-you)).

## Intake: who writes the work order?

- **From chat.** In OpenAI's Slack app, you mention `@ChatGPT` with a request; it can send repository work to a separate Codex cloud task and post the result in the thread ([OpenAI docs](https://learn.chatgpt.com/docs/third-party/slack)).
- **From an alert.** In OpenAI's Performance Factory, a performance alert opens a task on its own ([OpenAI](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)).
- **From a person, with help.** An agent drafts the outcome and definition of done from a vague request, and the requester confirms before work starts.

Whoever writes it, the test is the same: could the agent finish it, and could someone confirm it is finished, without asking the requester anything?

Keep each work order to one task.
Claude Tag's guide also warns that agents run as many tasks as you start, but people review them one at a time, so keep the number of open tasks matched to how fast people can review them ([Claude docs](https://claude.com/docs/claude-tag/users/good-habits#keep-thread-count-and-review-rate-matched)).

## Exercises

### 1. Rewrite the request

A teammate posts: "the CSV export is broken for big accounts, can someone look?"
Write a work order with all six parts, and mark what you would need to ask.

<details>
<summary>Show answer</summary>

- **Outcome:** CSV exports for large accounts finish and contain every row.
- **Definition of done:** a new test that exports a large account passes, the full suite passes, and the PR shows the output. *Ask: how large is "big"?*
- **Context:** a link to this thread and one failing export ID. *Ask the teammate for one.*
- **Constraints:** no change to the CSV format; existing exports keep working.
- **Decisions that come back:** changing the export API or adding a dependency.
- **Where the result goes:** a draft pull request linked here, with the cause in two or three sentences.

A good intake station finds the missing facts before an agent spends an hour guessing them.

</details>

### 2. Who closes it, and how firmly?

1. "Upgrade the date library. Done when CI is green."
2. "Make the app feel faster."
3. "Never push to the main branch." Should this go in the work order's text?

<details>
<summary>Show answer</summary>

1. **The agent** closes it, if it can read CI. A person still reviews before it merges.
2. **No one** can close it. Turn it into a question ("Which pages are slowest, and why?") or a number ("search page under one second").
3. It can, but text only steers. Make it a **control**: branch protection, so the push is refused whatever the agent decides.

</details>
