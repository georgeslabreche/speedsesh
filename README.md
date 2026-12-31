# Track Finder

A static website that helps runners find the closest running track and the closest track run group. It covers cities in the United States, Europe, South America, Africa and Asia.

Open the site: https://georgeslabreche.github.io/track-finder/

## Data

Track locations come from OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright).

## License

The code, design and text are all rights reserved. The track data, club logos and fonts have their own terms. See [LICENSE](LICENSE).

## Development

Node.js 22.23.4 or later is necessary.

```sh
npm install
npm run dev
```

Run `npm run check`, `npm test` and `npm run build` before you open a pull request. Each change needs a GitHub issue. Pull requests are squash merged.

## Publish

Each merge to `main` starts the `Publish` workflow. It checks, tests and builds the site and then publishes it on GitHub Pages.
