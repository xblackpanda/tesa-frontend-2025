# Project File Documentation

This document explains what each file does in this project. Use this to quickly understand the codebase.

## 📁 Project Structure

This is a **Next.js** project for a **drone detection tactical map system**. It shows drone locations on a map in real-time.

---

## 🔧 Configuration Files (Root)

### `package.json`
- Lists all packages (libraries) the project uses
- Contains scripts to run the project (`npm run dev`, `npm run build`)
- **Key packages**: Next.js, React, Mapbox, Tailwind CSS

### `next.config.ts`
- Next.js configuration
- Tells Next.js to process Mapbox packages correctly
- **Edit this**: If you need to add new build settings

### `tailwind.config.ts`
- Tailwind CSS configuration (styling)
- Defines colors, fonts, and design system
- **Edit this**: To change colors, fonts, or add custom styles

### `.env.local` (create this file)
- Stores secret keys and settings
- **Required**: `NEXT_PUBLIC_MAPBOX_TOKEN` - Your Mapbox API token
- **Optional**: `NEXT_PUBLIC_WS_URL` - WebSocket URL for live drone data

---

## 📂 Source Files (`src/`)

### App Entry Point

#### `src/app/layout.tsx`
- Main layout wrapper for all pages
- Wraps everything with Providers (React context)
- Sets up HTML structure

#### `src/app/page.tsx`
- Home page entry point
- Simply renders `IndexPage` component

#### `src/app/providers.tsx`
- **IMPORTANT**: Sets up all React Context providers
- Wraps app with:
  - `QueryClientProvider` (for data fetching)
  - `DetectionProvider` (for drone data)
  - `MapStyleProvider` (for map settings)
- **Edit this**: To add new providers

#### `src/app/globals.css`
- Global CSS styles
- Tailwind CSS imports
- Custom CSS variables

---

## 🗺️ Map Components

### `src/components/TacticalMap.tsx`
- Wrapper component for the map
- Uses dynamic import (loads map only on client side)
- Prevents server-side rendering issues with Mapbox

### `src/components/TacticalMapClient.tsx`
- **MAIN MAP COMPONENT** - The actual map display
- Shows drone locations as circles on Mapbox map
- Features:
  - Displays drones with color-coded confidence (green/yellow/red)
  - Shows hover tooltips with drone info
  - Supports 3D terrain and view angles
  - Auto-centers on drone locations
- **Edit this**: To change how drones are displayed, add new map features

---

## 📊 Data & State Management

### `src/providers/detection-provider.tsx`
- **IMPORTANT**: Manages all drone detection data
- Connects to WebSocket for live data (if `NEXT_PUBLIC_WS_URL` is set)
- Falls back to fake data if no WebSocket
- Provides:
  - `detections` - Array of all detection history
  - `latestByDrone` - Latest detection per drone ID
  - `status` - Connection status (live/connecting/error/unavailable)
- **Edit this**: To change how drone data is received or processed

### `src/providers/map-style-provider.tsx`
- Manages map style and 3D settings
- Stores settings in browser localStorage (saves your choices)
- Provides:
  - `styleUrl` - Current map style (Dark, Streets, Satellite, etc.)
  - `is3DEnabled` - Whether 3D mode is on
  - `pitch` - Map tilt angle (0-60°)
  - `bearing` - Map rotation (0-360°)
- **Edit this**: To add new map styles or 3D settings

### `src/types/detection.ts`
- TypeScript type definitions
- Defines what a `DroneDetection` object looks like
- Contains validation function `normalizeDetection()`
- **Edit this**: To change drone data structure

---

## 🎨 UI Components

### `src/components/IndexPage.tsx`
- **MAIN PAGE LAYOUT** - The whole application page
- Arranges components:
  - Top: `TopStatusBar`
  - Left: `UnitRoster` (unit list)
  - Center: `TacticalMap` (the map)
  - Bottom-right: `LiveFeed` (recent detections)
- **Edit this**: To change page layout or add new sections

### `src/components/TopStatusBar.tsx`
- Top navigation bar
- Shows:
  - Mission info (left)
  - Connection status (center)
  - Map style dropdown menu (right) - **Has 3D controls!**
- **Edit this**: To add new menu options or change status display

### `src/components/LiveFeed.tsx`
- Shows recent drone detections in a list
- Displays timestamp, drone ID, confidence
- Updates in real-time
- **Edit this**: To change how detections are displayed

### `src/components/UnitRoster.tsx`
- Left sidebar showing unit/team list
- Shows unit status (active/standby/offline)
- **Edit this**: To change unit display or add features

### `src/components/NavLink.tsx`
- Navigation link component (if used)
- Simple link wrapper

---

## 🎨 UI Library (`src/components/ui/`)

All files in `src/components/ui/` are **shadcn/ui components**:
- Reusable UI components (buttons, dropdowns, sliders, etc.)
- **Don't edit these** unless you know what you're doing
- Examples:
  - `button.tsx` - Button component
  - `dropdown-menu.tsx` - Dropdown menu
  - `slider.tsx` - Slider control
  - `switch.tsx` - Toggle switch

---

## 🛠️ Utilities

### `src/lib/utils.ts`
- Helper functions
- Usually contains `cn()` function for combining CSS classes

### `src/hooks/use-mobile.tsx`
- Hook to detect if user is on mobile device

### `src/hooks/use-toast.ts`
- Hook for showing toast notifications

---

## 🚀 Quick Reference: What to Edit for Common Tasks

### Change Map Style
- **File**: `src/components/TopStatusBar.tsx`
- **Location**: `styles` array (line ~36)
- Add new style: `{ label: "My Style", url: "mapbox://styles/..." }`

### Change How Drones Look on Map
- **File**: `src/components/TacticalMapClient.tsx`
- **Functions**: `getConfidenceColor()`
- **Location**: Marker rendering (lines ~210-250)

### Add New Map Feature
- **File**: `src/components/TacticalMapClient.tsx`
- Add inside the `<Map>` component

### Change Drone Data Structure
- **File**: `src/types/detection.ts`
- Edit `DroneDetection` interface

### Change Page Layout
- **File**: `src/components/IndexPage.tsx`
- Rearrange components or add new sections

### Add New Provider/Context
- **File**: `src/app/providers.tsx`
- Wrap new provider around children

### Change Colors/Theme
- **File**: `tailwind.config.ts`
- Edit color definitions

---

## 📝 Environment Variables

Create `.env.local` file in root directory:

```bash
# Required for Mapbox
NEXT_PUBLIC_MAPBOX_TOKEN=your_mapbox_token_here

# Optional - for live WebSocket data
NEXT_PUBLIC_WS_URL=ws://your-websocket-url

# Optional - detection history limit
NEXT_PUBLIC_DETECTION_HISTORY=50

# Optional - detection loss thresholds (seconds)
NEXT_PUBLIC_LOSS_ALERT_TIME=3
NEXT_PUBLIC_LOSS_TIME=5
```

---

## 🔄 Data Flow

1. **WebSocket** → `detection-provider.tsx` → Receives drone data
2. **detection-provider.tsx** → Provides data to all components
3. **TacticalMapClient.tsx** → Reads data and displays on map
4. **LiveFeed.tsx** → Shows recent detections
5. **map-style-provider.tsx** → Stores map settings (style, 3D, etc.)
6. **TopStatusBar.tsx** → Lets user change map settings

---

## 🎯 Key Concepts

- **Providers**: React Context that shares data across components
- **Dynamic Import**: Loads heavy components only when needed
- **WebSocket**: Real-time connection for live data
- **Mapbox**: Map library (requires API token)
- **Tailwind CSS**: Utility-first CSS framework

---

## ⚠️ Important Notes

1. **Mapbox Token**: Must be set in `.env.local` or map won't work
2. **WebSocket**: Optional - app works with fake data if not set
3. **3D Mode**: Only works when enabled in menu
4. **Client Components**: Files with `'use client'` run in browser only
5. **Server Components**: Files without `'use client'` run on server

---

## 🐛 Common Issues

- **Map not showing**: Check `NEXT_PUBLIC_MAPBOX_TOKEN` in `.env.local`
- **No drone data**: Check `NEXT_PUBLIC_WS_URL` or app uses fake data
- **3D not working**: Make sure 3D mode is enabled in top menu
- **Build errors**: Run `npm install` to ensure all packages are installed

---

**Last Updated**: After adding Mapbox and 3D features






