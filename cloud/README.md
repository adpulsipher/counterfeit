# Shared factory

The website is only files, so it cannot remember anything for everyone. This small Cloudflare service does: it keeps the parts total, the makers' scores, the toys in the showroom and the votes. It fits in Cloudflare's free plan. Wi-Fi games do not use it. They share the factory of the computer that hosts them.

## Set it up

You need a free Cloudflare account. In this folder:

```
npm install
npx wrangler login
npx wrangler deploy
npx wrangler secret put ADMIN_KEY
```

1. `deploy` prints an address ending in `workers.dev`. Put it in `FACTORY_URL` in `src/config.ts`, without a slash at the end, and publish the site again.
2. `secret put` asks for the owner password. Choose a long one that you use nowhere else.
3. If your site is not at the address in `ALLOWED_ORIGINS` in `wrangler.jsonc`, change that and deploy again.

## Check the showroom

Open the `workers.dev` address with `/admin` on the end and type the owner password. You can remove a toy, put it back, or block its maker. A toy that people on three different connections report is hidden until you look at it.

## Limits

Each browser can add 80 games and 250 stamped gears a day, and enter one toy a week. Each internet connection has higher limits, because families and schools share one. Rude names are refused. Scores still come from players' browsers, so a determined cheater can add some fake parts.

It stores a scrambled ID for each browser, not names. Internet addresses are only used to count, are scrambled first, and are deleted after about a week.

## Work on it

`npx wrangler dev` runs it on your own computer. `npm run check` checks the types. The rules are in `src/factory/journal.ts`, which the game uses too.
