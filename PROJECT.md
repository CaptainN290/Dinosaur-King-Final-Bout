# Dinosaur King: Final Bout: project rules (follow always)

Free, non-commercial, open-source Dinosaur King fan game (unofficial).

- 2D story-driven card battler. The player is an original, customisable character who joins Max, Rex and Zoe in an original storyline (no retelling episodes).
- Stack: Node.js, Express, TypeScript, Phaser, Neon Postgres. One Render Web Service serves both the API and the game.
- Mobile first (touch, portrait and landscape), plus mouse and keyboard. Keep input separate from game logic so controllers can be added later.
- Do not draw characters or use official art, logos or music. Use labeled placeholder shapes, list every asset in ART_NEEDED.md (filename, size, description), and tell the owner when one is added.
- Art: detailed high-resolution pixel art, not chunky 8/16-bit. Visible fine pixel edges, readable faces, bold dark outlines, flat cel shading, strong colors. Character sprites about 384px tall, transparent background. Nearest-neighbor scaling.
- Keep cards, dinosaurs and dialogue in data files, not code.
- The owner only has a phone: give tap-by-tap steps for anything they must do.
- Zips contain only the files changed since the last one.

## Approved battle rules
1v1 rock-paper-scissors; winner hits with that sign's power. Tie: 1 damage each, never a knockout. Element +1 (fire>grass>water>fire, lightning>wind>earth>lightning). Cards: Power (rock +2), Mend (paper heal 2), Spark (scissors +1 energy). Energy +1 on loss or tie, max 3; special replaces the card on a win, is kept on a tie, lost on a loss. 3 stat points: +1 power or +2 HP each.

## Saving
One save per deployment in Neon: no accounts, passwords or multiplayer. Secrets only in environment variables.

## Later
- Special moves from the show.
- Let the player switch their dinosaur's moves.

## UI direction
- Low-resolution, clearly pixelated. Maroon background with orange teeth top and bottom.
- Title screen with the owner's logo. Setup and battle are landscape; battle is a card-duel table (rival top, player and hand bottom).
- Moves are shown as Crush, Sweep and Slash, never "rock, paper, scissors".
- Art and database work are on hold.

## Menu, story and cutscenes
- Mode select uses square tiles; the highlighted one has an orange outline (keyboard now, controller later).
- Special moves are their own cards at the side of the field. The card holder is an original design.
- The story is original and set after the anime. Cutscenes are PNG files the owner supplies (480x270).

## Story canon
Set years after the anime; Rex's departure stays canon and his return is temporary, with only Ace. Player's partner: Daspletosaurus. Villains: the Echelon (ideological, not money). Their supplier stays unnamed in Chapter 1; clues point to Spectre without confirming. Only species and card mechanics from the anime: no new cards, elements, colour changes, corruption or energy systems. Mature, not grim. The owner keeps the full outline; do not publish its twist. Story wins unlock dinosaurs for other modes. The player owns Daspletosaurus, not Chomp, Ace or Paris.
- Dialogue shows a speaker icon and uses owner-supplied box art.
- When your dinosaur falls and you have others, pick the next from a rotating ring of cards over a darkened screen.
- Stat points (3 per dinosaur) and move loadouts are set in the Cards catalog, not before battle.
- Dialogue voices: Max upbeat and impulsive, Rex careful and dry, Zoe bossy and caring. Use banter, interruptions and short plain reactions; no speeches or neat aphorisms; no quoted anime lines.
- One JSON file per dinosaur in data/dinosaurs/ and per card in data/cards/.
- Move and special move names come from the anime; effects and visuals are our own.
- Each episode has its own background and battlefield (data/battlefields/, +1 damage to one element).
- Studio logo, then title; fades between screens. Music is public/assets/music.mp3.
- First run: Dr. Reese's tutorial (name entry there). Installable web app, gamepad support, security headers. Tyrannosaurus is held for a later chapter.
- Super move cards only fit dinosaurs of the same element. Each chapter has its own map screen. The canvas fills the whole screen; keep side controls clear of notches.
