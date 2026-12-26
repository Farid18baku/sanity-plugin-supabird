# sanity-plugin-supabird

Share any Sanity document to [SupaBird](https://supabird.io), your social media growth agent, as a draft or a scheduled post. Adds a **Share to SupaBird** document action and a **SupaBird** tool to your Studio.

- Save the document's text as a SupaBird **draft** (nothing is posted), or
- **Schedule** it for your next free posting slot, or for a date and time you pick.
- Pick the networks (X, LinkedIn, Threads, Bluesky) and, if your account has several social sets, the set.
- The SupaBird tool shows the connected account, your scheduled posts and your drafts.

Works with Sanity Studio v6 and v7. SupaBird is a paid app with a free trial; there is no free plan.

## Install

```sh
npm install sanity-plugin-supabird
```

```ts
// sanity.config.ts
import {defineConfig} from 'sanity'
import {supabird} from 'sanity-plugin-supabird'

export default defineConfig({
  // ...
  plugins: [supabird()],
})
```

## Connect your SupaBird account

1. In the SupaBird app open **Profile, API & Apps** and create an API key (`sb_live_...`).
2. In the Studio open the **SupaBird** tool, paste the key and press **Save key**. It shows "Connected as ..." when it works.

The key is kept in your browser (`localStorage`), never in the dataset. To set it for everyone in code, pass `apiKey` in the config (it then ships in the Studio's JavaScript, so only do this for a Studio behind login).

## Use it

Open any document, open the actions menu and choose **Share to SupaBird**. The dialog is prefilled with the document's title and first body field (`text`, `body`, `content`, `excerpt`, `description` or `summary`; Portable Text is flattened to plain text). Edit it, choose networks and when, and press **Save draft** or **Schedule**.

## Options

```ts
supabird({
  apiKey: 'sb_live_...',                // optional, see above
  documentTypes: ['post', 'article'],  // show the action only on these types (default: all)
  networks: ['x', 'linkedin'],         // ticked by default (default: ['x'])
  socialSet: 'my-brand',               // social set name, id or handle (needed with several sets)
  textField: 'tagline',                // use one field as the post text
  getText: (doc) => `${doc.title}`,    // or build the text yourself (overrides textField)
  getUrl: (doc) => `https://example.com/blog/${doc.slug?.current}`, // link added to the text
  baseUrl: 'https://api.supabird.io',  // default
})
```

## API client

The plugin also exports the small client it uses:

```ts
import {createSupaBirdClient} from 'sanity-plugin-supabird'

const api = createSupaBirdClient({apiKey: 'sb_live_...'})
await api.createDraft({text: 'Hello', networks: ['x']})
await api.schedulePost({text: 'Hello'}, {nextSlot: true})
```

It talks to the [SupaBird REST API](https://api.supabird.io/v1/docs) (`/v1/drafts`, `/v1/posts`, `/v1/posts/scheduled`, `/v1/me`, `/v1/social-sets`), follows long calls (`202` + job id), and turns errors into plain messages.

## Develop & test

```sh
npm install --legacy-peer-deps
npm test          # vitest: API client, text extraction, dialog, tool, action
npm run build     # plugin-kit verify + pkg-utils build
```

See [Testing a plugin in Sanity Studio](https://github.com/sanity-io/plugins/tree/main/packages/@sanity/plugin-kit#testing-a-plugin-in-sanity-studio) for `npm run link-watch`.

## License

[MIT](LICENSE) © SupaBird
