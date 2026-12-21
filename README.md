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
- Owner panel (username `rizz` claims Owner) draggable/minimizable: grant coins, unlock powers, ban/unban, make/remove admins, player list. Admin panel limited; admins cannot moderate Owner/admins.
- Clean sectioned landscape menu (Home/Play/Powers/Social/Profile), loading + login screens, rotate landscape.

## Firestore rules to publish (project anime-pixel-dungeon-b5a49)
```
match /animeChessPlayers/{uid} {
  allow read: if true;
  allow create, update: if request.auth != null;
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
Tighten player updates to self-or-staff after Owner claim.

## Deploy
Upload index.html, game.js, logic.js, style.css, README.md to GitHub Pages. Publish rules above. Fresh ?v=4 link. Register as **rizz** first for Owner.

## Test
`node test/game.test.mjs`

## Honest limits
Online sync is Firestore state snapshots (turn-based, fine for chess), not yet phone/two-device verified. Economy/staff client-reported until rules tightened. No sound yet.
