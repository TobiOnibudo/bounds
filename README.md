# Bounds

Bounds is a safety layer for investment decisions. It connects to a portfolio, lets someone define their own guardrails, and gives every proposed trade a clear **Accepted** or **Blocked** result.

It is a shadow-mode application: Bounds can inspect and simulate, but it never places a real order and is not investment advice.

**Live submission:** [bounds-ashen.vercel.app](https://bounds-ashen.vercel.app)

**Interactive demo:** [bounds-ashen.vercel.app/demo](https://bounds-ashen.vercel.app/demo)

## What it does

- Checks a specific trade directly against deterministic guardrails—no AI interpretation in the approval step.
- Uses AI only when someone asks for a portfolio-level suggestion.
- Supports named policy profiles for different investing styles or accounts.
- Explains which guardrail blocked a trade.
- Simulates the effect on the portfolio before anything is considered.
- Keeps a decision history so past results can be reviewed later.
- Includes a public interactive demo that works without connecting a brokerage account.

## Try the experience

Open `/demo` to test the policy engine with sample data. Try `AAPL` with a small order for an accepted result, then try `GME` or an order above `$1,000` for a blocked result.

The authenticated experience adds a connected SnapTrade portfolio, editable policy profiles, portfolio suggestions, simulations, and immutable decision records.

## How Bounds decides

```text
Specific trade ───────────────→ deterministic guardrails ─→ Accepted / Blocked
Portfolio review → AI proposal → deterministic guardrails ─→ Accepted / Blocked
```

AI can suggest an idea, but it cannot authorize one. Missing or stale information causes Bounds to fail closed.

## Run it locally

You will need Node.js 20.9+, pnpm 9, and Docker Desktop.

```bash
pnpm install
pnpm db:local:up
cp .env.example .env.local
pnpm db:local:migrate
pnpm dev
```

Then open `http://127.0.0.1:3000`. The landing page and `/demo` work without provider credentials.

## Deploy it

The project is configured for Vercel and Neon Postgres. See [Deploying to Vercel](docs/DEPLOYMENT.md) for the complete checklist.

## More documentation

- [Local development](docs/DEVELOPMENT.md)
- [Deploying to Vercel](docs/DEPLOYMENT.md)
- [Architecture and safety model](docs/ARCHITECTURE.md)

## License

[MIT](LICENSE)
