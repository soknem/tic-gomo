# Five in a Row update

Implemented:
- Friendly fixed toast notifications in room/friends flows.
- Not-your-turn board clicks now show a toast.
- Winning X marks/line stay black; winning O marks/line stay red.
- Floating compact team/turn panel over the board.
- Team switching uses both-team confirmation when both teams have members; empty-team switches are immediate.
- Room visibility: PUBLIC, FRIEND, PRIVATE.
- FRIEND rooms only allow accepted friends of the owner to join.
- PRIVATE rooms reject new joiners; existing members keep access.
- Deactivating a room blocks moves and joins for everyone.
- Friend search by partial name/nickname using a case-insensitive contains query, with result dropdown and Add action.
- Unfriend support.
- 45s and 90s turn limits.
- Turn timeout is server-authoritative and the timed-out team loses the round automatically.
- Play with Friend reuses an existing active direct-match room via `directMatchKey`.
- Mobile-first board layout with internal scrolling and zoom controls.

After replacing the project files, run:
`npm install`
`npx prisma db push`
`npm run build`
