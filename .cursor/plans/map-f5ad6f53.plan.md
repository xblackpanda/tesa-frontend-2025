<!-- f5ad6f53-7ae1-4a00-bf92-dbaec00cdc14 49d9c4c7-b6e2-46c2-b96a-6183d7c9c5fd -->
# Mapbox + Sonner Smart Alerts (military theme)

## Goal

Add a clean alert system for UAV threats:

- Toast alerts (shadcn/sonner) with risk color
- Blink/glow drone marker on Mapbox
- Line to nearest base with distance/ETA label
- Click opens a right-side detail panel
- Sound by level, cooldown/merge alerts, basic logging

## Files to add/update

- Add [src/providers/alert-provider.tsx](src/providers/alert-provider.tsx): WebSocket client, risk + cooldown logic, context for alerts
- Update [src/components/LiveFeed.tsx](src/components/LiveFeed.tsx): optional link/button to open last alert in panel
- Add [src/components/MapAlertLayer.tsx](src/components/MapAlertLayer.tsx): Mapbox layers for blink marker and line
- Add [src/components/AlertPanel.tsx](src/components/AlertPanel.tsx): slide-over panel with details and acknowledge
- Add [src/lib/alertLogic.ts](src/lib/alertLogic.ts): risk levels, nearest base, ETA, merge/cooldown
- Add [public/sounds/](public/sounds/) info.mp3, warning.mp3, critical.mp3
- Add Sonner provider to root (App Router): [src/app/layout.tsx](src/app/layout.tsx) or (Pages Router): [src/pages/_app.tsx](src/pages/_app.tsx)

## Environment variables (.env.local)

Put this in a `.env.local` at project root:

```env
# Mapbox
NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN=pk.your_mapbox_token_here
# WebSocket server that pushes alert events
NEXT_PUBLIC_WS_URL=wss://your-alerts.example.com/ws
# Theming and behavior
NEXT_PUBLIC_ALERT_COOLDOWN_MS=60000
NEXT_PUBLIC_ALERT_DISTANCE_INFO_M=5000
NEXT_PUBLIC_ALERT_DISTANCE_WARN_M=2000
NEXT_PUBLIC_ALERT_SOUND_INFO=/sounds/info.mp3
NEXT_PUBLIC_ALERT_SOUND_WARN=/sounds/warning.mp3
NEXT_PUBLIC_ALERT_SOUND_CRIT=/sounds/critical.mp3
```

## Military theme colors

- info: olive green — `#6B8E23`
- warning: amber — `#FFC107`
- critical: red — `#D32F2F`
- panel bg: near-black — `#0B0F10`
- grid/border: `#233238`

We will wire these into Sonner toast classNames and Mapbox layer paint styles.

## Data flow

1) Backend pushes alert: `{ id, drone, base, distanceM, speedKmh, altM, headingDeg, etaSec, ts }` over `NEXT_PUBLIC_WS_URL`.

2) `alert-provider` computes risk level, merges with existing alert if within cooldown, plays sound, exposes alert state.

3) `MapAlertLayer` reads current alert; adds/updates:

   - blinking symbol layer for drone
   - line layer drone→base with colored stroke and distance/ETA label

4) Sonner toast shows with buttons: View (opens panel), Acknowledge (marks resolved).

5) `AlertPanel` shows details and actions.

## Short example (Sonner toast on event)

```tsx
import { toast } from "sonner";

function showAlertToast(a: Alert) {
  const color = a.level === 'critical' ? 'bg-[#D32F2F]' : a.level === 'warning' ? 'bg-[#FFC107]' : 'bg-[#6B8E23]';
  toast.custom(() => (
    <div className={`p-3 text-white ${color} shadow-md w-[320px]`}>
      <div className="font-semibold">{a.title}</div>
      <div className="text-sm opacity-90">{a.subtitle}</div>
      <div className="mt-2 flex gap-2">
        <button onClick={() => openPanel(a)} className="px-2 py-1 bg-black/30">View</button>
        <button onClick={() => ack(a.id)} className="px-2 py-1 bg-black/30">Acknowledge</button>
      </div>
    </div>
  ));
}
```

## Mapbox layers (concept)

- Marker: symbol layer with pulsing circle via expression on circle-opacity using `['to-number', ['get', 'pulsePhase']]` updated on a timer
- Line: line layer with color by risk; label via symbol layer on the line with text `"{distanceKm} km / {etaMin} min"`
- Base highlight: fill/line layer around the at-risk base with brief opacity animation

## Acknowledge + logging

- When user clicks Acknowledge: record `{ alertId, time, user }` in memory (and call backend if available)
- Keep a simple in-memory log list for presentation; optional POST to API later

## Notes

- We will not change your video `LiveFeed` flow; we add the alert UX alongside it
- We assume App Router; if your app uses Pages Router, we will place Sonner provider in `_app.tsx` instead

### To-dos

- [ ] Add Sonner provider to root layout and base styles
- [ ] Create alert-provider with WebSocket, risk, cooldown, sounds
- [ ] Add Mapbox layers for blink marker, line, base highlight
- [ ] Wire Sonner toast to new alert events with color theme
- [ ] Create right-side AlertPanel with details and acknowledge
- [ ] Add .env keys and sound files in public/sounds
- [ ] Store alert history and acknowledge events for demo