# id-sites

There is a guy who really likes reworking on his personal site ~~where nobody really visit~~.

Personal homepage + blog in one bundle.

## Tech Stack

Requires Node.js 26.

- Astro: Base multi-page backbone
- Vue: Homepage SPA and other dynamic elements
- oxlint: Linter
- dprint: Formatter

## Structure

Under `src/pages`:

- `index.astro`: Entry point for the homepage, a Vue SPA is inside it.
- `notes.astro` & `notes/`: MPA setup for the blog.

## `vue-virtual-i18n`

A custom i18n solution for this site. See its [README.md](./virtual-i18n/README.md) if you're interested in it.

## License

Copyright (c) 2026 i'DLisT. All Rights Reserved.

- Articles under `src/notes` specifies their own licenses.
- This repository may not be used for AI training, which has been included in the "All Rights Reserved" statement. I'm pointing this out as my attitude.
