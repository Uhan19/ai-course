# Primer

Primer is a small learning app for short, hands-on courses on any subject.
It runs two ways, and both can sign in with Google to keep one history per learner:

- **The website**, a static site on Vercel, has every lesson, the flashcards and the learner's history.
- **The local app** runs from this repository with `npm start`, in an ordinary browser, for the hands-on parts that need the learner's own Ollama and Docker.

Primer is no longer published as a Claude artifact.
The old artifact link stays where it is but gets no more updates.
The name lives in one place: the `<title>` at the top of `app/index.html`.

## Courses

| Course | Folder | Lessons |
|---|---|---|
| Algorithms and data structures | `app/courses/algorithms/` | 0 to 1 so far: Big-O and two pointers. Interview preparation in TypeScript, with step-throughs and practice problems that run in the browser. `docs/algorithms-lesson-template.md` says how to add a lesson. |
| Build an agent harness | `app/courses/harness/` | 0 to 8, ported from `Uhan19/harness-course`: lessons 0 to 3 at `4ab3ac6`, lessons 4 to 8 at `34e23d5`. |
| Build a software factory | `app/courses/factory/` | 0 to 9, the basics, from OpenAI's and Anthropic's own posts and docs, read on 17 December 2026. Its **Try it** steps use the harness course's agent. |

Each lesson has its text, a live **Try it** pane where it applies, and flashcards.
Marking each flashcard "I knew it" or "Not yet" finishes a round, and the first round finishes the lesson.
A lesson's completion score is its first round's score, and each later round appears in the flashcard rounds list in **History**.
**Start a new round** clears the marks for another round.
Progress shows on the home page.

## Sign-in and history

Signed in with Google, a learner's progress, lesson completions and flashcard rounds are saved to Supabase, and **History** in the top bar lists them: each finished lesson with the date and time and its first round's score, and every flashcard round, newest first.
The website and the local app sign in to the same Supabase project, so the same Google account sees the same history in both.

- The database is `supabase/migrations/`: a `progress` row per learner, a `flashcard_rounds` row per round, and the `lesson_completions` view, which takes each lesson's first round.
  Row-level security lets each learner read and write only their own rows, and nobody can read anything signed out.
- History is course-agnostic: rounds name the course id and lesson id, so a new course needs no database change.
- A round that can't reach Supabase waits in the browser and is sent later; each round has its own id, so sending it twice saves it once.
- Progress from two devices at once is merged, not overwritten: each save names the revision it read.
- Signed out, everything works as before: the website keeps progress in the browser, the local app in its progress file, and there is no history.
  Signing in doesn't move that progress into the account.
- Only the project's address and its publishable key reach the page.
  The build and `npm start` refuse a secret or `service_role` key.

## Run it as a local web app

Use the harness course with your own Ollama and Docker in any browser:

```sh
npm start
```

Then open http://127.0.0.1:8766/.
Node.js is all it needs; `npm install` is only for the tests.

- The harness lessons run on your local Ollama model and the real Docker sandbox, through the fixed commands and sandbox locks below.
  When Ollama or Docker isn't ready, the lesson shows the setup steps.
- Without a ready local model the chat is off, and nothing answers in its place.
- To sign in, put the project's `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in a `.env` file at the top of this repository (copy `.env.example`), or set them in the environment.
  Both values are public, the same ones the website uses; ask whoever runs the website for them.
  `npm start` says whether sign-in is on.
- Signed out, progress and flashcard scores are saved in `~/Library/Application Support/Primer/progress.json` (on Linux, `~/.local/share/primer/progress.json`), so they survive reloads and restarts.
- The page reads and writes files only inside `~/harness-course-workspace`, the folder the sandbox mounts, and never through a link out of it.
  **Reset files** moves that folder to the Trash, and **Open folder** opens it.
- The server listens on 127.0.0.1 only, and takes its command, file and progress calls only from its own page, so other sites open in the same browser can't use it.
- `PORT=8767 npm start` picks another port.
- The page still loads its fonts, marked, TypeScript and the Supabase client from the web.

## The harness course and its model

The harness lessons run a small TypeScript harness against a model and show every request and reply in an x-ray.
Learners can edit the harness files in the **Code** tab; their next chat message runs the edited code.

- **Local model.** In the local web app, the page reaches the learner's own Ollama (`qwen3.5:9b` by default, and `qwen3.5:4b` for lesson 7) through the desktop child process API that the local server provides.
  When something is missing, the page shows the setup steps, such as `brew install ollama` and `ollama pull qwen3.5:9b`.
  **Check again** says when it last checked.
- **On the website** the chat is off: the **Try it** pane says to run `npm start` and links to the same lesson in the local app.
- **The Claude fallback** from the Claude artifact days is still in the code: the page can translate the harness's Ollama-shaped request for Claude (the `sample` capability) and the reply back.
  No supported way to run Primer offers Claude now; `npm run preview` with `?fake=fallback` still exercises it.
- **The sandbox.** From lesson 4 the agent's tools run in Docker, in the `python:3.13-alpine` image (about 74 MB), one fresh container per command.
  The page builds every `docker run` itself in `app/courses/harness/js/sandbox.js`: no network, user 1000, a read-only root, only `~/harness-course-workspace` mounted at `/workspace`, 1 CPU, 256 MB of memory, 64 processes, and a 10-second timeout.
  Harness code only names the command to run inside the container; it can lower the timeout and output limit but never raise them or change a flag.
  The page creates the workspace folder with the files in `workspace-seed/` the first time, and **Reset files** moves it to the Trash and puts them back.
  When Docker is missing or stopped, or the image isn't pulled, the page shows the setup steps, such as `brew install --cask docker-desktop`, `open -a Docker` and `docker pull python:3.13-alpine`.
- **The simulated sandbox.** Without the local model, without the permission, without Docker, or with Claude as the model, the page simulates the sandbox instead: a copy of the workspace files in the page and a small stand-in for the simple commands listed in `SUPPORTED` in `app/courses/harness/js/simulated-sandbox.js`, such as `ls`, `cat` and `grep`.
  Any other command, Python included, exits with code 127 and a message that it needs the real Docker sandbox, which runs with the local model and Docker, and the suggestions that need Python say so while the sandbox is simulated.
  Every simulated step is labelled **Simulated sandbox** in the x-ray, and nothing runs on the learner's computer.
- **Isolation.** Harness code, including learner edits, is compiled in the browser with TypeScript and runs in a Web Worker.
  The worker has no desktop access: no `childProcess`, `fs`, `pty` or `shell`.
  Its `fetch` reaches only the Ollama endpoints below through the page, and `coursePage` lets it ask the page to prepare the sandbox, run one command in it, or read one file at the top of the workspace, never through a link.
- **The fixed commands.** These are all the page runs on the learner's computer, and all the local web app's server agrees to run:
  - `curl` to Ollama's chat, tags and version endpoints at `127.0.0.1:11434`, and `command -v ollama || test -d /Applications/Ollama.app` to see whether Ollama is installed.
  - `command -v docker`, with the usual Docker install folders added to `PATH`, to find Docker.
  - `docker info --format {{.ServerVersion}}` to see whether Docker is running, and `docker image inspect --format {{.Id}} python:3.13-alpine` to see whether the image is pulled.
  - `docker run` with the locks above, then the command the harness asked for, and `docker kill harness-sandbox-<id>` when that command passes its timeout.
  - File reads and writes only inside `~/harness-course-workspace`, opening that folder on **Open folder**, and moving it to the Trash on **Reset files**.

## Layout

```
app/                      The page, the same on the website and in the local app
  index.html              Page: name, styles, shell
  js/app.js               Routing, home page, lesson frame, sign-in controls
  js/runtime.js           Capability wiring: Claude calls, desktop, install, progress store and where it saves
  js/account.js           Google sign-in through Supabase
  js/account-data.js      The signed-in learner's progress row and flashcard rounds
  js/history.js           The History page
  js/flashcards.js        Lesson flashcards with saved scores and rounds, and the review deck
  js/reading-lesson.js    A plain reading view for lessons without a Try it pane
  js/core/*.js            Pure logic: progress, flashcard decks, history, markdown flow diagrams
  courses/index.js        The course registry
  courses/algorithms/     Interview preparation: lesson text, step-throughs (steps.js) and practice problems (problems.js)
    js/runner.js          Runs the learner's code against a problem's tests in a Web Worker, with a time limit
  courses/harness/        Course 1: lesson text, harness files, and its own UI and adapters
    workspace-seed/       The sandbox workspace's starting files, including the AGENTS.md project notes
    js/sandbox.js         The locked docker command, Docker checks and the workspace folder
    js/simulated-sandbox.js  The in-page stand-in used when Docker can't be
  courses/factory/        Course 2: lesson text and flashcards, shown with the reading view
site/build.mjs            npm run build: the website in dist/, which Vercel serves (see vercel.json)
site/host.js              The website's side: progress in the browser's storage
site/policies/            The privacy policy and terms text, served at /privacy and /terms
supabase/                 The database schema and the local Supabase stack's settings
server/start.mjs          npm start: the local web app
server/config.mjs         Reads the public sign-in settings from .env or the environment
server/page.mjs           The page and the policy pages both the local app and the website serve
server/http.mjs           The server both the local web app and the preview use: the page, the same-origin check, the calls
server/commands.mjs       The fixed commands it runs: Ollama requests, Docker checks and the locked docker run
server/workspace-files.mjs  File access, kept inside ~/harness-course-workspace
server/progress-file.mjs  Saved progress for the local web app
server/client/            The page's side: the desktop API over those calls, and the local web app's runtime
dev/serve.mjs             Local preview server
dev/serve-site.mjs        Serves the built website from dist/
dev/fake-claude.js        Scripted capabilities for the preview
dev/node-desktop.mjs      The desktop API on Node, for the e2e script and the Docker tests
dev/e2e-local.mjs         Runs a harness lesson against your real local Ollama, and Docker from lesson 4
test/                     Unit tests (node:test)
test-docker/              Checks the real sandbox's locks; needs Docker
test-supabase/            Checks row-level security, saving and history against the local Supabase stack
```

## Add a course

1. Create `app/courses/<id>/course.js` exporting `{ id, title, summary, lessons, renderLesson(lesson, ctx) }`.
   Each lesson needs an `id`, `title`, `summary` and optional `flashcards` (`{ front, back, keyConcept }`).
   `ctx` gives the course `runtime`, `markdown`, `replyMarkdown` (for untrusted text such as model replies), `flashcards(lesson)`, `pager(lesson)`, `watch(fn)` and `onDispose(fn)`.
2. Add it to `COURSES` in `app/courses/index.js`.

The shell, home page, progress, flashcards, sign-in, history and the website build need no changes.

## Develop

```sh
npm install                       # TypeScript, marked, supabase-js and the Supabase CLI, used by the tests
npm start                         # the local web app at http://127.0.0.1:8766/
npm run build                     # the website in dist/
npm run preview:site              # builds the website and serves it at http://127.0.0.1:4173/
npm test                          # unit tests; no Supabase, Ollama or Docker needed
npm run test:docker               # runs real commands in the real sandbox and proves the locks hold
npm run test:supabase             # checks the database against the local Supabase stack
npm run preview                   # http://127.0.0.1:8765/
node dev/e2e-local.mjs 3          # drive lesson 3 against your local Ollama
node dev/e2e-local.mjs 4 "Run hello.py"   # drive lesson 4 against Ollama and Docker
```

### Sign-in on your own computer

`npx supabase start` runs a local Supabase (auth, database and a mail catcher) in Docker and applies `supabase/migrations/`.
It prints `API_URL` and `PUBLISHABLE_KEY`: put them in `.env` as `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, then `npm start` and `npm run preview:site` sign in against it.
`npx supabase stop` stops it.

Google can't sign in to the local stack unless you give it a real Google client: set `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` before `npx supabase start`, with `http://127.0.0.1:54321/auth/v1/callback` among the client's redirect URIs.
Without one, test the rest of the flow with an email sign-in link for a local test user: the emails land in Mailpit at http://127.0.0.1:54324, and the link comes back to the page the same way Google does.

The preview, the e2e script and `test:docker` use `dev/.preview-home/` as the home folder, so they never touch your own `~/harness-course-workspace`.

Preview modes: no query string behaves like a viewer with no Claude runtime.
`?fake=local` acts as the installed app with full access, sending its fixed commands to your real Ollama and Docker through the preview server, which accepts only those commands.
`?fake=local-nodocker` is the same, but as if Docker were not installed.
`?fake=local-ask` starts with the permission not yet granted, `?fake=fallback` uses scripted Claude replies, `?fake=declined` declines Claude, and `?fake=none` has neither.

## Set up the website and Google sign-in

Everything below is free and lives in your own accounts.
Do it in this order, since each step needs an address from the one before.
Below, `<project-ref>` is the Supabase project's id and `<site>` is the website's address, such as `primer.vercel.app`.

### 1. The Supabase project and its database

1. At https://supabase.com/dashboard, create a project on the free plan (any name, such as `primer`) and keep its database password somewhere safe.
2. Apply the schema, either way:
   - In the dashboard's **SQL Editor**, paste all of `supabase/migrations/20261217000000_learning_history.sql` and run it.
   - Or from this repository: `npx supabase login`, then `npx supabase link --project-ref <project-ref>`, then `npx supabase db push`.
3. Note the two public values the site needs:
   - The project URL, `https://<project-ref>.supabase.co`, under **Project Settings → Data API**.
   - The publishable key, starting `sb_publishable_`, under **Project Settings → API Keys** (the legacy `anon` key works too).
     Never use a secret or `service_role` key: those are for servers, and the build refuses them.

### 2. The Vercel project

1. At https://vercel.com/new, import this GitHub repository.
2. Leave the framework preset, build command, output directory and install command as they are: `vercel.json` sets them (no install step, `node site/build.mjs`, and the `dist` folder).
3. Under **Environment Variables**, add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from step 1, for Production and Preview.
4. Deploy, and note the address Vercel gives the site: `https://<site>`.
   Without the two variables the site still builds and works, with sign-in off; redeploy after adding them.

### 3. The Google OAuth client

1. At https://console.cloud.google.com, pick or create a project, open **Google Auth Platform**, and fill in **Branding** (the app name, such as Primer, and a support email).
2. Under **Audience**, choose **External**.
   While the app's status is **Testing**, only the test users listed there can sign in; add each learner, or choose **Publish app** to let any Google account in.
   Primer only asks for the basic profile and email, which need no scope verification.
   Publishing still needs **Branding** to link the homepage, `https://<site>/privacy` and `https://<site>/terms`, and Google's brand verification wants them on a domain you have verified in Search Console by DNS.
3. Under **Clients**, create a client of type **Web application**.
   Under **Authorized redirect URIs**, add Supabase's callback, `https://<project-ref>.supabase.co/auth/v1/callback`; Supabase shows the same address as the Google provider's **Callback URL**.
   Google sends every learner back to Supabase, and Supabase sends them on to the website or the local app, which is why those addresses go into Supabase in the next step and not here.
4. Copy the client ID and the client secret.

### 4. Google sign-in in Supabase

1. Under **Authentication → Sign In / Providers → Google**, turn Google on, paste the client ID and secret, and save.
2. Under **Authentication → URL Configuration**, set **Site URL** to `https://<site>` and add these **Redirect URLs**:
   - `https://<site>/**`, the website.
   - `http://127.0.0.1:8766/**` and `http://localhost:8766/**`, the local app.
     If you run it on another port, such as with `PORT=8767 npm start`, add that port too.
   - To sign in on Vercel's preview deployments as well, add their address pattern, such as `https://*-<your-vercel-team>.vercel.app/**`.
3. Under **Authentication → Sign In / Providers → Email**, turn email sign-in off, so the only way in is Google.

### 5. Check it

Open `https://<site>`, choose **Sign in with Google**, finish a lesson's flashcards, and open **History**.
For the local app, put the same two values in `.env` (step 1), run `npm start`, and sign in with the same Google account: the history is the same.

Every example in the courses is invented or quoted from a public source the lesson links to; nothing comes from private data about a company or person.
