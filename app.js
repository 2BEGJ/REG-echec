/* ==========================================================================
   RPG-echec : Application Entry Point
   Initializes the game engine and UI managers, hooking up global actions.
   ========================================================================== */

import { GameEngine } from './js/game.js';
import { UIManager } from './js/ui.js';
import { audio } from './js/audio.js';

// Initialize core systems
const game = new GameEngine();
const ui = new UIManager(game);

function startNewGame() {
    audio.resume();
    game.initBoard();
    ui.initDOM();
    ui.render();

    // Clean overlay if present
    const overlay = document.querySelector('.victory-overlay');
    if (overlay) overlay.remove();

    ui.addLogEntry("⚔️ [Système] Nouvelle partie commencée ! Tour aux Blancs.", "system");
    audio.playClick();
}

// Bind Restart button
document.getElementById('btn-new-game').addEventListener('click', startNewGame);

// Initial start on load
window.addEventListener('DOMContentLoaded', () => {
    startNewGame();
    
    // Auto show rules modal on first launch to guide user
    setTimeout(() => {
        const modal = document.getElementById('rules-modal');
        if (modal) modal.classList.remove('hidden');
    }, 1000);
});
