# Tidepool - Level 1: The Calm Cove

A standalone 2D browser lesson featuring a sheltered tidepool, connected
siphon vessels, and a central clepsydra gate. Open `index.html` in a modern
browser; no install or build step is required.

## Levels

- Use the start screen to begin Level 1, the calm tidepool lesson. Adjust flow,
  match both vessel targets at 70% (±2%), then open the center gate.
- A safe Level 1 completion unlocks **Continue to Level 2**, a three-vessel
  channel with separate targets: A 62%, B 68%, and C 64% (each ±1%).
- Level 2 adds three marked moon eddies on the vessel channels. Their paths
  repeat every 18 seconds with staggered phases: `PUSH` raises nearby water and
  `PULL` draws it down. Select each vessel and change its siphon while its own
  eddy is active; all three timed adjustments are required before the center
  gate can open. Match each vessel to its own target, then pulse the side gates
  in order: open A, hold it for 1.5 seconds, close it, and repeat for B then C.
  Only one side gate can be open at a time. Refill any vessel that drifted out
  of range before opening the next gate; after the full sequence, restore all
  targets and open Center.
- Level 2 pressure responds gradually to vessel levels, siphon rates, eddies,
  and open gates. Gate pulses raise pressure; closing a gate lets it settle.
  Reduce drip rates before opening a gate if pressure is high, and keep it
  below the 80 kPa redline through the sequence.
- Water surfaces ripple as levels change, gates ease between positions, and
  the pressure needle eases toward its reading. Warning and critical pressure
  states also pulse visibly.
- Select vessels with the on-screen controls or canvas keys `1`, `2`, and `3`
  (Level 1 uses only `1` and `2`). Adjust the selected siphon with `[` and `]`,
  use `G` for that vessel's gate and `C` for the center gate, then match every
  active vessel. Tab through the buttons and slider to operate them without a
  mouse.
- **Restart Level** stays available during both levels; press `R` for the same
  instant restart. The Continue option appears only after Level 1 is won.
- Use the **Sound** toggle for optional synthesized gate, warning, and result
  cues when the browser supports Web Audio. Pressure, gate, and level feedback
  remains visible in the HUD and control status without sound.

Neither level has a countdown timer, pearl hunt, or collision hazard. The
pressure gauge still shows safe, warning, and critical zones. Opening the
center gate completes the current level only if pressure stays below the
80 kPa redline; crossing it shows the pressure loss screen.
