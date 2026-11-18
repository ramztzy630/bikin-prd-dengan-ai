# Android Termux Setup — From ZIP to GitHub

This guide assumes the ZIP is downloaded using ZArchiver into Android's `Download` folder, as shown in the supplied screenshot.

## 0. Before starting

- Install Termux from a trusted source (prefer the official F-Droid/GitHub distribution, not an outdated Play Store build).
- Open Termux and allow Android storage access when prompted.
- Install Antigravity CLI separately using the official instructions for your environment.
- Rotate the CIORA key that was pasted into the planning conversation. Do not paste it into Termux commands or Git.

## 1. Give Termux access to shared storage

```bash
termux-setup-storage
```

Allow the permission dialog. The Android Download folder should then be available at:

```text
~/storage/downloads
```

This maps to `/storage/emulated/0/Download`.

## 2. Install required command-line tools

```bash
pkg update && pkg upgrade -y
pkg install -y git gh unzip nodejs-lts
```

Check:

```bash
git --version
gh --version
node --version
npm --version
unzip -v
```

If `nodejs-lts` is unavailable in the configured Termux repository, inspect `pkg search nodejs` and install the maintained Node.js package offered by your repository.

## 3. Locate and extract the ZIP

List ZIP files:

```bash
ls -lah ~/storage/downloads/*.zip
```

Assuming the downloaded file is named `NEXUS-PLANNER-STARTER.zip`:

```bash
mkdir -p ~/projects
cd ~/projects
unzip ~/storage/downloads/NEXUS-PLANNER-STARTER.zip -d bikin-prd-dengan-ai
cd ~/projects/bikin-prd-dengan-ai
```

If ZArchiver saved the file under a different name, replace the ZIP filename with the exact name shown in your Download folder.

Inspect the files:

```bash
pwd
find . -maxdepth 2 -type f | sort
```

## 4. Configure Git identity

These values identify your commits:

```bash
git config --global user.name "ramztzy630"
git config --global user.email "ramztzy630@gmail.com"
```

Verify:

```bash
git config --global --get user.name
git config --global --get user.email
```

This does not authenticate you to GitHub; authentication is the next step.

## 5. Authenticate GitHub CLI

Run:

```bash
gh auth login
```

Choose:
1. `GitHub.com`
2. `HTTPS`
3. Authenticate Git with your GitHub credentials: `Yes`
4. Login with a web browser if offered.

If the browser flow cannot open or copy automatically, choose the device-code option when offered. Open the displayed GitHub device activation page in Android Chrome, enter the one-time code, and approve the login. Never share the one-time code with anyone.

Then run:

```bash
gh auth setup-git
gh auth status
```

Do not create a Personal Access Token in a source file. Do not paste a token into a command that will be saved in shell history.

## 6. Initialize the repository

Check whether Git is already initialized:

```bash
git status
```

If it says this is not a Git repository:

```bash
git init
git branch -M main
```

Review ignore rules and status:

```bash
cat .gitignore
git status --short
```

Make sure `.env.local` and all real `.env` files are not listed as files to commit. Do not create or paste real secrets yet.

## 7. Create a private GitHub repository and push

The following creates a **private** repository named `bikin-prd-dengan-ai` under the currently authenticated GitHub account, adds `origin`, and pushes the initial commit:

```bash
git add .
git status --short
git diff --cached
git commit -m "chore: add BIKIN PRD DENGAN AI project specification"
gh repo create bikin-prd-dengan-ai --private --source=. --remote=origin --push
```

If the repository already exists, do not run the create command again. Instead inspect:

```bash
git remote -v
gh repo view
```

If no remote exists and you own the existing repository:

```bash
git remote add origin https://github.com/ramztzy630/bikin-prd-dengan-ai.git
git push -u origin main
```

Only use the URL above if the repository is actually named `bikin-prd-dengan-ai` under your account.

## 8. Open the project in Antigravity

From the project directory:

```bash
cd ~/projects/bikin-prd-dengan-ai
agy
```

If your Antigravity CLI uses a different launch syntax, follow its installed CLI help. The important part is to launch it with the working directory set to the repository.

Give the agent this first task:

> Read README.md, BRIEF.md, PRD.md, AGENTS.md, ARCHITECTURE.md, AI_INTEGRATION.md, DATA_MODEL.md, and SECURITY.md. Do not read or print any `.env` or credential files. First inspect the repository and git status. Then propose an implementation plan for Phase 0 only. Do not implement later phases until I approve.

The agent can use GitHub CLI only if it runs under the same Termux user account where `gh auth login` was completed. Do not assume a separate service user automatically has access to your GitHub credentials.

## 9. Add local environment variables safely

After the agent has created the app structure, create `.env.local` locally using a terminal text editor such as `nano`:

```bash
nano .env.local
```

Use the variable names from `.env.example`. Put the newly rotated CIORA key and your Supabase project values in this local file. Do not paste the key into chat or commit it.

Check that the ignore rule covers it:

```bash
git check-ignore -v .env.local
```

Expected: Git reports that `.env.local` is ignored. Do not display the file contents.

## 10. Branch, commit, push, and create a pull request

For each feature:

```bash
git switch -c feat/project-dashboard
```

After implementation:

```bash
git status --short
git diff
git add <intended-files>
git diff --cached
git commit -m "feat: add project dashboard"
git push -u origin feat/project-dashboard
gh pr create --base main --head feat/project-dashboard --title "feat: add project dashboard" --body "Implements the project dashboard. Includes relevant checks and known limitations."
```

Replace the branch, file paths, title, and description with the actual task. Never blindly use `git add .` if there may be local files or secrets.

View PR:

```bash
gh pr status
gh pr view
```

After review and merge, update main:

```bash
git switch main
git pull --ff-only
```

## 11. Important GitHub/Antigravity safety rules

- GitHub CLI authentication belongs to the Termux user that logged in.
- Antigravity must be launched from the repository directory to inspect the project files.
- A GitHub login does not mean every agent process has access if it runs under another OS user.
- Never give an agent a personal access token in its prompt.
- Use private repositories by default.
- Review diffs before commits and PRs.
- Never force-push or rewrite shared history without explicit approval.
- Never commit `.env`, `.env.local`, database dumps, private keys, or credential files.

## 12. Vercel deployment (after the app exists)

1. Sign in to Vercel.
2. Import the private `bikin-prd-dengan-ai` GitHub repository.
3. Select the Next.js framework preset.
4. Add environment variables in Vercel Project Settings → Environment Variables:
   - `CIORA_API_KEY` — newly rotated secret
   - `CIORA_BASE_URL` — `https://ciora.id/v1`
   - `CIORA_MODEL` — `go/gemini-3.8-flash`
   - `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL (public identifier)
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Supabase publishable key (public client key; protect data with RLS)
   - Any additional server-only variables documented by the implemented app.
5. Create a Supabase project and apply the checked-in migrations.
6. Configure Supabase Auth redirect URLs for the Vercel deployment and local development.
7. Deploy and test login, project ownership, AI planning, workflow save, and ZIP export.

Never add `CIORA_API_KEY` to a `NEXT_PUBLIC_` variable.
