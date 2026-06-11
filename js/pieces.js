/* ==========================================================================
   RPG-echec : Pieces Module
   Contains class definitions for Chess RPG pieces with stats and skills.
   ========================================================================== */

export class ChessPiece {
    constructor(type, color, id, x, y) {
        this.type = type; // 'P', 'R', 'N', 'B', 'Q', 'K'
        this.color = color; // 'white' | 'black'
        this.id = id;
        this.x = x;
        this.y = y;

        this.level = 1;
        this.xp = 0;
        this.maxXp = 100;

        // Base Stats (set by subclasses)
        this.maxHp = 100;
        this.hp = 100;
        this.maxMana = 100;
        this.mana = 100;
        this.atk = 10;
        this.armor = 0;

        // Skills (set by subclasses)
        this.skills = [];

        // Temporary status effects
        // format: { type: 'shield'|'poison'|'boost_atk'|'stun', value: x, duration: y }
        this.statusEffects = [];
    }

    gainXp(amount) {
        if (this.level >= 5) return { leveledUp: false, gained: 0 };
        this.xp += amount;
        let leveledUp = false;
        
        while (this.xp >= this.maxXp && this.level < 5) {
            this.xp -= this.maxXp;
            this.levelUp();
            leveledUp = true;
        }

        return { leveledUp, gained: amount };
    }

    levelUp() {
        this.level++;
        this.maxXp = Math.floor(this.maxXp * 1.5);
        
        // Increase stats
        const hpGrow = Math.floor(this.maxHp * 0.25);
        const atkGrow = Math.floor(this.atk * 0.2);
        const manaGrow = Math.floor(this.maxMana * 0.2);
        
        this.maxHp += hpGrow;
        this.atk += atkGrow;
        this.maxMana += manaGrow;

        // Heal to full
        this.hp = this.maxHp;
        this.mana = this.maxMana;
    }

    takeDamage(amount, type = 'physical') {
        let actualDamage = amount;
        let blocked = 0;

        // Check if there is active Armor
        let activeArmor = this.armor;
        
        // Check for shield status effects
        const shieldEffect = this.statusEffects.find(e => e.type === 'shield');
        if (shieldEffect) {
            if (shieldEffect.type === 'shield' && shieldEffect.percent) {
                actualDamage = Math.floor(actualDamage * (1 - shieldEffect.percent));
            } else if (shieldEffect.value) {
                activeArmor += shieldEffect.value;
            }
        }

        if (type === 'physical') {
            blocked = Math.min(actualDamage, activeArmor);
            actualDamage -= blocked;
        }

        actualDamage = Math.max(0, actualDamage);
        this.hp = Math.max(0, this.hp - actualDamage);

        return {
            actualDamage,
            blocked,
            killed: this.hp <= 0
        };
    }

    heal(amount) {
        const initialHp = this.hp;
        this.hp = Math.min(this.maxHp, this.hp + amount);
        return this.hp - initialHp;
    }

    gainMana(amount) {
        const initialMana = this.mana;
        this.mana = Math.min(this.maxMana, this.mana + amount);
        return this.mana - initialMana;
    }

    tickCooldowns() {
        // Decrease cooldowns
        this.skills.forEach(skill => {
            if (skill.currentCd > 0) {
                skill.currentCd--;
            }
        });

        // Tick down status effects
        this.statusEffects.forEach(effect => {
            effect.duration--;
        });
        
        // Remove expired effects
        this.statusEffects = this.statusEffects.filter(effect => effect.duration > 0);
    }

    isStunned() {
        return this.statusEffects.some(effect => effect.type === 'stun');
    }

    addStatusEffect(effect) {
        // If effect of same type exists, refresh or stack
        const existing = this.statusEffects.find(e => e.type === effect.type);
        if (existing) {
            existing.duration = Math.max(existing.duration, effect.duration);
            existing.value = Math.max(existing.value || 0, effect.value || 0);
        } else {
            this.statusEffects.push(effect);
        }
    }

    getSVG() {
        const factionClass = this.color === 'white' ? 'white-faction' : 'black-faction';
        let innerHTML = '';

        switch (this.type) {
            case 'P': // Pawn
                innerHTML = `
                    <rect x="30" y="75" width="40" height="8" rx="2" fill="currentColor"/>
                    <path d="M 38 75 Q 38 55 45 52 L 55 52 Q 62 55 62 75 Z" fill="currentColor"/>
                    <ellipse cx="50" cy="52" rx="12" ry="4" fill="currentColor"/>
                    <circle cx="50" cy="35" r="14" fill="currentColor"/>
                `;
                break;
            case 'R': // Rook
                innerHTML = `
                    <rect x="28" y="75" width="44" height="8" rx="2" fill="currentColor"/>
                    <path d="M 34 75 L 34 50 L 66 50 L 66 75 Z" fill="currentColor"/>
                    <path d="M 32 50 L 32 38 L 39 38 L 39 44 L 46 44 L 46 38 L 54 38 L 54 44 L 61 44 L 61 38 L 68 38 L 68 50 Z" fill="currentColor"/>
                `;
                break;
            case 'N': // Knight
                innerHTML = `
                    <rect x="30" y="75" width="40" height="8" rx="2" fill="currentColor"/>
                    <path d="M 33 75 Q 33 55 38 45 Q 33 30 48 20 Q 58 17 63 26 Q 66 33 60 43 Q 63 46 63 53 Q 63 68 67 75 Z" fill="currentColor"/>
                    <circle cx="48" cy="32" r="2.5" fill="none" stroke="currentColor" stroke-width="1"/>
                `;
                break;
            case 'B': // Bishop
                innerHTML = `
                    <rect x="30" y="75" width="40" height="8" rx="2" fill="currentColor"/>
                    <path d="M 38 75 Q 38 58 46 54 L 54 54 Q 62 58 62 75 Z" fill="currentColor"/>
                    <path d="M 42 54 C 40 45 42 34 50 30 C 58 34 60 45 58 54 Z" fill="currentColor"/>
                    <path d="M 50 20 L 50 28 M 46 23 L 54 23" fill="none" stroke="currentColor" stroke-width="2.5"/>
                    <circle cx="50" cy="18" r="3" fill="currentColor"/>
                `;
                break;
            case 'Q': // Queen
                innerHTML = `
                    <rect x="28" y="75" width="44" height="8" rx="2" fill="currentColor"/>
                    <path d="M 38 75 Q 36 55 45 50 L 55 50 Q 64 55 62 75 Z" fill="currentColor"/>
                    <path d="M 33 50 L 37 32 L 45 40 L 50 25 L 55 40 L 63 32 L 67 50 Z" fill="currentColor"/>
                    <circle cx="37" cy="30" r="2.5" fill="currentColor"/>
                    <circle cx="50" cy="22" r="2.5" fill="currentColor"/>
                    <circle cx="63" cy="30" r="2.5" fill="currentColor"/>
                `;
                break;
            case 'K': // King
                innerHTML = `
                    <rect x="28" y="75" width="44" height="8" rx="2" fill="currentColor"/>
                    <path d="M 38 75 Q 36 55 45 50 L 55 50 Q 64 55 62 75 Z" fill="currentColor"/>
                    <path d="M 34 50 L 34 36 L 42 41 L 50 31 L 58 41 L 66 36 L 66 50 Z" fill="currentColor"/>
                    <path d="M 50 18 L 50 28 M 45 22 L 55 22" fill="none" stroke="currentColor" stroke-width="2.5"/>
                `;
                break;
        }

        return `
            <div class="piece ${factionClass}" id="${this.id}">
                <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
                    ${innerHTML}
                </svg>
            </div>
        `;
    }
}

// Subclasses for Specific Chess Pieces
export class Pawn extends ChessPiece {
    constructor(color, id, x, y) {
        super('P', color, id, x, y);
        this.maxHp = 40;
        this.hp = 40;
        this.maxMana = 20;
        this.mana = 20;
        this.atk = 12;
        this.armor = 2;

        this.skills = [
            {
                name: "Posture Défensive",
                cost: 10,
                maxCd: 3,
                currentCd: 0,
                type: "self",
                desc: "Gagne un bouclier réduisant de 50% les dégâts du prochain assaut pendant 2 tours."
            }
        ];
    }
}

export class Knight extends ChessPiece {
    constructor(color, id, x, y) {
        super('N', color, id, x, y);
        this.maxHp = 50;
        this.hp = 50;
        this.maxMana = 30;
        this.mana = 30;
        this.atk = 18;
        this.armor = 1;

        this.skills = [
            {
                name: "Pas de l'Ombre",
                cost: 15,
                maxCd: 3,
                currentCd: 0,
                type: "target_enemy",
                range: 3,
                desc: "Se téléporte derrière un ennemi et lui inflige 22 dégâts (ignore l'armure)."
            }
        ];
    }
}

export class Bishop extends ChessPiece {
    constructor(color, id, x, y) {
        super('B', color, id, x, y);
        this.maxHp = 45;
        this.hp = 45;
        this.maxMana = 45;
        this.mana = 45;
        this.atk = 10;
        this.armor = 1;

        this.skills = [
            {
                name: "Soin Divin",
                cost: 12,
                maxCd: 2,
                currentCd: 0,
                type: "target_friendly",
                range: 4,
                desc: "Soigne une pièce alliée de 20 PV à distance diagonale."
            },
            {
                name: "Châtiment",
                cost: 15,
                maxCd: 3,
                currentCd: 0,
                type: "target_enemy",
                range: 4,
                desc: "Inflige 18 dégâts magiques (ignore l'armure) à un ennemi en diagonale."
            }
        ];
    }
}

export class Rook extends ChessPiece {
    constructor(color, id, x, y) {
        super('R', color, id, x, y);
        this.maxHp = 70;
        this.hp = 70;
        this.maxMana = 20;
        this.mana = 20;
        this.atk = 14;
        this.armor = 5;

        this.skills = [
            {
                name: "Charge d'Acier",
                cost: 10,
                maxCd: 3,
                currentCd: 0,
                type: "target_enemy",
                range: 4,
                desc: "Charge en ligne droite vers un ennemi, s'arrête devant lui, lui inflige 15 dégâts et l'étourdit (1 tour)."
            }
        ];
    }
}

export class Queen extends ChessPiece {
    constructor(color, id, x, y) {
        super('Q', color, id, x, y);
        this.maxHp = 55;
        this.hp = 55;
        this.maxMana = 50;
        this.mana = 50;
        this.atk = 20;
        this.armor = 1;

        this.skills = [
            {
                name: "Boule de Feu",
                cost: 20,
                maxCd: 3,
                currentCd: 0,
                type: "target_any_square",
                range: 5,
                desc: "Explose sur une case cible : 25 dégâts magiques au centre et 12 dégâts magiques aux cases adjacentes."
            },
            {
                name: "Transfert",
                cost: 15,
                maxCd: 2,
                currentCd: 0,
                type: "target_empty_square",
                range: 8,
                desc: "Téléporte instantanément la Reine sur n'importe quelle case libre."
            }
        ];
    }
}

export class King extends ChessPiece {
    constructor(color, id, x, y) {
        super('K', color, id, x, y);
        this.maxHp = 100;
        this.hp = 100;
        this.maxMana = 30;
        this.mana = 30;
        this.atk = 16;
        this.armor = 3;

        this.skills = [
            {
                name: "Cri de Ralliement",
                cost: 15,
                maxCd: 4,
                currentCd: 0,
                type: "self",
                desc: "Rallie ses troupes. Augmente les dégâts de toutes les pièces alliées adjacentes de +6 pendant 2 tours."
            },
            {
                name: "Garde Royale",
                cost: 10,
                maxCd: 2,
                currentCd: 0,
                type: "target_friendly",
                range: 1, // Adjacent only
                desc: "Échange sa place avec une pièce alliée adjacente."
            }
        ];
    }
}

// Helper factory to initialize pieces
export function createPiece(type, color, id, x, y) {
    switch (type) {
        case 'P': return new Pawn(color, id, x, y);
        case 'R': return new Rook(color, id, x, y);
        case 'N': return new Knight(color, id, x, y);
        case 'B': return new Bishop(color, id, x, y);
        case 'Q': return new Queen(color, id, x, y);
        case 'K': return new King(color, id, x, y);
        default: throw new Error(`Type de pièce inconnu: ${type}`);
    }
}
