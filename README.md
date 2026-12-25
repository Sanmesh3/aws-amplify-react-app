# Audio Translator

A web app that translates speech. Sign in, upload an MP3, choose the source and target languages, and
get back translated audio with a transcript. Built for SJSU CS 218 (Spring 2021) by Team 4.

## How it works

```mermaid
flowchart LR
  App[React app] -->|sign in| Cognito
  App -->|upload and play audio| S3
  App -->|file list| AppSync --> DynamoDB
  App -->|start and check status| API[API Gateway] --> SF[Step Functions]
  SF -->|translated audio and transcript| S3
```

The `amplify/` folder defines sign-in, storage and the file database. The API Gateway endpoints and the
Step Functions state machine that does the translation are **not in this repo**; the app reaches them
through the settings in `.env`.

## Run it

You need Node 22.12 or later and access to the AWS account that hosts the backend.

```sh
npm install
npm install -g @aws-amplify/cli
amplify pull        # creates src/aws-exports.js
npm start           # http://localhost:3000
```

Without `src/aws-exports.js`, the app shows a setup message instead of the sign-in page.

| Command | What it does |
|---|---|
| `npm start` | Development server |
| `npm test` | Tests |
| `npm run lint` | ESLint |
| `npm run build` | Production build in `build/` |

## Settings

Defaults are in `.env`; override them in `.env.local`. These values end up in the browser, so never put
secrets in them.

| Variable | Purpose |
|---|---|
| `VITE_TRANSLATION_START_URL` | Endpoint that starts a translation |
| `VITE_TRANSLATION_STATUS_URL` | Endpoint that reports its status |
| `VITE_TRANSLATION_STATE_MACHINE_ARN` | State machine to run |
| `VITE_TRANSLATION_SEND_TOKEN` | `true` sends the user's Cognito ID token to both endpoints |

## Known limitations

- **Audio is shared between signed-in users.** Files are stored under `public/` in S3, where the
  translation backend reads them. Private storage needs a change in that backend too.
- **The translation endpoints may accept anonymous requests.** Add a Cognito authorizer to both, allow the
  `Authorization` header in CORS, then set `VITE_TRANSLATION_SEND_TOKEN=true`.
- Backend changes in `amplify/` only take effect after `amplify push`.
