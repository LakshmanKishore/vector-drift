const videoElement = document.getElementById('input_video');
const canvasElement = document.getElementById('output_canvas');
const canvasCtx = canvasElement.getContext('2d');
const loadingElement = document.getElementById('loading');
const statusDisplay = document.getElementById('status-display');
const instructionDisplay = document.getElementById('instruction');

// Game State
const STATE = {
    PLAYING: 'playing',
    ENDED: 'ended'
};
let currentState = STATE.PLAYING;
let isPortrait = false;

const SCORES = {
    P1: 0, // Red (Left or Bottom)
    P2: 0  // Blue (Right or Top)
};

// Physics Configuration
const PARTICLE_COUNT = 5; // Reduced count for "big orbs"
const PARTICLES = [];

// Canvas Sizing
function resizeCanvas() {
    canvasElement.width = window.innerWidth;
    canvasElement.height = window.innerHeight;
    isPortrait = canvasElement.height > canvasElement.width;
    
    // Update instruction text based on mode
    if (isPortrait) {
        instructionDisplay.textContent = "P1 (Red): Bottom | P2 (Blue): Top";
    } else {
        instructionDisplay.textContent = "P1 (Red): Left | P2 (Blue): Right";
    }
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Particle Class
class Particle {
    constructor() {
        this.reset();
    }

    reset() {
        // Spawn in center area
        this.x = canvasElement.width / 2 + (Math.random() - 0.5) * (isPortrait ? 100 : 200);
        this.y = canvasElement.height / 2 + (Math.random() - 0.5) * (isPortrait ? 200 : 100);
        this.vx = (Math.random() - 0.5) * 4;
        this.vy = (Math.random() - 0.5) * 4;
        this.size = 35; // Big size
        this.heldBy = null; // Index of the hand holding it, or null
        this.colorHue = Math.random() * 360;
    }

    update(hands) {
        // If held, snap to hand
        if (this.heldBy !== null) {
            const hand = hands[this.heldBy];
            if (hand && hand.isClosed) {
                // Smooth follow
                this.x += (hand.x - this.x) * 0.3;
                this.y += (hand.y - this.y) * 0.3;
                this.vx = 0;
                this.vy = 0;
            } else {
                // Released - throw with some momentum
                this.heldBy = null;
                // Add a little inertia based on recent movement (simplified)
                this.vx = (Math.random() - 0.5) * 10;
                this.vy = (Math.random() - 0.5) * 10;
            }
        } else {
            // Free floating physics
            this.x += this.vx;
            this.y += this.vy;

            // Bounce off edges (non-goal sides)
            if (isPortrait) {
                // Walls are Left/Right
                if (this.x < this.size || this.x > canvasElement.width - this.size) {
                    this.vx *= -0.8;
                    if (this.x < this.size) this.x = this.size;
                    if (this.x > canvasElement.width - this.size) this.x = canvasElement.width - this.size;
                }
            } else {
                // Walls are Top/Bottom
                if (this.y < this.size || this.y > canvasElement.height - this.size) {
                    this.vy *= -0.8;
                    if (this.y < this.size) this.y = this.size;
                    if (this.y > canvasElement.height - this.size) this.y = canvasElement.height - this.size;
                }
            }

            // Check Scoring
            const redColor = '255, 100, 100';
            const blueColor = '100, 100, 255';
            
            if (isPortrait) {
                // Top Goal (Blue/P2) -> y < 100
                if (this.y < 100) {
                    SCORES.P2++;
                    updateScoreDisplay();
                    this.triggerScoreEffect(blueColor);
                    this.reset();
                }
                // Bottom Goal (Red/P1) -> y > height - 100
                else if (this.y > canvasElement.height - 100) {
                    SCORES.P1++;
                    updateScoreDisplay();
                    this.triggerScoreEffect(redColor);
                    this.reset();
                }
            } else {
                // Left Goal (Red/P1) -> x < 100
                if (this.x < 100) {
                    SCORES.P1++;
                    updateScoreDisplay();
                    this.triggerScoreEffect(redColor);
                    this.reset();
                }
                // Right Goal (Blue/P2) -> x > width - 100
                else if (this.x > canvasElement.width - 100) {
                    SCORES.P2++;
                    updateScoreDisplay();
                    this.triggerScoreEffect(blueColor);
                    this.reset();
                }
            }

            // Friction
            this.vx *= 0.98;
            this.vy *= 0.98;

            // Check for pickup
            this.checkPickup(hands);
        }
    }

    checkPickup(hands) {
        for (let i = 0; i < hands.length; i++) {
            const hand = hands[i];
            if (!hand || !hand.isClosed) continue;

            const dx = hand.x - this.x;
            const dy = hand.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < this.size + 40) { 
                this.heldBy = i; // Store the index
                return; // Picked up, stop checking other hands
            }
        }
    }

    triggerScoreEffect(color) {
        // Visual flare (placeholder)
    }

    draw(ctx) {
        ctx.beginPath();
        
        // Glow effect
        ctx.shadowBlur = 20;
        ctx.shadowColor = `hsl(${this.colorHue}, 100%, 50%)`;
        
        ctx.fillStyle = `hsl(${this.colorHue}, 70%, 60%)`;
        if (this.heldBy !== null) {
            ctx.fillStyle = "#ffffff"; // White hot when held
        }
        
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        
        // Reset shadow
        ctx.shadowBlur = 0;
        
        // Border
        ctx.strokeStyle = "white";
        ctx.lineWidth = 3;
        ctx.stroke();
    }
}

function updateScoreDisplay() {
    statusDisplay.textContent = `${SCORES.P1} - ${SCORES.P2}`;
    // Animate scale
    statusDisplay.style.transform = "scale(1.5)";
    setTimeout(() => {
        statusDisplay.style.transform = "scale(1)";
    }, 200);
}

// Initialize Particles
for (let i = 0; i < PARTICLE_COUNT; i++) {
    PARTICLES.push(new Particle());
}

// Hand Tracking Setup
const hands = new Hands({locateFile: (file) => {
    return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
}});

hands.setOptions({
    maxNumHands: 6,
    modelComplexity: 1,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
});

hands.onResults(onResults);

// Helper to detect fist
function isHandClosed(landmarks) {
    const wrist = landmarks[0];
    
    const isFingerClosed = (tipIdx, baseIdx) => {
        const tip = landmarks[tipIdx];
        const base = landmarks[baseIdx];
        const tipDist = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
        const baseDist = Math.hypot(base.x - wrist.x, base.y - wrist.y);
        return tipDist < baseDist * 1.2; 
    };

    const indexClosed = isFingerClosed(8, 5);
    const middleClosed = isFingerClosed(12, 9);
    const ringClosed = isFingerClosed(16, 13);
    const pinkyClosed = isFingerClosed(20, 17);

    return (indexClosed + middleClosed + ringClosed + pinkyClosed) >= 3;
}

// Main Render Loop
function onResults(results) {
    // Clear canvas
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

    // Draw Goals
    if (isPortrait) {
        // Top Goal (Blue/P2)
        canvasCtx.fillStyle = "rgba(50, 50, 255, 0.2)";
        canvasCtx.fillRect(0, 0, canvasElement.width, 100);
        canvasCtx.strokeStyle = "rgba(50, 50, 255, 0.8)";
        canvasCtx.lineWidth = 4;
        canvasCtx.strokeRect(0, 0, canvasElement.width, 100);

        // Bottom Goal (Red/P1)
        canvasCtx.fillStyle = "rgba(255, 50, 50, 0.2)";
        canvasCtx.fillRect(0, canvasElement.height - 100, canvasElement.width, 100);
        canvasCtx.strokeStyle = "rgba(255, 50, 50, 0.8)";
        canvasCtx.lineWidth = 4;
        canvasCtx.strokeRect(0, canvasElement.height - 100, canvasElement.width, 100);

    } else {
        // Left Goal (Red/P1)
        canvasCtx.fillStyle = "rgba(255, 50, 50, 0.2)";
        canvasCtx.fillRect(0, 0, 100, canvasElement.height);
        canvasCtx.strokeStyle = "rgba(255, 50, 50, 0.8)";
        canvasCtx.lineWidth = 4;
        canvasCtx.strokeRect(0, 0, 100, canvasElement.height);
        
        // Right Goal (Blue/P2)
        canvasCtx.fillStyle = "rgba(50, 50, 255, 0.2)";
        canvasCtx.fillRect(canvasElement.width - 100, 0, 100, canvasElement.height);
        canvasCtx.strokeStyle = "rgba(50, 50, 255, 0.8)";
        canvasCtx.lineWidth = 4;
        canvasCtx.strokeRect(canvasElement.width - 100, 0, 100, canvasElement.height);
    }


    // Build Current Hands List
    const currentHands = [];

    if (results.multiHandLandmarks) {
        loadingElement.style.display = 'none';
        
        for (const [index, landmarks] of results.multiHandLandmarks.entries()) {
            const palm = landmarks[0]; 
            const x = (1 - palm.x) * canvasElement.width; 
            const y = palm.y * canvasElement.height;
            const closed = isHandClosed(landmarks);

            let teamColor = '';
            // Determine team based on position
            if (isPortrait) {
                // Top (Blue) vs Bottom (Red)
                if (y < canvasElement.height / 2) {
                    teamColor = '100, 100, 255'; // Blue
                } else {
                    teamColor = '255, 100, 100'; // Red
                }
            } else {
                // Left (Red) vs Right (Blue)
                if (x < canvasElement.width / 2) {
                    teamColor = '255, 100, 100'; // Red
                } else {
                    teamColor = '100, 100, 255'; // Blue
                }
            }
            
            // Store Hand Data
            currentHands.push({
                x: x,
                y: y,
                isClosed: closed,
                color: teamColor
            });

            // Draw Hand
            drawHand(landmarks, teamColor, closed);
        }
    }

    // Update and Draw Particles
    PARTICLES.forEach(p => {
        p.update(currentHands);
        p.draw(canvasCtx);
    });

    canvasCtx.restore();
}

function drawHand(landmarks, colorStr, isClosed) {
    const points = landmarks.map(l => ({
        x: (1 - l.x) * canvasElement.width,
        y: l.y * canvasElement.height
    }));

    // Draw connection lines
    canvasCtx.strokeStyle = `rgba(${colorStr}, 0.8)`;
    canvasCtx.lineWidth = 4;
    canvasCtx.beginPath();
    
    const connections = [[0,1], [1,2], [2,3], [3,4], [0,5], [5,6], [6,7], [7,8], [5,9], [9,10], [10,11], [11,12], [9,13], [13,14], [14,15], [15,16], [13,17], [17,18], [18,19], [19,20], [0,17]];
    
    connections.forEach(([i, j]) => {
        canvasCtx.moveTo(points[i].x, points[i].y);
        canvasCtx.lineTo(points[j].x, points[j].y);
    });
    canvasCtx.stroke();

    // Visual feedback for GRAB state
    if (isClosed) {
        const wrist = points[0];
        canvasCtx.beginPath();
        canvasCtx.strokeStyle = "white";
        canvasCtx.lineWidth = 4;
        canvasCtx.arc(wrist.x, wrist.y, 40, 0, Math.PI * 2);
        canvasCtx.stroke();
        
        canvasCtx.fillStyle = `rgba(255, 255, 255, 0.3)`;
        canvasCtx.fill();
    }
}

// Camera Setup
const camera = new Camera(videoElement, {
    onFrame: async () => {
        await hands.send({image: videoElement});
    },
    width: 1280,
    height: 720
});

camera.start().then(() => {
    console.log("Camera started");
}).catch(err => {
    console.error("Camera failed", err);
    loadingElement.textContent = "Camera Error. Check permissions.";
});