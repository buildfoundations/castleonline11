# Castle Online - Multiplayer Card Game

## Overview

Castle Online is a real-time multiplayer browser-based card game implementing the Castle (Palace) shedding card game rules for 2-5 players. The application uses a WebSocket-based architecture with a Node.js backend and vanilla HTML/CSS/JavaScript frontend. Players can create or join game rooms using 5-character room IDs, participate in a lobby system to browse available games, and play through the complete Castle card game ruleset with real-time state synchronization and in-game chat.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack**: Vanilla JavaScript, HTML5, CSS3 with custom properties (CSS variables)

**Design Pattern**: Single-page application (SPA) with screen-based navigation using visibility toggling. The application maintains a centralized `gameState` object that tracks the entire client-side game state including player information, cards, game phase, and WebSocket connection status.

**UI Structure**: The interface is divided into three main screens:
- Menu screen: Player registration, room creation/joining, and lobby browsing
- Waiting screen: Pre-game lobby where players gather before starting
- Game screen: Main gameplay interface with table-style card layout

**State Management**: All game state is managed through a single `gameState` object that serves as the source of truth for the client. State updates are triggered by WebSocket messages from the server, ensuring synchronization across all connected clients.

**Communication**: WebSocket protocol for bidirectional real-time communication with the backend. The frontend automatically determines the WebSocket URL based on the current page protocol (ws:// or wss://) and hostname.

### Backend Architecture

**Technology Stack**: Node.js with the `ws` WebSocket library

**Design Pattern**: Event-driven architecture using WebSocket message handlers. The server acts as a central authority for game logic, maintaining all authoritative game state and broadcasting updates to connected clients.

**Core Responsibilities**:
- WebSocket connection management for real-time multiplayer communication
- Room lifecycle management (creation, joining, player removal)
- Lobby system with room discovery and player count tracking
- Game state management including deck generation, card dealing, and turn tracking
- Game rule enforcement for the Castle card game
- Chat message routing within rooms
- Static file serving for the frontend application

**Server Structure**: The backend combines an HTTP server for static file serving with a WebSocket server for game communication. It includes a health check endpoint at `/health` for monitoring service status.

### Game Logic Architecture

**Card Game Rules Implementation**: The system implements the complete Castle (Palace) ruleset:
- Single 52-card deck with dynamic distribution (52 - 9×players cards in draw pile)
- Four-stage game flow: Selection → Swap → Playing → Ended
- Card dealing: 3 face-down (hidden) + 6 selection cards, players choose 3 for bottom pile
- Pre-game card swapping phase allowing players to optimize their face-up cards
- Turn-based gameplay with clockwise rotation
- Special card effects:
  - 2s reset the pile (any card can be played on a 2)
  - 7s are power cards (can be played on anything, next player must play ≤7 or a power card)
  - 10s clear the pile completely
  - Four-of-a-kind clears the pile (works as power play even over a 7)
  - 3s are playable on Aces
- Auto-select feature: clicking a card selects all cards of that rank in hand
- Support for playing multiple cards of the same rank simultaneously
- Progressive card source usage (hand → face-up → face-down)
- Win condition detection when a player discards all cards

**Game Phases**:
1. Selection: Players receive 3 face-down + 6 visible cards, must select 3 for bottom pile
2. Swap: Players can swap cards between hand and face-up pile to optimize
3. Playing: Main gameplay with turn-based card plays
4. Ended: Game concludes when a player discards all cards

**Turn Management**: The server enforces turn order, validates moves against the current game state and rules, and prevents out-of-turn actions.

**State Synchronization**: All game state changes are immediately broadcast to all players in a room, ensuring consistent views across all clients.

### Communication Protocol

**Message-Based Architecture**: The system uses JSON messages over WebSocket with a type-based routing pattern. Each message contains a `type` field that determines how it should be processed.

**Message Categories**:
- Connection messages: Player registration and room joining/creation
- Lobby messages: Room list updates and refresh requests
- Game action messages: Card plays, swaps, and turn progression
- State synchronization messages: Full game state updates broadcast to all players
- Chat messages: In-room text communication

### Static File Serving

**HTTP Server**: The Node.js backend includes an integrated HTTP server that serves the frontend application files, eliminating the need for a separate web server.

**MIME Type Handling**: Proper content-type headers are set based on file extensions for HTML, CSS, JavaScript, and image assets.

**Caching Strategy**: Cache control headers are configured to prevent caching, ensuring players always receive the latest version of the application (important for game updates and bug fixes).

## External Dependencies

### NPM Packages

**ws (v8.18.3)**: WebSocket library providing the core real-time communication infrastructure. This is the only production dependency, chosen for its lightweight nature, performance, and widespread adoption.

### Browser APIs

**WebSocket API**: Native browser WebSocket support for real-time bidirectional communication with the game server.

**DOM Manipulation**: Standard browser APIs for rendering UI, handling user input, and managing screen transitions.

### Font Resources

**Google Fonts**: 
- Inter: Primary UI font for readability
- Poppins: Display font for titles and headings

These are loaded via CDN for consistent typography across different platforms.

### Development Constraints

**Node.js Version**: Requires Node.js 16.0.0 or higher (specified in package.json engines field)

**No Database**: The application uses in-memory storage for all game state and room data. This means game state is lost on server restart, which is acceptable for a casual multiplayer card game but means no persistence of game history or player statistics.

**No Authentication**: Players identify themselves with a simple name input without any authentication mechanism. Room access is controlled solely by knowledge of the 5-character room ID.

**No External Game Services**: All game logic, matchmaking, and state management is handled internally without reliance on third-party game platforms or services.