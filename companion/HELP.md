## Avolites Titan, Rebel version

This module controls Avolites Titan software, running on computers or lighting desks.

The module works for Titan version 14.0 and onwards. It will probably also work for older versions but with reduced functionality.

This is the **Rebel** version: the official Titan module with one big upgrade. **Every option of every action and feedback can be an expression**, so any field can come from a variable, a custom variable or a bit of maths. Everything the official module does, this one does too, with the same action names and the same buttons.

Psst. This one's got mates. 🍹 Titan Rebel is part of a little crew of Companion modules: some brand new, some old favourites given a good tweak. Want to know who else is in the crew, or grab the freshest version of each one? It's all here: https://github.com/nisted/companion-modules

---

**WARNING**
This module does NOT work with the Titan One, T1 and Editor Keys.
The module communicates with Titan using the WebAPI, which is enabled with T2 dongles and beyond (T3, desks...).

---

### Expressions on every field

Every option on every action and feedback has Companion's expression switch (the little toggle beside the field). Flip it and the field takes an expression instead of a fixed value. A few examples:

- **User number** from a custom variable: `$(custom:playback)`
- **Percentage** that follows another value: `$(custom:level) * 10`
- **Blackout state** from a variable holding `true` or `false`
- **Action** dropdowns: give the choice's id (for example `Play` or `GoBack` for Cuelist GO / BACK). Each field's tooltip lists the ids it takes. The choice's label (`Go Back`) works too.
- **Tickboxes**: `true`/`false`, `1`/`0`, `on`/`off` or `yes`/`no`

The module checks what an expression gives before sending anything to Titan. If a value doesn't fit (a level of 150, a user number of 0, a dropdown value that isn't one of its choices), the action is skipped and Companion's log says which field and why. Nothing half-right gets sent to the desk.

If Titan itself refuses a command, Companion's log shows Titan's reason and the connection stays up; only a failed check of the console counts as a lost connection.

Text fields that already took variables (Cue number, Handle, Titan attribute ID and so on) still do, without switching to an expression.

### Changing the connection from a button, a trigger or a variable

The **Set connection settings** action changes this connection's settings: Target IP, Target Port, how often the console is checked, and the request timeout. Fill in only what you want to change; leave the rest blank. Every field takes variables and expressions.

Put it in a trigger on "variable changed" and the connection follows a variable, for example switching between a main and a backup console.

Anything the action changes shows on the connection page as _set by an action_, with a **Change back** tickbox. Tick Change back and Save to put back what was there before the action changed it.

Values that don't fit (an IP that isn't an IP, port 99999, a check time of 0) are skipped and logged, and the setting stays as it was.

### The console address

On the connection page, tick the network the Titan console or PC is on (the page lists this Companion computer's own networks, as the first three numbers of the IP) and type its last number. Or tick **Type the full IP** and type the whole address.

Ticking one network hides the others; untick it to see them again. A network saved earlier that this computer isn't on now stays listed, marked _not on this computer_.

**Target Port** is Titan's WebAPI port, 4430 unless it has been changed in Titan.

The variable `host` shows the IP the module is using.

### Polling and feedback timing

Titan's WebAPI doesn't tell Companion when something changes, so the module asks. Every few seconds (5 by default, 1 to 60, set on the connection page) it reads:

- desk blackout, programmer blind mode and fixture highlight (the feedbacks and variables of the same names)
- the list of handles, which gives each playback's name and whether it is active, and builds the playback and CueList presets
- each handle's picture, for the **Get image legend of playback** feedback

Lower numbers make feedbacks react sooner but mean more traffic to the console. **Give up on a request after** (5 seconds by default, 1 to 30) is how long the module waits for Titan before treating a request as failed.

### Presets

- **Common console controls**: clear, locate, intensity full and zero, next and previous fixture, highlight, blind, live, autosave
- **Desk (Rebel)**: blackout on and off, grand master 100% and 0%, release all playbacks, release all timelines, DMX freeze and run
- **Playback legends (Rebel)**: one button per playback on the console, showing its picture from Titan if it has one, otherwise its name. The background goes purple while the playback is active.
- **Playback levels (Rebel)**: for each playback, a rotary button (turn left -5%, right +5%) and a +5% and a -5% button, with the same picture or name and purple-while-active look
- **Playback levels, any playback (Rebel)**: the rotary and +/- buttons with User number 1, to point at any playback yourself
- **CueList GO** and **CueList BACK**: one button per cue list handle on the console

The playback presets are made from the playbacks the console reports once the module is connected, and update when playbacks are added, renamed or given a picture. Every preset fills in every option, so nothing is skipped by Companion.

### Playback level up/down

**Playback level up/down (Rebel)** moves a playback's level by a step (5% by default) from wherever it is now. Titan does the sum, so it stays in step with the desk even if someone moves the fader there. Titan's WebAPI can't report a playback's level, so this is the way to nudge one.

**Step (%)** takes decimals from 0.01 to 100. For a Grid fader on relative steps, one fader step is `100 / 127` (about 0.79%). Titan's own level steps may be coarser than very small values, so tiny steps might not move the desk.

**Always Refire** is off by default here, so stepping only changes the level and doesn't restart the playback's LTP values.

### Playback names, pictures and on/off

For every playback on the console (cue lists, cues and chases) the module makes variables named by user number, for example for user number 1:

- `playback_1_legend`: the name on the console, such as OW SR
- `playback_1_active`: 1 while the playback is active, 0 when not
- `playback_1_picture`: the playback's picture as base64 PNG, blank if it has none

A user number with a decimal point uses an underscore, so 2.5 becomes `playback_2_5_legend`.

The **Playback active (Rebel)** feedback is on while a playback is active. Titan's WebAPI reports whether a playback is active, but not its level.

### Recall macro: pick from the console's macros

The **Macro** field lists the macros on the console, by number and name (for example `2: Desk Lamp Off`), read from Titan and kept up to date as macros are added or renamed. You can still type a user number (5, or 2.5) or use an expression. Buttons made before this version keep the number they had.

### Pictures on Companion 5

The playback presets show Titan's pictures for you. To show one on a button of your own, either:

- add an **Image** element in the button's Style tab and set its image to the expression `$(titan:playback_17_picture)` (with your connection's name and user number), or
- use the **Get image legend of playback** feedback, add an **Image** element to the button, then on the feedback add a style override **Image → Image** with the value **PNG**. Without an Image element and that override, Companion 5 has nowhere to put the picture and the feedback shows nothing.

When a palette or group has the same user number as a playback, the playback's picture is the one used.

### Action recorder

While Companion's action recorder is running, changes made on the console that the module can see are recorded as actions: desk blackout on or off, programmer blind on or off, and fixture highlight. Titan's WebAPI doesn't report other console presses, so those can't be recorded.

### Cue numbers from variables

In **Cuelist set next cue**, the **Cue number** field accepts a number or a Companion variable, such as `$(custom:next_cue)`. You can also insert a local variable using Companion's variable picker. Variables are resolved each time the action runs and must produce a number from 1 to 9999. Invalid values are logged and neither select nor fire a cue. Existing buttons keep their saved cue numbers.

### Variables

- `connected`: 1 when the console answers, 0 when it doesn't
- `software_version`: Titan's software version
- `host`: the console IP in use
- `blackout`, `blind`, `highlight`: 1, 0, or unknown when the console doesn't report it
- `playback_<user number>_legend`, `_active` and `_picture`: see **Playback names, pictures and on/off**

### Moving from the official module

Switch an existing Titan connection to this module and its buttons keep working: same action and feedback names, same options. Options that older buttons never saved are filled with their defaults, and your Target IP carries over as **Type the full IP**.
