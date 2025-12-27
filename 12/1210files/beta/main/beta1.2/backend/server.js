const http = require('http');
const { WebSocketServer, WebSocket } = require('ws');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 5000;

const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

const httpServer = http.createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    
    if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ 
            status: 'ok', 
            game: 'Castle Online',
            rooms: Object.keys(rooms).length 
        }));
        return;
    }
    
    let filePath = req.url === '/' ? '/index.html' : req.url;
    const fullPath = path.join(__dirname, '../frontend', filePath);
    
    fs.readFile(fullPath, (err, data) => {
        if (err) {
            res.writeHead(404);
            res.end('Not Found');
            return;
        }
        
        const ext = path.extname(filePath);
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(data);
    });
});

const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

const rooms = {};
const players = new Map();
const lobbyClients = new Set();

const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

function getCardValue(rank) {
    const values = {
        '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
        '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14
    };
    return values[rank] || 0;
}

function createDeck() {
    const deck = [];
    for (const suit of SUITS) {
        for (const rank of RANKS) {
            deck.push({ suit, rank, value: getCardValue(rank) });
        }
    }
    return deck;
}

function shuffleDeck(deck) {
    const shuffled = [...deck];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

function generateRoomId() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let id = '';
    for (let i = 0; i < 5; i++) {
        id += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    if (rooms[id]) return generateRoomId();
    return id;
}

function generatePlayerId() {
    return 'player_' + Math.random().toString(36).substr(2, 9);
}

function getLobbyData() {
    return Object.values(rooms).map(room => ({
        roomId: room.id,
        playerCount: room.players.size,
        maxPlayers: 5,
        gameStarted: room.gameStarted,
        hostName: room.getHostName()
    })).filter(r => !r.gameStarted && r.playerCount < 5);
}

function broadcastLobby() {
    const lobbyData = getLobbyData();
    const message = JSON.stringify({ type: 'lobby_update', rooms: lobbyData });
    for (const client of lobbyClients) {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    }
}

class Room {
    constructor(id, hostId) {
        this.id = id;
        this.hostId = hostId;
        this.players = new Map();
        this.deck = [];
        this.discardPile = [];
        this.gameStarted = false;
        this.gamePhase = 'waiting';
        this.currentTurn = null;
        this.turnOrder = [];
        this.turnIndex = 0;
        this.chatMessages = [];
        this.swapPhaseComplete = new Set();
    }

    getHostName() {
        const host = this.players.get(this.hostId);
        return host ? host.name : 'Unknown';
    }

    addPlayer(playerId, playerName, ws) {
        this.players.set(playerId, {
            id: playerId,
            name: playerName,
            ws: ws,
            hand: [],
            faceUp: [],
            faceDown: [],
            isHost: playerId === this.hostId,
            ready: false
        });
    }

    removePlayer(playerId) {
        const player = this.players.get(playerId);
        this.players.delete(playerId);
        
        if (playerId === this.hostId && this.players.size > 0) {
            const newHost = this.players.values().next().value;
            this.hostId = newHost.id;
            newHost.isHost = true;
        }
        
        return player;
    }

    getPlayersInfo() {
        return Array.from(this.players.values()).map(p => ({
            id: p.id,
            name: p.name,
            isHost: p.isHost,
            handCount: p.hand.length,
            faceUpCount: p.faceUp.length,
            faceDownCount: p.faceDown.length,
            ready: p.ready,
            selectionComplete: this.selectionPhaseComplete?.has(p.id) || false,
            selectedBottomCards: p.selectedBottomCards || []
        }));
    }

    getPlayerCards(playerId) {
        const player = this.players.get(playerId);
        if (!player) return null;
        return {
            hand: player.hand,
            faceUp: player.faceUp,
            faceDownCount: player.faceDown.length,
            selectionCards: player.selectionCards || [],
            selectedBottomCards: player.selectedBottomCards || []
        };
    }

    startGame() {
        const numPlayers = this.players.size;
        
        this.deck = [];
        this.deck.push(...createDeck());
        this.deck = shuffleDeck(this.deck);
        
        this.discardPile = [];
        this.gameStarted = true;
        this.gamePhase = 'selection';
        this.selectionPhaseComplete = new Set();
        this.swapPhaseComplete = new Set();
        
        for (const player of this.players.values()) {
            player.faceDown = [];
            player.faceUp = [];
            player.hand = [];
            player.selectionCards = [];
            player.selectedBottomCards = [];
            
            for (let i = 0; i < 3 && this.deck.length > 0; i++) {
                player.faceDown.push(this.deck.pop());
            }
            for (let i = 0; i < 6 && this.deck.length > 0; i++) {
                player.selectionCards.push(this.deck.pop());
            }
        }
        
        this.turnOrder = Array.from(this.players.keys());
    }

    findStartingPlayer() {
        let lowestValue = Infinity;
        let startingPlayer = this.turnOrder[0];
        
        for (const playerId of this.turnOrder) {
            const player = this.players.get(playerId);
            for (const card of player.hand) {
                if (card.value < lowestValue && card.rank !== '2' && card.rank !== '3' && card.rank !== '10') {
                    lowestValue = card.value;
                    startingPlayer = playerId;
                }
            }
        }
        
        this.turnIndex = this.turnOrder.indexOf(startingPlayer);
        this.currentTurn = startingPlayer;
        this.gamePhase = 'playing';
    }

    getTopCard() {
        if (this.discardPile.length === 0) return null;
        return this.discardPile[this.discardPile.length - 1];
    }

    canPlayCard(card) {
        if (card.rank === '2' || card.rank === '10') return true;
        
        if (card.rank === '7') return true;
        
        const topCard = this.getTopCard();
        if (!topCard) return true;
        
        if (topCard.rank === '7') {
            return card.value <= 7 || card.rank === '2' || card.rank === '10';
        }
        
        if (card.rank === '3' && topCard.rank === 'A') return true;
        
        return card.value >= topCard.value;
    }

    playCards(playerId, cardIndices, source) {
        const player = this.players.get(playerId);
        if (!player) return { success: false, message: 'Player not found' };
        if (this.currentTurn !== playerId) return { success: false, message: 'Not your turn' };
        
        let sourceCards;
        if (source === 'hand') {
            sourceCards = player.hand;
        } else if (source === 'faceUp') {
            if (player.hand.length > 0) return { success: false, message: 'Must play hand cards first' };
            sourceCards = player.faceUp;
        } else if (source === 'faceDown') {
            if (player.hand.length > 0 || player.faceUp.length > 0) {
                return { success: false, message: 'Must play hand and face-up cards first' };
            }
            sourceCards = player.faceDown;
        } else {
            return { success: false, message: 'Invalid source' };
        }
        
        if (cardIndices.some(i => i < 0 || i >= sourceCards.length)) {
            return { success: false, message: 'Invalid card index' };
        }
        
        const cardsToPlay = cardIndices.map(i => sourceCards[i]);
        
        const firstRank = cardsToPlay[0].rank;
        if (!cardsToPlay.every(c => c.rank === firstRank)) {
            return { success: false, message: 'All cards must be same rank' };
        }
        
        const isFourOfAKind = cardsToPlay.length === 4;
        
        if (source === 'faceDown') {
            const card = cardsToPlay[0];
            if (!this.canPlayCard(card) && !isFourOfAKind) {
                this.discardPile.push(card);
                const remaining = sourceCards.filter((_, i) => !cardIndices.includes(i));
                player.faceDown = remaining;
                
                player.hand = [...this.discardPile];
                this.discardPile = [];
                
                this.nextTurn();
                return { 
                    success: true, 
                    action: 'pickup_facedown',
                    message: 'Face-down card could not be played, picked up pile'
                };
            }
        } else {
            if (!this.canPlayCard(cardsToPlay[0]) && !isFourOfAKind) {
                return { success: false, message: 'Cannot play that card' };
            }
        }
        
        const remaining = sourceCards.filter((_, i) => !cardIndices.includes(i));
        if (source === 'hand') player.hand = remaining;
        else if (source === 'faceUp') player.faceUp = remaining;
        else player.faceDown = remaining;
        
        for (const card of cardsToPlay) {
            this.discardPile.push(card);
        }
        
        let pileClear = false;
        
        if (firstRank === '10') {
            this.discardPile = [];
            pileClear = true;
        }
        
        if (this.checkFourOfAKind()) {
            this.discardPile = [];
            pileClear = true;
        }
        
        if (source === 'hand' && this.deck.length > 0) {
            const cardsToDraw = Math.min(3 - player.hand.length, this.deck.length);
            for (let i = 0; i < cardsToDraw; i++) {
                player.hand.push(this.deck.pop());
            }
        }
        
        if (this.checkWinner(playerId)) {
            return { success: true, action: 'win', winner: playerId };
        }
        
        if (!pileClear) {
            this.nextTurn();
        }
        
        return { success: true, action: pileClear ? 'clear' : 'play' };
    }

    checkFourOfAKind() {
        if (this.discardPile.length < 4) return false;
        const last4 = this.discardPile.slice(-4);
        return last4.every(c => c.rank === last4[0].rank);
    }

    checkWinner(playerId) {
        const player = this.players.get(playerId);
        return player.hand.length === 0 && 
               player.faceUp.length === 0 && 
               player.faceDown.length === 0;
    }

    pickupPile(playerId) {
        const player = this.players.get(playerId);
        if (!player) return { success: false, message: 'Player not found' };
        if (this.currentTurn !== playerId) return { success: false, message: 'Not your turn' };
        
        player.hand = [...player.hand, ...this.discardPile];
        this.discardPile = [];
        
        this.nextTurn();
        return { success: true };
    }

    nextTurn() {
        const activePlayers = this.turnOrder.filter(id => {
            const player = this.players.get(id);
            if (!player) return false;
            return player.hand.length > 0 || player.faceUp.length > 0 || player.faceDown.length > 0;
        });
        
        if (activePlayers.length === 0) {
            this.currentTurn = null;
            return;
        }
        
        if (activePlayers.length === 1) {
            this.currentTurn = activePlayers[0];
            return;
        }
        
        this.turnOrder = activePlayers;
        this.turnIndex = (this.turnIndex + 1) % this.turnOrder.length;
        this.currentTurn = this.turnOrder[this.turnIndex];
    }

    selectBottomCards(playerId, cardIndices) {
        const player = this.players.get(playerId);
        if (!player) return { success: false, message: 'Player not found' };
        if (this.gamePhase !== 'selection') return { success: false, message: 'Not in selection phase' };
        
        if (!Array.isArray(cardIndices) || cardIndices.length !== 3) {
            return { success: false, message: 'Must select exactly 3 cards for bottom pile' };
        }
        
        const uniqueIndices = [...new Set(cardIndices)];
        if (uniqueIndices.length !== 3) {
            return { success: false, message: 'Must select 3 different cards' };
        }
        
        if (cardIndices.some(i => i < 0 || i >= player.selectionCards.length)) {
            return { success: false, message: 'Invalid card index' };
        }
        
        const selectedCards = cardIndices.map(i => player.selectionCards[i]);
        const remainingCards = player.selectionCards.filter((_, i) => !cardIndices.includes(i));
        
        player.selectedBottomCards = selectedCards;
        player.faceUp = selectedCards;
        player.hand = remainingCards;
        player.selectionCards = [];
        
        this.selectionPhaseComplete.add(playerId);
        
        if (this.selectionPhaseComplete.size === this.players.size) {
            this.gamePhase = 'swap';
            return { success: true, allComplete: true };
        }
        
        return { success: true, allComplete: false };
    }

    swapCards(playerId, handIndex, faceUpIndex) {
        const player = this.players.get(playerId);
        if (!player) return { success: false, message: 'Player not found' };
        if (this.gamePhase !== 'swap') return { success: false, message: 'Not in swap phase' };
        
        if (handIndex < 0 || handIndex >= player.hand.length ||
            faceUpIndex < 0 || faceUpIndex >= player.faceUp.length) {
            return { success: false, message: 'Invalid card index' };
        }
        
        const temp = player.hand[handIndex];
        player.hand[handIndex] = player.faceUp[faceUpIndex];
        player.faceUp[faceUpIndex] = temp;
        
        return { success: true };
    }

    playerReady(playerId) {
        const player = this.players.get(playerId);
        if (!player) return false;
        player.ready = true;
        this.swapPhaseComplete.add(playerId);
        
        if (this.swapPhaseComplete.size === this.players.size) {
            this.findStartingPlayer();
            return true;
        }
        return false;
    }

    addChatMessage(playerId, message) {
        const player = this.players.get(playerId);
        if (!player) return null;
        
        const chatMsg = {
            id: Date.now(),
            playerId,
            playerName: player.name,
            message,
            timestamp: new Date().toISOString()
        };
        
        this.chatMessages.push(chatMsg);
        if (this.chatMessages.length > 100) {
            this.chatMessages.shift();
        }
        
        return chatMsg;
    }

    getGameState(forPlayerId = null) {
        const state = {
            roomId: this.id,
            gamePhase: this.gamePhase,
            currentTurn: this.currentTurn,
            deckCount: this.deck.length,
            discardPile: this.discardPile.slice(-4),
            discardPileCount: this.discardPile.length,
            players: this.getPlayersInfo(),
            topCard: this.getTopCard()
        };
        
        if (forPlayerId) {
            state.myCards = this.getPlayerCards(forPlayerId);
        }
        
        return state;
    }

    broadcast(message, excludePlayerId = null) {
        for (const [playerId, player] of this.players) {
            if (playerId !== excludePlayerId && player.ws.readyState === WebSocket.OPEN) {
                player.ws.send(JSON.stringify(message));
            }
        }
    }

    broadcastToAll(message) {
        for (const player of this.players.values()) {
            if (player.ws.readyState === WebSocket.OPEN) {
                player.ws.send(JSON.stringify(message));
            }
        }
    }

    broadcastGameState() {
        for (const [playerId, player] of this.players) {
            if (player.ws.readyState === WebSocket.OPEN) {
                player.ws.send(JSON.stringify({
                    type: 'game_state',
                    ...this.getGameState(playerId)
                }));
            }
        }
    }

    isEmpty() {
        return this.players.size === 0;
    }
}

function handleGetLobby(ws) {
    lobbyClients.add(ws);
    ws.send(JSON.stringify({
        type: 'lobby_update',
        rooms: getLobbyData()
    }));
}

function handleCreateRoom(ws, data) {
    lobbyClients.delete(ws);
    
    const roomId = generateRoomId();
    const playerId = generatePlayerId();
    const playerName = data.playerName || 'Player';
    
    const room = new Room(roomId, playerId);
    room.addPlayer(playerId, playerName, ws);
    rooms[roomId] = room;
    
    players.set(ws, { playerId, roomId });
    
    ws.send(JSON.stringify({
        type: 'room_created',
        roomId: roomId,
        playerId: playerId,
        isHost: true,
        players: room.getPlayersInfo()
    }));
    
    broadcastLobby();
    console.log(`Room ${roomId} created by ${playerName}`);
}

function handleJoinRoom(ws, data) {
    lobbyClients.delete(ws);
    
    const roomId = data.roomId?.toUpperCase();
    const playerName = data.playerName || 'Player';
    
    const room = rooms[roomId];
    if (!room) {
        ws.send(JSON.stringify({
            type: 'error',
            message: 'Room not found. Please check the room code or create a new room.'
        }));
        return;
    }
    
    if (room.gameStarted) {
        ws.send(JSON.stringify({
            type: 'error',
            message: 'Game already in progress'
        }));
        return;
    }
    
    if (room.players.size >= 5) {
        ws.send(JSON.stringify({
            type: 'error',
            message: 'Room is full (max 5 players)'
        }));
        return;
    }
    
    const playerId = generatePlayerId();
    room.addPlayer(playerId, playerName, ws);
    
    players.set(ws, { playerId, roomId });
    
    ws.send(JSON.stringify({
        type: 'room_joined',
        roomId: roomId,
        playerId: playerId,
        isHost: false,
        players: room.getPlayersInfo()
    }));
    
    room.broadcast({
        type: 'player_joined',
        playerName: playerName,
        playerId: playerId,
        players: room.getPlayersInfo()
    }, playerId);
    
    broadcastLobby();
    console.log(`${playerName} joined room ${roomId}`);
}

function handleLeaveRoom(ws) {
    const playerData = players.get(ws);
    if (!playerData) return;
    
    const { playerId, roomId } = playerData;
    const room = rooms[roomId];
    
    if (room) {
        const player = room.removePlayer(playerId);
        
        if (room.isEmpty()) {
            delete rooms[roomId];
            console.log(`Room ${roomId} deleted (empty)`);
        } else {
            room.broadcast({
                type: 'player_left',
                playerId: playerId,
                playerName: player?.name || 'Player',
                newHostId: room.hostId,
                players: room.getPlayersInfo()
            });
            
            if (room.gameStarted) {
                room.broadcastGameState();
            }
        }
        
        broadcastLobby();
    }
    
    players.delete(ws);
}

function handleStartGame(ws) {
    const playerData = players.get(ws);
    if (!playerData) return;
    
    const { playerId, roomId } = playerData;
    const room = rooms[roomId];
    
    if (!room) {
        ws.send(JSON.stringify({ type: 'error', message: 'Room not found' }));
        return;
    }
    
    if (room.hostId !== playerId) {
        ws.send(JSON.stringify({ type: 'error', message: 'Only the host can start the game' }));
        return;
    }
    
    if (room.players.size < 2) {
        ws.send(JSON.stringify({ type: 'error', message: 'Need at least 2 players to start' }));
        return;
    }
    
    room.startGame();
    
    room.broadcastToAll({
        type: 'game_started',
        gamePhase: room.gamePhase
    });
    
    room.broadcastGameState();
    broadcastLobby();
    
    console.log(`Game started in room ${roomId}`);
}

function handleSelectBottomCards(ws, data) {
    const playerData = players.get(ws);
    if (!playerData) return;
    
    const { playerId, roomId } = playerData;
    const room = rooms[roomId];
    
    if (!room) return;
    
    const result = room.selectBottomCards(playerId, data.cardIndices);
    
    if (result.success) {
        ws.send(JSON.stringify({
            type: 'selection_success',
            myCards: room.getPlayerCards(playerId)
        }));
        
        room.broadcastToAll({
            type: 'player_selection_complete',
            playerId,
            players: room.getPlayersInfo()
        });
        
        if (result.allComplete) {
            room.broadcastToAll({
                type: 'selection_phase_complete',
                gamePhase: room.gamePhase
            });
            room.broadcastGameState();
        }
    } else {
        ws.send(JSON.stringify({ type: 'error', message: result.message }));
    }
}

function handleSwapCards(ws, data) {
    const playerData = players.get(ws);
    if (!playerData) return;
    
    const { playerId, roomId } = playerData;
    const room = rooms[roomId];
    
    if (!room) return;
    
    const result = room.swapCards(playerId, data.handIndex, data.faceUpIndex);
    
    if (result.success) {
        ws.send(JSON.stringify({
            type: 'swap_success',
            myCards: room.getPlayerCards(playerId)
        }));
    } else {
        ws.send(JSON.stringify({ type: 'error', message: result.message }));
    }
}

function handlePlayerReady(ws) {
    const playerData = players.get(ws);
    if (!playerData) return;
    
    const { playerId, roomId } = playerData;
    const room = rooms[roomId];
    
    if (!room) return;
    
    const allReady = room.playerReady(playerId);
    
    room.broadcastToAll({
        type: 'player_ready',
        playerId,
        players: room.getPlayersInfo()
    });
    
    if (allReady) {
        room.broadcastToAll({
            type: 'swap_phase_complete',
            currentTurn: room.currentTurn,
            gamePhase: room.gamePhase
        });
        room.broadcastGameState();
    }
}

function handlePlayCards(ws, data) {
    const playerData = players.get(ws);
    if (!playerData) return;
    
    const { playerId, roomId } = playerData;
    const room = rooms[roomId];
    
    if (!room) return;
    
    const result = room.playCards(playerId, data.cardIndices, data.source);
    
    if (result.success) {
        if (result.action === 'win') {
            const winner = room.players.get(result.winner);
            room.broadcastToAll({
                type: 'game_over',
                winnerId: result.winner,
                winnerName: winner?.name || 'Unknown'
            });
            room.gamePhase = 'ended';
        }
        room.broadcastGameState();
    } else {
        ws.send(JSON.stringify({ type: 'error', message: result.message }));
    }
}

function handlePickupPile(ws) {
    const playerData = players.get(ws);
    if (!playerData) return;
    
    const { playerId, roomId } = playerData;
    const room = rooms[roomId];
    
    if (!room) return;
    
    const result = room.pickupPile(playerId);
    
    if (result.success) {
        room.broadcastGameState();
    } else {
        ws.send(JSON.stringify({ type: 'error', message: result.message }));
    }
}

function handleChat(ws, data) {
    const playerData = players.get(ws);
    if (!playerData) return;
    
    const { playerId, roomId } = playerData;
    const room = rooms[roomId];
    
    if (!room) return;
    
    const chatMsg = room.addChatMessage(playerId, data.message);
    
    if (chatMsg) {
        room.broadcastToAll({
            type: 'chat_message',
            ...chatMsg
        });
    }
}

function handleDisconnect(ws) {
    lobbyClients.delete(ws);
    handleLeaveRoom(ws);
    console.log('Client disconnected');
}

wss.on('connection', (ws) => {
    console.log('New client connected');
    
    ws.on('message', (data) => {
        try {
            const message = JSON.parse(data.toString());
            console.log('Received:', message.type);
            
            switch (message.type) {
                case 'get_lobby':
                case 'subscribe_lobby':
                    handleGetLobby(ws);
                    break;
                case 'create_room':
                    handleCreateRoom(ws, message);
                    break;
                case 'join_room':
                    handleJoinRoom(ws, message);
                    break;
                case 'leave_room':
                    handleLeaveRoom(ws);
                    break;
                case 'start_game':
                    handleStartGame(ws);
                    break;
                case 'select_bottom_cards':
                    handleSelectBottomCards(ws, message);
                    break;
                case 'swap_cards':
                    handleSwapCards(ws, message);
                    break;
                case 'player_ready':
                    handlePlayerReady(ws);
                    break;
                case 'play_cards':
                    handlePlayCards(ws, message);
                    break;
                case 'pickup_pile':
                    handlePickupPile(ws);
                    break;
                case 'chat':
                    handleChat(ws, message);
                    break;
                default:
                    console.log('Unknown message type:', message.type);
            }
        } catch (error) {
            console.error('Error processing message:', error);
            ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
        }
    });
    
    ws.on('close', () => handleDisconnect(ws));
    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        handleDisconnect(ws);
    });
});

httpServer.listen(PORT, '0.0.0.0', () => {
    console.log('============================================');
    console.log('  Castle Online - Game Server');
    console.log('============================================');
    console.log(`  Server: http://0.0.0.0:${PORT}`);
    console.log(`  WebSocket: ws://0.0.0.0:${PORT}/ws`);
    console.log('============================================');
});

process.on('SIGTERM', () => {
    console.log('Shutting down...');
    wss.close();
    httpServer.close();
});
