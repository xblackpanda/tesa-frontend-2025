# UAV Alert System — Implementation Summary

## What was built

A military-themed alert system for UAV threats with:

✅ **Dark toast alerts** (top-right) with status colors (red/orange/yellow) as left border + dot  
✅ **White stable lines** from drone → nearest friendly base (centroid)  
✅ **Blinking markers** at drone position with status color  
✅ **Distance + ETA labels** at line midpoint  
✅ **Right-side detail panel** with full alert info and ACK button  
✅ **Sound alerts** by risk level  
✅ **Smart deduplication** and throttling (max one toast per ~4s)  
✅ **In-memory alert history** and acknowledge tracking  

---

## Files created/updated

### New files:
- `src/lib/alertLogic.ts` — Risk levels, nearest base finder, ETA calculator
- `src/providers/alert-provider.tsx` — Alert state, sounds, toasts, history
- `src/components/MapAlertLayer.tsx` — Blinking markers + white lines on Mapbox
- `src/components/AlertPanel.tsx` — Right slide-over with details
- `public/sounds/README.md` — Instructions for audio files

### Updated files:
- `src/app/providers.tsx` — Added AlertProvider and Sonner top-right
- `src/components/TacticalMapClient.tsx` — Imported and rendered MapAlertLayer + AlertPanel

---

## Environment variables

Add these to your `.env.local`:

```env
# Mapbox
NEXT_PUBLIC_MAPBOX_TOKEN=pk.your_mapbox_token_here

# Detection stream (already used)
NEXT_PUBLIC_WS_URL=wss://your-detections.example.com/ws
NEXT_PUBLIC_WS_RECONNECT_MS=5000

# Map vignette (0-10)
NEXT_PUBLIC_GRADIAN_LAVEL=5

# Alert behavior
NEXT_PUBLIC_ALERT_COOLDOWN_MS=60000
NEXT_PUBLIC_ALERT_DISTANCE_INFO_M=5000
NEXT_PUBLIC_ALERT_DISTANCE_WARN_M=2000

# Confidence threshold (0.0 - 1.0, default 0.5 = 50%)
# Only show alerts for detections above this confidence
NEXT_PUBLIC_ALERT_MIN_CONFIDENCE=0.5

# Sounds (optional)
NEXT_PUBLIC_ALERT_SOUND_INFO=/sounds/info.mp3
NEXT_PUBLIC_ALERT_SOUND_WARN=/sounds/warning.mp3
NEXT_PUBLIC_ALERT_SOUND_CRIT=/sounds/critical.mp3
```

---

## Color scheme (status only)

- **Info (yellow)**: `#FACC15` — distance > 2000m, ≤ 5000m
- **Warning (orange)**: `#FB8C00` — distance > 2000m
- **Critical (red)**: `#D32F2F` — distance ≤ 2000m

Used in:
- Toast: left border + small dot
- Marker: blinking halo
- Panel: header border + status dot

**Line color**: Always white `#FFFFFF` (stable, no animation)

---

## How it works

1. **Detection stream** updates drone positions (from `DetectionProvider`)
2. **Alert provider** finds nearest friendly base (by centroid), computes distance/ETA
3. If within threshold (5 km default), creates/merges alert:
   - Plays sound
   - Shows toast (dark card, status color on left)
   - Adds to history
4. **Map layer** draws:
   - Blinking halo at drone (status color)
   - White line to base
   - Distance + ETA label at midpoint
5. **Detail panel** opens on "VIEW" click or manually

---

## Testing without backend

- The app uses fallback drones if `NEXT_PUBLIC_WS_URL` is not set
- Create at least one **friendly area** (green polygon) on the map
- Alerts will trigger for drones within 5 km of the area's centroid
- Toast appears top-right; click "VIEW" to open panel; click "ACK" to mark resolved

---

## Customization

- **Thresholds**: Change `NEXT_PUBLIC_ALERT_DISTANCE_*` in `.env.local`
- **Colors**: Edit `THEME_COLORS` in `src/lib/alertLogic.ts`
- **Throttle**: Adjust `throttleMs` in `alert-provider.tsx` line ~70
- **Sounds**: Replace files in `public/sounds/` or remove env vars to disable

---

## Key features

✅ No spam: toast IDs reused per drone→base pair; throttled to ~4s  
✅ Cooldown: same alert won't re-trigger within 60s (configurable)  
✅ Clean UI: dark cards, status color as indicator (not full background)  
✅ White lines: stable, always visible for target extrapolation  
✅ Centroid-based: uses center of friendly area polygons as "base"  
✅ **Confidence filter**: Only alerts for detections ≥ 50% confidence (configurable)  
✅ **Clear false positives**: Button to dismiss all current alerts at once  

---

## Handling false positives

### 1. Confidence threshold (automatic filter)
Set `NEXT_PUBLIC_ALERT_MIN_CONFIDENCE` in `.env.local`:
- `0.5` = only show detections with ≥50% confidence (default)
- `0.7` = only show detections with ≥70% confidence (stricter)
- `0.3` = show more detections, may include false positives

**Example:**
```env
NEXT_PUBLIC_ALERT_MIN_CONFIDENCE=0.7
```

### 2. Manual clearing (button)
When false positives appear on the map:
1. A red button appears bottom-right: **"CLEAR FALSE POSITIVES (N)"**
2. Click it to acknowledge and remove all current alerts from map
3. Toast confirms: "All alerts cleared"

This is useful when:
- Detection system shows wrong targets
- You need to reset the map quickly
- Testing or training scenarios

---

Done! All components are wired and ready. 🚀

