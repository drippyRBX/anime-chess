v13 update: OWNER PANEL FIX — Rizz lost Owner abilities and only saw Admin because v12 was fail-closed on the Firestore binding doc (`animeChessMeta/owner`): if that doc/rules/connection failed, the real account was demoted. Now the **authenticated `rizz@animechess.game` account IS Owner immediately** (OWNER tag/title, header + floating OWNER PANEL, GOD MOVE + OP powers, MAKE/REMOVE ADMIN, GIVE COINS TO PLAYER with amount, ban/unban), even if the binding doc is missing/stale/blocked; the binding is only a best-effort sync hint and re-binds to the current UID. A profile stuck on `role:'admin'` is restored to Owner on login. Guest/local/anonymous/name-only `rizz` still gets NO Owner anything. Staff target lookup resolves by tapped player doc id, then `nameLower`, then exact name (old docs without `nameLower` work), with clear success/error messages. Cache v13. **Publish the v13 Firestore rules below** so MAKE ADMIN / GIVE COINS writes are allowed for the rizz email account even without a binding doc; then LOG IN as rizz (not guest) on ?v=13.

v12 update (superseded by v13): OWNER LOCKED to Rizz's actual account — Owner is no longer name-based. Only the authenticated `rizz@animechess.game` Firebase account is Owner, and on its first v12 login its UID is bound in Firestore `animeChessMeta/owner` (transaction: claim only if unclaimed, verify if same UID, deny any other UID; fail-closed if the binding cannot be read/written). Guests, local accounts, anyone merely named `rizz`, and profiles claiming `role:'owner'` get NO Owner tag/title/panel/GOD MOVE/OP powers/jumpscare — those are stripped on load, guest entry signs out any real account, and typing `rizz` on login shows no OWNER tag. Seats/chat/leaderboard/opponent Owner tags and battle `state.roles` are recomputed from the bound UID (`ownerVerified` + UID match); `ownerPower` itself no-ops for non-owner colors. Admin powers remain fully disabled vs the verified Owner (and work normally vs a guest named rizz). Cache v12. **Rizz must LOG IN (not guest) as rizz once on ?v=12 to claim/bind Owner; publish the Firestore rules below first, including `animeChessMeta/owner`.**

v11 update: ADMIN POWERS — admins get strong cooldown-capped battle powers (ADMIN EXTRA MOVE cd8, ADMIN REVIVE one piece up to Rook cd10, ADMIN KING SHIELD cd8, ADMIN TELEPORT cd8, ADMIN FREEZE cd8) in the battle ADMIN POWERS panel, Admin Panel, and Powers shop. They can NEVER beat the Owner: admin powers are fully disabled when an opponent is the Owner, the Owner is immune (admin freeze/meteor cannot target Owner pieces, frozen Owner pieces still move), and the Owner overrides admin effects (captures through ADMIN KING SHIELD). Owner-only JUMPSCARE MODE toggle (OWNER POWERS): WARNING flashing random scary face + loud sound (volume capped at 0.12 gain) + vibration on the enemy's screen whenever they move; syncs online via game state, never fires on the Owner. Cache v11.

v10 update: full bug audit/polish — illegal/stale/remote moves rejected (enemy piece, own-piece capture, fake en passant, castling without rook), abilities only on your turn and Freeze cannot lock a King, Owner powers work against BOTH enemies in 3-player FFA (nuke/steal/revive/freeze), red FFA powers actually wired, bot search much faster (fast clone, node cap, no history cloning) with stale bot timers cancelled on new game/resign, promotion choice before animation (incl. red), board first on phones + no header overflow + pointer input, lobby join/matchmaking transactional (no overwriting a started/full lobby, room-code collisions checked, cancel deletes lobby, listener errors shown, no double game start), chat/profile/shop/staff error handling, profile image validation/downscale + safe image URLs, corrupt saved profile recovery, auth/guest race fixed, anonymous chat uid no longer overwrites account saves, FFA timeout eliminates only that player, rating floor. Cache v10.

v9 update: friends fix — PLAY AS GUEST actually works now (instant, no account, uses typed username or Guest####; it had no click handler before); "username already exists" auto-logs-in when the password matches, and when it does not, says clearly the name is taken / password wrong, suggests a numbered alternative, and points to guest (guest also stays tappable while an account attempt hangs). Pieces can never be invisible: remote/old game states are normalized before drawing (a missing shields field used to crash the draw after the squares, before the pieces), piece sprites are pixel-checked after pre-render, and rendering falls back sprite -> direct vector -> letter disc; board redraws on resize/tab-return and after layout. Cache v9.

v8 update: ACCOUNT CREATION FIXED for friends — username/password validated first with the exact reason (3-20 chars, letters/numbers/spaces/_ . -, password 6+ with count, show-password toggle, Enter to log in); synthetic emails can never be invalid (no leading/trailing/double dots); Firebase calls time out instead of hanging; every error shows a friendly reason + exact code (incl. unauthorized-domain, operation-not-allowed, network); a Firestore profile-load failure after successful auth no longer locks you out; if Firebase itself fails, a LOCAL account is made on that phone (password stored only as a salted hash) so they can play immediately, and it syncs/merges progress on the next successful online login with the same username + password. Wrong-password/name-taken never falls back. Session-aware enter screen (logout really logs out, username prefilled).
**Parent/Firebase check:** Auth > Sign-in method: Email/Password AND Anonymous enabled; Auth > Settings > Authorized domains includes `drippyRBX.github.io` (friends must open the official https://drippyRBX.github.io/anime-chess/?v=13 link in a real browser, not an in-app webview).

v7 update: NEW CUSTOM MODES — **2V2 and 3V3 TEAM CHESS** (teammates share one army on one board, turns rotate seat by seat A1/B1/A2/B2..., lobby waiting-room slots, matchmaking, bots fill empty seats, host can start with bot fill, full lobby auto-starts) and **3-PLAYER FREE-FOR-ALL** (Gold vs Purple vs Red armies, red pawns march right, capture a King to eliminate that player and remove their army, last King standing wins; Power Victory still possible). Seats strip in battle shows whose turn it is. **12 new abilities**, buyable with Chess Coins or unlocked free by quest, usable in battle from the ABILITIES panel with cooldowns: Teleport, Swap Pieces, Clone Pawn, Meteor Strike, Shield All, Double Move, Reverse Turn, Bomb Pawn, Freeze Piece, Heal/Revive, Gravity Pull, Portal. Bots in custom modes can use Meteor/Freeze/Shield All/Double Move.
v6 update: more OP Owner powers, in the battle side panel (OWNER POWERS) and in the Owner Panel (BATTLE POWERS): **INFINITE TURN** toggle (move again after every move), **REVIVE ARMY** (all your captured pieces return), **NUKE BOARD** (destroy every enemy piece except the King), **FREEZE ENEMY** toggle (enemy turns skipped; toggling it on during the enemy turn skips that turn immediately), **STEAL PIECE** (arm it, click an enemy piece — not the King — to flip it to your side), **PROMOTE ALL** (all your pawns become Queens), **TIME STOP** toggle (your clock stops, enemy clock keeps ticking), **WIN NOW** (instant Owner victory). GOD MOVE unchanged. Owner powers sync online with the game state; the bot never uses any of them.
v5 update: Owner fixed and impossible to miss — username `rizz` is always detected as Owner (even older saved profiles, guest mode, old chat/leaderboard rows), with a gold OWNER tag and OWNER title in the header, battle cards, profile popup, profile page, global chat, player list, leaderboard, waiting room, and staff list. OWNER PANEL button in the header plus a floating draggable OWNER PANEL button that stays visible in the app (drag to move it, tap to open; the panel itself is draggable/minimizable). New Owner-only power **GOD MOVE**: toggle it in battle and any piece can move to any square, anywhere, no limit, unblockable. Bot never uses it.
v4 update: login fixed (namespaced @animechess.game emails, CREATE auto-logs-in if the account already exists, LOG IN creates the account if none exists, friendly errors instead of raw Firebase text); classic anime UI (bold borders, hard shadows, flat vibrant color, no glass/blur); fast piece movement (pre-rendered piece sprites + cached board, animation frames are drawImage only, side panels update once per move not per frame); portrait spacing polish.
# ANIME CHESS

Classic chess piece shapes as glossy 3D-looking canvas models (gold/white vs dark purple, pedestals, bevels, highlights, power gems) — no emojis, no anime characters on pieces. Anime powers per piece.

## Features
- Win by capturing the King or Power Victory (captures fill meter: pawn 10, knight/bishop 20, rook 30, queen 50; first to 100). No checkmate — a King in danger must escape or be captured. Bot hunts the King and protects its own.
- Full chess: legal moves (no checkmate — capture the King to win, or fill the 100-point Power Meter from captures for Power Victory; stalemate draws), castling, en passant, promotion, timers, history, captured pieces, move/capture animation + power VFX.
- Prominent Home PLAY VS BOT with selectable bot opponents: Milo the Pawn (Easy, Crown 800), Ren the Knight (Medium, 1200), Sakura the Queen (Hard, 1650), KAIJU (Nightmare, 2250), each with avatar/title; rematch/change-bot after bot games. Also local 2P, friend lobby room codes with waiting room, matchmaking near Crown Rating.
- **CROWN RATING** starts 1200. Tiers: Pawn / Knight / Bishop / Rook / Queen / Grandmaster / CHESS GOD.
- Anime powers bought with Chess Coins (win +150, draw +70, loss +35): King Sun God Shield (free), Queen Fox Barrage, Rook Castle Wall, Bishop Sword Slash, Knight Flame Jump, Pawn Ninja Dash — cooldowns shown. OP quest-line powers: **Survival** (5 wins + 2 King captures; saves your King from capture once per match, attacker destroyed) and **Foresight** (30 captures or 1500 Chess Coins; best-move hint arrows).
- Accounts login/create/guest, profile banner + pfp gallery upload, custom title, global chat, player list + leaderboard, click any player/opponent for full profile.
- Owner panel (ONLY the authenticated `rizz@animechess.game` account — Owner even if the `animeChessMeta/owner` binding doc fails; guest/local/name-only `rizz` is never Owner) — header button plus floating draggable OWNER PANEL button, panel draggable/minimizable: grant coins to self or any player (amount), unlock powers, ban/unban, make/remove admins, player list. Admin panel limited; admins cannot moderate Owner/admins. Owner-only battle powers: **GOD MOVE** (any piece anywhere, no limit, unblockable), INFINITE TURN, REVIVE ARMY, NUKE BOARD, FREEZE ENEMY, STEAL PIECE, PROMOTE ALL, TIME STOP, WIN NOW — battle side panel + Owner Panel.
- Clean sectioned landscape menu (Home/Play/Powers/Social/Profile), loading + login screens, rotate landscape.

## Firestore rules to publish (project anime-pixel-dungeon-b5a49)
Publish these inside the existing `match /databases/{database}/documents { ... }`, preserving other games' rules. v13: the authenticated `rizz@animechess.game` email itself is Owner in the rules (not only the bound UID), so MAKE ADMIN / GIVE COINS work even if `animeChessMeta/owner` is missing or stale; the binding doc can be created/re-bound only by that account.
```
match /animeChessMeta/owner {
  allow read: if true;
  allow create, update: if request.auth != null
    && request.auth.token.get('email','') == 'rizz@animechess.game'
    && request.resource.data.uid == request.auth.uid
    && request.resource.data.email == 'rizz@animechess.game';
  allow delete: if false;
}
match /animeChessPlayers/{uid} {
  allow read: if true;
  allow create: if request.auth != null && request.auth.uid == uid && (
    (request.resource.data.get('role','player') == 'player'
     && request.resource.data.get('ownerVerified',false) == false)
    || request.auth.token.get('email','') == 'rizz@animechess.game'
  );
  allow update: if request.auth != null && (
    (request.auth.uid == uid
      && !request.resource.data.diff(resource.data).affectedKeys()
           .hasAny(['role','banned','banReason','ownerVerified','ownerUid','accountEmail']))
    || request.auth.token.get('email','') == 'rizz@animechess.game'
    || (exists(/databases/$(database)/documents/animeChessMeta/owner)
        && request.auth.uid == get(/databases/$(database)/documents/animeChessMeta/owner).data.uid)
    || (exists(/databases/$(database)/documents/animeChessPlayers/$(request.auth.uid))
        && get(/databases/$(database)/documents/animeChessPlayers/$(request.auth.uid)).data.get('role','player') == 'admin'
        && request.resource.data.diff(resource.data).affectedKeys()
             .hasOnly(['banned','banReason','updated'])
        && resource.data.get('role','player') != 'admin'
        && resource.data.get('accountEmail','') != 'rizz@animechess.game'
        && !(exists(/databases/$(database)/documents/animeChessMeta/owner)
             && uid == get(/databases/$(database)/documents/animeChessMeta/owner).data.uid))
  );
  allow delete: if false;
}
match /animeChessRooms/{code} {
  allow read, create, update: if true;
  allow delete: if false;
}
match /animeChessChat/{id} {
  allow read: if true;
  allow create: if request.auth != null;
  allow update, delete: if false;
}
```
Note: the player-doc rule stops players granting themselves role/banned/ownerVerified/ownerUid/accountEmail; only the authenticated rizz account (or bound Owner UID; admins only ban/unban, never against Owner/admins) can change those or give coins/make admins. Rooms/chat stay permissive for guest play, so online state is still client-trusted — Owner *identity/powers on Rizz's client* are locked, but a tampering client could still write fake room state.

## Deploy
Upload index.html, game.js, logic.js, style.css, README.md to GitHub Pages. Publish v13 rules above. Fresh ?v=13 link. **LOG IN as rizz** (not guest) — Owner panel + powers appear immediately.

## Test
`node test/game.test.mjs`

## Honest limits
Online sync is Firestore state snapshots (turn-based, fine for chess), not yet phone/two-device verified. Economy/staff client-reported until rules tightened. No sound yet.
