const WEBSOCKET_URL = (() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
})();

const CARD_RANK_ORDER = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
const SUIT_ORDER = ['clubs', 'diamonds', 'hearts', 'spades'];

function getCardSortValue(card) {
    const rankIndex = CARD_RANK_ORDER.indexOf(card.rank);
    const suitIndex = SUIT_ORDER.indexOf(card.suit);
    return rankIndex * 10 + suitIndex;
}

function sortCards(cards) {
    if (!cards || !Array.isArray(cards)) return cards;
    return [...cards].sort((a, b) => getCardSortValue(a) - getCardSortValue(b));
}

function calculateCardScale() {
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    
    let scale = 1;
    if (viewportWidth < 480) {
        scale = 0.6;
    } else if (viewportWidth < 768) {
        scale = 0.75;
    } else if (viewportWidth < 1024) {
        scale = 0.85;
    } else if (viewportWidth < 1280) {
        scale = 0.95;
    }
    
    if (viewportHeight < 600) {
        scale = Math.min(scale, 0.7);
    } else if (viewportHeight < 800) {
        scale = Math.min(scale, 0.85);
    }
    
    document.documentElement.style.setProperty('--card-scale', scale);
    return scale;
}

const gameState = {
    socket: null,
    connected: false,
    playerId: null,
    playerName: '',
    roomId: null,
    isHost: false,
    players: [],
    myCards: { hand: [], faceUp: [], faceDownCount: 0, selectionCards: [], selectedBottomCards: [] },
    gamePhase: 'waiting',
    currentTurn: null,
    deckCount: 52,
    discardPile: [],
    discardPileCount: 0,
    selectedHandCard: null,
    selectedCards: new Set(),
    selectedSelectionCards: new Set(),
    currentSource: null,
    focusedRank: null,
    focusedSource: null,
    dealingAnimationPending: false,
    lastRenderedCards: null,
    lastRenderedPhase: null
};

const elements = {};

function initElements() {
    elements.menuScreen = document.getElementById('menu-screen');
    elements.waitingScreen = document.getElementById('waiting-screen');
    elements.gameScreen = document.getElementById('game-screen');
    elements.mainMenu = document.getElementById('main-menu');
    elements.joinMenu = document.getElementById('join-menu');
    elements.lobbyMenu = document.getElementById('lobby-menu');
    elements.playerNameInput = document.getElementById('player-name-input');
    elements.createRoomBtn = document.getElementById('create-room-btn');
    elements.showJoinBtn = document.getElementById('show-join-btn');
    elements.browseRoomsBtn = document.getElementById('browse-rooms-btn');
    elements.roomIdInput = document.getElementById('room-id-input');
    elements.confirmJoinBtn = document.getElementById('confirm-join-btn');
    elements.backBtn = document.getElementById('back-btn');
    elements.lobbyBackBtn = document.getElementById('lobby-back-btn');
    elements.refreshLobbyBtn = document.getElementById('refresh-lobby-btn');
    elements.roomsList = document.getElementById('rooms-list');
    elements.connectionStatus = document.getElementById('connection-status');
    elements.displayRoomId = document.getElementById('display-room-id');
    elements.copyRoomIdBtn = document.getElementById('copy-room-id-btn');
    elements.playerCount = document.getElementById('player-count');
    elements.playersList = document.getElementById('players-list');
    elements.startGameBtn = document.getElementById('start-game-btn');
    elements.leaveRoomBtn = document.getElementById('leave-room-btn');
    elements.gameRoomId = document.getElementById('game-room-id');
    elements.gamePhaseChip = document.getElementById('game-phase-chip');
    elements.turnIndicator = document.getElementById('turn-indicator');
    elements.deckCount = document.getElementById('deck-count');
    elements.deckCountDisplay = document.getElementById('deck-count-display');
    elements.discardPile = document.getElementById('discard-pile');
    elements.pileCount = document.getElementById('pile-count');
    elements.opponentsArea = document.getElementById('opponents-area');
    elements.myName = document.getElementById('my-name');
    elements.swapHint = document.getElementById('swap-hint');
    elements.myFaceDown = document.getElementById('my-face-down');
    elements.myFaceUp = document.getElementById('my-face-up');
    elements.myHand = document.getElementById('my-hand');
    elements.confirmSelectionBtn = document.getElementById('confirm-selection-btn');
    elements.playCardsBtn = document.getElementById('play-cards-btn');
    elements.pickupPileBtn = document.getElementById('pickup-pile-btn');
    elements.readyBtn = document.getElementById('ready-btn');
    elements.chatMessages = document.getElementById('chat-messages');
    elements.chatInput = document.getElementById('chat-input');
    elements.sendChatBtn = document.getElementById('send-chat-btn');
    elements.chatToggle = document.getElementById('chat-toggle');
    elements.chatPanel = document.getElementById('chat-panel');
    elements.toastContainer = document.getElementById('toast-container');
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    elements.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function createPileClearEffect(container, isFourOfKind = false) {
    const effectContainer = document.createElement('div');
    effectContainer.className = 'pile-clear-container';
    
    const ring = document.createElement('div');
    ring.className = 'explosion-ring';
    if (isFourOfKind) {
        ring.style.borderColor = '#a855f7';
    }
    effectContainer.appendChild(ring);
    
    const ring2 = document.createElement('div');
    ring2.className = 'explosion-ring';
    ring2.style.animationDelay = '0.1s';
    if (isFourOfKind) {
        ring2.style.borderColor = '#8b5cf6';
    }
    effectContainer.appendChild(ring2);
    
    const particleTypes = isFourOfKind ? ['glow', 'spark'] : ['fire', 'glow', 'spark'];
    const particleCount = 20;
    
    for (let i = 0; i < particleCount; i++) {
        const particle = document.createElement('div');
        const angle = (i / particleCount) * Math.PI * 2;
        const distance = 60 + Math.random() * 40;
        const tx = Math.cos(angle) * distance;
        const ty = Math.sin(angle) * distance;
        
        particle.className = `particle ${particleTypes[i % particleTypes.length]}`;
        particle.style.setProperty('--tx', `${tx}px`);
        particle.style.setProperty('--ty', `${ty}px`);
        particle.style.left = '50%';
        particle.style.top = '50%';
        particle.style.animationDelay = `${Math.random() * 0.2}s`;
        effectContainer.appendChild(particle);
    }
    
    container.appendChild(effectContainer);
    
    setTimeout(() => effectContainer.remove(), 1000);
}

function triggerInvalidMoveEffect(cardEl) {
    cardEl.classList.add('invalid-move-shake', 'invalid-move-flash');
    setTimeout(() => {
        cardEl.classList.remove('invalid-move-shake', 'invalid-move-flash');
    }, 500);
}

function triggerSpecialCardEffect(cardEl, cardRank) {
    if (cardRank === '2') {
        cardEl.classList.add('reset-card-flash');
        setTimeout(() => cardEl.classList.remove('reset-card-flash'), 500);
        showFloatingText('Pile Reset!', 'pile-reset');
    } else if (cardRank === '7') {
        cardEl.classList.add('power-seven-flash');
        setTimeout(() => cardEl.classList.remove('power-seven-flash'), 600);
        showFloatingText('Play 7 or Lower!', 'power-seven');
        createTableWaveEffect();
        createPowerSevenRipple();
    } else if (cardRank === '10') {
        cardEl.classList.add('clear-card-flash');
        setTimeout(() => cardEl.classList.remove('clear-card-flash'), 600);
    }
}

function createPowerSevenRipple() {
    const discardArea = document.querySelector('.discard-area');
    if (!discardArea) return;
    
    const ripple = document.createElement('div');
    ripple.className = 'power-seven-ripple';
    discardArea.appendChild(ripple);
    
    setTimeout(() => ripple.remove(), 1000);
}

function showFloatingText(text, className) {
    const discardArea = document.querySelector('.discard-area');
    if (!discardArea) return;
    
    const floatingText = document.createElement('div');
    floatingText.className = `floating-text ${className}`;
    floatingText.textContent = text;
    discardArea.appendChild(floatingText);
    
    setTimeout(() => floatingText.remove(), 1500);
}

function createTableWaveEffect() {
    const tableFelt = document.querySelector('.table-felt');
    if (!tableFelt) return;
    
    const wave = document.createElement('div');
    wave.className = 'table-wave';
    tableFelt.appendChild(wave);
    
    setTimeout(() => wave.remove(), 800);
}

function animateDealingCards() {
    const deckArea = document.getElementById('deck-area');
    if (!deckArea) return;
    
    const deckRect = deckArea.getBoundingClientRect();
    const deckCenterX = deckRect.left + deckRect.width / 2;
    const deckCenterY = deckRect.top + deckRect.height / 2;
    
    const overlay = document.createElement('div');
    overlay.className = 'dealing-overlay';
    document.body.appendChild(overlay);
    
    const playerCount = gameState.players.length;
    const totalCardsPerPlayer = 9;
    const totalCards = playerCount * totalCardsPerPlayer;
    
    const targets = [];
    
    const opponents = document.querySelectorAll('.opponent-box');
    opponents.forEach((opponent, index) => {
        const rect = opponent.getBoundingClientRect();
        targets.push({
            x: rect.left + rect.width / 2 - deckCenterX,
            y: rect.top + rect.height / 2 - deckCenterY,
            element: opponent
        });
    });
    
    const myHand = document.getElementById('my-hand');
    if (myHand) {
        const rect = myHand.getBoundingClientRect();
        targets.push({
            x: rect.left + rect.width / 2 - deckCenterX,
            y: rect.top + rect.height / 2 - deckCenterY,
            element: myHand,
            isPlayer: true
        });
    }
    
    if (targets.length === 0) {
        targets.push({ x: 0, y: 200, isPlayer: true });
    }
    
    let cardIndex = 0;
    const cardsPerRound = targets.length;
    const rounds = Math.ceil(totalCardsPerPlayer);
    const baseDelay = 60;
    
    for (let round = 0; round < rounds; round++) {
        for (let t = 0; t < targets.length; t++) {
            const target = targets[t];
            const delay = (round * cardsPerRound + t) * baseDelay;
            
            setTimeout(() => {
                const card = document.createElement('div');
                card.className = 'dealing-card';
                card.style.left = `${deckCenterX - 35}px`;
                card.style.top = `${deckCenterY - 49}px`;
                
                const randomRotation = (Math.random() - 0.5) * 30;
                card.style.setProperty('--deal-x', `${target.x}px`);
                card.style.setProperty('--deal-y', `${target.y}px`);
                card.style.setProperty('--deal-rotation', `${randomRotation}deg`);
                card.style.setProperty('--deal-duration', '0.4s');
                card.style.setProperty('--deal-delay', '0s');
                
                document.body.appendChild(card);
                
                setTimeout(() => {
                    card.remove();
                    if (target.element) {
                        target.element.classList.add('deal-flash');
                        setTimeout(() => target.element.classList.remove('deal-flash'), 300);
                    }
                }, 400);
            }, delay);
            
            cardIndex++;
        }
    }
    
    const totalDuration = (rounds * cardsPerRound * baseDelay) + 500;
    setTimeout(() => {
        overlay.remove();
    }, totalDuration);
}

function showScreen(screen) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    screen.classList.add('active');
}

function updateConnectionStatus(connected, connecting = false) {
    const dot = elements.connectionStatus.querySelector('.status-dot');
    const text = elements.connectionStatus.querySelector('.status-text');
    dot.className = 'status-dot';
    if (connected) {
        dot.classList.add('connected');
        text.textContent = 'Connected';
    } else if (connecting) {
        dot.classList.add('connecting');
        text.textContent = 'Connecting...';
    } else {
        dot.classList.add('disconnected');
        text.textContent = 'Disconnected';
    }
}

function getCardSuitSymbol(suit) {
    const symbols = { 'hearts': '♥', 'diamonds': '♦', 'clubs': '♣', 'spades': '♠' };
    return symbols[suit] || suit;
}

function getCardColor(suit) {
    return (suit === 'hearts' || suit === 'diamonds') ? 'red' : 'black';
}

function createCardElement(card, index, source, clickHandler) {
    const cardEl = document.createElement('div');
    cardEl.className = `playing-card ${getCardColor(card.suit)}`;
    cardEl.dataset.index = index;
    cardEl.dataset.source = source;
    
    const suitSymbol = getCardSuitSymbol(card.suit);
    cardEl.innerHTML = `
        <div class="card-corner top-left">
            <span class="card-rank">${card.rank}</span>
            <span class="card-suit-small">${suitSymbol}</span>
        </div>
        <div class="card-suit-center">${suitSymbol}</div>
        <div class="card-corner bottom-right">
            <span class="card-rank">${card.rank}</span>
            <span class="card-suit-small">${suitSymbol}</span>
        </div>
    `;
    
    if (clickHandler) {
        cardEl.addEventListener('click', () => clickHandler(cardEl, index, source));
    }
    
    return cardEl;
}

function createFaceDownCard(index) {
    const cardEl = document.createElement('div');
    cardEl.className = 'playing-card face-down';
    cardEl.dataset.index = index;
    cardEl.dataset.source = 'faceDown';
    cardEl.innerHTML = '<div class="card-back"></div>';
    cardEl.addEventListener('click', () => handleFaceDownClick(index));
    return cardEl;
}

function getInitials(name) {
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function connectWebSocket() {
    updateConnectionStatus(false, true);
    
    try {
        gameState.socket = new WebSocket(WEBSOCKET_URL);
        
        gameState.socket.onopen = () => {
            gameState.connected = true;
            updateConnectionStatus(true);
            showToast('Connected to server', 'success');
            sendMessage('subscribe_lobby');
        };
        
        gameState.socket.onclose = () => {
            gameState.connected = false;
            updateConnectionStatus(false);
            showToast('Disconnected from server', 'error');
            setTimeout(() => {
                if (!gameState.connected) connectWebSocket();
            }, 3000);
        };
        
        gameState.socket.onerror = (error) => {
            console.error('WebSocket error:', error);
            showToast('Connection error', 'error');
        };
        
        gameState.socket.onmessage = (event) => {
            try {
                const message = JSON.parse(event.data);
                handleServerMessage(message);
            } catch (e) {
                console.error('Failed to parse message:', e);
            }
        };
    } catch (error) {
        console.error('Failed to connect:', error);
        updateConnectionStatus(false);
    }
}

function sendMessage(type, data = {}) {
    if (gameState.socket && gameState.socket.readyState === WebSocket.OPEN) {
        gameState.socket.send(JSON.stringify({ type, ...data }));
    } else {
        showToast('Not connected to server', 'error');
    }
}

function handleServerMessage(message) {
    console.log('Received:', message);
    
    switch (message.type) {
        case 'lobby_update':
            handleLobbyUpdate(message);
            break;
        case 'room_created':
            handleRoomCreated(message);
            break;
        case 'room_joined':
            handleRoomJoined(message);
            break;
        case 'player_joined':
            handlePlayerJoined(message);
            break;
        case 'player_left':
            handlePlayerLeft(message);
            break;
        case 'game_started':
            handleGameStarted(message);
            break;
        case 'game_state':
            handleGameState(message);
            break;
        case 'selection_success':
            handleSelectionSuccess(message);
            break;
        case 'player_selection_complete':
            handlePlayerSelectionComplete(message);
            break;
        case 'selection_phase_complete':
            handleSelectionPhaseComplete(message);
            break;
        case 'swap_success':
            handleSwapSuccess(message);
            break;
        case 'player_ready':
            handlePlayerReady(message);
            break;
        case 'swap_phase_complete':
            handleSwapPhaseComplete(message);
            break;
        case 'chat_message':
            handleChatMessage(message);
            break;
        case 'game_over':
            handleGameOver(message);
            break;
        case 'pile_cleared':
            handlePileCleared(message);
            break;
        case 'error':
            handleErrorWithEffect(message);
            break;
    }
}

function handlePileCleared(message) {
    const discardArea = document.querySelector('.discard-area');
    if (discardArea) {
        createPileClearEffect(discardArea, message.isFourOfKind);
    }
}

function handleErrorWithEffect(message) {
    showToast(message.message, 'error');
    
    if (message.message.includes('Cannot play') || message.message.includes('Invalid')) {
        const selectedCards = document.querySelectorAll('.playing-card.selected');
        selectedCards.forEach(card => triggerInvalidMoveEffect(card));
    }
}

function handleLobbyUpdate(message) {
    const rooms = message.rooms || [];
    if (rooms.length === 0) {
        elements.roomsList.innerHTML = '<div class="empty-state">No rooms available. Create one!</div>';
    } else {
        elements.roomsList.innerHTML = rooms.map(room => `
            <div class="room-item" data-room-id="${room.roomId}">
                <div class="room-item-info">
                    <span class="room-item-id">${room.roomId}</span>
                    <span class="room-item-host">Host: ${escapeHtml(room.hostName)}</span>
                </div>
                <div class="room-item-players">${room.playerCount}/5</div>
                <button class="btn btn-small btn-primary join-room-btn" data-room-id="${room.roomId}">Join</button>
            </div>
        `).join('');
        
        document.querySelectorAll('.join-room-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const roomId = btn.dataset.roomId;
                if (!gameState.playerName) {
                    showToast('Please enter your name first', 'error');
                    return;
                }
                sendMessage('join_room', { roomId, playerName: gameState.playerName });
            });
        });
    }
}

function handleRoomCreated(message) {
    gameState.roomId = message.roomId;
    gameState.playerId = message.playerId;
    gameState.isHost = true;
    gameState.players = message.players || [];
    updateWaitingRoom();
    showScreen(elements.waitingScreen);
    showToast('Room created!', 'success');
}

function handleRoomJoined(message) {
    gameState.roomId = message.roomId;
    gameState.playerId = message.playerId;
    gameState.isHost = message.isHost;
    gameState.players = message.players || [];
    updateWaitingRoom();
    showScreen(elements.waitingScreen);
    showToast('Joined room!', 'success');
}

function handlePlayerJoined(message) {
    gameState.players = message.players || [];
    updateWaitingRoom();
    showToast(`${message.playerName} joined`, 'info');
}

function handlePlayerLeft(message) {
    gameState.players = message.players || [];
    gameState.isHost = message.newHostId === gameState.playerId;
    if (gameState.gamePhase !== 'waiting') {
        updateGameScreen();
    } else {
        updateWaitingRoom();
    }
    showToast(`${message.playerName} left`, 'info');
}

function handleGameStarted(message) {
    gameState.gamePhase = message.gamePhase || 'selection';
    gameState.selectedSelectionCards.clear();
    gameState.dealingAnimationPending = true;
    showScreen(elements.gameScreen);
    updateGamePhaseUI();
    
    if (gameState.gamePhase === 'selection') {
        showToast('Game started! Select 3 cards for your bottom pile', 'success');
    } else {
        showToast('Game started! Swap cards with face-up pile before playing', 'success');
    }
}

function handleSelectionSuccess(message) {
    if (message.myCards) {
        gameState.myCards = message.myCards;
    }
    gameState.selectedSelectionCards.clear();
    renderMyCards();
    showToast('Bottom pile selected! Waiting for other players...', 'success');
}

function handlePlayerSelectionComplete(message) {
    gameState.players = message.players || gameState.players;
    updateOpponents();
}

function handleSelectionPhaseComplete(message) {
    gameState.gamePhase = message.gamePhase || 'swap';
    updateGamePhaseUI();
    showToast('All players ready! Now you can swap cards with your face-up pile', 'success');
}

function handleGameState(message) {
    gameState.players = message.players || gameState.players;
    gameState.currentTurn = message.currentTurn;
    gameState.deckCount = message.deckCount;
    gameState.discardPile = message.discardPile || [];
    gameState.discardPileCount = message.discardPileCount || 0;
    gameState.gamePhase = message.gamePhase || gameState.gamePhase;
    
    if (message.myCards) {
        gameState.myCards = message.myCards;
    }
    
    updateGameScreen();
    
    if (gameState.dealingAnimationPending) {
        gameState.dealingAnimationPending = false;
        setTimeout(() => {
            animateDealingCards();
        }, 50);
    }
}

function handleSwapSuccess(message) {
    if (message.myCards) {
        gameState.myCards = message.myCards;
    }
    gameState.selectedHandCard = null;
    renderMyCards();
    showToast('Cards swapped!', 'success');
}

function handlePlayerReady(message) {
    gameState.players = message.players || gameState.players;
    updateOpponents();
}

function handleSwapPhaseComplete(message) {
    gameState.currentTurn = message.currentTurn;
    gameState.gamePhase = message.gamePhase || 'playing';
    updateGamePhaseUI();
    updateGameScreen();
    showToast('All players ready! Game begins!', 'success');
}

function handleChatMessage(message) {
    addChatMessage(message.playerName, message.message, message.playerId === gameState.playerId);
}

function handleGameOver(message) {
    gameState.gamePhase = 'ended';
    const isWinner = message.winnerId === gameState.playerId;
    showToast(isWinner ? 'You WIN!' : `${message.winnerName} wins!`, isWinner ? 'success' : 'info');
    updateGamePhaseUI();
}

function updateWaitingRoom() {
    const roomIdText = elements.displayRoomId.querySelector('.room-id-text');
    roomIdText.textContent = gameState.roomId || '-----';
    
    const count = gameState.players.length;
    elements.playerCount.querySelector('span').textContent = `${count}/5 Players`;
    
    if (gameState.players.length === 0) {
        elements.playersList.innerHTML = '<div class="empty-state">Waiting for players...</div>';
    } else {
        elements.playersList.innerHTML = gameState.players.map(player => `
            <div class="player-card">
                <div class="player-avatar">${getInitials(player.name)}</div>
                <div class="player-details">
                    <div class="player-name-display">${escapeHtml(player.name)}</div>
                    <div class="player-status">${player.id === gameState.playerId ? 'You' : 'Ready'}</div>
                </div>
                ${player.isHost ? '<span class="host-badge">Host</span>' : ''}
            </div>
        `).join('');
    }
    
    if (gameState.isHost) {
        elements.startGameBtn.classList.remove('hidden');
        elements.startGameBtn.disabled = gameState.players.length < 2;
    } else {
        elements.startGameBtn.classList.add('hidden');
    }
}

function updateGameScreen() {
    elements.gameRoomId.querySelector('.chip-value').textContent = gameState.roomId || '-----';
    elements.deckCount.textContent = gameState.deckCount;
    elements.deckCountDisplay.textContent = gameState.deckCount;
    elements.pileCount.textContent = `${gameState.discardPileCount} cards`;
    elements.myName.textContent = gameState.playerName || 'You';
    
    updateTurnIndicator();
    updateOpponents();
    renderMyCards();
    renderDiscardPile();
    updateGamePhaseUI();
    updateActionButtons();
}

function updateGamePhaseUI() {
    const isSelectionPhase = gameState.gamePhase === 'selection';
    const isSwapPhase = gameState.gamePhase === 'swap';
    const isPlaying = gameState.gamePhase === 'playing';
    const isEnded = gameState.gamePhase === 'ended';
    
    if (isSelectionPhase) {
        elements.gamePhaseChip.textContent = 'Selection Phase';
        elements.swapHint.textContent = 'Select 3 cards for your bottom pile (visible to others)';
        elements.swapHint.style.display = 'block';
    } else if (isSwapPhase) {
        elements.gamePhaseChip.textContent = 'Swap Phase';
        elements.swapHint.textContent = 'Click a hand card, then a face-up card to swap';
        elements.swapHint.style.display = 'block';
    } else if (isEnded) {
        elements.gamePhaseChip.textContent = 'Game Over';
        elements.swapHint.style.display = 'none';
    } else {
        elements.gamePhaseChip.textContent = 'Playing';
        elements.swapHint.style.display = 'none';
    }
    
    if (isSelectionPhase) {
        elements.confirmSelectionBtn.classList.remove('hidden');
        elements.readyBtn.classList.add('hidden');
        elements.playCardsBtn.classList.add('hidden');
        elements.pickupPileBtn.classList.add('hidden');
    } else if (isSwapPhase) {
        elements.confirmSelectionBtn.classList.add('hidden');
        elements.readyBtn.classList.remove('hidden');
        elements.playCardsBtn.classList.add('hidden');
        elements.pickupPileBtn.classList.add('hidden');
    } else {
        elements.confirmSelectionBtn.classList.add('hidden');
        elements.readyBtn.classList.add('hidden');
        elements.playCardsBtn.classList.remove('hidden');
        elements.pickupPileBtn.classList.remove('hidden');
    }
    
    updateSelectionButton();
}

function updateSelectionButton() {
    if (elements.confirmSelectionBtn) {
        const count = gameState.selectedSelectionCards.size;
        elements.confirmSelectionBtn.disabled = count !== 3;
        elements.confirmSelectionBtn.textContent = count === 3 ? 'Confirm Selection' : `Select ${3 - count} more cards`;
    }
}

function updateTurnIndicator() {
    if (gameState.gamePhase === 'selection') {
        elements.turnIndicator.textContent = 'Selection Phase';
        elements.turnIndicator.classList.remove('my-turn');
        return;
    }
    
    if (gameState.gamePhase === 'swap') {
        elements.turnIndicator.textContent = 'Swap Phase';
        elements.turnIndicator.classList.remove('my-turn');
        return;
    }
    
    if (gameState.gamePhase === 'ended') {
        elements.turnIndicator.textContent = 'Game Over';
        elements.turnIndicator.classList.remove('my-turn');
        return;
    }
    
    const currentPlayer = gameState.players.find(p => p.id === gameState.currentTurn);
    if (currentPlayer) {
        if (gameState.currentTurn === gameState.playerId) {
            elements.turnIndicator.textContent = "Your Turn!";
            elements.turnIndicator.classList.add('my-turn');
        } else {
            elements.turnIndicator.textContent = `${currentPlayer.name}'s Turn`;
            elements.turnIndicator.classList.remove('my-turn');
        }
    } else {
        elements.turnIndicator.textContent = 'Waiting...';
        elements.turnIndicator.classList.remove('my-turn');
    }
}

function updateOpponents() {
    const opponents = gameState.players.filter(p => p.id !== gameState.playerId);
    
    // Set opponent count for circular positioning CSS (number of opponents, not total players)
    elements.opponentsArea.setAttribute('data-player-count', opponents.length);
    
    if (opponents.length === 0) {
        elements.opponentsArea.innerHTML = '';
        return;
    }
    
    elements.opponentsArea.innerHTML = opponents.map(player => {
        const totalCards = player.handCount + player.faceUpCount + player.faceDownCount;
        let bottomCardsHtml = '';
        
        if (player.selectedBottomCards && player.selectedBottomCards.length > 0) {
            bottomCardsHtml = `
                <div class="opponent-bottom-cards">
                    ${player.selectedBottomCards.map(card => {
                        const color = (card.suit === 'hearts' || card.suit === 'diamonds') ? 'red' : 'black';
                        const suitSymbol = {'hearts': '♥', 'diamonds': '♦', 'clubs': '♣', 'spades': '♠'}[card.suit];
                        return `<div class="mini-card ${color}">${card.rank}${suitSymbol}</div>`;
                    }).join('')}
                </div>
            `;
        }
        
        return `
            <div class="opponent-box ${player.id === gameState.currentTurn ? 'current-turn' : ''}">
                <div class="opponent-avatar">${getInitials(player.name)}</div>
                <div class="opponent-name">${escapeHtml(player.name)}</div>
                <div class="opponent-cards-info">
                    <span class="card-count-item" title="Hand cards">🖐️ ${player.handCount}</span>
                    <span class="card-count-item" title="Face-up cards">⬆️ ${player.faceUpCount}</span>
                    <span class="card-count-item" title="Face-down cards">⬇️ ${player.faceDownCount}</span>
                </div>
                ${bottomCardsHtml}
                ${player.selectionComplete ? '<span class="ready-badge">Selected</span>' : ''}
                ${player.ready ? '<span class="ready-badge">Ready</span>' : ''}
            </div>
        `;
    }).join('');
}

function getCardsFingerprint(cards) {
    if (!cards || !Array.isArray(cards)) return '';
    return cards.map(c => `${c.rank}-${c.suit}`).join(',');
}

function renderMyCards(forceFullRender = false) {
    // Check if cards have changed since last render
    const currentFingerprint = {
        hand: getCardsFingerprint(gameState.myCards.hand),
        faceUp: getCardsFingerprint(gameState.myCards.faceUp),
        faceDownCount: gameState.myCards.faceDownCount,
        selectionCards: getCardsFingerprint(gameState.myCards.selectionCards),
        gamePhase: gameState.gamePhase
    };
    
    const cardsChanged = !gameState.lastRenderedCards || 
        currentFingerprint.hand !== gameState.lastRenderedCards.hand ||
        currentFingerprint.faceUp !== gameState.lastRenderedCards.faceUp ||
        currentFingerprint.faceDownCount !== gameState.lastRenderedCards.faceDownCount ||
        currentFingerprint.selectionCards !== gameState.lastRenderedCards.selectionCards ||
        currentFingerprint.gamePhase !== gameState.lastRenderedCards.gamePhase;
    
    // If only selection state changed, do granular update
    if (!cardsChanged && !forceFullRender) {
        updateCardSelectionStates();
        return;
    }
    
    gameState.lastRenderedCards = currentFingerprint;
    
    // Full render when cards actually changed
    elements.myFaceDown.innerHTML = '';
    for (let i = 0; i < gameState.myCards.faceDownCount; i++) {
        elements.myFaceDown.appendChild(createFaceDownCard(i));
    }
    
    const faceUpCards = gameState.myCards.faceUp || [];
    const sortedFaceUp = sortCards(faceUpCards);
    
    const faceUpIndexMap = new Map();
    const usedIndices = new Set();
    sortedFaceUp.forEach((card, sortedIndex) => {
        const originalIndex = faceUpCards.findIndex((c, idx) => 
            c.rank === card.rank && c.suit === card.suit && !usedIndices.has(idx)
        );
        usedIndices.add(originalIndex);
        faceUpIndexMap.set(sortedIndex, originalIndex);
    });
    
    elements.myFaceUp.innerHTML = '';
    sortedFaceUp.forEach((card, sortedIndex) => {
        const originalIndex = faceUpIndexMap.get(sortedIndex);
        const cardEl = createCardElement(card, originalIndex, 'faceUp', handleCardClick);
        cardEl.dataset.originalIndex = originalIndex;
        elements.myFaceUp.appendChild(cardEl);
    });
    
    if (gameState.gamePhase === 'selection' && gameState.myCards.selectionCards && gameState.myCards.selectionCards.length > 0) {
        elements.myHand.classList.add('selection-mode');
        elements.myHand.innerHTML = '';
        
        const selectedCount = gameState.selectedSelectionCards.size;
        const selectionCards = gameState.myCards.selectionCards;
        const sortedSelectionCards = sortCards(selectionCards);
        
        const indexMap = new Map();
        const usedSelectionIndices = new Set();
        sortedSelectionCards.forEach((card, sortedIndex) => {
            const originalIndex = selectionCards.findIndex((c, idx) => 
                c.rank === card.rank && c.suit === card.suit && !usedSelectionIndices.has(idx)
            );
            usedSelectionIndices.add(originalIndex);
            indexMap.set(sortedIndex, originalIndex);
        });
        
        const hasDuplicates = checkForDuplicates(sortedSelectionCards);
        
        const banner = document.createElement('div');
        banner.className = 'selection-banner';
        banner.innerHTML = `
            <h3>Select Your Bottom Pile Cards</h3>
            <p>Click on 3 cards to place face-up on the table. The remaining 3 will be your starting hand.</p>
            <div class="selection-counter">${selectedCount}/3 selected</div>
        `;
        
        const cardsContainer = document.createElement('div');
        cardsContainer.className = 'selection-cards-container';
        
        sortedSelectionCards.forEach((card, sortedIndex) => {
            const originalIndex = indexMap.get(sortedIndex);
            const cardEl = createCardElement(card, originalIndex, 'selection', handleCardClick);
            cardEl.dataset.rank = card.rank;
            cardEl.dataset.originalIndex = originalIndex;
            if (gameState.selectedSelectionCards.has(originalIndex)) {
                cardEl.classList.add('selected');
            }
            cardsContainer.appendChild(cardEl);
        });
        
        elements.myHand.appendChild(banner);
        elements.myHand.appendChild(cardsContainer);
        
        if (hasDuplicates && selectedCount < 3) {
            const selectAllBtn = document.createElement('button');
            selectAllBtn.className = 'btn select-all-btn';
            selectAllBtn.textContent = 'Select All Matching Cards';
            selectAllBtn.addEventListener('click', handleSelectAllWithSameRank);
            elements.myHand.appendChild(selectAllBtn);
        }
    } else {
        elements.myHand.classList.remove('selection-mode');
        elements.myHand.innerHTML = '';
        
        const handCards = gameState.myCards.hand || [];
        const sortedHand = sortCards(handCards);
        
        const handIndexMap = new Map();
        const usedHandIndices = new Set();
        sortedHand.forEach((card, sortedIndex) => {
            const originalIndex = handCards.findIndex((c, idx) => 
                c.rank === card.rank && c.suit === card.suit && !usedHandIndices.has(idx)
            );
            usedHandIndices.add(originalIndex);
            handIndexMap.set(sortedIndex, originalIndex);
        });
        
        sortedHand.forEach((card, sortedIndex) => {
            const originalIndex = handIndexMap.get(sortedIndex);
            const cardEl = createCardElement(card, originalIndex, 'hand', handleCardClick);
            cardEl.dataset.rank = card.rank;
            cardEl.dataset.originalIndex = originalIndex;
            if (gameState.selectedCards.has(`hand-${originalIndex}`)) {
                cardEl.classList.add('selected');
            }
            if (gameState.selectedHandCard === originalIndex && gameState.gamePhase === 'swap') {
                cardEl.classList.add('swap-selected');
            }
            elements.myHand.appendChild(cardEl);
        });
        
        if (sortedHand.length === 0 && gameState.gamePhase !== 'selection') {
            elements.myHand.innerHTML = '<div class="empty-hand">No cards in hand</div>';
        }
        
        if (gameState.gamePhase === 'playing' && sortedHand.length > 0) {
            const hasDuplicates = checkForDuplicates(sortedHand);
            if (hasDuplicates) {
                const selectAllBtn = document.createElement('button');
                selectAllBtn.className = 'btn select-all-btn';
                selectAllBtn.textContent = 'Select All Matching Cards';
                selectAllBtn.addEventListener('click', handleSelectAllWithSameRankPlaying);
                elements.myHand.appendChild(selectAllBtn);
            }
        }
    }
}

function updateCardSelectionStates() {
    // Granular update: only update selected/swap-selected classes
    const allCards = document.querySelectorAll('.playing-card');
    
    allCards.forEach(cardEl => {
        const source = cardEl.dataset.source;
        const index = parseInt(cardEl.dataset.originalIndex || cardEl.dataset.index);
        
        if (source === 'selection') {
            cardEl.classList.toggle('selected', gameState.selectedSelectionCards.has(index));
        } else if (source === 'hand') {
            cardEl.classList.toggle('selected', gameState.selectedCards.has(`hand-${index}`));
            cardEl.classList.toggle('swap-selected', 
                gameState.selectedHandCard === index && gameState.gamePhase === 'swap');
        } else if (source === 'faceUp') {
            cardEl.classList.toggle('selected', gameState.selectedCards.has(`faceUp-${index}`));
        }
    });
    
    // Update selection counter if visible
    updateSelectionCounter(gameState.selectedSelectionCards.size);
}

function checkForDuplicates(cards) {
    if (!cards || cards.length < 2) return false;
    const ranks = cards.map(c => c.rank);
    return new Set(ranks).size < ranks.length;
}

function handleSelectAllWithSameRank() {
    const selectedIndices = Array.from(gameState.selectedSelectionCards);
    if (selectedIndices.length === 0) {
        showToast('Click a card first, then use this button to select all matching cards', 'info');
        return;
    }
    
    const lastSelectedIndex = selectedIndices[selectedIndices.length - 1];
    const selectedCard = gameState.myCards.selectionCards[lastSelectedIndex];
    if (!selectedCard) return;
    
    const targetRank = selectedCard.rank;
    
    // Granular update: only add class to matching cards
    const cards = document.querySelectorAll('.selection-cards-container .playing-card');
    gameState.myCards.selectionCards.forEach((card, i) => {
        if (card.rank === targetRank && gameState.selectedSelectionCards.size < 3) {
            gameState.selectedSelectionCards.add(i);
            // Find and update the card element
            cards.forEach(cardEl => {
                if (parseInt(cardEl.dataset.originalIndex || cardEl.dataset.index) === i) {
                    cardEl.classList.add('selected');
                }
            });
        }
    });
    
    const count = gameState.selectedSelectionCards.size;
    updateSelectionCounter(count);
    updateSelectionButton();
    
    if (count === 3) {
        showToast('3 cards selected! Click "Confirm Selection" to continue', 'success');
    }
}

function handleSelectAllWithSameRankPlaying() {
    const selectedKeys = Array.from(gameState.selectedCards);
    if (selectedKeys.length === 0) {
        showToast('Click a card first, then use this button to select all matching cards', 'info');
        return;
    }
    
    const lastKey = selectedKeys[selectedKeys.length - 1];
    const [source, indexStr] = lastKey.split('-');
    const index = parseInt(indexStr);
    const selectedCard = gameState.myCards[source]?.[index];
    if (!selectedCard) return;
    
    const targetRank = selectedCard.rank;
    const sourceCards = gameState.myCards[source] || [];
    
    // Granular update: only add class to matching cards
    const cardElements = document.querySelectorAll(`.hand-cards .playing-card, .card-row-cards .playing-card`);
    sourceCards.forEach((card, i) => {
        if (card.rank === targetRank) {
            gameState.selectedCards.add(`${source}-${i}`);
            // Find and update the card element
            cardElements.forEach(cardEl => {
                if (cardEl.dataset.source === source && 
                    parseInt(cardEl.dataset.originalIndex || cardEl.dataset.index) === i) {
                    cardEl.classList.add('selected');
                }
            });
        }
    });
    
    updateActionButtons();
}

function renderDiscardPile() {
    elements.discardPile.innerHTML = '';
    const pile = gameState.discardPile || [];
    
    if (pile.length === 0) {
        elements.discardPile.innerHTML = '<div class="empty-pile">Empty</div>';
        return;
    }
    
    pile.slice(-3).forEach((card, i) => {
        const cardEl = createCardElement(card, i, 'discard', null);
        cardEl.style.transform = `rotate(${(i - 1) * 5}deg)`;
        cardEl.classList.add('pile-card');
        elements.discardPile.appendChild(cardEl);
    });
}

function handleCardClick(cardEl, index, source) {
    if (gameState.gamePhase === 'selection') {
        handleSelectionCardClick(cardEl, index, source);
    } else if (gameState.gamePhase === 'swap') {
        handleSwapCardClick(cardEl, index, source);
    } else if (gameState.gamePhase === 'playing') {
        handlePlayCardClick(cardEl, index, source);
    }
}

function handleSelectionCardClick(cardEl, index, source) {
    if (source !== 'selection') {
        console.log('Card click ignored - source is not selection:', source);
        return;
    }
    
    console.log('Selection card clicked:', index, 'Current selections:', gameState.selectedSelectionCards.size);
    
    const clickedCard = gameState.myCards.selectionCards[index];
    const clickedRank = clickedCard ? clickedCard.rank : null;
    
    if (gameState.selectedSelectionCards.has(index)) {
        gameState.selectedSelectionCards.delete(index);
        cardEl.classList.remove('selected');
        console.log('Card deselected:', index);
        if (gameState.selectedSelectionCards.size === 0) {
            clearMatchingHighlights();
        }
    } else {
        if (gameState.selectedSelectionCards.size >= 3) {
            showToast('You can only select 3 cards for the bottom pile', 'error');
            return;
        }
        gameState.selectedSelectionCards.add(index);
        cardEl.classList.add('selected');
        console.log('Card selected:', index);
        
        if (clickedRank) {
            gameState.focusedRank = clickedRank;
            gameState.focusedSource = source;
            highlightMatchingCards(clickedRank, source, index);
        }
    }
    
    const count = gameState.selectedSelectionCards.size;
    
    // Update selection counter without full re-render
    updateSelectionCounter(count);
    updateSelectionButton();
    
    if (count === 3) {
        showToast('3 cards selected! Click "Confirm Selection" to continue', 'success');
        clearMatchingHighlights();
    }
}

function updateSelectionCounter(count) {
    const counter = document.querySelector('.selection-counter');
    if (counter) {
        counter.textContent = `${count}/3 selected`;
    }
}

function handleSwapCardClick(cardEl, index, source) {
    if (source === 'hand') {
        document.querySelectorAll('.playing-card.swap-selected').forEach(c => c.classList.remove('swap-selected'));
        cardEl.classList.add('swap-selected');
        gameState.selectedHandCard = index;
    } else if (source === 'faceUp' && gameState.selectedHandCard !== null) {
        sendMessage('swap_cards', { handIndex: gameState.selectedHandCard, faceUpIndex: index });
    }
}

function handlePlayCardClick(cardEl, index, source) {
    if (gameState.currentTurn !== gameState.playerId) {
        showToast('Not your turn!', 'error');
        return;
    }
    
    if (source === 'faceDown') return;
    
    const validSource = getValidSource();
    if (source !== validSource) {
        showToast(`Must play from ${validSource} first`, 'error');
        return;
    }
    
    const clickedCard = gameState.myCards[source][index];
    const clickedRank = clickedCard.rank;
    const key = `${source}-${index}`;
    
    if (gameState.selectedCards.has(key)) {
        gameState.selectedCards.delete(key);
        cardEl.classList.remove('selected');
        if (gameState.selectedCards.size === 0) {
            clearMatchingHighlights();
        }
    } else {
        if (gameState.currentSource && gameState.currentSource !== source) {
            gameState.selectedCards.clear();
            document.querySelectorAll('.playing-card.selected').forEach(c => c.classList.remove('selected'));
        }
        gameState.currentSource = source;
        
        if (gameState.selectedCards.size > 0) {
            const firstKey = Array.from(gameState.selectedCards)[0];
            const [s, i] = firstKey.split('-');
            const firstCard = gameState.myCards[s][parseInt(i)];
            if (firstCard.rank !== clickedRank) {
                gameState.selectedCards.clear();
                document.querySelectorAll('.playing-card.selected').forEach(c => c.classList.remove('selected'));
            }
        }
        
        gameState.selectedCards.add(key);
        cardEl.classList.add('selected');
        
        gameState.focusedRank = clickedRank;
        gameState.focusedSource = source;
        highlightMatchingCards(clickedRank, source, index);
    }
    
    updateActionButtons();
}

function highlightMatchingCards(rank, source, clickedIndex) {
    document.querySelectorAll('.playing-card.matching').forEach(c => c.classList.remove('matching'));
    removeSelectMatchingButton();
    
    const cards = document.querySelectorAll('.playing-card');
    let matchCount = 0;
    
    cards.forEach(cardEl => {
        const cardRank = cardEl.dataset.rank;
        const cardSource = cardEl.dataset.source;
        const cardIndex = parseInt(cardEl.dataset.originalIndex || cardEl.dataset.index);
        
        if (cardRank === rank && cardSource === source) {
            const key = `${source}-${cardIndex}`;
            const isSelected = gameState.selectedCards.has(key) || 
                              gameState.selectedSelectionCards.has(cardIndex);
            
            if (!isSelected && cardIndex !== clickedIndex) {
                cardEl.classList.add('matching');
                matchCount++;
            }
        }
    });
    
    if (matchCount > 0) {
        showSelectMatchingButton(rank, source);
    }
}

function clearMatchingHighlights() {
    document.querySelectorAll('.playing-card.matching').forEach(c => c.classList.remove('matching'));
    gameState.focusedRank = null;
    gameState.focusedSource = null;
    removeSelectMatchingButton();
}

function showSelectMatchingButton(rank, source) {
    removeSelectMatchingButton();
    
    const btn = document.createElement('button');
    btn.id = 'select-matching-btn';
    btn.className = 'btn select-matching-btn';
    btn.textContent = `Select All ${rank}s`;
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectAllMatchingCards(rank, source);
    });
    
    document.body.appendChild(btn);
}

function removeSelectMatchingButton() {
    const existing = document.getElementById('select-matching-btn');
    if (existing) {
        existing.remove();
    }
}

function selectAllMatchingCards(rank, source) {
    if (gameState.gamePhase === 'selection') {
        gameState.myCards.selectionCards.forEach((card, i) => {
            if (card.rank === rank && gameState.selectedSelectionCards.size < 3) {
                gameState.selectedSelectionCards.add(i);
            }
        });
        renderMyCards();
        updateSelectionButton();
        clearMatchingHighlights();
        
        const count = gameState.selectedSelectionCards.size;
        if (count === 3) {
            showToast('3 cards selected! Click "Confirm Selection" to continue', 'success');
        }
    } else if (gameState.gamePhase === 'playing') {
        const sourceCards = gameState.myCards[source] || [];
        sourceCards.forEach((card, i) => {
            if (card.rank === rank) {
                gameState.selectedCards.add(`${source}-${i}`);
            }
        });
        renderMyCards();
        updateActionButtons();
        clearMatchingHighlights();
    }
}

function handleFaceDownClick(index) {
    if (gameState.gamePhase !== 'playing') return;
    if (gameState.currentTurn !== gameState.playerId) {
        showToast('Not your turn!', 'error');
        return;
    }
    
    if (gameState.myCards.hand.length > 0 || gameState.myCards.faceUp.length > 0) {
        showToast('Must play hand and face-up cards first', 'error');
        return;
    }
    
    sendMessage('play_cards', { cardIndices: [index], source: 'faceDown' });
}

function getValidSource() {
    if (gameState.myCards.hand.length > 0) return 'hand';
    if (gameState.myCards.faceUp.length > 0) return 'faceUp';
    return 'faceDown';
}

function updateActionButtons() {
    const hasSelection = gameState.selectedCards.size > 0;
    const isMyTurn = gameState.currentTurn === gameState.playerId;
    const isPlaying = gameState.gamePhase === 'playing';
    
    elements.playCardsBtn.disabled = !hasSelection || !isMyTurn || !isPlaying;
    elements.pickupPileBtn.disabled = !isMyTurn || !isPlaying || gameState.discardPileCount === 0;
}

function addChatMessage(playerName, message, isMe) {
    const msgEl = document.createElement('div');
    msgEl.className = `chat-message ${isMe ? 'my-message' : ''}`;
    msgEl.innerHTML = `<span class="chat-sender">${escapeHtml(playerName)}:</span> ${escapeHtml(message)}`;
    elements.chatMessages.appendChild(msgEl);
    elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
}

function setupEventListeners() {
    elements.createRoomBtn.addEventListener('click', () => {
        const name = elements.playerNameInput.value.trim();
        if (!name) {
            showToast('Please enter your name', 'error');
            return;
        }
        gameState.playerName = name;
        sendMessage('create_room', { playerName: name });
    });
    
    elements.showJoinBtn.addEventListener('click', () => {
        const name = elements.playerNameInput.value.trim();
        if (!name) {
            showToast('Please enter your name first', 'error');
            return;
        }
        gameState.playerName = name;
        elements.mainMenu.classList.add('hidden');
        elements.joinMenu.classList.remove('hidden');
        elements.roomIdInput.focus();
    });
    
    elements.browseRoomsBtn.addEventListener('click', () => {
        const name = elements.playerNameInput.value.trim();
        if (!name) {
            showToast('Please enter your name first', 'error');
            return;
        }
        gameState.playerName = name;
        elements.mainMenu.classList.add('hidden');
        elements.lobbyMenu.classList.remove('hidden');
        sendMessage('get_lobby');
    });
    
    elements.backBtn.addEventListener('click', () => {
        elements.joinMenu.classList.add('hidden');
        elements.mainMenu.classList.remove('hidden');
    });
    
    elements.lobbyBackBtn.addEventListener('click', () => {
        elements.lobbyMenu.classList.add('hidden');
        elements.mainMenu.classList.remove('hidden');
    });
    
    elements.refreshLobbyBtn.addEventListener('click', () => {
        sendMessage('get_lobby');
    });
    
    elements.confirmJoinBtn.addEventListener('click', () => {
        const roomId = elements.roomIdInput.value.trim().toUpperCase();
        if (roomId.length !== 5) {
            showToast('Room ID must be 5 characters', 'error');
            return;
        }
        sendMessage('join_room', { roomId, playerName: gameState.playerName });
    });
    
    elements.roomIdInput.addEventListener('input', (e) => {
        e.target.value = e.target.value.toUpperCase();
    });
    
    elements.copyRoomIdBtn.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(gameState.roomId);
            showToast('Room ID copied!', 'success');
        } catch (err) {
            showToast('Failed to copy', 'error');
        }
    });
    
    elements.startGameBtn.addEventListener('click', () => {
        if (gameState.isHost && gameState.players.length >= 2) {
            sendMessage('start_game');
        }
    });
    
    elements.leaveRoomBtn.addEventListener('click', () => {
        sendMessage('leave_room');
        resetGameState();
        showScreen(elements.menuScreen);
        elements.joinMenu.classList.add('hidden');
        elements.lobbyMenu.classList.add('hidden');
        elements.mainMenu.classList.remove('hidden');
    });
    
    elements.confirmSelectionBtn.addEventListener('click', () => {
        if (gameState.selectedSelectionCards.size !== 3) {
            showToast('Please select exactly 3 cards for the bottom pile', 'error');
            return;
        }
        const indices = Array.from(gameState.selectedSelectionCards);
        sendMessage('select_bottom_cards', { cardIndices: indices });
        elements.confirmSelectionBtn.disabled = true;
        elements.confirmSelectionBtn.textContent = 'Waiting for others...';
    });
    
    elements.readyBtn.addEventListener('click', () => {
        sendMessage('player_ready');
        elements.readyBtn.disabled = true;
        elements.readyBtn.textContent = 'Waiting for others...';
    });
    
    elements.playCardsBtn.addEventListener('click', () => {
        if (gameState.selectedCards.size === 0) return;
        
        const indices = Array.from(gameState.selectedCards).map(key => {
            const [, i] = key.split('-');
            return parseInt(i);
        });
        
        sendMessage('play_cards', { cardIndices: indices, source: gameState.currentSource });
        gameState.selectedCards.clear();
        gameState.currentSource = null;
    });
    
    elements.pickupPileBtn.addEventListener('click', () => {
        sendMessage('pickup_pile');
    });
    
    elements.sendChatBtn.addEventListener('click', sendChatMessage);
    elements.chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendChatMessage();
    });
    
    elements.chatToggle.addEventListener('click', () => {
        elements.chatPanel.classList.toggle('minimized');
    });
    
    elements.playerNameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') elements.createRoomBtn.click();
    });
    
    elements.roomIdInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') elements.confirmJoinBtn.click();
    });
}

function sendChatMessage() {
    const message = elements.chatInput.value.trim();
    if (message) {
        sendMessage('chat', { message });
        elements.chatInput.value = '';
    }
}

function resetGameState() {
    gameState.roomId = null;
    gameState.isHost = false;
    gameState.players = [];
    gameState.myCards = { hand: [], faceUp: [], faceDownCount: 0, selectionCards: [], selectedBottomCards: [] };
    gameState.gamePhase = 'waiting';
    gameState.currentTurn = null;
    gameState.deckCount = 52;
    gameState.discardPile = [];
    gameState.discardPileCount = 0;
    gameState.selectedHandCard = null;
    gameState.selectedCards.clear();
    gameState.selectedSelectionCards.clear();
    gameState.currentSource = null;
    gameState.focusedRank = null;
    gameState.focusedSource = null;
    clearMatchingHighlights();
}

function init() {
    initElements();
    setupEventListeners();
    connectWebSocket();
    showScreen(elements.menuScreen);
    
    calculateCardScale();
    window.addEventListener('resize', () => {
        calculateCardScale();
        if (gameState.gamePhase !== 'waiting') {
            renderMyCards();
        }
    });
    
    document.addEventListener('click', (e) => {
        const isCard = e.target.closest('.playing-card');
        const isMatchingBtn = e.target.closest('#select-matching-btn');
        const isSelectAllBtn = e.target.closest('.select-all-btn');
        
        if (!isCard && !isMatchingBtn && !isSelectAllBtn && gameState.focusedRank) {
            clearMatchingHighlights();
        }
    });
    
    console.log('Castle Online initialized');
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
