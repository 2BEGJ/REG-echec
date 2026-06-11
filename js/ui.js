/* ==========================================================================
   RPG-echec : User Interface Module
   Manages board rendering, character sheet updates, combat log, and visual effects.
   ========================================================================== */

import { audio } from './audio.js';

export class UIManager {
    constructor(game) {
        this.game = game;
        
        // Cache DOM elements
        this.boardEl = document.getElementById('board');
        this.currentTurnEl = document.getElementById('current-turn');
        this.whiteManaPoolEl = document.getElementById('white-mana-pool');
        this.blackManaPoolEl = document.getElementById('black-mana-pool');
        this.charSheetEl = document.getElementById('char-sheet');
        this.battleLogEl = document.getElementById('battle-log');
        this.rulesModalEl = document.getElementById('rules-modal');
        this.btnNewGameEl = document.getElementById('btn-new-game');
        this.btnToggleSoundEl = document.getElementById('btn-toggle-sound');
        this.btnShowRulesEl = document.getElementById('btn-show-rules');

        // Create overlay FCT layer
        this.fctLayer = document.createElement('div');
        this.fctLayer.className = 'fct-layer';
        this.boardEl.appendChild(this.fctLayer);

        // State trackers for UI
        this.selectedTile = null;
        this.validMoves = [];
        this.validSpellTargets = [];

        this.initEvents();
    }

    initDOM() {
        this.boardEl.innerHTML = '';
        this.boardEl.appendChild(this.fctLayer); // Re-add FCT layer
        this.fctLayer.innerHTML = '';

        // Generate 64 chess tiles (row 0 to 7, col 0 to 7)
        // Row 0 is Black side, Row 7 is White side
        for (let y = 0; y < 8; y++) {
            for (let x = 0; x < 8; x++) {
                const tile = document.createElement('div');
                tile.className = `tile ${(x + y) % 2 === 0 ? 'white' : 'black'}`;
                tile.dataset.x = x;
                tile.dataset.y = y;
                this.boardEl.appendChild(tile);
            }
        }
    }

    initEvents() {
        // Handle clicks on board tiles
        this.boardEl.addEventListener('click', (e) => {
            const tile = e.target.closest('.tile');
            if (!tile || this.game.gameOver) return;

            const x = parseInt(tile.dataset.x);
            const y = parseInt(tile.dataset.y);
            this.handleTileClick(x, y);
        });

        // Rules modal triggers
        this.btnShowRulesEl.addEventListener('click', () => {
            this.rulesModalEl.classList.remove('hidden');
        });

        const closeBtn = document.querySelector('.close-modal');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                this.rulesModalEl.classList.add('hidden');
            });
        }

        window.addEventListener('click', (e) => {
            if (e.target === this.rulesModalEl) {
                this.rulesModalEl.classList.add('hidden');
            }
        });

        // Toggle sound
        this.btnToggleSoundEl.addEventListener('click', () => {
            const muted = audio.toggleMute();
            this.btnToggleSoundEl.innerText = muted ? "🔇 Muet" : "🔊 Son On";
            this.btnToggleSoundEl.classList.toggle('btn-secondary', !muted);
            this.btnToggleSoundEl.classList.toggle('btn-primary', muted);
        });
    }

    handleTileClick(x, y) {
        const clickedPiece = this.game.getPieceAt(x, y);
        const selected = this.game.selectedPiece;
        const skill = this.game.selectedSkill;

        audio.resume(); // Autoplay permissions

        // 1. Spell/Skill execution mode
        if (selected && skill) {
            const isValidSpellTarget = this.validSpellTargets.some(t => t.x === x && t.y === y);
            if (isValidSpellTarget) {
                const oldX = selected.x;
                const oldY = selected.y;
                const res = this.game.executeSkill(selected, skill, x, y);
                
                if (res.success) {
                    this.addLogEntry(res.logText, 'spell');
                    this.triggerSkillVfx(skill, oldX, oldY, x, y, res.effectData);
                    
                    // Reset skill mode
                    this.game.selectedSkill = null;
                    
                    if (this.game.gameOver) {
                        this.triggerGameOver();
                    } else {
                        this.game.switchTurn();
                    }
                    this.render();
                } else {
                    this.addLogEntry(`⚠️ [Erreur] ${res.reason}`, 'system');
                    audio.playError();
                }
                return;
            } else {
                // Cancel skill mode if clicked somewhere else
                this.game.selectedSkill = null;
                this.validSpellTargets = [];
                // Proceed with normal click flow
            }
        }

        // 2. Select/Inspect or move piece mode
        if (selected && selected.color === this.game.turn) {
            const isValidMove = this.validMoves.some(m => m.x === x && m.y === y);
            if (isValidMove) {
                const moveInfo = this.validMoves.find(m => m.x === x && m.y === y);
                const oldX = selected.x;
                const oldY = selected.y;

                if (moveInfo.action === 'move') {
                    // Regular chess move
                    this.game.setPieceAt(oldX, oldY, null);
                    this.game.setPieceAt(x, y, selected);
                    this.addLogEntry(`🏃 [Déplacement] ${this.game.getPieceFullName(selected)} se déplace en ${this.getAlgebraicNotation(x, y)}.`, 'move');
                    audio.playClick();
                    
                    // Pawn Promotion check
                    this.checkPawnPromotion(selected);

                    this.game.selectedPiece = null;
                    this.game.switchTurn();
                } else if (moveInfo.action === 'attack') {
                    // Attack combat
                    const defender = clickedPiece;
                    const res = this.game.executeAttack(selected, defender);
                    
                    this.triggerAttackVfx(selected, defender, res);
                    
                    if (res.type === 'kill') {
                        this.addLogEntry(`⚔️ [Combat] ${this.game.getPieceFullName(selected)} élimine ${this.game.getPieceFullName(defender)} en lui infligeant ${res.damageDealt} dégâts ! (+${res.xpGained} XP)`, 'combat');
                        if (res.leveledUp) {
                            this.addLogEntry(`⭐ [Level Up] Le ${this.game.getPieceFullName(selected)} monte au niveau ${selected.level} !`, 'levelup');
                            audio.playLevelUp();
                            this.spawnFloatingText(selected.x, selected.y, "LEVEL UP!", "#ffc107");
                        }
                        
                        // Promotion Check if it was a Pawn
                        this.checkPawnPromotion(selected);

                        if (this.game.gameOver) {
                            this.triggerGameOver();
                        } else {
                            this.game.selectedPiece = null;
                            this.game.switchTurn();
                        }
                    } else {
                        // Rebound
                        this.addLogEntry(`🛡️ [Combat] ${this.game.getPieceFullName(selected)} frappe ${this.game.getPieceFullName(defender)} pour ${res.damageDealt} dégâts (bloqué: ${res.blocked}). Le défenseur survit et repousse l'attaquant.`, 'combat');
                        if (res.attackerLeveledUp) {
                            this.addLogEntry(`⭐ [Level Up] Le ${this.game.getPieceFullName(selected)} monte au niveau ${selected.level} !`, 'levelup');
                            audio.playLevelUp();
                            this.spawnFloatingText(selected.x, selected.y, "LEVEL UP!", "#ffc107");
                        }
                        if (res.defenderLeveledUp) {
                            this.addLogEntry(`⭐ [Level Up] Le ${this.game.getPieceFullName(defender)} monte au niveau ${defender.level} !`, 'levelup');
                            audio.playLevelUp();
                            this.spawnFloatingText(defender.x, defender.y, "LEVEL UP!", "#ffc107");
                        }
                        this.game.selectedPiece = null;
                        this.game.switchTurn();
                    }
                }
                this.render();
                return;
            }
        }

        // 3. Selection of a piece
        if (clickedPiece) {
            this.game.selectedPiece = clickedPiece;
            this.game.selectedSkill = null; // reset skill choice
            
            if (clickedPiece.color === this.game.turn && !clickedPiece.isStunned()) {
                this.validMoves = this.game.getValidMoves(clickedPiece);
                audio.playClick();
            } else {
                this.validMoves = [];
            }
        } else {
            // Clicked empty cell without move option
            this.game.selectedPiece = null;
            this.validMoves = [];
        }

        this.render();
    }

    checkPawnPromotion(piece) {
        if (piece.type === 'P') {
            const promoRow = piece.color === 'white' ? 0 : 7;
            if (piece.y === promoRow) {
                // Auto promote to Queen for simplicity, but with Level 1 stats
                // In a future update we can add a prompt, but auto Queen is standard choice
                const queen = this.game.createPiece ? this.game.createPiece('Q', piece.color, piece.id.replace('pawn', 'queen-promo'), piece.x, piece.y) : null;
                if (!queen) {
                    // fallback manual creation if factory is imported directly
                    const { Queen } = require('./pieces.js'); // fallback
                    const promoQueen = new Queen(piece.color, piece.id.replace('pawn', 'queen-promo'), piece.x, piece.y);
                    this.game.setPieceAt(piece.x, piece.y, promoQueen);
                } else {
                    this.game.setPieceAt(piece.x, piece.y, queen);
                }
                this.addLogEntry(`👑 [Promotion] Un pion s'est transformé en Reine en atteignant la dernière rangée !`, 'levelup');
                audio.playLevelUp();
            }
        }
    }

    render() {
        const tiles = this.boardEl.querySelectorAll('.tile');
        
        tiles.forEach(tile => {
            const x = parseInt(tile.dataset.x);
            const y = parseInt(tile.dataset.y);
            const piece = this.game.getPieceAt(x, y);

            // Clean classes and contents
            tile.className = `tile ${(x + y) % 2 === 0 ? 'white' : 'black'}`;
            const pieceContainer = tile.querySelector('.piece');
            if (pieceContainer) pieceContainer.remove();
            const statusBar = tile.querySelector('.tile-status');
            if (statusBar) statusBar.remove();

            if (piece) {
                // Place SVG
                tile.innerHTML += piece.getSVG();
                
                // Add status effects class if relevant
                const el = tile.querySelector('.piece');
                if (piece.isStunned()) {
                    el.style.filter = 'drop-shadow(0 0 5px #ff9800) sepia(0.6)';
                    tile.innerHTML += `<div class="piece-hover-stats">ÉTOURDI</div>`;
                } else if (piece.statusEffects.some(e => e.type === 'shield')) {
                    el.style.filter = 'drop-shadow(0 0 10px #00e5ff)';
                    tile.innerHTML += `<div class="piece-hover-stats">Bouclier actif</div>`;
                }

                // Add Mini Status Bars (HP & MP)
                const hpPercent = (piece.hp / piece.maxHp) * 100;
                const mpPercent = (piece.mana / piece.maxMana) * 100;
                
                const miniStatus = document.createElement('div');
                miniStatus.className = 'tile-status';
                miniStatus.innerHTML = `
                    <div class="mini-bar"><div class="mini-fill hp" style="width: ${hpPercent}%"></div></div>
                    <div class="mini-bar"><div class="mini-fill mana" style="width: ${mpPercent}%"></div></div>
                `;
                tile.appendChild(miniStatus);
            }
        });

        // Highlights for valid moves
        if (this.game.selectedPiece && this.game.selectedPiece.color === this.game.turn) {
            const sx = this.game.selectedPiece.x;
            const sy = this.game.selectedPiece.y;
            const selectTile = this.getTileEl(sx, sy);
            if (selectTile) selectTile.classList.add('selected');

            if (this.game.selectedSkill) {
                // Skill highlighting
                this.validSpellTargets = this.game.getValidSkillTargets(this.game.selectedPiece, this.game.selectedSkill);
                this.validSpellTargets.forEach(t => {
                    const el = this.getTileEl(t.x, t.y);
                    if (el) el.classList.add('valid-spell');
                });
            } else {
                // Normal moves highlighting
                this.validMoves.forEach(m => {
                    const el = this.getTileEl(m.x, m.y);
                    if (el) {
                        if (m.action === 'move') el.classList.add('valid-move');
                        if (m.action === 'attack') el.classList.add('valid-attack');
                    }
                });
            }
        }

        // Update turn display
        this.currentTurnEl.innerText = this.game.turn === 'white' ? "BLANCS" : "NOIRS";
        this.currentTurnEl.className = `turn-value player-${this.game.turn}`;

        // Update global mana counters
        this.whiteManaPoolEl.innerText = this.game.getTeamTotalMana('white');
        this.blackManaPoolEl.innerText = this.game.getTeamTotalMana('black');

        // Update Character Sheet panel
        this.renderCharacterSheet();
    }

    renderCharacterSheet() {
        const p = this.game.selectedPiece;
        if (!p) {
            this.charSheetEl.className = 'char-sheet empty';
            this.charSheetEl.innerHTML = '<div class="empty-message">Sélectionnez une pièce sur le plateau pour inspecter ses statistiques et utiliser ses compétences.</div>';
            return;
        }

        this.charSheetEl.className = 'char-sheet';
        const hpPercent = (p.hp / p.maxHp) * 100;
        const mpPercent = (p.mana / p.maxMana) * 100;
        const xpPercent = p.level >= 5 ? 100 : (p.xp / p.maxXp) * 100;

        let className = "";
        switch (p.type) {
            case 'P': className = "Pion (Soldat)"; break;
            case 'R': className = "Tour (Tank)"; break;
            case 'N': className = "Cavalier (Assassin)"; break;
            case 'B': className = "Fou (Clerc)"; break;
            case 'Q': className = "Reine (Mage)"; break;
            case 'K': className = "Roi (Commandant)"; break;
        }

        const factionColorClass = p.color === 'white' ? 'white' : 'black';

        // Status effects HTML description
        let effectsHtml = '';
        if (p.statusEffects.length > 0) {
            effectsHtml = '<div class="char-attrs" style="grid-template-columns:1fr; margin-bottom:10px;"><div class="attr-item"><span class="attr-label">Effets actifs</span><span class="attr-value" style="font-size:0.85rem; color:#00e5ff;">';
            p.statusEffects.forEach(e => {
                if (e.type === 'shield') effectsHtml += `🛡️ Bouclier (-50% dégâts) [${e.duration}t] `;
                if (e.type === 'boost_atk') effectsHtml += `⚔️ Force (+6 ATK) [${e.duration}t] `;
                if (e.type === 'stun') effectsHtml += `🌀 Étourdi (Ne peut agir) [${e.duration}t] `;
            });
            effectsHtml += '</span></div></div>';
        }

        // Build HTML
        let html = `
            <div class="char-header">
                <div class="char-avatar">
                    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" class="${p.color}-faction">
                        ${this.getPieceAvatarSVG(p.type)}
                    </svg>
                </div>
                <div class="char-meta">
                    <div class="char-name">${this.getPieceBaseName(p.type)}</div>
                    <div class="char-class ${factionColorClass}">${className}</div>
                    <div class="char-level">Niveau ${p.level}</div>
                </div>
            </div>

            <div class="char-stats">
                <!-- HP -->
                <div class="stat-bar-group">
                    <div class="stat-label-row">
                        <span class="stat-title">PV</span>
                        <span class="stat-values">${p.hp} / ${p.maxHp}</span>
                    </div>
                    <div class="progress-bar-bg">
                        <div class="progress-bar-fill hp" style="width: ${hpPercent}%"></div>
                    </div>
                </div>

                <!-- Mana -->
                <div class="stat-bar-group">
                    <div class="stat-label-row">
                        <span class="stat-title">Mana</span>
                        <span class="stat-values">${p.mana} / ${p.maxMana}</span>
                    </div>
                    <div class="progress-bar-bg">
                        <div class="progress-bar-fill mana" style="width: ${mpPercent}%"></div>
                    </div>
                </div>

                <!-- XP -->
                <div class="stat-bar-group">
                    <div class="stat-label-row">
                        <span class="stat-title">Expérience (XP)</span>
                        <span class="stat-values">${p.level >= 5 ? 'MAX' : `${p.xp} / ${p.maxXp}`}</span>
                    </div>
                    <div class="progress-bar-bg">
                        <div class="progress-bar-fill xp" style="width: ${xpPercent}%"></div>
                    </div>
                </div>
            </div>

            <div class="char-attrs">
                <div class="attr-item">
                    <span class="attr-label">Attaque (ATK)</span>
                    <span class="attr-value atk">${p.atk}</span>
                </div>
                <div class="attr-item">
                    <span class="attr-label">Armure (ARM)</span>
                    <span class="attr-value armor">${p.armor}</span>
                </div>
            </div>

            ${effectsHtml}

            <div class="panel-subheader" style="margin-top: 10px;">Compétences Spéciales</div>
            <div class="char-skills">
        `;

        p.skills.forEach((skill, index) => {
            const hasMana = p.mana >= skill.cost;
            const offCooldwon = skill.currentCd === 0;
            const isTurn = p.color === this.game.turn;
            const canCast = hasMana && offCooldwon && isTurn && !p.isStunned() && !this.game.gameOver;

            const isSelected = this.game.selectedSkill === skill;
            const selectedClass = isSelected ? 'active-selected' : '';
            const disabledClass = canCast ? '' : 'disabled';

            html += `
                <div class="skill-card ${selectedClass} ${disabledClass}" data-index="${index}">
                    <div class="skill-header">
                        <span class="skill-name">${skill.name}</span>
                        <span class="skill-cost">${skill.cost} MP</span>
                    </div>
                    <p class="skill-desc">${skill.desc}</p>
                    ${skill.currentCd > 0 ? `<div class="skill-cooldown">Recharge : ${skill.currentCd} tour(s)</div>` : ''}
                </div>
            `;
        });

        html += `</div>`;
        this.charSheetEl.innerHTML = html;

        // Bind clicks on skill cards
        const cards = this.charSheetEl.querySelectorAll('.skill-card');
        cards.forEach(card => {
            card.addEventListener('click', (e) => {
                const index = parseInt(card.dataset.index);
                const skill = p.skills[index];
                
                // Verify casting criteria
                const hasMana = p.mana >= skill.cost;
                const offCooldwon = skill.currentCd === 0;
                const isTurn = p.color === this.game.turn;
                if (!hasMana || !offCooldwon || !isTurn || p.isStunned() || this.game.gameOver) {
                    audio.playError();
                    return;
                }

                audio.playClick();
                
                if (this.game.selectedSkill === skill) {
                    // Toggle off
                    this.game.selectedSkill = null;
                } else {
                    this.game.selectedSkill = skill;
                }
                this.render();
            });
        });
    }

    getPieceBaseName(type) {
        switch (type) {
            case 'P': return "Recrue de Garde";
            case 'R': return "Forteresse de Fer";
            case 'N': return "Lame Fantôme";
            case 'B': return "Grand Archidiacre";
            case 'Q': return "Archimage Céleste";
            case 'K': return "Seigneur Paladin";
            default: return "";
        }
    }

    getPieceAvatarSVG(type) {
        // Simple representations of inner SVG path
        switch (type) {
            case 'P': return '<circle cx="50" cy="35" r="14" fill="currentColor"/><path d="M 38 75 Q 38 55 45 52 L 55 52 Q 62 55 62 75 Z" fill="currentColor"/>';
            case 'R': return '<rect x="28" y="75" width="44" height="8" rx="2" fill="currentColor"/><path d="M 34 75 L 34 50 L 66 50 L 66 75 Z" fill="currentColor"/>';
            case 'N': return '<path d="M 33 75 Q 33 55 38 45 Q 33 30 48 20 Q 58 17 63 26 Q 66 33 60 43 Z" fill="currentColor"/>';
            case 'B': return '<circle cx="50" cy="18" r="3" fill="currentColor"/><path d="M 38 75 Q 38 58 46 54 L 54 54 Q 62 58 62 75 Z" fill="currentColor"/>';
            case 'Q': return '<circle cx="50" cy="22" r="2.5" fill="currentColor"/><path d="M 38 75 Q 36 55 45 50 L 55 50 Q 64 55 62 75 Z" fill="currentColor"/>';
            case 'K': return '<path d="M 38 75 Q 36 55 45 50 L 55 50 Q 64 55 62 75 Z" fill="currentColor"/>';
            default: return "";
        }
    }

    // Floating text above cells
    spawnFloatingText(x, y, text, color) {
        const tile = this.getTileEl(x, y);
        if (!tile) return;

        const rect = tile.getBoundingClientRect();
        const boardRect = this.boardEl.getBoundingClientRect();

        const fct = document.createElement('div');
        fct.className = 'fct';
        fct.style.color = color;
        fct.innerText = text;

        // Position relative to board container
        const left = rect.left - boardRect.left + (rect.width / 2);
        const top = rect.top - boardRect.top + (rect.height / 2);
        
        fct.style.left = `${left}px`;
        fct.style.top = `${top}px`;

        this.fctLayer.appendChild(fct);

        // Remove element after animation ends
        setTimeout(() => {
            fct.remove();
        }, 800);
    }

    // Graphic VFX
    triggerAttackVfx(attacker, defender, res) {
        const defTile = this.getTileEl(defender.x, defender.y);
        
        // Audio
        audio.playAttack();

        // Screen Shake
        const wrapper = document.querySelector('.board-wrapper');
        wrapper.classList.add('shake');
        setTimeout(() => wrapper.classList.remove('shake'), 300);

        if (res.type === 'kill') {
            // Flash Red on defender tile
            defTile.classList.add('flash-red');
            setTimeout(() => defTile.classList.remove('flash-red'), 400);

            // Floating text
            this.spawnFloatingText(defender.x, defender.y, `-${res.damageDealt} PV (Mort)`, varColor(this.getAttr('--color-hp'), '#ff3366'));
        } else {
            // Rebound: Flash grey/red
            defTile.classList.add('flash-red');
            setTimeout(() => defTile.classList.remove('flash-red'), 400);

            this.spawnFloatingText(defender.x, defender.y, `-${res.damageDealt} PV`, '#ff3366');
            if (res.blocked > 0) {
                // Spawn defense shield popup
                setTimeout(() => {
                    this.spawnFloatingText(defender.x, defender.y, `🛡️ Bloqué ${res.blocked}`, '#9e9e9e');
                }, 200);
            }
        }
    }

    triggerSkillVfx(skill, fromX, fromY, toX, toY, effectData) {
        const destTile = this.getTileEl(toX, toY);

        switch (skill.name) {
            case "Posture Défensive":
                audio.playHeal();
                destTile.classList.add('flash-green');
                setTimeout(() => destTile.classList.remove('flash-green'), 400);
                this.spawnFloatingText(toX, toY, "BOUCLIER", "#00e5ff");
                break;

            case "Pas de l'Ombre":
                audio.playAttack();
                destTile.classList.add('flash-red');
                setTimeout(() => destTile.classList.remove('flash-red'), 400);
                this.spawnFloatingText(toX, toY, `-${effectData.details.damage} PV`, '#ff3366');
                break;

            case "Soin Divin":
                audio.playHeal();
                destTile.classList.add('flash-green');
                setTimeout(() => destTile.classList.remove('flash-green'), 400);
                this.spawnFloatingText(toX, toY, `+${effectData.details.healAmount} PV`, '#4caf50');
                break;

            case "Châtiment":
                audio.playFireball();
                destTile.classList.add('flash-red');
                setTimeout(() => destTile.classList.remove('flash-red'), 400);
                this.spawnFloatingText(toX, toY, `-${effectData.details.damage} PV`, '#ff9800');
                break;

            case "Charge d'Acier":
                audio.playAttack();
                destTile.classList.add('flash-red');
                setTimeout(() => destTile.classList.remove('flash-red'), 400);
                this.spawnFloatingText(toX, toY, `💥 -${effectData.details.damage} PV`, '#ff3366');
                setTimeout(() => {
                    this.spawnFloatingText(toX, toY, `🌀 ÉTOURDI`, '#ff9800');
                }, 300);
                break;

            case "Boule de Feu":
                audio.playFireball();
                // Screen shake
                const wrapper = document.querySelector('.board-wrapper');
                wrapper.classList.add('shake');
                setTimeout(() => wrapper.classList.remove('shake'), 300);

                // Flash all hit details
                effectData.details.damageDetail.forEach(item => {
                    const el = this.getTileEl(item.x, item.y);
                    if (el) {
                        el.classList.add('flash-red');
                        setTimeout(() => el.classList.remove('flash-red'), 450);
                    }
                    this.spawnFloatingText(item.x, item.y, `🔥 -${item.damage} PV`, '#ff5722');
                });
                break;

            case "Transfert":
                audio.playHeal();
                destTile.classList.add('flash-green');
                setTimeout(() => destTile.classList.remove('flash-green'), 400);
                this.spawnFloatingText(toX, toY, "TELEPORT", "#00d2ff");
                break;

            case "Cri de Ralliement":
                audio.playHeal();
                // Spawn text on King and adjacent allies
                this.spawnFloatingText(fromX, fromY, "📣 RALLIEMENT", "#ffe082");
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        if (dx === 0 && dy === 0) continue;
                        const ax = fromX + dx;
                        const ay = fromY + dy;
                        const ally = this.game.getPieceAt(ax, ay);
                        if (ally && ally.color === this.game.selectedPiece.color) {
                            const el = this.getTileEl(ax, ay);
                            if (el) {
                                el.classList.add('flash-green');
                                setTimeout(() => el.classList.remove('flash-green'), 400);
                            }
                            this.spawnFloatingText(ax, ay, "💪 +6 ATK", "#ffc107");
                        }
                    }
                }
                break;

            case "Garde Royale":
                audio.playHeal();
                const fromEl = this.getTileEl(fromX, fromY);
                fromEl.classList.add('flash-green');
                destTile.classList.add('flash-green');
                setTimeout(() => {
                    fromEl.classList.remove('flash-green');
                    destTile.classList.remove('flash-green');
                }, 400);
                this.spawnFloatingText(fromX, fromY, "👑 GARDE", "#ffc107");
                this.spawnFloatingText(toX, toY, "👑 GARDE", "#ffc107");
                break;
        }
    }

    triggerGameOver() {
        audio.playGameOver();
        this.addLogEntry(`🏆 VICTOIRE DES ${this.game.winner === 'white' ? 'BLANCS' : 'NOIRS'} ! Le Roi adverse a été exécuté.`, 'victory');
        
        // Display full victory screen (custom CSS layer or banner in middle)
        const wrapper = document.querySelector('.board-wrapper');
        const overlay = document.createElement('div');
        overlay.style.position = 'absolute';
        overlay.style.top = '0';
        overlay.style.left = '0';
        overlay.style.width = '100%';
        overlay.style.height = '100%';
        overlay.style.background = 'rgba(0,0,0,0.7)';
        overlay.style.display = 'flex';
        overlay.style.flexDirection = 'column';
        overlay.style.justifyContent = 'center';
        overlay.style.alignItems = 'center';
        overlay.style.borderRadius = '8px';
        overlay.style.zIndex = '50';
        overlay.className = 'victory-overlay';
        
        overlay.innerHTML = `
            <h2 style="font-family:'Cinzel', serif; font-size: 2.2rem; color: #ffc107; text-shadow:0 0 15px rgba(255,193,7,0.6); margin-bottom:15px; text-transform:uppercase;">Victoire !</h2>
            <p style="font-size: 1.1rem; color: #fff; margin-bottom: 25px;">Les ${this.game.winner === 'white' ? 'Blancs' : 'Noirs'} ont terrassé le Roi adverse !</p>
            <button id="btn-restart-overlay" class="btn btn-primary" style="padding: 12px 30px; font-size:1.1rem;">Rejouer</button>
        `;
        
        wrapper.appendChild(overlay);

        overlay.querySelector('#btn-restart-overlay').addEventListener('click', () => {
            overlay.remove();
            this.btnNewGameEl.click();
        });
    }

    addLogEntry(text, type = 'system') {
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        entry.innerText = text;
        this.battleLogEl.appendChild(entry);
        this.battleLogEl.scrollTop = this.battleLogEl.scrollHeight;
    }

    getTileEl(x, y) {
        return this.boardEl.querySelector(`[data-x="${x}"][data-y="${y}"]`);
    }

    getAlgebraicNotation(x, y) {
        const files = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
        const rank = 8 - y;
        return `${files[x]}${rank}`;
    }

    getAttr(name) {
        return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    }
}

// Utility to handle varColor or fallbacks
function varColor(val, fallback) {
    return val ? val : fallback;
}
