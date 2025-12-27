# Castle Online - Multiplayer Card Game

## Overview

Castle Online is a real-time multiplayer browser-based card game implementing the Castle (Palace) shedding card game for 2-5 players. Players create or join game rooms using 5-character room codes and compete to be the first to discard all their cards. The game features a modern dark aesthetic with glassmorphic UI elements, cinematic visual polish, and sophisticated card interactions.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack**: Vanilla JavaScript (ES6+) with no framework dependencies, HTML5, CSS3 with custom properties for theming and responsive scaling, Google Fonts (Inter for body text, Poppins for headings).

**Design Pattern**: Single-page application (SPA) with screen-based navigation managed through CSS visibility toggling. The architecture centers on a single `gameState` object that serves as the client-side source of truth, updated via WebSocket messages from the authoritative server.

**UI Structure**: Three-screen navigation system:
- **Menu Screen**: Entry point with player name registration, room creation/joining via 5-character codes, live lobby browser displaying all active rooms with real-time player counts, and animated background with floating card suits and orbs for visual appeal.
- **Waiting Screen**: Pre-game lobby showing shareable room code, live player list with host designation, host-controlled game start button, and in-room chat functionality.
- **Game Screen**: Table-style gameplay interface featuring circular player positioning around a central table, opponent card indicators at the perimeter, player's hand and piles at the bottom, deck counter, discard pile with top card visibility, turn indicators, and action buttons for card plays.

**Visual Design Philosophy**: Modern dark theme inspired by premium card games with gradient backgrounds (dark slate to near-black), glassmorphic UI cards with backdrop blur effects, emerald green (#10b981) primary accent for actions and success states, sophisticated color palette using CSS custom properties, cinematic polish with glowing text effects and pulsing turn indicators, and tactile 3D card rendering with layered shadows and depth.

**Card Interaction System**: Multi-source card selection supporting hand cards, face-up pile cards, face-down pile cards, and initial selection phase (choosing 3 cards from 6 for face-up positions). Uses click-based selection with visual feedback (glowing borders, scaling transforms) and batch play support for multiple cards of the same rank.

**Responsive Design**: Dynamic card scaling system using CSS custom property (`--card-scale`) that adjusts based on viewport dimensions. Scale factors range from 0.6 for mobile devices (<480px) to 1.0 for desktop (>1280px), with additional height-based constraints to ensure playability on all screen sizes.

**Card Sorting**: Custom sorting algorithm ordering cards by rank (3→4→5→6→7→8→9→10→J→Q→K→A→2) then by suit (clubs→diamonds→hearts→spades) for consistent display across all player views and piles.

**State Management**: WebSocket-driven architecture where server messages trigger state mutations that automatically re-render affected UI components. Client validates user actions before sending requests to prevent unnecessary server round-trips.

**Planned Visual Enhancements**: Round-table aesthetic with circular player seating, pile label styling with glowing text and capsule backgrounds, enhanced card rendering with 3D depth effects and surface textures, dynamic hand fan-out animation on hover, and elimination of card flickering through granular DOM updates.

### Backend Architecture

**Technology Stack**: Node.js runtime with `ws` WebSocket library for real-time bidirectional communication, native HTTP module for serving static frontend files.

**Design Pattern**: Event-driven architecture using WebSocket message handlers. Server maintains authoritative game state as the single source of truth, validates all game actions server-side to prevent cheating, and broadcasts state updates to all connected clients in affected rooms.

**Core Services**:
- **Connection Management**: Handles WebSocket lifecycle including connection establishment, player identification through name registration, graceful disconnection cleanup, and automatic room departure on disconnect.
- **Room Management**: Dynamic room creation with 5-character alphanumeric IDs, join/leave operations with capacity validation (2-5 players), host designation (first player becomes host), automatic host transfer on departure, and room deletion when empty.
- **Lobby System**: Real-time lobby broadcasting showing all active rooms with current player counts, automatic updates triggered by room state changes (creation, join, leave, deletion), subscription-based lobby updates only for clients viewing the lobby.
- **Game State Authority**: Complete server-side game logic including deck generation (1 standard 52-card deck for 2 players, 2 decks for 3-5 players), initial card dealing (3 face-down + 6 selection cards), turn tracking, move validation, and win condition detection.
- **Move Validation**: Enforces all Castle game rules server-side including rank comparison, special card mechanics (2s reset pile, 10s clear pile, four-of-a-kind clears pile, 3s playable on Aces), card progression (hand → face-up → face-down), and turn order enforcement.
- **Chat System**: In-room message broadcasting for player communication during waiting and gameplay phases with sender identification.
- **Static File Serving**: HTTP server delivering frontend assets (HTML, CSS, JavaScript) with proper MIME type detection, cache control headers (no-cache for development), and 404 handling for missing resources.
- **Health Monitoring**: `/health` endpoint returning JSON with server status and active room count for uptime monitoring and load tracking.

**Game Rule Implementation**: Complete Castle (Palace) ruleset including:
- **Card Hierarchy**: Standard ranking where played cards must match or exceed pile top rank, with special exceptions for magic cards.
- **Special Cards**: 2s (reset pile to allow any card), 10s (clear discard pile), four-of-a-kind (clear pile), 3s (can be played on Aces as special exception).
- **Multi-Card Plays**: Players can play multiple cards of the same rank simultaneously as a single move.
- **Card Progression**: Players draw to maintain 3 cards in hand while deck available, then play from face-up cards, finally play face-down cards blind.
- **Pick-Up Mechanic**: Players must pick up entire discard pile if unable to play valid cards.
- **Win Condition**: First player to discard all cards (face-down, face-up, and hand) wins the game.
- **Turn Order**: Clockwise turn progression with turn skipping when players pick up pile.

## External Dependencies

### Third-Party Services

**WebSocket Library**: Uses `ws` (version ^8.14.2) for WebSocket server implementation, providing reliable real-time bidirectional communication between clients and server.

**Google Fonts**: Loads Inter font family (weights 400, 500, 600, 700) for UI text and Poppins font family (weights 500, 600, 700) for display/heading text via CDN for enhanced typography.

### Runtime Requirements

**Node.js**: Requires Node.js version 16.0.0 or higher for backend server execution.

**Browser Compatibility**: Requires modern browser with WebSocket support, ES6+ JavaScript support, and CSS custom properties support (Chrome/Edge 88+, Firefox 85+, Safari 14+).

### Network Configuration

**WebSocket Protocol**: Automatically detects HTTP vs HTTPS and uses corresponding WebSocket protocol (ws:// or wss://) for secure connections.

**Port Configuration**: Defaults to port 5000 but configurable via PORT environment variable for deployment flexibility.

**CORS**: No explicit CORS configuration as frontend is served from same origin as WebSocket server.