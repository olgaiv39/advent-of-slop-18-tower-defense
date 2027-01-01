# The Midnight Bloom

*Sixty Seconds Until a Miracle*

A nonviolent Christmas tower defense game, made for [Advent of AI Slop, Day 18](https://advent-of-slop.quesma.com/day/18/). [Play The Midnight Bloom](https://olgaiv39.github.io/advent-of-slop-18-tower-defense/).

Choose seeds and plant them in the brass rings. Sunflowers gather sunlight, Ember Roses warm individual spirits, Lavender slows them, and Moon Orchids warm everyone within reach. Hold the conservatory for sixty active seconds. A flower that reaches zero warmth freezes; a flower that survives blossoms at midnight and unlocks a downloadable Christmas postcard.

Use a mouse, touch, or the keyboard. Keys 1–4 select seeds, Tab moves between controls, and Escape pauses or resumes. The game also pauses when the tab is hidden. Sound is optional.

## Development

Use the Node version in `.nvmrc` and the package manager version in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
node --test tests/garden.test.mjs
```

A fixed-step TypeScript garden model drives one Canvas 2D scene. The environment is a local WebP, with plant silhouettes, the flower, sprites, snow, and bloom effects drawn independently. The postcard is composited and encoded in the browser. The inherited GitHub Actions workflow publishes the static Vite build.

## Sources and how it was made

- The conservatory is an original illustration made for this game with OpenAI’s built-in image generation tool and stored at `public/art/conservatory.webp`. Its prompt called for a complete antique brass snow globe, a lantern-lit Victorian iron-and-glass conservatory, and an open, obliquely viewed garden floor in a midnight-blue, emerald, and antique-gold watercolor storybook style.
- The [Advent starter](https://github.com/QuesmaOrg/advent-of-slop-template) supplies the badge, share menu, and publishing workflow. The game uses system fonts and original procedural Web Audio chimes.
- Built with OpenAI GPT-6 in the Codex harness. The image model identifier and exact token usage were unavailable.

## Docker

Run `docker compose up --build` to serve the production build locally. See the [Docker guide](docs/docker.md) for the port, development and validation commands.

## Simulation timing

The Garden owns its 60 Hz simulation clock. Fractional elapsed time carries forward until a full tick, and a single update can process at most the 3,600 ticks in the authored night. Each tick preserves the existing order for spawning, movement, planting effects and terminal outcomes. Visual frames and paused or hidden time do not determine event order.

Sunflowers settle every 240 simulation ticks after planting. Multiple plants due
on a tick pay in bed order before the next placement can spend that sunlight.
