# Admin Frontend Integration Guide: Remote Ad Control

This guide documents the changes required in the Admin Panel to manage the server-driven ad toggle system and feed parameters.

## 1. Overview
The backend now supports fine-grained control over AdMob and Internal ads, as well as performance parameters for the Reels feed. These settings are persisted in the `Setting` model and delivered to the frontend via the Reels API.

## 2. API Endpoints

### Get Settings
**Endpoint**: `GET /getSetting`
**Response Highlight**:
```json
{
  "status": true,
  "data": {
    "adsEnabled": true,
    "internalAdsEnabled": true,
    "preloadDepth": 3,
    "autoPlayEnabled": true,
    "viewTrackingThreshold": 2,
    ...
  }
}
```

### Update Settings
**Endpoint**: `PATCH /updateSetting?settingId={ID}`
**Body Parameters**:
- `adsEnabled` (Boolean/String): "true" or "false"
- `internalAdsEnabled` (Boolean/String): "true" or "false"
- `preloadDepth` (Number/String): "3" (Integer recommended)
- `autoPlayEnabled` (Boolean/String): "true" or "false"
- `viewTrackingThreshold` (Number/String): "2" (Integer recommended)

## 3. UI Requirements

Add a new section in the Admin Settings panel (e.g., "Reels & Ads Control") with the following inputs:

| Field Label | Input Type | Model Field | Description |
|---|---|---|---|
| **Enable AdMob Ads** | Switch/Toggle | `adsEnabled` | If off, the app hides all AdMob native ads. |
| **Enable Internal Ads** | Switch/Toggle | `internalAdsEnabled` | If off, the app hides promotional/internal ad cards. |
| **Video Preload Depth** | Number Input | `preloadDepth` | How many videos the app should preload ahead of the current view (Default: 3). |
| **Auto-Play Videos** | Switch/Toggle | `autoPlayEnabled` | Whether videos should start playing automatically on scroll. |
| **View Log Threshold** | Number (Sec) | `viewTrackingThreshold` | Seconds the user must watch before a "view" is counted (Default: 2). |

## 4. Implementation Checklist
- [ ] Add the 5 new fields to the Settings state in the Admin Frontend.
- [ ] Update the Settings Form to include these controls.
- [ ] Ensure the values are sent correctly to the `PATCH /updateSetting` endpoint.
- [ ] Verify that saving these settings updates the Reels feed behavior for users in real-time.
