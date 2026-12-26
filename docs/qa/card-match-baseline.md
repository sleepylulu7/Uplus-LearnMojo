# Card Match keyboard baseline · WEB-26112601

Tested November 29, 2026 on macOS in Google Chrome. The local checkout was on main at 05caf07fe00eeb2df7426447bca34770c993a442. The Chrome version was not recorded.

## Repeat the check

1. Use the stated revision, install dependencies with `npm ci` if needed, then run `npm run start`.
2. Open http://localhost:5173/programs/card-match. The game deals five cards immediately.
3. Use Tab and Shift+Tab to reach cards. Play a card matching the discard by color or number with Space or Enter. Try a nonmatching card, dismiss the notice, then continue. Use Draw Card when no card matches and wait for the three bots between turns.
4. At the winner screen, reach Play Again and activate it. Check the new hand and where keyboard focus lands.
5. On the game page, open Eng with Enter, tab to Fra and select it. Repeat the round and replay. Check the language of the instructions, feedback and controls.

| Check | Expected | English observed | French selected |
|---|---|---|---|
| Deal and play | Five cards, matching card accepted, draw available | Played and drew with Space | Played and drew with Space. Enter also played Blue 8 after replay |
| Mismatch | Focus moves to OK, stays in the dialog, then returns to the card on dismissal | Focus stayed behind the dialog. OK was reachable. After dismissal the next Tab reached the mailing list | Same focus loss, with Wrong card in English |
| Finish and replay | Winner shown, Play Again deals a new hand and places focus in the game | Mojo Bot won. Space on Play Again dealt five cards. Focus returned to the document | Same outcome. Winner message and Play Again remained English |
| Language | Controls and feedback use the selected language | English | Header and footer switched to French. Card colors, instructions, actions and feedback stayed English |

## Reproducible issue for Umair

During your turn, use Tab to focus any card whose color and number both differ from the discard. Press Space and then Tab. The Wrong card dialog opens, but the focus outline moves to a control behind it. In the English run, the discard was Blue 4, Space on Red 3 opened the dialog, and Tab highlighted Red 7. The exact deal varies. Tab to OK and activate it to resume. Proposed first fix for discussion with Umair: keep focus on OK while the notice is open and return it to the triggering card on dismissal.

## Narrow screen and pointer

At a 390 × 844 Chrome viewport, the draw pile overlapped some of the top opponent’s cards. A full English round using pointer activation reached “Pixel Bot won Card Match!” and clicking Play Again dealt a new round with 59 cards in the draw pile. Physical touchscreen play and navigation from the Programs listing were not tested. Screenshots were observed in the session but are not bundled with this report.

## Fix verification

Retested the Wrong card dialog in Chrome on `feat/card-match-dialog-focus` at `9ced368`. With Green 8 on the discard pile, activating Blue 7 moved focus directly to OK in both language modes. Tab and Shift+Tab did not reach page controls behind the dialog. Chrome could move focus out of the web page temporarily, and reverse navigation returned to OK. Escape and Enter on OK restored focus to Blue 7 in English mode. Space on OK restored focus to Blue 7 in French mode. Clicking Blue 7 and then OK also restored focus to Blue 7 in French mode. The game text remained in English when French was selected. The retest covered the dialog and did not repeat the full rounds.
