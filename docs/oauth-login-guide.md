# Implement Google and GitHub Login: Beginner's Guide

This is a hands-on guide to implementing the Google and GitHub login already
used by this project. Follow the steps in order. Each step explains:

- **What you need to do**
- **Code to add**
- **What the code does**
- **How it works**

The snippets are taken from the project and show the important working code.
Add them to the existing files named in each step; do not paste every snippet
into one file.

## Contents

1. [Create provider apps and configure credentials](#step-1-create-provider-applications-and-configure-credentials)
2. [Prepare the backend to read cookies](#step-2-prepare-the-backend-to-read-cookies)
3. [Add routes that start login](#step-3-add-routes-that-start-google-and-github-login)
4. [Build authorization URLs](#step-4-build-authorization-urls-in-the-service)
5. [Validate callback state](#step-5-validate-the-callback-state)
6. [Verify Google identity](#step-6-exchange-the-code-and-verify-google-identity)
7. [Verify GitHub identity](#step-7-exchange-the-code-and-verify-github-identity)
8. [Find or create the user](#step-8-find-or-create-a-user-and-save-the-provider-account)
9. [Create the app session](#step-9-create-the-app-session-and-return-to-react)
10. [Add buttons and run the app](#step-10-add-the-buttons-and-run-the-app)
    [Troubleshooting](#troubleshooting)

## What happens during OAuth login?

OAuth lets a person sign in with Google or GitHub without giving your
application their provider password. The provider sends the browser back with
a temporary authorization `code`. Your backend exchanges that code, verifies
the identity, and creates its own application session.

```text
1. User clicks "Continue with Google/GitHub"
2. Backend creates random state and redirects to provider
3. User approves the sign-in at the provider
4. Provider redirects to backend with a temporary code and state
5. Backend checks state and asks provider to verify the identity
6. Backend finds/creates user and sets its own session cookie
7. Backend redirects browser to frontend
```

The **client ID** identifies your application. The **client secret** proves
that a backend request comes from your application. Never place the secret or
provider access token in frontend code.

## Files you will work with

| File                                                                          | What it is for                                                                  |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [`server/src/auth/auth.controller.ts`](../server/src/auth/auth.controller.ts) | HTTP routes that start login and handle provider callbacks.                     |
| [`server/src/auth/auth.service.ts`](../server/src/auth/auth.service.ts)       | Provider requests, identity checks, database account linking, and app sessions. |
| [`server/prisma/schema.prisma`](../server/prisma/schema.prisma)               | Database models for users and provider accounts.                                |
| [`client/src/App.tsx`](../client/src/App.tsx)                                 | Google and GitHub buttons/links.                                                |
| [`server/src/main.ts`](../server/src/main.ts)                                 | Cookie parsing and credentialed CORS setup.                                     |

---

## Step 1: Create provider applications and configure credentials

### What you need to do

Create a Google OAuth client in Google Cloud Console and/or a GitHub OAuth App
in GitHub Developer Settings. Register the backend callback URLs with the
provider:

```text
Google: http://localhost:3000/auth/google/callback
GitHub: http://localhost:3000/auth/github/callback
```

Create `server/.env` and add the credentials for the providers you want to
enable.

### Code to add: `server/.env`

```dotenv
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:3000/auth/google/callback

GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret
GITHUB_CALLBACK_URL=http://localhost:3000/auth/github/callback

SESSION_SECRET=generate-a-random-secret-at-least-32-characters-long
FRONTEND_URL=http://localhost:5173
```

Only set credentials for providers you intend to use. The callback URL must
match the provider's registration exactly, including protocol, host, port, and
path. For production, use your HTTPS backend URL.

### What the code does

- `GOOGLE_CLIENT_ID` / `GITHUB_CLIENT_ID`: identifies your app to that provider.
- `*_CLIENT_SECRET`: authenticates backend requests to the provider.
- `*_CALLBACK_URL`: tells the provider which backend route receives the user.
- `SESSION_SECRET`: signs your application's own login session.
- `FRONTEND_URL`: tells the backend where to send the browser after login.

### How it works

The backend reads these variables using `process.env`. The client ID is
included in the provider login request. The secret is used only by the backend
when exchanging the temporary authorization code. `SESSION_SECRET` is separate
from both provider secrets; it is used to sign the cookie token for this app.

**Keep credentials private.** Do not commit `server/.env`, add secrets to React
code, or paste credential values into chat or tickets. Revoke and replace any
secret that becomes exposed.

---

## Step 2: Prepare the backend to read cookies

### What you need to do

Use cookie parsing so callback routes can read the temporary OAuth state cookie
and later requests can read the app's session cookie. Allow the frontend origin
to make credentialed requests.

### Code snippet: `server/src/main.ts`

```ts
import cookieParser from "cookie-parser";

app.enableCors({
  origin: process.env.FRONTEND_URL ?? "http://localhost:5173",
  methods: ["GET", "POST", "PATCH", "DELETE"],
  credentials: true,
});
app.use(cookieParser());
```

### What the code does

- `cookieParser()` makes cookies available as `request.cookies`.
- `credentials: true` allows the browser to send cookies to the backend.
- `origin` restricts which frontend is allowed to make credentialed requests.

### How it works

The OAuth provider redirects the browser to the backend, and the backend sets
cookies on its response. Later, the frontend requests the API with credentials
enabled, and the browser sends those cookies back. The configured frontend
origin must match the one used in the browser.

---

## Step 3: Add routes that start Google and GitHub login

### What you need to do

In `AuthController`, add a route for each provider. Each route should:

1. Generate a random `state`.
2. Save it in a short-lived, HTTP-only cookie.
3. Redirect the browser to the provider's authorization page.

### Code snippet: common cookie settings

```ts
private cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  };
}
```

### What the code does

It applies shared browser-cookie protections. The `secure` flag is enabled in
production, where the application should use HTTPS.

### Code snippet: start both provider flows

```ts
@Get('/google')
google(@Res() response: Response) {
  const state = randomBytes(32).toString('hex');
  response.cookie('google_oauth_state', state, {
    ...this.cookieOptions(),
    maxAge: 10 * 60 * 1000,
  });
  return response.redirect(this.authService.getGoogleAuthorizationUrl(state));
}

@Get('/github')
github(@Res() response: Response) {
  const state = randomBytes(32).toString('hex');
  response.cookie('github_oauth_state', state, {
    ...this.cookieOptions(),
    maxAge: 10 * 60 * 1000,
  });
  return response.redirect(this.authService.getGitHubAuthorizationUrl(state));
}
```

The controller needs these imports:

```ts
import {
  BadRequestException,
  Controller,
  Get,
  Query,
  Req,
  Res,
} from "@nestjs/common";
import { randomBytes, timingSafeEqual } from "crypto";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";
```

These are the OAuth-related imports. Keep imports already needed by other
controller routes.

The controller's base path is `auth`. Keep the methods below inside this
controller class:

```ts
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // Add the Google and GitHub route methods here.
}
```

`@Get('/github')` inside this class becomes the full URL `/auth/github`.

### What the code does

The routes save one random value in the browser and pass the same value to
their matching service method. Then they redirect the browser to Google or
GitHub.

### How it works

Google and GitHub are separate login flows, so they use separate state-cookie
names. The random value connects the browser that started login to the browser
that returns from the provider. The short expiry prevents an unused login
attempt from remaining valid indefinitely.

---

## Step 4: Build authorization URLs in the service

### What you need to do

Add one service method for each provider. Each method creates the URL the
browser visits to request permission to read the user's identity.

The project already has the Google OAuth library installed. Import it in
`auth.service.ts`:

```ts
import { InternalServerErrorException } from "@nestjs/common";
import { OAuth2Client } from "google-auth-library";
```

### Code snippet: Google authorization URL

```ts
getGoogleAuthorizationUrl(state: string) {
  return this.googleOAuthClient().generateAuthUrl({
    access_type: 'online',
    prompt: 'select_account',
    scope: ['openid', 'email', 'profile'],
    state,
  });
}
```

The `googleOAuthClient()` helper uses the ID, secret, and callback URL:

```ts
private googleClientId() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw new InternalServerErrorException(
      'GOOGLE_CLIENT_ID is not configured',
    );
  }
  return clientId;
}

private googleOAuthClient() {
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientSecret) {
    throw new InternalServerErrorException(
      'GOOGLE_CLIENT_SECRET is not configured',
    );
  }
  return new OAuth2Client(
    this.googleClientId(),
    clientSecret,
    process.env.GOOGLE_CALLBACK_URL ??
      'http://localhost:3000/auth/google/callback',
  );
}
```

### What the Google code does

It asks Google for the user's OpenID identity, email, and basic profile. The
`prompt` option asks the user to choose an account.

### How it works

`google-auth-library` creates Google's authorization URL using the configured
client ID and callback. After the user approves, Google returns to that
callback with a temporary code and the same `state`.

### Code snippet: GitHub authorization URL

```ts
getGitHubAuthorizationUrl(state: string) {
  const url = new URL('https://github.com/login/oauth/authorize');
  url.searchParams.set('client_id', this.githubClientId());
  url.searchParams.set('redirect_uri', this.githubCallbackUrl());
  url.searchParams.set('scope', 'read:user user:email');
  url.searchParams.set('state', state);
  return url.toString();
}
```

The service needs these helpers to read GitHub's ID, secret, and callback URL:

```ts
private githubClientId() {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    throw new InternalServerErrorException(
      'GITHUB_CLIENT_ID is not configured',
    );
  }
  return clientId;
}

private githubClientSecret() {
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  if (!clientSecret) {
    throw new InternalServerErrorException(
      'GITHUB_CLIENT_SECRET is not configured',
    );
  }
  return clientSecret;
}

private githubCallbackUrl() {
  return (
    process.env.GITHUB_CALLBACK_URL ??
    'http://localhost:3000/auth/github/callback'
  );
}
```

### What the GitHub code does

It creates GitHub's authorization URL. `read:user` requests the profile;
`user:email` allows the backend to request private email addresses.

### How it works

The browser follows the URL to GitHub. After approval, GitHub redirects the
browser to the registered callback URL with `code` and `state`.

---

## Step 5: Validate the callback state

### What you need to do

Add callback routes to `AuthController`. Before exchanging a code, confirm that
the browser returned the same state value saved at the start of login.

### Code snippet: complete GitHub callback

```ts
@Get('/github/callback')
async githubCallback(
  @Query('code') code: string | undefined,
  @Query('state') state: string | undefined,
  @Req() request: Request,
  @Res() response: Response,
) {
  const expectedState = request.cookies?.github_oauth_state;
  const stateBytes = Buffer.from(state ?? '');
  const expectedStateBytes = Buffer.from(expectedState ?? '');
  if (
    !code ||
    !state ||
    !expectedState ||
    stateBytes.length !== expectedStateBytes.length ||
    !timingSafeEqual(stateBytes, expectedStateBytes)
  ) {
    throw new BadRequestException('Invalid GitHub OAuth state');
  }

  response.clearCookie('github_oauth_state', this.cookieOptions());
  const { sessionToken } = await this.authService.signInWithGitHub(code);
  response.cookie('user_session', sessionToken, {
    ...this.cookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  response.clearCookie('guest_session', this.cookieOptions());

  const frontendUrl = new URL(
    process.env.FRONTEND_URL ?? 'http://localhost:5173',
  );
  frontendUrl.searchParams.set('auth', 'success');
  return response.redirect(frontendUrl.toString());
}
```

For Google, use the same method shape but change the route to
`/google/callback`, cookie name to `google_oauth_state`, error text to Google,
and service call to `signInWithGoogle(code)`.

The complete Google callback looks like this:

```ts
@Get('/google/callback')
async googleCallback(
  @Query('code') code: string | undefined,
  @Query('state') state: string | undefined,
  @Req() request: Request,
  @Res() response: Response,
) {
  const expectedState = request.cookies?.google_oauth_state;
  const stateBytes = Buffer.from(state ?? '');
  const expectedStateBytes = Buffer.from(expectedState ?? '');
  if (
    !code ||
    !state ||
    !expectedState ||
    stateBytes.length !== expectedStateBytes.length ||
    !timingSafeEqual(stateBytes, expectedStateBytes)
  ) {
    throw new BadRequestException('Invalid Google OAuth state');
  }

  response.clearCookie('google_oauth_state', this.cookieOptions());
  const { sessionToken } = await this.authService.signInWithGoogle(code);
  response.cookie('user_session', sessionToken, {
    ...this.cookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  response.clearCookie('guest_session', this.cookieOptions());

  const frontendUrl = new URL(
    process.env.FRONTEND_URL ?? 'http://localhost:5173',
  );
  frontendUrl.searchParams.set('auth', 'success');
  return response.redirect(frontendUrl.toString());
}
```

### What the code does

It rejects a missing code or an invalid state. For a valid callback, it clears
the one-time state cookie, asks `AuthService` to verify the identity, saves the
app's session cookie, clears any guest cookie, and redirects to the frontend.

### How it works

The state was randomly generated before redirecting to the provider. A
matching value shows that this browser started the login flow. The length check
is necessary because `timingSafeEqual` throws if the two buffers have different
lengths. Clear the state cookie after successful validation so it cannot be
reused.

---

## Step 6: Exchange the code and verify Google identity

### What you need to do

In `AuthService`, exchange Google's temporary code for tokens, verify the ID
token, then require a provider ID and verified email.

Import the exception used for invalid provider responses:

```ts
import { UnauthorizedException } from "@nestjs/common";
```

### Code snippet

```ts
async signInWithGoogle(code: string) {
  const oauthClient = this.googleOAuthClient();
  const { tokens } = await oauthClient.getToken(code);
  if (!tokens.id_token) {
    throw new UnauthorizedException('Google did not return an ID token');
  }

  const ticket = await oauthClient.verifyIdToken({
    idToken: tokens.id_token,
    audience: this.googleClientId(),
  });
  const profile = ticket.getPayload();
  if (!profile?.sub || !profile.email || profile.email_verified !== true) {
    throw new UnauthorizedException(
      'A verified Google account is required to sign in',
    );
  }

  return this.signInWithOAuthAccount(
    'GOOGLE',
    profile.sub,
    profile.email,
    profile.name,
  );
}
```

### What the code does

It exchanges the authorization code, verifies Google's signed ID token, checks
that the email is verified, and sends the verified profile to shared account
logic.

### How it works

`profile.sub` is Google's stable ID for this account. It is a better account
identifier than a display name, because the user can change their name. The
`audience` check makes sure the ID token was issued for this application's
Google client ID.

---

## Step 7: Exchange the code and verify GitHub identity

### What you need to do

GitHub OAuth Apps do not return an OpenID ID token. Exchange the code for an
access token, use that token to request the profile and emails, and accept only
a verified primary email.

This project targets Node.js 20+, which provides the global `fetch` and
`Response` APIs used below; no extra HTTP package is needed.

### Code snippet

```ts
async signInWithGitHub(code: string) {
  const tokenResponse = await fetch(
    'https://github.com/login/oauth/access_token',
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: this.githubClientId(),
        client_secret: this.githubClientSecret(),
        code,
        redirect_uri: this.githubCallbackUrl(),
      }),
    },
  );
  if (!tokenResponse.ok) {
    this.throwGitHubRequestError(tokenResponse);
  }

  const tokenPayload: unknown = await tokenResponse.json();
  if (
    !tokenPayload ||
    typeof tokenPayload !== 'object' ||
    typeof (tokenPayload as Record<string, unknown>).access_token !== 'string'
  ) {
    throw new UnauthorizedException('GitHub authorization failed');
  }
  const accessToken = (tokenPayload as { access_token: string }).access_token;
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${accessToken}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };

  const profileResponse = await fetch('https://api.github.com/user', {
    headers,
  });
  if (!profileResponse.ok) {
    this.throwGitHubRequestError(profileResponse);
  }
  const profile: unknown = await profileResponse.json();
  if (!isGitHubUser(profile)) {
    throw new UnauthorizedException('GitHub account could not be verified');
  }

  const emailsResponse = await fetch('https://api.github.com/user/emails', {
    headers,
  });
  if (!emailsResponse.ok) {
    this.throwGitHubRequestError(emailsResponse);
  }
  const emailPayload: unknown = await emailsResponse.json();
  const primaryEmail = Array.isArray(emailPayload)
    ? emailPayload
        .filter(isGitHubEmail)
        .find((email) => email.primary && email.verified)
    : undefined;
  if (!primaryEmail) {
    throw new UnauthorizedException(
      'A verified primary GitHub email is required to sign in',
    );
  }

  return this.signInWithOAuthAccount(
    'GITHUB',
    String(profile.id),
    primaryEmail.email,
    profile.name ?? profile.login,
  );
}
```

### Code snippet: validate GitHub API data

The service also needs these types and validation helpers. Put them near the
top of `auth.service.ts`, before the `AuthService` class:

```ts
interface GitHubUser {
  id: number;
  login: string;
  name: string | null;
}

interface GitHubEmail {
  email: string;
  primary: boolean;
  verified: boolean;
}

function isGitHubUser(value: unknown): value is GitHubUser {
  if (!value || typeof value !== "object") return false;
  const user = value as Record<string, unknown>;
  return (
    typeof user.id === "number" &&
    typeof user.login === "string" &&
    (typeof user.name === "string" || user.name === null)
  );
}

function isGitHubEmail(value: unknown): value is GitHubEmail {
  if (!value || typeof value !== "object") return false;
  const email = value as Record<string, unknown>;
  return (
    typeof email.email === "string" &&
    typeof email.primary === "boolean" &&
    typeof email.verified === "boolean"
  );
}
```

The service also needs a helper for failed HTTP responses:

```ts
private throwGitHubRequestError(response: Response): never {
  if ([400, 401, 403].includes(response.status)) {
    throw new UnauthorizedException('GitHub authorization failed');
  }
  throw new InternalServerErrorException(
    'Unable to verify the GitHub account',
  );
}
```

### What the helper code does

It checks unknown JSON responses from GitHub before accessing their fields,
which lets TypeScript know whether a profile or email has the expected shape.

### How it works

`response.json()` does not guarantee that the server returned the shape you
expected. These functions check each required field at runtime and return
`true` only for valid profile/email objects.

### What the code does

It exchanges the code for an access token, fetches the GitHub profile and
email list, selects a verified primary email, then passes that identity to the
shared account logic.

### How it works

The access token is sent only in backend-to-GitHub requests; it is never
returned to React or used as the app's login cookie. A profile can hide its
email, which is why the app requests `user:email`. The app rejects login if
GitHub does not report a verified primary email.

---

## Step 8: Find or create a user and save the provider account

### What you need to do

Both providers should use the same database logic after identity verification:

1. Look up an account by provider and provider-specific ID.
2. If found, use the user linked to that account.
3. If not found, find/create a user by verified email and add the provider
   account.

### Code snippet

```ts
private async signInWithOAuthAccount(
  provider: 'GOOGLE' | 'GITHUB',
  providerAccountId: string,
  email: string,
  name?: string,
) {
  const existingAccount = await this.prisma.account.findUnique({
    where: {
      provider_providerAccountId: { provider, providerAccountId },
    },
  });

  const user = existingAccount
    ? await this.prisma.user.update({
        where: { id: existingAccount.userId },
        data: { name, email },
      })
    : await this.prisma.$transaction(async (transaction) => {
        const linkedUser = await transaction.user.upsert({
          where: { email },
          update: { name },
          create: { email, name },
        });
        await transaction.account.create({
          data: { provider, providerAccountId, userId: linkedUser.id },
        });
        return linkedUser;
      });

  return {
    sessionToken: this.createUserSessionToken(user.id),
    user: { id: user.id, name: user.name, email: user.email },
  };
}
```

### What the code does

It reuses the existing application user when the same provider account signs
in again. For a new provider account, it creates or finds a user by verified
email and links the provider ID to that user.

### How it works

The database stores the provider name and provider's account ID separately
from the user's email. This means a changed email or display name does not
change which provider account is recognized. If Google and GitHub report the
same verified email, they can be linked to the same user. The Prisma schema
allows multiple provider accounts for one user.

### Database schema and migration

The provider enum and account relation need to exist in Prisma:

```prisma
enum AccountProvider {
  GOOGLE
  LINKEDIN
  GITHUB
}

model User {
  id              String   @id @default(uuid()) @db.Uuid
  name            String?
  email           String?  @unique
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  accounts        Account[]
  resumes         Resume[]
  jobDescriptions JobDescription[]
}

model Account {
  id                String          @id @default(uuid()) @db.Uuid
  userId            String          @db.Uuid
  provider          AccountProvider
  providerAccountId String
  createdAt         DateTime        @default(now())
  user              User            @relation(fields: [userId], references: [id])

  @@index([userId])
  @@unique([provider, providerAccountId])
}
```

The project already has a migration that permits more than one provider
account per user. From the `server` directory, apply pending migrations with:

```bash
npx prisma migrate dev
```

---

## Step 9: Create the app session and return to React

### What you need to do

Once the user is identified, create an app-owned signed session. Save it in an
HTTP-only cookie, remove the guest cookie, and redirect the browser back to the
frontend.

### Code snippet: issue the session cookie

```ts
response.cookie("user_session", sessionToken, {
  ...this.cookieOptions(),
  maxAge: 7 * 24 * 60 * 60 * 1000,
});
response.clearCookie("guest_session", this.cookieOptions());

const frontendUrl = new URL(
  process.env.FRONTEND_URL ?? "http://localhost:5173",
);
frontendUrl.searchParams.set("auth", "success");
return response.redirect(frontendUrl.toString());
```

The session token itself is signed on the backend:

```ts
const USER_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

private createUserSessionToken(userId: string) {
  const payload = Buffer.from(
    JSON.stringify({
      userId,
      expiresAt: Math.floor(Date.now() / 1000) + USER_SESSION_TTL_SECONDS,
    }),
  ).toString('base64url');
  const signature = this.signSessionPayload(payload).toString('base64url');
  return `${payload}.${signature}`;
}

private signSessionPayload(payload: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new InternalServerErrorException(
      'SESSION_SECRET must be configured with at least 32 characters',
    );
  }
  return createHmac('sha256', secret).update(payload).digest();
}
```

Add `createHmac` to the `crypto` imports and
`InternalServerErrorException` to the NestJS imports.

### What the code does

The backend creates a seven-day app session, places it in the browser cookie,
clears guest access, and returns the user to the configured frontend.

### How it works

The browser sends `user_session` on later credentialed API calls. The backend
checks the signature and expiry to validate the session. `httpOnly` prevents
browser JavaScript from reading the cookie; `secure` is enabled in production
so it is sent only over HTTPS. This cookie is separate from any provider token.

---

## Step 10: Add the buttons and run the app

### What you need to do

Add links in React that point to the backend routes, then run both servers.

### Code snippet

Define the backend address outside the component:

```ts
const API_BASE_URL = "http://localhost:3000";
```

Then add these links inside the component's JSX:

```tsx
<a href={`${API_BASE_URL}/auth/google`}>Continue with Google</a>
<a href={`${API_BASE_URL}/auth/github`}>Continue with GitHub</a>
```

The frontend must include cookies when checking whether login succeeded:

```ts
const response = await fetch(`${API_BASE_URL}/auth/status`, {
  credentials: "include",
});
const status = await response.json();
```

Run the app from the repository root:

```bash
make
```

### What the code does

The links start the matching provider flow. `make` starts the NestJS backend
and Vite frontend together. The status request asks the backend whether this
browser has an app session.

### How it works

After provider approval, the backend redirects to `FRONTEND_URL` and sets
`user_session`. The `credentials: 'include'` option tells the browser to send
that cookie with the `/auth/status` request.

## Troubleshooting

| Problem                                            | What to check                                                                          |
| -------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `*_CLIENT_ID is not configured`                    | Add that provider's client ID to `server/.env`.                                        |
| `*_CLIENT_SECRET is not configured`                | Add the provider's secret to `server/.env`; never put it in React code.                |
| Provider reports callback mismatch                 | Match protocol, host, port, and path exactly.                                          |
| `Invalid ... OAuth state`                          | Keep cookies enabled and start sign-in through the app so the state cookie is created. |
| `SESSION_SECRET must be configured...`             | Set a random session secret of at least 32 characters.                                 |
| GitHub requires a verified primary email           | Verify a primary email on GitHub and request the `user:email` scope.                   |
| Database reports a duplicate user/account relation | Apply the migration that allows multiple provider accounts per user.                   |
| Browser returns but appears signed out             | Check cookie parsing, credentialed CORS, backend origin, and `FRONTEND_URL`.           |
