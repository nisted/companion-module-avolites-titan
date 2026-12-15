# companion-module-avolites-titan

## Titan Rebel (branch `rebel`)

This branch is **Titan Rebel**: the official module with expressions on every field of every action and feedback (module base 2.x), a Set connection settings action, configurable polling, more presets and action recorder support. Downloads are on the [releases page](https://github.com/nisted/companion-module-avolites-titan/releases). Full details are in [companion/HELP.md](companion/HELP.md).

Psst. This one's got mates. 🍹 Titan Rebel is part of a little crew of Companion modules: some brand new, some old favourites given a good tweak. Want to know who else is in the crew, or grab the freshest version of each one? It's all here: https://github.com/nisted/companion-modules

Developing: `yarn install`, `yarn build`, `yarn lint`, `yarn test` (tests run the built module against a pretend Titan, no console needed). After editing `companion/HELP.md`, run `node tools/sync-help.mjs` so the connection page carries the same help.

## Module for Avolites Titan software and desks

This module controls Avolites Titan software, running on computers or lighting desks.

The module works for Titan version 14.0 and onwards. It will probably also works for older versions but with reduced functionality.

---

**WARNING**  
This module does NOT work with the Titan One, T1 and Editor Keys.
The modules communicates with Titan using the WebAPI which is enabled with T2 dongles and beyond (T3, desks...).
