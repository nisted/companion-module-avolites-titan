## Titan Rebel 3.1.2-rebel.3

Fixes for the playback level buttons, tested on a Titan 15.1 console.

- **Playback level up/down now works.** It sent `level_leveldelta`, which Titan refuses (HTTP 500); it now sends `level_levelDelta`, checked on the desk.
- **A refused command no longer drops the connection.** When Titan refuses a command, Companion's log shows Titan's own reason and the connection stays up. Only a failed check of the console counts as a lost connection.

Install: download `avolites-titan-3.1.2-rebel.3.tgz` below and import it on Companion's Modules page.

Psst. This one's got mates. 🍹 Titan Rebel is part of a little crew of Companion modules: some brand new, some old favourites given a good tweak. Want to know who else is in the crew, or grab the freshest version of each one? It's all here: https://github.com/nisted/companion-modules
