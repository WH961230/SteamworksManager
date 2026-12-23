# ProjectManager private cloud deployment

The app keeps its local Node mode for development. Cloud mode serves the Vite build and API from one Cloudflare Worker, stores the workspace in D1, and restricts access to one GitHub account ID.

## Prepare the private repository

1. Create a **private** GitHub repository and push this project to its `main` branch. Do not commit `.env`, browser exports, API keys, or other private Steamworks data.
2. Create a Cloudflare D1 database named `projectmanager`. Replace the placeholder `database_id` in `wrangler.jsonc` with the database ID shown in Cloudflare.
3. Create a Cloudflare API token for Workers deployment. In the private GitHub repository settings, add Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
4. Create a GitHub OAuth App. Its callback URL must be `https://projectmanager.<your-workers-subdomain>.workers.dev/api/auth/callback`. The OAuth app does not need repository permissions.
5. In Cloudflare Worker settings, add these secrets and variables.
   - Secret `GITHUB_CLIENT_ID` with the OAuth App client ID
   - Secret `GITHUB_CLIENT_SECRET` with the OAuth App client secret
   - Secret `ALLOWED_GITHUB_ID` with your numeric GitHub user ID
   - Optional secret `STEAMWORKS_PUBLISHER_KEY`
   - Optional secret `STEAMWORKS_FINANCIAL_KEY`
   - Optional text variable `WORKSPACE_NAME`
6. The numeric GitHub user ID is visible at `https://api.github.com/users/<your-github-username>` in the `id` field.
7. Never put API values in the repository, `.env` files, frontend variables, build logs, or chat. The Publisher and Financial keys belong in Cloudflare Worker Secrets.

## First database setup

With Wrangler authenticated to the correct Cloudflare account, run:

```powershell
npx wrangler login
npx wrangler d1 migrations apply projectmanager --remote
```

This migration is applied once. GitHub Actions deploys on every push to `main` and does not reset the database.

## First publish

After setting the D1 ID and Worker secrets:

```powershell
npm ci
npm run build
npx wrangler deploy
```

Then open the `workers.dev` URL. GitHub login redirects back to the Worker. Only the GitHub account matching `ALLOWED_GITHUB_ID` can enter. The private repository protects source code, while Worker login protects runtime project data.

## Import current browser data

Before deployment, open the local app and use **导出备份** in the workspace toolbar. The file includes the current browser's editable development projects and paid-out setting. After deployment, sign in to the Worker URL, choose **导入备份**, select that file, and wait for **已与云端同步**. Keep a copy outside GitHub.

## Steamworks keys

Cloud mode does not accept keys from the browser. Add Publisher and Financial API keys as Worker Secrets. When the Publisher key is configured, the Steamworks screen connects automatically. Financial functions are enabled when the Financial key secret exists.

Steamworks history is fetched in pages. Each day's result is cached, failed or oversized day responses are rejected, and an incomplete full-history sync reports an error rather than presenting partial totals as complete. Free Worker limits may still constrain unusually large partner reports or daily usage.

## Security and storage

- D1 stores the workspace, login sessions, API response cache, OAuth state and rate-limit counters.
- GitHub OAuth requests no repository scopes. Its access token is used only by the Worker to verify the GitHub user ID and is not retained.
- Steamworks keys are Worker secrets. They are never stored in D1 or returned to the browser. Steamworks data requests pass through your Cloudflare Worker.
- The browser retains a recovery cache. The toolbar shows unsaved state, warns on page exit, and supports export, conflict reload and retry.
- D1 Free is not a backup system. Download regular workspace exports and keep them outside the repository.
- Login sessions expire after eight hours. Review Cloudflare's current free-plan quotas before relying on the deployment.
