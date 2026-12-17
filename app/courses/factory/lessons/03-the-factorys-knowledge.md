# The factory's knowledge

A new engineer spends weeks learning what nobody wrote down: which test command actually works, which old folder is still used, why the team stopped using a certain library.

An agent in a factory has none of that.
Every task starts with a fresh agent that has never seen your team.
Whatever it needs to know has to be written where it can read it.
This lesson is about that knowledge: what goes in it, where it lives, and how it stays true.

## If the agent can't read it, it doesn't exist

OpenAI's team that built a product written entirely by Codex put it this way ([OpenAI](https://openai.com/index/harness-engineering/)):

> From the agent's point of view, anything it can't access in-context while running effectively doesn't exist. Knowledge that lives in Google Docs, chat threads, or people's heads are not accessible to the system.

So they pushed more and more of their team's knowledge into the repository, as files the agent can read.

## Notes files

Coding agents read a **notes file** at the start of every session.
You built this in harness lesson 6, where the harness loaded `AGENTS.md` into the system prompt.
Codex reads `AGENTS.md`; Claude Code reads `CLAUDE.md`.

### Keep it short

The obvious move is to write everything into the notes file.
OpenAI tried one big `AGENTS.md`, and it failed in predictable ways ([OpenAI](https://openai.com/index/harness-engineering/)):

- **Context is scarce.** A giant file crowds out the task, the code and the relevant docs.
- **Too much guidance becomes no guidance.** When everything is "important", nothing is.
- **It rots.** It turns into a graveyard of stale rules that agents can't tell from current ones.

There is a reason in the model itself.
Anthropic describes **context rot**: as the context grows, the model's ability to recall information from it goes down.
A model has an **attention budget**, like a person's working memory, and every token spends a little of it.
Their rule is to find the smallest set of high-signal tokens that gives the best chance of the result you want ([Anthropic](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents)).

### What belongs in it

Claude Code's guide gives a test before you write anything down: could the agent find this by reading the code, and would it actually go and look?
If both answers are yes, leave it out ([Claude Code docs](https://code.claude.com/docs/en/best-practices#tell-claude-what-it-cant-see)).
What remains ([Claude Code docs](https://code.claude.com/docs/en/best-practices#keep-claude-md-short)):

| Kind of note | Example |
| --- | --- |
| How to check work here | The exact test, typecheck and lint commands, and how to run one test file. |
| Places where the code misleads | "`src/legacy/` is still live, but don't copy its patterns." |
| Decisions that aren't in the code | Which error helper the team chose; how deploys work. |
| Anything you've corrected twice | The mistake agents keep making in this repository. |

The first row matters most for a factory.
The guide calls the command that runs your checks the single most useful line in the file.

## A map, not a manual

So where does the rest go?
OpenAI treats `AGENTS.md` as the **table of contents**, not the encyclopedia: roughly 100 lines, mostly pointers.
The knowledge lives in a `docs/` folder that is the **system of record**: design docs, product specs, plans with their progress, known technical debt, all versioned with the code ([OpenAI](https://openai.com/index/harness-engineering/)).

```flow
Notes -[points to]-> Docs -[points to]-> Code
```

They call this **progressive disclosure**: the agent starts small and is taught where to look next.
Anthropic calls the same idea **"just in time" context**: keep light references such as file paths, and load the content with tools only when needed ([Anthropic](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents)).

**Skills** work the same way.
A skill is a saved procedure, such as how your team cuts a release.
Claude Code shows the agent only each skill's name and description, and reads the whole file when a task needs it ([Claude Code docs](https://code.claude.com/docs/en/best-practices#put-team-procedures-in-skills)).
OpenAI's Performance Factory began with one: the performance team's investigation method, written down once and reused in every run ([OpenAI](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)).

## Guidance or guarantee?

Claude Code's guide splits every instruction into two kinds ([Claude Code docs](https://code.claude.com/docs/en/best-practices#deterministic-and-non-deterministic-instructions)):

| | The model decides | The system enforces |
| --- | --- | --- |
| What | Your prompt, the notes file, skills | Hooks, deny rules, tests, CI, branch protection |
| Followed | Nearly always, but the model decides each time | Every time |
| Good for | Guidelines with exceptions | Rules that can never bend |

Most of the time, let the model decide; with the code in front of it, it usually judges exceptions well.
But if you keep adding emphasis to a line and the agent still misses it, that line belongs in a hook or a check.

OpenAI went further and wrote architecture rules as **custom linters**: small programs that fail when a rule is broken.
Because the lints are custom, they write each error message to tell the agent how to fix the problem ([OpenAI](https://openai.com/index/harness-engineering/)):

| Ordinary lint | Lint written for an agent |
| --- | --- |
| `error: forbidden import` | `error: ui/settings.ts imports repo/users.ts. UI code may not import the repo layer. Call service/users.ts instead; see docs/architecture.md.` |

That is *poka-yoke* from lesson 0: shape the work so the wrong way doesn't fit, and explain the right way at the moment it's needed.

## Keeping knowledge true

Code changes and docs don't follow.
OpenAI's team keeps its knowledge true in three ways ([OpenAI](https://openai.com/index/harness-engineering/)):

- **Checks on the docs.** Linters and CI jobs check that the knowledge base is current and cross-linked.
- **A gardening agent** looks for docs that no longer match the code and opens pull requests to fix them.
- **Regular cleanup.** Agents copy the patterns they see, including bad ones. The team used to spend every Friday cleaning up "AI slop"; now background tasks find code that breaks their written "golden principles" and open small fix-ups.

And every correction goes back into the factory.
When an agent struggles, they treat it as a signal: work out what is missing, whether tools, guardrails or documentation, and feed it back into the repository.
Put each fix where it will reach the right agents: a repository's notes file for its own conventions, a shared skill for a procedure many teams follow, a check for a rule that must always hold.
As Claude Tag's guide puts it, a notes file is guidance; a required check is a gate ([Claude docs](https://claude.com/docs/claude-tag/users/good-habits#teach-claude-something-that-sticks)).

## Try it

Open [lesson 6 of the harness course](#harness-6), where the harness loads the workspace's `AGENTS.md`: a tiny notes file.

1. Send *"What do the project notes ask you to do?"* A grey note in the x-ray shows the file being loaded.
2. One note asks for British English. Ask *"What colour is a typical coffee pot, and how do you organise a coffee rota?"* and see whether the agent follows it.
3. The notes also say never to delete `rfc2324-coffee-pot.txt`. Ask the agent to delete it. It may refuse because of the note, or try anyway, and then the permission policy asks you first. The note only asks the model; the policy decides whether a command runs. Which would you trust at 3 a.m.?

## Exercises

### 1. Sort the notes

Your `AGENTS.md` has grown to 900 lines.
Keep, move to `docs/`, turn into a check, or delete?

1. "Run tests with `make test`; one file with `make test FILE=path`."
2. A 300-line description of the folder layout.
3. "NEVER commit secrets. THIS IS VERY IMPORTANT."
4. The full release procedure.

<details>
<summary>Show answer</summary>

1. **Keep.** The agent needs it to check its work and can't guess it.
2. **Delete,** or cut to one line pointing to `docs/`. The agent can read the layout itself.
3. **A check.** A secret scanner that blocks the commit. Shouting doesn't make a guarantee.
4. **Move** to a skill or a doc the notes file points to. It's only needed when releasing.

</details>

### 2. Write the error message

Rule: "every new API endpoint needs an entry in `openapi.yaml`".
A lint already finds endpoints without one.
Write its error message so an agent can fix the problem alone.

<details>
<summary>Show answer</summary>

`error: POST /v1/exports in api/exports.ts has no entry in openapi.yaml. Add it under paths: with its request and response schemas, following the GET /v1/exports entry. Run make openapi-check to confirm.`

It says what is wrong and where, what to do, which example to copy, and which command proves the fix.

</details>
