# Castle Online - Multiplayer Card Game

## Overview

Castle Online is a real-time multiplayer browser-based card game implementing the Castle (Palace) shedding card game for 2-5 players. Players create or join game rooms using 5-character room codes and compete to be the first to discard all their cards. The game features WebSocket-based real-time communication, a dark premium visual theme, and complete server-authoritative game logic to prevent cheating.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack**: Vanilla JavaScript (ES6+) with no framework dependencies, HTML5, CSS3 with custom properties for theming and responsive scaling, Google Fonts (Inter for body text, Poppins for headings).

**Design Pattern**: Single-page application (SPA) with screen-based navigation managed through CSS visibility toggling. The architecture centers on a single `gameState` object that serves as the client-side source of truth, with WebSocket messages triggering state mutations and automatic UI re-renders.

**Screen Structure**:
- Menu Screen: Player name input, room creation/joining via 5-character codes, live lobby browser with real-time room listings
- Waiting Screen: Pre-game lobby with shareable room code, player list, host controls, and chat
- Game Screen: Table-style gameplay with circular player positioning, card piles, deck, discard area, and action buttons

**Card System**: Multi-source card selection supporting hand cards, face-up pile, face-down pile, and initial selection phase. Cards are sorted by rank (3→4→5→6→7→8→9→10→J→Q→K→A→2) then by suit for consistent display.

**Responsive Design**: Dynamic scaling using CSS custom property (`--card-scale`) adjusted by viewport dimensions, ranging from 0.6 (mobile) to 1.0 (desktop).

**Visual Theme**: Premium casino-style aesthetic featuring:
- **Color Palette**: Navy blue backgrounds (#0a0e1a, #0d1220), emerald green (#10b981, #047857) for actions, and gold (#fbbf24, #d97706) as the primary accent color throughout
- **Glassmorphism**: Translucent panels with backdrop-filter blur effects on menus, HUD elements, and game overlays
- **Casino Table**: Textured green felt background with vignette lighting, decorative wooden rim border, and ambient glow effects
- **Card Design**: Layered card faces with embossed borders, soft shadows, gold-highlighted selection states, and elegant card backs with decorative patterns
- **Animations**: Smooth deal animations, hover lift effects, selection pulses, pile clear bursts, and power card flashes
- **Player Presentation**: Gold avatar badges, turn-indicator glow effects, and semi-circle opponent arrangement around the table

### Backend Architecture

**Technology Stack**: Node.js runtime with `ws` WebSocket library for real-time bidirectional communication, native HTTP module for static file serving.

**Design Pattern**: Event-driven architecture with WebSocket message handlers. Server maintains authoritative game state, validates all actions server-side, and broadcasts updates to connected clients.

**Core Services**:
- Connection Management: WebSocket lifecycle, player identification, disconnection cleanup
- Room Management: 5-character alphanumeric room IDs, 2-5 player capacity, host designation and transfer
- Lobby System: Real-time room listing with automatic updates on state changes
- Game State Authority: Complete server-side game logic including deck management (1 deck for 2 players, 2 decks for 3-5), card dealing, turn tracking, and win detection
- Move Validation: Server-side enforcement of all Castle rules including special card mechanics
- Chat System: In-room message broadcasting
- Static File Serving: HTTP server for frontend assets with proper MIME types
- Health Monitoring: `/health` endpoint for uptime tracking

**Game Rules**: 2s reset pile, 10s clear pile, four-of-a-kind clears pile, 3s playable on Aces. Players draw to maintain 3 cards while deck available, then play face-up cards, finally face-down cards blind.

## External Dependencies

**Runtime Dependencies**:
- `ws` (v8.14.2+): WebSocket library for Node.js handling real-time bidirectional communication between server and clients

**External Services**:
- Google Fonts API: Loads Inter and Poppins font families for UI typography

**No Database**: Game state is maintained entirely in-memory on the server. Rooms and games are ephemeral and don't persist across server restarts.

**No Authentication**: Players identify themselves with display names only; no user accounts or persistent identity.