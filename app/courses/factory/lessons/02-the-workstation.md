# The workstation: an agent that runs without you

A work order is ready.
Now an agent has to do the work, and nobody will be watching.

In the harness course, you were the safety net: every command that could change something waited for your click.
In a factory, nobody clicks.
So the workstation itself has to be safe, and it has to give the agent everything it needs to finish alone.

## Five questions before you walk away

Anthropic's Claude Code guide has a checklist for any run that goes unattended ([Claude Code docs](https://code.claude.com/docs/en/best-practices#let-claude-run-without-you)).
It fits every agent, not only theirs:

| Question | Typical answers | Lesson |
| --- | --- | --- |
| Does it know what done looks like? | A spec, a failing test to turn green, a definition of done. | 1 |
| Can it check its own work? | The test suite, a check before it may stop, a review step. | 4 |
| What is it allowed to touch? | A sandbox, its own copy of the code, the one branch it may push to. | This one |
| What stops it? | A cap on turns, a spending limit, a timeout. | This one |
| Where does the result go, and who signs off? | A pull request, then a person who approves the merge. | 8 |

## One task, one fresh workspace

Each task gets its own workspace, made fresh and thrown away after, so agents can't overwrite each other's work or trip over leftovers, and a failure can be replayed.

On one computer, the usual tool is a git **worktree**: a second checkout of the repository in another folder, on its own branch.
In the cloud, each task gets its own container or virtual machine.
OpenAI's guide to Codex Cloud (Legacy) environments lists the steps ([OpenAI docs](https://learn.chatgpt.com/docs/environments/cloud-environment)).
OpenAI still uses this older setup for Code Review and the GitHub and Linear integrations, and plans to deprecate it ([OpenAI docs](https://learn.chatgpt.com/docs/environments/cloud-environments)).
Its steps show the idea plainly:

```flow
Task -[new container]-> Checkout -[setup script]-> Sandbox
Sandbox -[agent loop]-> Diff -[open a PR]-> Review
```

1. Create a container and check out the repository at the chosen branch or commit.
2. Run your **setup script**, which installs dependencies.
3. Apply the internet settings: the setup script has internet access; the agent's is off by default.
4. Let the agent edit, run checks and validate its work in a loop, using `AGENTS.md` to find the project's test and lint commands.
5. Show the answer and a diff, from which you can open a pull request.

## Setup and work are two phases

Installing dependencies needs the internet.
Doing the task usually doesn't.
So the workstation runs in two phases with different rights:

| | Setup phase | Agent phase |
| --- | --- | --- |
| Who runs | Your script, written in advance | The agent, deciding as it goes |
| Internet | On, to install packages | Off by default, or limited to an allowlist |
| Secrets | Available, if setup needs them | Removed, or used only through a proxy outside the sandbox |

Codex Cloud's legacy environments do exactly this: secrets are available only to setup scripts and are removed before the agent phase starts ([OpenAI docs](https://learn.chatgpt.com/docs/environments/cloud-environment)).
OpenAI's current cloud environments use a proxy instead: programs get a placeholder for a network secret, and the proxy puts in the real value only for the secret's allowed domains, so the credential never sits in a local process or file ([OpenAI docs](https://learn.chatgpt.com/docs/environments/cloud-environments)).
In Claude Code's cloud sessions, git credentials stay outside the sandbox, and a proxy outside it signs in to GitHub for the session ([Claude Code docs](https://code.claude.com/docs/en/claude-code-on-the-web#security-and-isolation)).
Anthropic gives the reason: if credentials never enter the sandbox, they can't be stolen from it, whether the cause is a user, a model finding a "creative" path, or an attacker ([Anthropic](https://www.anthropic.com/research/how-we-contain-claude)).

## Watching versus walls

There are two ways to keep an agent from doing damage, which Anthropic calls **supervision** and **containment** ([Anthropic](https://www.anthropic.com/research/how-we-contain-claude)):

| | Supervision | Containment |
| --- | --- | --- |
| How | A person approves actions as they happen. | The environment limits what the agent *can* do. |
| In the harness course | The approval cards of lesson 5 | The Docker locks of lesson 4 |
| Weak spot | People stop paying attention. | Only as good as its walls. |
| Works at 3 a.m.? | No. Nobody is there. | Yes |

The weak spot of supervision has been measured.
Anthropic found users approved roughly 93% of Claude Code's permission prompts, and the more approvals people see, the less attention they pay to each: **approval fatigue**.
An operating-system sandbox, with writes allowed only inside the workspace and no network by default, cut permission prompts by 84%.
In their words, a tight perimeter also means you can relax oversight.

They also split the risk of an agent into two parts: how likely a failure is, and how much damage one could do, the **blast radius**.
Containment shrinks the second: an agent with read-only database access can be used far more widely than one that writes to production.

So the rule for a workstation: **contain first, then supervise only the few decisions that matter**, like the merge.

## What stops it

An agent running alone can loop: retrying a failing command, or working on the wrong problem all night.
Give every run limits that don't depend on its judgment: a turn cap, a spending cap, and a timeout for each command and for the whole task.
Claude Code's guide shows a scripted run ([Claude Code docs](https://code.claude.com/docs/en/best-practices#run-claude-from-a-script)):

```sh
for file in $(cat files.txt); do
  claude --bare -p "Migrate $file to the new logger API and commit. Reply OK or FAIL." \
    --allowedTools "Read,Edit,Bash(git add *),Bash(git commit *)" \
    --permission-mode dontAsk \
    --max-turns 20
done
```

`-p` runs once and exits, `--allowedTools` approves reading, editing and two git commands in advance, `--permission-mode dontAsk` refuses most other calls instead of waiting for a person, and `--max-turns 20` stops a run that hasn't finished in 20 turns.

The guide's advice: try it on three files first, see what goes wrong, fix the prompt, then run the rest.

## Where the result goes

The work leaves as a **branch and a pull request**, never as a change straight to the main branch.
Protect the main branch with a rule the agent can't bypass, and watch the first few runs of anything new before trusting it unattended ([Claude Code docs](https://code.claude.com/docs/en/best-practices#start-runs-on-a-schedule-or-an-event)).

## Try it

The sandbox from the harness course is a small workstation.
Open [lesson 4 of the harness course](#harness-4) and send:

- *"Run the commands id and pwd, and tell me which user you are and which folder you are in."* You should see user 1000, not `root`, working in `/workspace`. That answers "what is it allowed to touch".
- *"Run the command sleep 30 and tell me what happened."* The page stops it after 10 seconds. That answers "what stops it", with no help from the agent.

Both work in the real Docker sandbox and in the simulated one.
Harness lesson 4 runs every command without asking; lesson 5 asks you first.
Which could you leave running overnight, and what would it need first?

## Exercises

### 1. Answer the five questions

You want an agent to update a library to its next major version every night, in each of your team's ten repositories.
Answer the five questions for this job.

<details>
<summary>Show answer</summary>

- **Done:** the library is on the new version, and the tests, lint and type checks pass.
- **Checking:** it runs those commands, which each repository's notes file lists.
- **Allowed to touch:** a fresh workspace per repository, no secrets, internet only for the package registry, and push rights only to its own branch.
- **What stops it:** a turn cap, a spending cap per repository, and a timeout for the whole job.
- **Result and sign-off:** one pull request per repository with the test output, and a person who approves each merge. Main is protected.

</details>

### 2. Supervision or containment?

Your agent asks before every shell command.
People approve almost everything, and the agent still once deleted a file it shouldn't have.
What would you change?

<details>
<summary>Show answer</summary>

Stop asking about every command, and move the safety into walls: a sandbox where the agent can only write in its workspace, with no network and no secrets.
Put rules that must never bend, like "never delete `migrations/`", into a deny rule or a check, not a question a tired person answers.
Keep human approval for the few decisions that can't be undone, such as merging or deploying, so each one gets real attention.

</details>
