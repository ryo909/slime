/**
 * Slime Room - Main Game Logic
 * Enhanced with Camera System, Zoom Controls, and View Improvements
 */

// ========== CAMERA CONFIG ==========
const CAMERA_INITIAL_ZOOM = 2.6;     // 初期ズーム倍率
const CAMERA_ZOOM_MIN = 1.5;         // ズーム下限
const CAMERA_ZOOM_MAX = 3.5;         // ズーム上限
const CAMERA_SMOOTHING = 0.1;        // 追従スムージング (0.01〜1.0, 小さいほど遅延)
const CAMERA_ZOOM_SPEED = 0.1;       // ホイールズーム速度

// ========== RENDER CONFIG ==========
const RENDER_OBJECT_TILES = false;   // objectタイル描画トグル (false=非表示で白四角対策)

// ========== MAP CONFIG ==========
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
let camera;
const assets = {
    images: {},
    manifest: null
};

// ========== CAMERA CLASS ==========
class Camera {
    constructor() {
        this.x = GAME_WIDTH / 2;
        this.y = GAME_HEIGHT / 2;
        this.targetX = this.x;
        this.targetY = this.y;
        this.zoom = CAMERA_INITIAL_ZOOM;
        this.targetZoom = this.zoom;
    }

    // Follow the slime with smoothing
    follow(target) {
        this.targetX = target.x + TILE_SIZE / 2;
        this.targetY = target.y + TILE_SIZE / 2;
    }

    update() {
        // Smooth position interpolation
        this.x += (this.targetX - this.x) * CAMERA_SMOOTHING;
        this.y += (this.targetY - this.y) * CAMERA_SMOOTHING;

        // Smooth zoom interpolation
        this.zoom += (this.targetZoom - this.zoom) * CAMERA_SMOOTHING;

        // Clamp camera to map bounds
        this.clampToMap();
    }

    clampToMap() {
        // Calculate visible area in world coordinates
        const viewWidth = canvas.width / this.zoom;
        const viewHeight = canvas.height / this.zoom;

        // Calculate min/max camera positions
        const minX = viewWidth / 2;
        const maxX = GAME_WIDTH - viewWidth / 2;
        const minY = viewHeight / 2;
        const maxY = GAME_HEIGHT - viewHeight / 2;

        // Clamp position
        if (viewWidth < GAME_WIDTH) {
            this.x = Math.max(minX, Math.min(maxX, this.x));
        } else {
            this.x = GAME_WIDTH / 2; // Center if zoomed out too much
        }

        if (viewHeight < GAME_HEIGHT) {
            this.y = Math.max(minY, Math.min(maxY, this.y));
        } else {
            this.y = GAME_HEIGHT / 2;
        }
    }

    setZoom(newZoom) {
        this.targetZoom = Math.max(CAMERA_ZOOM_MIN, Math.min(CAMERA_ZOOM_MAX, newZoom));
    }

    adjustZoom(delta) {
        this.setZoom(this.targetZoom + delta);
    }

    // Apply camera transform to context
    begin(ctx) {
        ctx.save();
        // Translate to center of canvas, then offset by camera position
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.scale(this.zoom, this.zoom);
        ctx.translate(-this.x, -this.y);
    }

    end(ctx) {
        ctx.restore();
    }

    // Convert screen coordinates to world coordinates
    screenToWorld(screenX, screenY) {
        const worldX = (screenX - canvas.width / 2) / this.zoom + this.x;
        const worldY = (screenY - canvas.height / 2) / this.zoom + this.y;
        return { x: worldX, y: worldY };
    }
}

// ========== PINCH ZOOM STATE ==========
let pinchState = {
    active: false,
    initialDistance: 0,
    initialZoom: 1
};

function getTouchDistance(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
}

// Initialize
function init() {
    // Set canvas size to fill container while maintaining aspect ratio
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    loadAssets().then(() => {
        slime = new SlimeNPC();
        camera = new Camera();

        // Initial camera position at slime
        camera.x = slime.x + TILE_SIZE / 2;
        camera.y = slime.y + TILE_SIZE / 2;
        camera.targetX = camera.x;
        camera.targetY = camera.y;

        // Input Handling
        canvas.addEventListener('mousedown', handleInput);
        canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
        canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
        canvas.addEventListener('touchend', handleTouchEnd, { passive: false });

        // Zoom Handling (PC: Mouse Wheel)
        canvas.addEventListener('wheel', handleWheel, { passive: false });

        requestAnimationFrame(gameLoop);
    });
}

function resizeCanvas() {
    // Maintain aspect ratio while filling available space
    const container = document.getElementById('game-container');
    const containerWidth = window.innerWidth;
    const containerHeight = window.innerHeight;

    // Use fixed canvas size for game, CSS will scale
    canvas.width = GAME_WIDTH;
    canvas.height = GAME_HEIGHT;

    // Scale container to fit screen
    const scaleX = containerWidth / GAME_WIDTH;
    const scaleY = containerHeight / GAME_HEIGHT;
    const scale = Math.min(scaleX, scaleY);

    canvas.style.width = `${GAME_WIDTH * scale}px`;
    canvas.style.height = `${GAME_HEIGHT * scale}px`;
}

function handleWheel(e) {
    e.preventDefault();
    if (!camera) return;

    // Zoom in/out based on wheel direction
    const zoomDelta = e.deltaY > 0 ? -CAMERA_ZOOM_SPEED : CAMERA_ZOOM_SPEED;
    camera.adjustZoom(zoomDelta);
}

function handleTouchStart(e) {
    if (e.touches.length === 2) {
        // Pinch zoom start
        e.preventDefault();
        pinchState.active = true;
        pinchState.initialDistance = getTouchDistance(e.touches);
        pinchState.initialZoom = camera ? camera.targetZoom : CAMERA_INITIAL_ZOOM;
    } else if (e.touches.length === 1) {
        // Single touch - handle interaction
        e.preventDefault();
        handleInput(e.touches[0]);
    }
}

function handleTouchMove(e) {
    if (e.touches.length === 2 && pinchState.active && camera) {
        e.preventDefault();
        const currentDistance = getTouchDistance(e.touches);
        const scale = currentDistance / pinchState.initialDistance;
        camera.setZoom(pinchState.initialZoom * scale);
    }
}

function handleTouchEnd(e) {
    if (e.touches.length < 2) {
        pinchState.active = false;
    }
}

function handleInput(e) {
    if (!slime || !camera) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const screenX = (e.clientX - rect.left) * scaleX;
    const screenY = (e.clientY - rect.top) * scaleY;

    // Convert screen to world coordinates
    const worldPos = camera.screenToWorld(screenX, screenY);

    // Slime center
    const slimeX = slime.x + TILE_SIZE / 2;
    const slimeY = slime.y + TILE_SIZE / 2;

    // Distance check (radius ~20px in world space)
    const dist = Math.sqrt((worldPos.x - slimeX) ** 2 + (worldPos.y - slimeY) ** 2);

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
    if (camera && slime) {
        camera.follow(slime);
        camera.update();
    }
}

function draw() {
    // Clear screen with background color
    ctx.fillStyle = '#1a1a2e'; // Dark blue background
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Apply camera transform
    if (camera) camera.begin(ctx);

    // Draw Map
    for (let y = 0; y < MAP_ROWS; y++) {
        for (let x = 0; x < MAP_COLS; x++) {
            const tile = INITIAL_MAP[y][x];
            const px = x * TILE_SIZE;
            const py = y * TILE_SIZE;

            // Skip object tiles if toggle is off
            if (tile === 2 && !RENDER_OBJECT_TILES) {
                // Draw floor underneath instead
                const floorImg = assets.images['tiles_floor'];
                if (floorImg) {
                    ctx.drawImage(floorImg, px, py, TILE_SIZE, TILE_SIZE);
                } else {
                    ctx.fillStyle = '#7f8c8d';
                    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                }
                continue;
            }

            // Draw Tile
            const tileType = ['floor', 'wall', 'object'][tile];
            const imgKey = `tiles_${tileType}`;

            if (assets.images[imgKey]) {
                ctx.drawImage(assets.images[imgKey], px, py, TILE_SIZE, TILE_SIZE);
            } else {
                // Placeholder drawing (no stroke/grid lines)
                if (tile === 0) { // Floor
                    ctx.fillStyle = '#7f8c8d';
                    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                } else if (tile === 1) { // Wall
                    ctx.fillStyle = '#34495e';
                    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                }
                // Object tiles: skip if image missing (no placeholder)
            }
        }
    }

    // Draw Slime
    if (slime) slime.draw(ctx);

    // End camera transform
    if (camera) camera.end(ctx);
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
