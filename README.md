
# AUCTORA

AUCTORA is a modular AI workspace designed for personal productivity,
research, document intelligence, task management and business workflows.

## Architecture

- Frontend: HTML, CSS and JavaScript modules
- Static hosting: GitHub Pages
- Backend: Cloudflare Workers
- Database and authentication: Supabase
- AI provider: Anthropic Claude API
- Billing: Stripe Checkout and Stripe Billing

## Project structure

```text
AUCTORA/
├── index.html
├── styles.css
├── config.js
├── backend.js
├── script.js
├── favicon.svg
├── README.md
├── backend/
│   ├── package.json
│   ├── wrangler.toml
│   └── src/
└── database/
    └── schema.sql
```

## Security

- Never put API keys in frontend files.
- Keep provider secrets in server-side environment variables.
- Verify authentication on every protected API request.
- Verify Stripe webhook signatures.
- Do not trust subscription status supplied by the browser.
- Use database row-level security.
- Validate and limit user input.
- Require explicit approval for sensitive actions.

## Development status

The frontend is a preview until the backend is deployed and configured.

Authentication, AI responses, persistent data and real billing require
external service configuration.

## Billing

The initial subscription model is:

| Plan | Demonstration price |
|---|---:|
| Free | €0/month |
| Pro | €10/month |
| Business | €30/month |

These are proposed prices, not an active commercial offer.

Stripe test mode must be used before any real payment integration.
Never store card numbers or payment credentials in AUCTORA.

## Deployment

1. Publish the frontend through GitHub Pages.
2. Deploy the backend separately.
3. Configure server-side environment variables.
4. Configure Supabase authentication and database policies.
5. Configure the Anthropic API on the backend.
6. Configure Stripe test products and prices.
7. Register and verify Stripe webhooks.
8. Set the frontend API base URL.
9. Test authentication, permissions, AI requests and billing.
10. Review security before production deployment.

## Important

A successful frontend deployment does not mean that the backend,
authentication, AI provider or payment processing is operational.
