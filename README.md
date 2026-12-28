# Teleport

A lightweight URL shortener built on Cloudflare Workers and Workers KV.

## Features

- Short links generated with six random characters
- Optional custom aliases (3–40 letters, numbers, hyphens or underscores)
- HTTP 302 redirects
- Duplicate alias protection
- Responsive dark interface
- Destination URL validation (HTTP and HTTPS only)

## Deploy

1. Install Node.js and Wrangler:
   `npm install -g wrangler`
2. Sign in:
   `wrangler login`
3. Create the KV namespace:
   `wrangler kv namespace create TELEPORT_LINKS`
4. Copy the returned namespace ID into `wrangler.toml`, replacing `REPLACE_WITH_KV_NAMESPACE_ID`.
5. Deploy:
   `wrangler deploy`
6. In Cloudflare, attach the custom domain `teleport.us.ci` to this Worker. The domain must be in a Cloudflare zone you control and have DNS configured to Cloudflare.

## Local development

`wrangler dev`

## API

- `POST /api/links` with JSON `{"url":"https://example.com","alias":"optional-name"}`
- `GET /:alias` redirects to the stored destination
- `GET /api/health` returns service status

**Important:** This project requires a Cloudflare Worker and a KV namespace. GitHub Pages alone cannot persist newly-created short links or perform server-side redirects.
