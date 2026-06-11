/* ==========================================================================
   RPG-echec : Game Logic Engine
   Handles chess rules, combat engine, XP gains, and skill execution.
   ========================================================================== */

import { createPiece } from './pieces.js';

export class GameEngine {
    constructor() {
        this.board = Array(8).fill(null).map(() => Array(8).fill(null));
        this.turn = 'white';
        this.selectedPiece = null;
        this.selectedSkill = null;
        this.gameOver = false;
        this.winner = null;
    }

    initBoard() {
        this.board = Array(8).fill(null).map(() => Array(8).fill(null));
        this.turn = 'white';
        this.selectedPiece = null;
        this.selectedSkill = null;
        this.gameOver = false;
        this.winner = null;

        // Setup Black Pieces (row 0 & 1)
        this.board[0][0] = createPiece('R', 'black', 'black-rook-1', 0, 0);
        this.board[0][1] = createPiece('N', 'black', 'black-knight-1', 1, 0);
        this.board[0][2] = createPiece('B', 'black', 'black-bishop-1', 2, 0);
        this.board[0][3] = createPiece('Q', 'black', 'black-queen-1', 3, 0);
        this.board[0][4] = createPiece('K', 'black', 'black-king-1', 4, 0);
        this.board[0][5] = createPiece('B', 'black', 'black-bishop-2', 5, 0);
        this.board[0][6] = createPiece('N', 'black', 'black-knight-2', 6, 0);
        this.board[0][7] = createPiece('R', 'black', 'black-rook-2', 7, 0);
        for (let i = 0; i < 8; i++) {
            this.board[1][i] = createPiece('P', 'black', `black-pawn-${i+1}`, i, 1);
        }

        // Setup White Pieces (row 6 & 7)
        for (let i = 0; i < 8; i++) {
            this.board[6][i] = createPiece('P', 'white', `white-pawn-${i+1}`, i, 6);
        }
        this.board[7][0] = createPiece('R', 'white', 'white-rook-1', 0, 7);
        this.board[7][1] = createPiece('N', 'white', 'white-knight-1', 1, 7);
        this.board[7][2] = createPiece('B', 'white', 'white-bishop-1', 2, 7);
        this.board[7][3] = createPiece('Q', 'white', 'white-queen-1', 3, 7);
        this.board[7][4] = createPiece('K', 'white', 'white-king-1', 4, 7);
        this.board[7][5] = createPiece('B', 'white', 'white-bishop-2', 5, 7);
        this.board[7][6] = createPiece('N', 'white', 'white-knight-2', 6, 7);
        this.board[7][7] = createPiece('R', 'white', 'white-rook-2', 7, 7);
    }

    getPieceAt(x, y) {
        if (x < 0 || x > 7 || y < 0 || y > 7) return null;
        return this.board[y][x];
    }

    setPieceAt(x, y, piece) {
        if (x < 0 || x > 7 || y < 0 || y > 7) return;
        this.board[y][x] = piece;
        if (piece) {
            piece.x = x;
            piece.y = y;
        }
    }

    switchTurn() {
        this.turn = this.turn === 'white' ? 'black' : 'white';
        
        // Regenerate mana and tick cooldowns for the team whose turn just started
        for (let y = 0; y < 8; y++) {
            for (let x = 0; x < 8; x++) {
                const piece = this.board[y][x];
                if (piece && piece.color === this.turn) {
                    piece.gainMana(5); // Regenerate 5 mana per turn
                    piece.tickCooldowns();
                }
            }
        }
    }

    getTeamTotalMana(color) {
        let total = 0;
        for (let y = 0; y < 8; y++) {
            for (let x = 0; x < 8; x++) {
                const piece = this.board[y][x];
                if (piece && piece.color === color) {
                    total += piece.mana;
                }
            }
        }
        return total;
    }

    // Classic Chess Movement Validation (without check restrictions)
    getValidMoves(piece) {
        if (!piece || piece.isStunned()) return [];
        const moves = [];
        const { x, y, color, type } = piece;

        switch (type) {
            case 'P': // Pawn
                const dir = color === 'white' ? -1 : 1;
                // Move 1 square forward
                if (!this.getPieceAt(x, y + dir)) {
                    moves.push({ x, y: y + dir, action: 'move' });
                    // Move 2 squares forward from starting line
                    const startRow = color === 'white' ? 6 : 1;
                    if (y === startRow && !this.getPieceAt(x, y + 2 * dir)) {
                        moves.push({ x, y: y + 2 * dir, action: 'move' });
                    }
                }
                // Diagonals to attack
                [-1, 1].forEach(dx => {
                    const target = this.getPieceAt(x + dx, y + dir);
                    if (target && target.color !== color) {
                        moves.push({ x: x + dx, y: y + dir, action: 'attack' });
                    }
                });
                break;

            case 'R': // Rook
                this.addSlidingMoves(piece, [[0,1], [0,-1], [1,0], [-1,0]], moves);
                break;

            case 'B': // Bishop
                this.addSlidingMoves(piece, [[1,1], [1,-1], [-1,1], [-1,-1]], moves);
                break;

            case 'Q': // Queen
                this.addSlidingMoves(piece, [[0,1], [0,-1], [1,0], [-1,0], [1,1], [1,-1], [-1,1], [-1,-1]], moves);
                break;

            case 'N': // Knight
                const knightOffsets = [
                    [-2,-1], [-2,1], [-1,-2], [-1,2],
                    [1,-2], [1,2], [2,-1], [2,1]
                ];
                knightOffsets.forEach(([dx, dy]) => {
                    const nx = x + dx;
                    const ny = y + dy;
                    if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
                        const target = this.getPieceAt(nx, ny);
                        if (!target) {
                            moves.push({ x: nx, y: ny, action: 'move' });
                        } else if (target.color !== color) {
                            moves.push({ x: nx, y: ny, action: 'attack' });
                        }
                    }
                });
                break;

            case 'K': // King
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        if (dx === 0 && dy === 0) continue;
                        const nx = x + dx;
                        const ny = y + dy;
                        if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
                            const target = this.getPieceAt(nx, ny);
                            if (!target) {
                                moves.push({ x: nx, y: ny, action: 'move' });
                            } else if (target.color !== color) {
                                moves.push({ x: nx, y: ny, action: 'attack' });
                            }
                        }
                    }
                }
                break;
        }

        return moves;
    }

    addSlidingMoves(piece, directions, list) {
        const { x, y, color } = piece;
        directions.forEach(([dx, dy]) => {
            let nx = x + dx;
            let ny = y + dy;
            while (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
                const target = this.getPieceAt(nx, ny);
                if (!target) {
                    list.push({ x: nx, y: ny, action: 'move' });
                } else {
                    if (target.color !== color) {
                        list.push({ x: nx, y: ny, action: 'attack' });
                    }
                    break; // Blocked by any piece
                }
                nx += dx;
                ny += dy;
            }
        });
    }

    // RPG Combat Resolution
    executeAttack(attacker, defender) {
        // Calculate Attack buffs
        let damage = attacker.atk;
        const attackBoost = attacker.statusEffects.find(e => e.type === 'boost_atk');
        if (attackBoost && attackBoost.value) {
            damage += attackBoost.value;
        }

        // Deal physical damage
        const result = defender.takeDamage(damage, 'physical');
        
        // XP calculations
        if (result.killed) {
            this.setPieceAt(defender.x, defender.y, null);
            this.setPieceAt(defender.x, defender.y, attacker); // Attacker moves to tile
            
            const xpGained = 40 + (defender.level - attacker.level) * 10;
            const xpResult = attacker.gainXp(Math.max(10, xpGained));

            // Check if game over (King died)
            if (defender.type === 'K') {
                this.gameOver = true;
                this.winner = attacker.color;
            }

            return {
                type: 'kill',
                damageDealt: result.actualDamage,
                blocked: result.blocked,
                xpGained: xpResult.gained,
                leveledUp: xpResult.leveledUp
            };
        } else {
            // Rebound: Attacker returns to original tile, defender survives
            const xpAttacker = attacker.gainXp(15);
            const xpDefender = defender.gainXp(10);

            return {
                type: 'rebound',
                damageDealt: result.actualDamage,
                blocked: result.blocked,
                xpAttackerGained: xpAttacker.gained,
                xpDefenderGained: xpDefender.gained,
                attackerLeveledUp: xpAttacker.leveledUp,
                defenderLeveledUp: xpDefender.leveledUp
            };
        }
    }

    // Get Valid Targets for a Skill
    getValidSkillTargets(piece, skill) {
        if (!piece || !skill || piece.isStunned()) return [];
        const targets = [];
        const { x, y, color } = piece;

        for (let ny = 0; ny < 8; ny++) {
            for (let nx = 0; nx < 8; nx++) {
                const dx = nx - x;
                const dy = ny - y;
                const distance = Math.max(Math.abs(dx), Math.abs(dy)); // Chebyshev distance

                const target = this.getPieceAt(nx, ny);

                switch (skill.type) {
                    case 'self':
                        if (nx === x && ny === y) {
                            targets.push({ x: nx, y: ny, action: 'spell' });
                        }
                        break;

                    case 'target_enemy':
                        // Must have an enemy piece and be within range
                        if (target && target.color !== color && distance <= skill.range) {
                            // Bishop's Smite require diagonal
                            if (piece.type === 'B' && Math.abs(dx) !== Math.abs(dy)) {
                                break;
                            }
                            // Rook's Charge requires straight line and clear path
                            if (piece.type === 'R') {
                                if (dx !== 0 && dy !== 0) break;
                                // Check if path is clear
                                let stepX = Math.sign(dx);
                                let stepY = Math.sign(dy);
                                let cx = x + stepX;
                                let cy = y + stepY;
                                let pathBlocked = false;
                                while (cx !== nx || cy !== ny) {
                                    if (this.getPieceAt(cx, cy)) {
                                        pathBlocked = true;
                                        break;
                                    }
                                    cx += stepX;
                                    cy += stepY;
                                }
                                if (pathBlocked) break;
                            }
                            targets.push({ x: nx, y: ny, action: 'spell' });
                        }
                        break;

                    case 'target_friendly':
                        // Must be a friendly piece within range
                        if (target && target.color === color && distance <= skill.range) {
                            // Exclude self unless stated
                            if (nx === x && ny === y) break;
                            // Bishop's Heal diagonal
                            if (piece.type === 'B' && Math.abs(dx) !== Math.abs(dy)) {
                                break;
                            }
                            targets.push({ x: nx, y: ny, action: 'spell' });
                        }
                        break;

                    case 'target_empty_square':
                        // Must be empty and within range
                        if (!target && distance <= skill.range) {
                            targets.push({ x: nx, y: ny, action: 'spell' });
                        }
                        break;

                    case 'target_any_square':
                        // Any square within range
                        if (distance <= skill.range) {
                            targets.push({ x: nx, y: ny, action: 'spell' });
                        }
                        break;
                }
            }
        }

        return targets;
    }

    // Execute Skill
    executeSkill(piece, skill, targetX, targetY) {
        if (piece.mana < skill.cost) return { success: false, reason: "Pas assez de Mana" };
        if (skill.currentCd > 0) return { success: false, reason: "Compétence en recharge" };

        piece.mana -= skill.cost;
        skill.currentCd = skill.maxCd;

        const targetPiece = this.getPieceAt(targetX, targetY);
        let logText = "";
        let effectData = {
            type: 'spell',
            piece: piece,
            skill: skill,
            targetX,
            targetY,
            details: {}
        };

        switch (skill.name) {
            case "Posture Défensive":
                piece.addStatusEffect({ type: 'shield', percent: 0.5, duration: 2 });
                logText = `🛡️ [Compétence] ${this.getPieceFullName(piece)} active sa Posture Défensive (+50% bouclier pour 2 tours).`;
                piece.gainXp(10);
                effectData.details = { selfBuff: 'shield' };
                break;

            case "Pas de l'Ombre":
                // Teleports knight directly behind/adjacent to the target
                if (targetPiece) {
                    const dx = targetPiece.x - piece.x;
                    const dy = targetPiece.y - piece.y;
                    // Put Knight behind/on the side of the enemy
                    let landingX = targetPiece.x - Math.sign(dx);
                    let landingY = targetPiece.y - Math.sign(dy);
                    if (landingX < 0 || landingX > 7 || landingY < 0 || landingY > 7 || this.getPieceAt(landingX, landingY)) {
                        // fallback adjacent square
                        landingX = targetPiece.x;
                        landingY = targetPiece.y + (targetPiece.y > 4 ? 1 : -1);
                    }
                    
                    // Move Knight
                    this.setPieceAt(piece.x, piece.y, null);
                    this.setPieceAt(landingX, landingY, piece);

                    // Deal 22 damage (ignoring armor)
                    const damageResult = targetPiece.takeDamage(22, 'magic');
                    logText = `🗡️ [Compétence] ${this.getPieceFullName(piece)} se téléporte derrière ${this.getPieceFullName(targetPiece)} et inflige ${damageResult.actualDamage} dégâts !`;
                    
                    if (damageResult.killed) {
                        this.setPieceAt(targetPiece.x, targetPiece.y, null);
                        // Move Knight to target cell on kill
                        this.setPieceAt(targetPiece.x, targetPiece.y, piece);
                        const xp = piece.gainXp(40);
                        logText += ` (Tué ! +${xp.gained} XP)`;
                        if (targetPiece.type === 'K') { this.gameOver = true; this.winner = piece.color; }
                    } else {
                        const xp = piece.gainXp(20);
                        logText += ` (+${xp.gained} XP)`;
                    }
                    effectData.details = { teleportTo: { x: landingX, y: landingY }, damage: damageResult.actualDamage, killed: damageResult.killed };
                }
                break;

            case "Soin Divin":
                if (targetPiece) {
                    const healed = targetPiece.heal(20);
                    logText = `✨ [Compétence] ${this.getPieceFullName(piece)} soigne ${this.getPieceFullName(targetPiece)} de ${healed} PV.`;
                    const xp = piece.gainXp(20);
                    effectData.details = { healAmount: healed };
                }
                break;

            case "Châtiment":
                if (targetPiece) {
                    const damageResult = targetPiece.takeDamage(18, 'magic');
                    logText = `⚡ [Compétence] ${this.getPieceFullName(piece)} lance Châtiment sur ${this.getPieceFullName(targetPiece)} : ${damageResult.actualDamage} dégâts magiques !`;
                    if (damageResult.killed) {
                        this.setPieceAt(targetPiece.x, targetPiece.y, null);
                        const xp = piece.gainXp(40);
                        logText += ` (Tué ! +${xp.gained} XP)`;
                        if (targetPiece.type === 'K') { this.gameOver = true; this.winner = piece.color; }
                    } else {
                        const xp = piece.gainXp(20);
                        logText += ` (+${xp.gained} XP)`;
                    }
                    effectData.details = { damage: damageResult.actualDamage, killed: damageResult.killed };
                }
                break;

            case "Charge d'Acier":
                if (targetPiece) {
                    const dx = targetPiece.x - piece.x;
                    const dy = targetPiece.y - piece.y;
                    const landingX = targetPiece.x - Math.sign(dx);
                    const landingY = targetPiece.y - Math.sign(dy);

                    // Move Rook right in front of target
                    this.setPieceAt(piece.x, piece.y, null);
                    this.setPieceAt(landingX, landingY, piece);

                    // Deal 15 damage and stun
                    const damageResult = targetPiece.takeDamage(15, 'physical');
                    targetPiece.addStatusEffect({ type: 'stun', duration: 1 });
                    logText = `☄️ [Compétence] ${this.getPieceFullName(piece)} charge ${this.getPieceFullName(targetPiece)} : ${damageResult.actualDamage} dégâts et l'étourdit !`;

                    if (damageResult.killed) {
                        this.setPieceAt(targetPiece.x, targetPiece.y, null);
                        this.setPieceAt(targetPiece.x, targetPiece.y, piece);
                        const xp = piece.gainXp(45);
                        logText += ` (Tué ! +${xp.gained} XP)`;
                        if (targetPiece.type === 'K') { this.gameOver = true; this.winner = piece.color; }
                    } else {
                        const xp = piece.gainXp(20);
                        logText += ` (+${xp.gained} XP)`;
                    }
                    effectData.details = { chargeTo: { x: landingX, y: landingY }, damage: damageResult.actualDamage, killed: damageResult.killed, stun: true };
                }
                break;

            case "Boule de Feu":
                // Splash damage: deals 25 at center, 12 to all adjacent pieces
                let centerHit = false;
                let splashHitCount = 0;
                let damageDetail = [];

                // Center target
                if (targetPiece) {
                    const dmg = targetPiece.takeDamage(25, 'magic');
                    damageDetail.push({ x: targetX, y: targetY, damage: dmg.actualDamage, killed: dmg.killed, isCenter: true });
                    centerHit = true;
                    if (dmg.killed) {
                        this.setPieceAt(targetX, targetY, null);
                        if (targetPiece.type === 'K') { this.gameOver = true; this.winner = piece.color; }
                    }
                }

                // Splash target (adjacent tiles)
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        if (dx === 0 && dy === 0) continue;
                        const sx = targetX + dx;
                        const sy = targetY + dy;
                        const splashPiece = this.getPieceAt(sx, sy);
                        if (splashPiece) {
                            const dmg = splashPiece.takeDamage(12, 'magic');
                            damageDetail.push({ x: sx, y: sy, damage: dmg.actualDamage, killed: dmg.killed, isCenter: false });
                            splashHitCount++;
                            if (dmg.killed) {
                                this.setPieceAt(sx, sy, null);
                                if (splashPiece.type === 'K') { this.gameOver = true; this.winner = piece.color; }
                            }
                        }
                    }
                }

                logText = `🔥 [Compétence] ${this.getPieceFullName(piece)} lance une Boule de Feu en (${targetX + 1},${8 - targetY}). Dégâts infligés !`;
                const qXp = piece.gainXp(15 + splashHitCount * 10);
                effectData.details = { explosion: true, damageDetail };
                break;

            case "Transfert":
                // Teleport
                const oldX = piece.x;
                const oldY = piece.y;
                this.setPieceAt(oldX, oldY, null);
                this.setPieceAt(targetX, targetY, piece);
                logText = `🔮 [Compétence] ${this.getPieceFullName(piece)} se téléporte de (${oldX + 1},${8 - oldY}) vers (${targetX + 1},${8 - targetY}).`;
                piece.gainXp(10);
                effectData.details = { teleport: true };
                break;

            case "Cri de Ralliement":
                // Buff adjacent allies (+6 ATK for 2 turns)
                let alliesRallied = 0;
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        if (dx === 0 && dy === 0) continue;
                        const ally = this.getPieceAt(piece.x + dx, piece.y + dy);
                        if (ally && ally.color === piece.color) {
                            ally.addStatusEffect({ type: 'boost_atk', value: 6, duration: 2 });
                            alliesRallied++;
                        }
                    }
                }
                logText = `📣 [Compétence] ${this.getPieceFullName(piece)} pousse un Cri de Ralliement (+6 ATK pour ${alliesRallied} alliés adjacents).`;
                piece.gainXp(10 + alliesRallied * 5);
                effectData.details = { rally: true, alliesRallied };
                break;

            case "Garde Royale":
                if (targetPiece && targetPiece.color === piece.color) {
                    const kx = piece.x;
                    const ky = piece.y;
                    const tx = targetPiece.x;
                    const ty = targetPiece.y;

                    // Swap
                    this.board[ky][kx] = null;
                    this.board[ty][tx] = null;
                    
                    this.setPieceAt(tx, ty, piece);
                    this.setPieceAt(kx, ky, targetPiece);

                    logText = `👑 [Compétence] Le Roi échange sa position avec le ${this.getPieceFullName(targetPiece)}.`;
                    piece.gainXp(10);
                    effectData.details = { swap: true };
                }
                break;
        }

        return { success: true, logText, effectData };
    }

    getPieceFullName(piece) {
        if (!piece) return "";
        const colorName = piece.color === 'white' ? "Blanc" : "Noir";
        let typeName = "";
        switch (piece.type) {
            case 'P': typeName = "Pion"; break;
            case 'R': typeName = "Tour"; break;
            case 'N': typeName = "Cavalier"; break;
            case 'B': typeName = "Fou"; break;
            case 'Q': typeName = "Reine"; break;
            case 'K': typeName = "Roi"; break;
        }
        return `${typeName} ${colorName} (Lvl ${piece.level})`;
    }
}
