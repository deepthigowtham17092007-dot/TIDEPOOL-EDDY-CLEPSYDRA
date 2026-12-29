# Tidepool - The Pearl Run

A standalone 2D browser game set in a sheltered cove. Its scene includes a
labeled main water basin, two vessels, connecting channels, and a central
pressure gauge.

## Play

Open `index.html` in a modern browser and select **Start the dive**. Move with
the arrow keys or **WASD**, collect all 8 pearls, and avoid the jellyfish before
time runs out. No install or build step is required.

Select a siphon by clicking its vessel or using the **Siphon A/B** buttons.
Adjust each siphon's drip rate with the slider (or `[` / `]` while the canvas is
focused). Closed gates let vessels fill toward a 70% target with a 2% tolerance.
The center gate opens only while both vessels match their target ranges; if not,
it stays closed and shows a hint. Opening it updates the clepsydra flow. Gate
labels show when each gate is unavailable, ready, or open.
