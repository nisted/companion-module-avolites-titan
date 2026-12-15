## Titan Rebel 3.1.2-rebel.2

Playback names, pictures and level nudging.

- **Playback level up/down** action: moves a playback's level by a step (default 5%) from wherever it is now, so it stays in step with the desk. Every field takes expressions.
- **Playback variables**, one set per playback on the console: `playback_<user number>_legend` (its name), `_active` (1/0) and `_picture` (base64 PNG).
- **Playback active** feedback: on while a playback is active.
- **New presets**, made from the console's playbacks:
  - **Playback legends**: the playback's picture if it has one, otherwise its name; purple while active.
  - **Playback levels**: a rotary button (left -5%, right +5%) and +5% / -5% buttons per playback, with the same look.
  - **Playback levels, any playback**: the same with User number 1 to change.
- Pictures now work on Companion 5 out of the box in these presets (an Image element fed from the picture variable). Help explains how to set up the Get image legend of playback feedback by hand.
- A palette or group with the same user number can no longer take a playback's picture.
- Presets are only rebuilt when playbacks are added, renamed or given a picture, not every time one goes active.

Install: download `avolites-titan-3.1.2-rebel.2.tgz` below and import it on Companion's Modules page. Needs Companion 5. The level steps haven't been tried on a console yet.

Psst. This one's got mates. 🍹 Titan Rebel is part of a little crew of Companion modules: some brand new, some old favourites given a good tweak. Want to know who else is in the crew, or grab the freshest version of each one? It's all here: https://github.com/nisted/companion-modules
