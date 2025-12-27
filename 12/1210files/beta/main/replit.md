# Castle Online - Multiplayer Card Game

## Overview

Castle Online is a real-time multiplayer browser-based card game implementing the Castle (Palace) shedding card game rules for 2-5 players. The application enables players to create or join game rooms using 5-character room IDs, participate in a live lobby system, and play through WebSocket-based real-time communication. The game features a complete implementation of Castle card game mechanics including special card rules, turn-based gameplay, and multiple game phases from card selection through victory.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack**: Vanilla JavaScript (ES6+), HTML5, CSS3 with custom properties and animations, Google Fonts (Inter for UI text, Poppins for display/headings)

**Design Pattern**: Single-page application (SPA) with screen-based navigation using visibility toggling. Maintains a centralized `gameState` object as the single source of truth for all client-side game data including connection status, player identity, room membership, card collections, game phase, and turn state.

**UI Structure**: Three-screen layout system:
- **Menu Screen**: Player registration with name input, room creation/joining via room codes, lobby browser showing all active rooms with real-time player counts, animated background with floating card graphics
- **Waiting Screen**: Pre-game lobby displaying room ID for sharing, live player list, and host-controlled game start button
- **Game Screen**: Table-style gameplay interface featuring opponent card positions, personal card areas (hand, face-up cards, face-down cards), deck counter, discard pile with top card visibility, turn indicator, and in-game chat system

**Card Interaction System**: Multi-source card selection supporting hand cards, face-up cards, face-down cards, and initial selection phase cards (choosing 3 cards from 6 for face-up positions). Uses Set-based tracking for selected cards with visual highlighting. Implements single-card selection (removed auto-select duplicates behavior) with optional "Select All Cards With This Value" button when duplicate ranks exist. Cards auto-sort left-to-right by rank (3→4→5→6→7→8→9→10→J→Q→K→A→2) and then by suit alphabetically.

**Responsive Design Strategy**: Dynamic card scaling system using CSS custom properties (`--card-scale`) that adjusts based on viewport dimensions. Scale factors range from 0.6 (mobile <480px) to 1.0 (desktop >1280px), with additional height-based constraints for short viewports. Layout prevents clipping and ensures all interactive elements (especially the "Confirm Selection" button in card selection modal) remain visible at 100% browser zoom.

**Visual Design**: Dark theme with gradient backgrounds (dark slate to near-black), glassmorphic card elements with backdrop blur, sophisticated color palette featuring emerald green (#10b981) for primary actions, indigo (#6366f1) for secondary elements, and suit-appropriate colors (red #dc2626 for hearts/diamonds, dark slate for clubs/spades). Animation system uses cubic-bezier easing functions for smooth, spring-like transitions.

**State Management**: WebSocket message-driven state updates. Server broadcasts trigger state mutations which automatically re-render affected UI components. Client validates user actions before sending commands to server but defers to server as authoritative source.

### Backend Architecture

**Technology Stack**: Node.js with `ws` WebSocket library for bidirectional real-time communication, native HTTP module for static file serving

**Design Pattern**: Event-driven architecture centered on WebSocket message handlers. Server maintains authoritative game state as single source of truth, validates all game actions, and broadcasts state changes to relevant clients. Hybrid HTTP/WebSocket server combines static asset delivery with real-time game communication.

**Core Responsibilities**:
- **Connection Management**: WebSocket lifecycle handling including connection establishment, player identification via name registration, graceful disconnection cleanup, and automatic room departure on connection loss
- **Room Management**: Dynamic room creation with 5-character alphanumeric IDs, join/leave operations with validation, player capacity enforcement (2-5 players per room), host designation (first player in room), and automatic room cleanup when empty
- **Lobby System**: Real-time lobby broadcasting showing all active rooms with current player counts, automatic updates triggered by room state changes (creation, join, leave, deletion), subscriptionless broadcast model (all connected clients receive lobby updates)
- **Game State Authority**: Server-side game logic including deck generation (1 standard 52-card deck for 2 players, 2 decks for 3-5 players), initial card dealing (3 face-down + 6 selection cards per player), turn order determination (player with lowest card in hand starts), move validation against Castle rules, and win condition detection
- **Chat Routing**: In-room message broadcasting for player communication during waiting and gameplay phases
- **Static File Serving**: HTTP server delivering frontend assets (HTML, CSS, JavaScript) with MIME type detection, cache control headers (no-cache for development), and 404 handling
- **Health Monitoring**: `/health` endpoint returning JSON with server status and active room count for uptime monitoring and load tracking

**Game Rule Enforcement**: Implements complete Castle ruleset including:
- **Special Cards**: 2s reset pile to allow any card, 10s clear the discard pile, four-of-a-kind clears pile, 3s playable on Aces as special exception
- **Play Validation**: Cards must match or exceed pile top rank (with special card exceptions), multiple cards of same rank can be played simultaneously
- **Card Progression**: Players draw to maintain 3 cards in hand while deck available, then play from face-up cards, finally play face-down cards (blind)
- **Pile Pickup**: Player picks up entire discard pile if unable to make valid play
- **Victory Condition**: First player to discard all cards (hand, face-up, face-down) wins

**Server Structure**: Single-process Node.js application suitable for moderate concurrent player loads. In-memory state storage using JavaScript objects and Maps for rooms and player connections. No database dependency for game state (ephemeral sessions). WebSocket server runs on same port as HTTP server using upgrade protocol.

### External Dependencies

**Runtime Dependencies**:
- **ws** (v8.18.3): WebSocket implementation for Node.js providing the real-time bidirectional communication layer between server and browser clients

**External Services**:
- **Google Fonts API**: Delivers Inter (weights 400-700) and Poppins (weights 500-700) web fonts for typography

**Browser APIs**:
- **WebSocket API**: Native browser WebSocket for client-server real-time communication
- **DOM API**: Standard HTML5 APIs for UI manipulation and event handling
- **CSS Custom Properties**: CSS variables for theming and responsive scaling

**Development Requirements**:
- Node.js >=16.0.0 (specified in package.json engines)
- Modern browser with WebSocket support (all major browsers since 2012)

**No Database**: Application uses in-memory state management. All game sessions are ephemeral and lost on server restart. Room and player data exists only in JavaScript objects during runtime.