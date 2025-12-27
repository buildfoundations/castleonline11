# Castle Online - Multiplayer Card Game

## Overview

Castle Online is a real-time multiplayer browser-based card game that implements the Castle (Palace) shedding card game for 2-5 players. Players create or join game rooms using 5-character room codes, select their starting cards, and compete to be the first to discard all cards following traditional Castle rules including special card mechanics (2s reset, 10s clear, four-of-a-kind clears).

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack**: Vanilla JavaScript (ES6+) with no framework dependencies, HTML5, CSS3 with custom properties for theming and responsive scaling, Google Fonts (Inter for body text, Poppins for headings).

**Design Pattern**: Single-page application (SPA) with screen-based navigation managed through CSS visibility toggling. The architecture centers on a single `gameState` object that serves as the client-side source of truth for all game data, player information, and UI state.

**UI Components**:
- **Menu Screen**: Entry point with player name registration, room creation/joining interfaces, and a live lobby browser showing all active rooms with real-time player counts. Features animated background with floating orbs and card suit symbols.
- **Waiting Screen**: Pre-game lobby displaying the shareable room code, live player list with host designation, and host-controlled game start button.
- **Game Screen**: Main gameplay interface with table-style layout featuring opponent card positions at the top, central play area with deck and discard pile, player's hand at the bottom, and face-up/face-down card piles. Includes turn indicators, card counters, and action buttons.

**Card Interaction System**: Supports multi-source card selection from hand, face-up pile, face-down pile, and initial selection phase (choosing 3 cards from 6 for face-up positions). Cards are rendered dynamically with suit symbols and rank values. Implements visual feedback for hover states, selection states, and valid/invalid moves.

**Responsive Design**: Dynamic card scaling system using CSS custom properties (`--card-scale`) that adjusts based on viewport dimensions. Scale factors range from 0.6 for mobile devices (<480px width) to 1.0 for desktop (>1280px), with additional height-based constraints for smaller screens.

**Visual Design**: Modern dark theme with gradient backgrounds (slate to near-black), glassmorphic UI elements with backdrop blur effects, emerald green (#10b981) primary color for actions and success states, indigo (#6366f1) secondary color, and red (#ef4444) for danger states. Custom CSS variables enable consistent theming across all components.

**State Management**: WebSocket-driven state updates where server messages trigger state mutations that automatically re-render affected UI components. The client validates user actions before sending to prevent invalid moves, providing immediate feedback while awaiting server confirmation.

**Card Sorting**: Implements custom sorting algorithm that orders cards by rank (3→4→5→6→7→8→9→10→J→Q→K→A→2) and then by suit (clubs→diamonds→hearts→spades) for consistent card display across all players.

### Backend Architecture

**Technology Stack**: Node.js runtime with `ws` WebSocket library for real-time bidirectional communication, native HTTP module for serving static frontend files.

**Design Pattern**: Event-driven architecture using WebSocket message handlers. The server maintains authoritative game state as the single source of truth, validates all game actions server-side, and broadcasts state updates to connected clients.

**Core Services**:
- **Connection Management**: Handles WebSocket lifecycle including connection establishment, player identification through name registration, graceful disconnection cleanup, and automatic room departure on disconnect.
- **Room Management**: Dynamic room creation with 5-character alphanumeric IDs, join/leave operations with capacity validation (2-5 players), host designation (first player becomes host), and automatic room deletion when empty.
- **Lobby System**: Real-time lobby broadcasting showing all active rooms with current player counts, automatic updates triggered by any room state change (creation, join, leave, deletion).
- **Game State Authority**: Complete server-side game logic including deck generation (1 standard 52-card deck for 2 players, 2 decks for 3-5 players), initial card dealing (3 face-down cards + 6 selection cards per player), turn order management, and win condition detection.
- **Move Validation**: Enforces all Castle game rules server-side to prevent cheating, validates card plays against current pile state, handles special card mechanics, and manages card progression through different piles.
- **Chat System**: In-room message broadcasting for player communication during waiting and gameplay phases.
- **Static File Serving**: HTTP server delivering frontend assets with proper MIME type detection, cache control headers (no-cache for development), and 404 handling for missing resources.
- **Health Monitoring**: `/health` endpoint returning JSON with server status and active room count for uptime monitoring.

**Game Rule Implementation**: 
- **Special Cards**: 2s reset pile allowing any card to be played next, 10s clear the discard pile entirely, four-of-a-kind clears the pile, 3s can be played on Aces as a special exception.
- **Play Validation**: Cards must match or exceed the pile's top card rank (with special card exceptions), allows playing multiple cards of the same rank simultaneously.
- **Card Progression**: Players draw cards to maintain 3 in hand while the deck has cards available, then must play from face-up cards, and finally play face-down cards blindly without seeing them.
- **Turn Management**: Tracks current player turn in clockwise order, handles turn advancement after successful plays or pile pickups, determines starting player based on lowest card in initial hands.

**Communication Protocol**: WebSocket messages use JSON format with `type` field for message routing and additional fields for payload data. Message types include room operations (create, join, leave), game actions (start, play cards, pick up pile), lobby updates, and chat messages.

## External Dependencies

**Runtime Dependencies**:
- `ws` (^8.14.2 / ^8.18.3): WebSocket library for Node.js providing the real-time bidirectional communication layer between server and clients.

**External Services**:
- Google Fonts API: Delivers Inter and Poppins font families for typography. Uses preconnect hints for performance optimization.

**Browser APIs**:
- WebSocket API: Native browser WebSocket support for real-time communication.
- HTML5 Drag and Drop API: Implied for card interaction mechanics.
- CSS Custom Properties: For dynamic theming and responsive scaling.

**Development Constraints**:
- Requires Node.js >= 16.0.0 for backend runtime.
- No database - all game state is maintained in-memory, rooms are ephemeral and disappear when empty.
- No user authentication system - players identified only by self-provided names within game sessions.
- No persistence layer - no game history, statistics, or saved games.