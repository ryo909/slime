/**
 * Slime Room - Main Game Logic
 */

// Constants
const TILE_SIZE = 32;
const MAP_COLS = 20;
const MAP_ROWS = 14; // Matches user spec 20x14
const GAME_WIDTH = MAP_COLS * TILE_SIZE;
const GAME_HEIGHT = MAP_ROWS * TILE_SIZE;

// Map Data: 0=Floor, 1=Wall, 2=Object
// 20x14 Grid
const INITIAL_MAP = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 1],
    [1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
];

// Global State
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
let slime;
const assets = {
    images: {},
    manifest: null
};

// Initialize
function init() {
    canvas.width = GAME_WIDTH;
    canvas.height = GAME_HEIGHT;

    loadAssets().then(() => {
        slime = new SlimeNPC();

        // Input Handling
        canvas.addEventListener('mousedown', handleInput);
        canvas.addEventListener('touchstart', (e) => {
            e.preventDefault(); // prevent scrolling
            handleInput(e.touches[0]);
        }, { passive: false });

        requestAnimationFrame(gameLoop);
    });
}

function handleInput(e) {
    if (!slime) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // Slime center
    const slimeX = slime.x + TILE_SIZE / 2;
    const slimeY = slime.y + TILE_SIZE / 2;

    // Distance check (radius ~20px)
    const dist = Math.sqrt((clickX - slimeX) ** 2 + (clickY - slimeY) ** 2);

    if (dist < TILE_SIZE) {
        slime.interact();
    }
}

// Asset Loading
async function loadAssets() {
    try {
        const response = await fetch('assets/manifest.json');
        assets.manifest = await response.json();
        console.log('Manifest loaded', assets.manifest);

        // Load images
        const promises = [];

        // Helper to load single image
        const loadImage = (category, key, url) => {
            return new Promise((resolve) => {
                const img = new Image();
                img.onload = () => {
                    assets.images[`${category}_${key}`] = img;
                    resolve();
                };
                img.onerror = () => {
                    console.warn(`Missing asset: ${url}`);
                    resolve(); // Resolve anyway to continue game
                };
                img.src = url;
            });
        };

        // Parse Manifest
        if (assets.manifest.slime) {
            for (const [key, url] of Object.entries(assets.manifest.slime)) {
                promises.push(loadImage('slime', key, url));
            }
        }
        if (assets.manifest.tiles) {
            for (const [key, url] of Object.entries(assets.manifest.tiles)) {
                promises.push(loadImage('tiles', key, url));
            }
        }

        await Promise.all(promises);

    } catch (e) {
        console.error('Failed to load manifest', e);
    }
}

// Game Loop
let lastTime = 0;
function gameLoop(timestamp) {
    const deltaTime = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    update(deltaTime);
    draw();

    requestAnimationFrame(gameLoop);
}

function update(dt) {
    if (slime) slime.update(dt);
}

function draw() {
    // Clear screen
    ctx.fillStyle = '#1a1a1a'; // Fallback background
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw Map
    for (let y = 0; y < MAP_ROWS; y++) {
        for (let x = 0; x < MAP_COLS; x++) {
            const tile = INITIAL_MAP[y][x];
            const px = x * TILE_SIZE;
            const py = y * TILE_SIZE;

            // Draw Tile
            const tileType = ['floor', 'wall', 'object'][tile];
            const imgKey = `tiles_${tileType}`;

            if (assets.images[imgKey]) {
                ctx.drawImage(assets.images[imgKey], px, py, TILE_SIZE, TILE_SIZE);
            } else {
                // Placeholder drawing
                if (tile === 0) { // Floor
                    ctx.fillStyle = '#7f8c8d'; // Grey
                    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                    ctx.strokeStyle = '#95a5a6';
                    ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
                } else if (tile === 1) { // Wall
                    ctx.fillStyle = '#34495e'; // Dark Blue
                    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                } else if (tile === 2) { // Object
                    ctx.fillStyle = '#e67e22'; // Orange
                    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                }
            }
        }
    }

    // Draw Slime
    if (slime) slime.draw(ctx);
}

// --- Pathfinding & Map Helpers ---

function isWalkable(x, y) {
    if (x < 0 || x >= MAP_COLS || y < 0 || y >= MAP_ROWS) return false;
    // Walkable if tile is 0 (Floor)
    return INITIAL_MAP[y][x] === 0;
}

function pickRandomWalkableTile() {
    let tile;
    do {
        const x = Math.floor(Math.random() * MAP_COLS);
        const y = Math.floor(Math.random() * MAP_ROWS);
        tile = { x, y };
    } while (!isWalkable(tile.x, tile.y));
    return tile;
}

class Node {
    constructor(x, y, parent = null) {
        this.x = x;
        this.y = y;
        this.parent = parent;
        this.g = 0;
        this.h = 0;
        this.f = 0;
    }
}

function findPath(start, end) {
    const openList = [];
    const closedSet = new Set();

    const startNode = new Node(start.x, start.y);
    const endNode = new Node(end.x, end.y);

    openList.push(startNode);

    // Safety break for infinite loops
    let iterations = 0;
    const MAX_ITERATIONS = 1000;

    while (openList.length > 0) {
        if (iterations++ > MAX_ITERATIONS) break;

        // Get node with lowest f
        let lowInd = 0;
        for (let i = 0; i < openList.length; i++) {
            if (openList[i].f < openList[lowInd].f) {
                lowInd = i;
            }
        }
        let currentNode = openList[lowInd];

        // End case
        if (currentNode.x === endNode.x && currentNode.y === endNode.y) {
            let curr = currentNode;
            const path = [];
            while (curr.parent) {
                path.push({ x: curr.x, y: curr.y });
                curr = curr.parent;
            }
            return path.reverse(); // Return path from start+1 to end
        }

        // Move current from open to closed
        openList.splice(lowInd, 1);
        const key = `${currentNode.x},${currentNode.y}`;
        closedSet.add(key);

        // Neighbors
        const neighbors = [
            { x: 0, y: -1 }, // Up
            { x: 0, y: 1 },  // Down
            { x: -1, y: 0 }, // Left
            { x: 1, y: 0 }   // Right
        ];

        for (const offset of neighbors) {
            const nx = currentNode.x + offset.x;
            const ny = currentNode.y + offset.y;

            if (!isWalkable(nx, ny)) continue;
            if (closedSet.has(`${nx},${ny}`)) continue;

            const gScore = currentNode.g + 1;
            let gScoreIsBest = false;
            let neighbor = openList.find(n => n.x === nx && n.y === ny);

            if (!neighbor) {
                // New node
                gScoreIsBest = true;
                neighbor = new Node(nx, ny, currentNode);
                openList.push(neighbor);
            } else if (gScore < neighbor.g) {
                // Better path to existing node
                gScoreIsBest = true;
            }

            if (gScoreIsBest) {
                neighbor.parent = currentNode;
                neighbor.g = gScore;
                neighbor.h = Math.abs(neighbor.x - endNode.x) + Math.abs(neighbor.y - endNode.y);
                neighbor.f = neighbor.g + neighbor.h;
            }
        }
    }

    // No path found
    return [];
}

// --- Slime NPC ---

class SlimeNPC {
    constructor() {
        // Start at a random walkable position
        const start = pickRandomWalkableTile();
        this.gridX = start.x;
        this.gridY = start.y;
        this.x = start.x * TILE_SIZE;
        this.y = start.y * TILE_SIZE;

        // Movement
        this.path = [];
        this.targetX = this.x;
        this.targetY = this.y;
        this.speed = 60; // px per second
        this.isMoving = false;

        // State: 'WANDER', 'SLEEPY', 'INTERACT'
        this.state = 'WANDER';
        this.stateTimer = 0;

        // Animation
        this.animTimer = 0;
        this.facingRight = true;
        this.scaleX = 1;
        this.scaleY = 1;

        // Interaction
        this.mood = 'base'; // base, happy, tickled, sleepy, surprised

        // Start wandering
        this.pickNewTarget();
    }

    pickNewTarget() {
        const target = pickRandomWalkableTile();
        this.path = findPath({ x: this.gridX, y: this.gridY }, target);

        // If path found, start moving
        if (this.path.length > 0) {
            this.moveToNextInPath();
        } else {
            // Retry
            this.pickNewTarget();
        }
    }

    moveToNextInPath() {
        if (this.path.length === 0) {
            this.isMoving = false;
            // Arrived at destination

            // 20% chance to sleep
            if (this.state === 'WANDER' && Math.random() < 0.2) {
                this.state = 'SLEEPY';
                this.mood = 'sleepy';
                this.stateTimer = 2 + Math.random() * 2; // 2-4s sleep
            } else {
                // Continue wandering
                this.mood = 'base'; // ensure happy face is reset
                this.pickNewTarget();
            }
            return;
        }

        const next = this.path.shift();
        this.gridX = next.x;
        this.gridY = next.y;
        this.targetX = next.x * TILE_SIZE;
        this.targetY = next.y * TILE_SIZE;
        this.isMoving = true;

        // Direction
        if (this.targetX > this.x) this.facingRight = true;
        if (this.targetX < this.x) this.facingRight = false;
    }

    update(dt) {
        // State Machine
        if (this.state === 'INTERACT') {
            this.stateTimer -= dt;
            if (this.stateTimer <= 0) {
                this.state = 'WANDER';
                this.mood = 'base';
                // Resume pathfinding if needed
                if (!this.isMoving) this.pickNewTarget();
            }
            // Don't move while interacting
            this.updateAnimation(dt);
            return;
        }

        if (this.state === 'SLEEPY') {
            this.stateTimer -= dt;
            if (this.stateTimer <= 0) {
                this.state = 'WANDER';
                this.mood = 'base'; // wake up
                this.pickNewTarget();
            }
            this.updateAnimation(dt);
            return;
        }

        // WANDER
        if (this.isMoving) {
            const dx = this.targetX - this.x;
            const dy = this.targetY - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < this.speed * dt) {
                // Snap to target
                this.x = this.targetX;
                this.y = this.targetY;
                this.moveToNextInPath();
            } else {
                // Move towards target
                this.x += (dx / dist) * this.speed * dt;
                this.y += (dy / dist) * this.speed * dt;
            }
        } else {
            // Should verify why stopped if WANDER
            if (this.path.length === 0) this.pickNewTarget();
        }

        this.updateAnimation(dt);
    }

    updateAnimation(dt) {
        this.animTimer += dt;

        if (this.state === 'INTERACT') {
            // Jiggle
            this.scaleX = 1 + Math.sin(this.animTimer * 20) * 0.1;
            this.scaleY = 1 + Math.cos(this.animTimer * 20) * 0.1;
        } else if (this.isMoving) {
            // Squash and stretch
            const freq = 15;
            this.scaleX = 1 + Math.sin(this.animTimer * freq) * 0.1;
            this.scaleY = 1 - Math.sin(this.animTimer * freq) * 0.1;
        } else if (this.state === 'SLEEPY') {
            // Slow breath
            this.scaleY = 1 + Math.sin(this.animTimer * 2) * 0.05;
            this.scaleX = 1 + Math.sin(this.animTimer * 2 + Math.PI) * 0.02;
        } else {
            // Idle bob
            this.scaleY = 1 + Math.sin(this.animTimer * 5) * 0.05;
            this.scaleX = 1;
        }
    }

    draw(ctx) {
        const centerX = this.x + TILE_SIZE / 2;
        const centerY = this.y + TILE_SIZE / 2;

        ctx.save();
        ctx.translate(centerX, centerY);

        // Direction flip
        const dirScale = this.facingRight ? 1 : -1;
        ctx.scale(this.scaleX * dirScale, this.scaleY);

        // Draw Image or Placeholder
        const imgKey = `slime_${this.mood}`;

        if (assets.images[imgKey]) {
            ctx.drawImage(assets.images[imgKey], -TILE_SIZE / 2, -TILE_SIZE / 2, TILE_SIZE, TILE_SIZE);
        } else {
            // Placeholder
            if (this.mood === 'tickled') ctx.fillStyle = '#e74c3c'; // Red
            else if (this.mood === 'sleepy') ctx.fillStyle = '#9b59b6'; // Purple
            else ctx.fillStyle = '#2ecc71'; // Green (Base)

            ctx.beginPath();
            ctx.arc(0, 0, TILE_SIZE / 3, 0, Math.PI * 2);
            ctx.fill();

            // Eyes
            ctx.fillStyle = 'white';
            ctx.fillRect(2, -4, 4, 4);
            ctx.fillRect(8, -4, 4, 4);
        }

        ctx.restore();
    }

    interact() {
        this.state = 'INTERACT';
        this.mood = 'tickled';
        this.stateTimer = 1.5; // 1.5s reaction
        this.animTimer = 0;
    }
}

// Start
init();
