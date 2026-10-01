# Reel Battles v2 Integration Guide (Professional)

This guide provides the necessary technical details for the frontend team to integrate the enhanced Reel Battle features, including the new "Fire Up" power-up and improved voting/reward systems.

## 1. Real-Time Voting & Display

Each Reel Battle video object now includes `creatorVotes` and `challengerVotes`.

### Displaying Vote Counts
- **Requirement**: Display the live vote count for each side (Creator vs Challenger).
- **Update Frequency**: The backend emits a `battle:update` event via Socket.IO whenever a vote is cast.
- **Socket Event**: `battle:update`
  ```json
  {
    "videoId": "...",
    "creatorVotes": 105,
    "challengerVotes": 88,
    "votedFor": "challenger",
    "userId": "...",
    "animationTrigger": "amazing"
  }
  ```
- **Mercy Rule (75/25)**: There is **NO backend limit** preventing votes when one side is ahead. If users see a "Can't vote" message, ensure the frontend is not prematurely blocking the action. The API should always be called unless the user has already voted (`isVoted: true`).

## 2. "Fire Up" Power-up (NEW)

The "Fire Up" power-up allows viewers to support their favorite creator with a significant vote boost.

### Implementation Details
- **Action**: Call the `/powerup` endpoint.
- **Parameters**:
  - `powerUpType`: `"fireUp"`
  - `targetUserId`: The ID of the user being boosted.
  - `videoId`: The ID of the current battle.
- **Cost**: **50 Coins** (Ensure the UI warns the user about this cost before proceeding).
- **Backend Effect**: Immediately adds **10 votes** to the target side.
- **Animation**: Trigger a special "Fire" or "Hype" animation across the screen when this occurs.
- **Socket Event**: `battle:powerup`
  ```json
  {
    "videoId": "...",
    "powerUpType": "fireUp",
    "targetUserId": "..."
  }
  ```

## 3. Coin Requirements & Warnings

### Accepting a Challenge
- **Requirement**: Before a user clicks "Accept" on a 1v1 challenge, the frontend **MUST** show a warning dialog.
- **Message**: "Accepting this challenge requires **X coins** (wager). Do you wish to proceed?"
- **Data**: Use the `wagerCoins` field from the video object to show the correct amount.

### Using Power-ups
- **Requirement**: Show the coin cost on each power-up button (e.g., "Shield - 20 coins", "Double Damage - 20 coins", "Fire Up - 50 coins").

## 4. Winner Rewards & Notifications

- **Logic**: Battles end automatically via a background cron job once `battleEndTime` is reached.
- **Rewards**: The winner receives `wagerCoins * 2` (the pool).
- **History**: Users can verify their rewards in the "Transaction History" section under the type `REEL_BATTLE_WIN`.
- **Notifications**: Users will receive a push notification: "You Won the Reel Battle! 🏆" or "Reel Battle Ended 🏁".

## 5. API Reference Summary

| Endpoint | Method | Description | Key Params (Location) |
| :--- | :--- | :--- | :--- |
| `/battle/vote` | POST | Cast a standard vote | `videoId`, `votedFor`, `userId` (Query or Body) |
| `/battle/powerup`| POST | Apply Power-up (Shield, Double, Fire Up) | `videoId`, `powerUpType`, `targetUserId`, `userId` (Query or Body) |
| `/battle/pending-challenges` | GET | List 1v1 challenges for user | `userId` (Query) |
| `/battle/accept` | POST | Accept a 1v1 challenge | `userId`, `videoId` (Query) |
| `/battle/ignore` | POST | Decline a 1v1 challenge | `userId`, `videoId` (Query) |

---
*Note: Ensure Socket.IO is connected to receive real-time updates for `battle:update`, `battle:powerup`, and `battle:ended` events.*
