const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- Game Settings & Variables ---
const gravity = 0.2;
const jumpStrength = -5;
const pipeSpeed = 2;
const pipeWidth = 60;
const pipeGap = 160;
const pipeSpawnRate = 150; // in frames

let frames = 0;
let score = 0;
let highScore = 0;
let gameState = 'START'; // 'START', 'PLAYING', 'GAMEOVER'

// Audio
const crashSound = new Audio('fahhh%20sound%20effect%20%23fahhh.mp4');
const scoreSound = new Audio('videoplayback.mp3');

// --- Game Objects ---

const bird = {
    x: 70, // pushed slightly forward
    y: canvas.height / 2,
    radius: 12, // keep collision radius same
    velocity: 0,
    wingAngle: 0,
    fireParticles: [],

    draw() {
        ctx.save();

        // Floating effect
        let floatY = Math.sin(frames * 0.1) * 3;
        if (gameState !== 'PLAYING') floatY *= 2; // More float when idle
        ctx.translate(this.x, this.y + floatY);

        // Tilt mechanics based on velocity
        const maxTilt = Math.PI / 6;
        let tilt = (this.velocity / 12) * maxTilt;
        if (tilt > maxTilt) tilt = maxTilt;
        if (tilt < -maxTilt) tilt = -maxTilt;
        ctx.rotate(tilt);

        // Draw fire particles
        for (let i = 0; i < this.fireParticles.length; i++) {
            let p = this.fireParticles[i];
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, ${p.green}, 0, ${p.life})`;
            ctx.fill();
        }

        // -- Drawing the Dragon --

        // Tail
        ctx.beginPath();
        let tailSwing = Math.sin(frames * 0.2) * 5;
        ctx.moveTo(-10, 2);
        ctx.quadraticCurveTo(-25, 10 + tailSwing, -40, -5 + tailSwing * 1.5);
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#2d4c1e'; // Dark green
        ctx.stroke();

        // Spikes on tail
        ctx.beginPath();
        ctx.moveTo(-15, 6 + tailSwing * 0.5);
        ctx.lineTo(-20, 2 + tailSwing * 0.5);
        ctx.lineTo(-25, 8 + tailSwing);
        ctx.fillStyle = '#1e3814';
        ctx.fill();

        // Body (3D effect with radial gradient)
        ctx.beginPath();
        ctx.ellipse(0, 2, 18, 10, 0, 0, Math.PI * 2);
        let bodyGrad = ctx.createRadialGradient(-5, -2, 2, 0, 2, 18);
        bodyGrad.addColorStop(0, '#558b2f'); // light green
        bodyGrad.addColorStop(1, '#2d4c1e'); // dark green
        ctx.fillStyle = bodyGrad;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#1e3814';
        ctx.stroke();

        // Belly
        ctx.beginPath();
        ctx.ellipse(2, 6, 12, 5, -0.2, 0, Math.PI * 2);
        ctx.fillStyle = '#8b9b4a'; // Yellowish green belly
        ctx.fill();

        // Head / Neck
        ctx.beginPath();
        ctx.moveTo(10, -2);
        ctx.quadraticCurveTo(20, -10, 25, -5);
        ctx.quadraticCurveTo(28, 2, 22, 6);
        ctx.quadraticCurveTo(15, 8, 10, 6);
        let headGrad = ctx.createLinearGradient(10, -10, 25, 6);
        headGrad.addColorStop(0, '#558b2f');
        headGrad.addColorStop(1, '#2d4c1e');
        ctx.fillStyle = headGrad;
        ctx.fill();
        ctx.stroke();

        // Eye
        ctx.beginPath();
        ctx.arc(22, -2, 2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffeb3b'; // glowing yellow eye
        ctx.fill();
        // Pupil
        ctx.beginPath();
        ctx.arc(22.5, -2, 0.8, 0, Math.PI * 2);
        ctx.fillStyle = 'black';
        ctx.fill();

        // Mouth (open if passing fire or falling)
        ctx.beginPath();
        ctx.moveTo(25, 2);
        if (this.fireParticles.length > 0) {
            ctx.lineTo(32, 2);
            ctx.lineTo(26, 6);
        } else {
            ctx.lineTo(30, 4);
            ctx.lineTo(25, 6);
        }
        ctx.fillStyle = '#800000'; // dark red inside mouth
        ctx.fill();
        ctx.stroke();

        // Horns
        ctx.beginPath();
        ctx.moveTo(20, -6);
        ctx.lineTo(15, -15);
        ctx.lineTo(23, -8);
        ctx.fillStyle = '#d4c08c';
        ctx.fill();
        ctx.stroke();

        // Far Wing (Behind)
        ctx.beginPath();
        ctx.moveTo(0, -2);
        // We use wingAngle to flap the wings
        let farWingY = -25 - this.wingAngle * 20;
        ctx.quadraticCurveTo(-15 + this.wingAngle * 10, farWingY, -25, -10 - this.wingAngle * 10);
        ctx.quadraticCurveTo(-10, -10, 0, -2);
        ctx.fillStyle = '#1e3814';
        ctx.fill();

        // Near Wing
        ctx.beginPath();
        ctx.moveTo(2, 0);
        // Wing structure
        let wingY = -25 - this.wingAngle * 30; // goes up and down
        let wingX = -10 + this.wingAngle * 10;
        ctx.quadraticCurveTo(wingX, wingY, -30, wingY + 15);
        ctx.quadraticCurveTo(-15, wingY + 20, 2, 0);
        let wingGrad = ctx.createLinearGradient(0, 0, -30, wingY + 15);
        wingGrad.addColorStop(0, '#558b2f');
        wingGrad.addColorStop(1, '#33691e');
        ctx.fillStyle = wingGrad;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Wing bones
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(wingX, wingY);
        ctx.moveTo(wingX, wingY);
        ctx.lineTo(-30, wingY + 15);
        ctx.strokeStyle = '#1a3300';
        ctx.stroke();

        ctx.restore();
    },

    update() {
        this.velocity += gravity;
        this.y += this.velocity;

        // Wing Animation (Flapping mechanics)
        if (this.velocity < 0) {
            // Going up
            this.wingAngle = Math.sin(frames * 0.8); // Fast flap
        } else {
            // Falling
            this.wingAngle = Math.min(1, this.wingAngle + 0.1); // Wings glide upwards
        }

        // Fire particles update
        for (let i = this.fireParticles.length - 1; i >= 0; i--) {
            let p = this.fireParticles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.05;
            p.size *= 0.9;
            p.green = Math.max(0, p.green - 10);
            if (p.life <= 0) {
                this.fireParticles.splice(i, 1);
            }
        }
    },

    jump() {
        this.velocity = jumpStrength;

        // Spit fire
        for (let i = 0; i < 15; i++) {
            this.fireParticles.push({
                x: 28, // mouth position relative to dragon
                y: 4,
                vx: Math.random() * 6 + 4,
                vy: (Math.random() - 0.5) * 3,
                life: 1.0,
                size: Math.random() * 6 + 3,
                green: 200 // starts yellow/orange, goes red
            });
        }
    },

    reset() {
        this.y = canvas.height / 2;
        this.velocity = 0;
        this.fireParticles = [];
        this.wingAngle = 0;
    }
};

let pipes = [];

class Pipe {
    constructor() {
        this.x = canvas.width;
        // Randomly determine the Y position for the gap
        const minPipeHeight = 50;
        const maxPipeHeight = canvas.height - pipeGap - minPipeHeight - 50; // -50 for ground buffer
        this.topHeight = Math.floor(Math.random() * (maxPipeHeight - minPipeHeight + 1)) + minPipeHeight;
        this.passed = false;
    }

    draw() {
        ctx.fillStyle = '#2ECC71'; // Green pipes
        ctx.strokeStyle = '#27AE60';
        ctx.lineWidth = 2;

        // Top pipe
        ctx.fillRect(this.x, 0, pipeWidth, this.topHeight);
        ctx.strokeRect(this.x, 0, pipeWidth, this.topHeight);

        // Bottom pipe
        const bottomY = this.topHeight + pipeGap;
        const bottomHeight = canvas.height - bottomY;
        ctx.fillRect(this.x, bottomY, pipeWidth, bottomHeight);
        ctx.strokeRect(this.x, bottomY, pipeWidth, bottomHeight);
    }

    update() {
        this.x -= pipeSpeed;
    }
}

// Fixed Ground
const groundHeight = 50;

function drawGround() {
    ctx.fillStyle = '#D4A373';
    ctx.fillRect(0, canvas.height - groundHeight, canvas.width, groundHeight);

    ctx.fillStyle = '#81B214'; // Grass line
    ctx.fillRect(0, canvas.height - groundHeight, canvas.width, 10);
}

// --- Main Game Functions ---

function spawnPipe() {
    if (frames % pipeSpawnRate === 0) {
        pipes.push(new Pipe());
    }
}

function handlePipes() {
    for (let i = 0; i < pipes.length; i++) {
        let p = pipes[i];
        p.draw();

        if (gameState === 'PLAYING') {
            p.update();

            // Score tracking
            if (!p.passed && p.x + pipeWidth < bird.x) {
                p.passed = true;
                score++;
                if (score > 0 && score % 10 === 0) {
                    scoreSound.currentTime = 0;
                    scoreSound.play().catch(e => console.log("Score audio play failed:", e));
                }
            }

            // Collision Detection
            // Top pipe collision
            if (bird.x + bird.radius > p.x && bird.x - bird.radius < p.x + pipeWidth && bird.y - bird.radius < p.topHeight) {
                gameOver();
            }
            // Bottom pipe collision
            if (bird.x + bird.radius > p.x && bird.x - bird.radius < p.x + pipeWidth && bird.y + bird.radius > p.topHeight + pipeGap) {
                gameOver();
            }
        }
    }

    // Remove off-screen pipes
    if (pipes.length > 0 && pipes[0].x + pipeWidth < 0) {
        pipes.shift();
    }
}

function checkGroundCollision() {
    if (bird.y + bird.radius >= canvas.height - groundHeight) {
        // Hit ground
        bird.y = canvas.height - groundHeight - bird.radius;
        gameOver();
    }
    if (bird.y - bird.radius <= 0) {
        // Hit top
        bird.y = bird.radius;
        bird.velocity = 0;
    }
}

// --- UI Rendering ---

function drawStartScreen() {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'white';
    ctx.font = '30px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Flappy Cube/Bird', canvas.width / 2, canvas.height / 2 - 40);

    ctx.font = '20px Arial';
    ctx.fillText('Press Space or Click to Start', canvas.width / 2, canvas.height / 2 + 10);
}

function drawGameOverScreen() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'white';
    ctx.font = '40px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 50);

    ctx.font = '24px Arial';
    ctx.fillText(`Score: ${score}`, canvas.width / 2, canvas.height / 2);
    ctx.fillText(`Best: ${highScore}`, canvas.width / 2, canvas.height / 2 + 35);

    ctx.font = '18px Arial';
    ctx.fillText('Press R or Click to Restart', canvas.width / 2, canvas.height / 2 + 90);
}

function drawScore() {
    ctx.fillStyle = 'white';
    ctx.strokeStyle = 'black';
    ctx.lineWidth = 3;
    ctx.font = '40px Impact';
    ctx.textAlign = 'center';

    if (gameState === 'PLAYING') {
        ctx.strokeText(score, canvas.width / 2, 60);
        ctx.fillText(score, canvas.width / 2, 60);
    }
}

// --- Game Flow Control ---

function resetGame() {
    bird.reset();
    pipes = [];
    score = 0;
    frames = 0;
    gameState = 'PLAYING';
    bird.jump(); // Initial jump on start
}

function gameOver() {
    if (gameState === 'PLAYING') {
        gameState = 'GAMEOVER';
        crashSound.currentTime = 0;
        crashSound.play().catch(e => console.log("Audio play failed: ", e));
        if (score > highScore) {
            highScore = score;
        }
    }
}

function handleInput() {
    if (gameState === 'START') {
        resetGame();
    } else if (gameState === 'PLAYING') {
        bird.jump();
    } else if (gameState === 'GAMEOVER') {
        resetGame();
    }
}

// --- Event Listeners ---

window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
        e.preventDefault();
        handleInput();
    }
    if (e.code === 'KeyR' && gameState === 'GAMEOVER') {
        resetGame();
    }
});

canvas.addEventListener('mousedown', (e) => {
    e.preventDefault();
    handleInput();
});

// --- Main Game Loop ---

function loop() {
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (gameState === 'START') {
        bird.draw();
        drawGround();
        drawStartScreen();
    }
    else if (gameState === 'PLAYING' || gameState === 'GAMEOVER') {
        if (gameState === 'PLAYING') {
            bird.update();
            spawnPipe();
        }

        handlePipes();
        bird.draw();
        drawGround();

        if (gameState === 'PLAYING') {
            checkGroundCollision();
            frames++;
        }

        drawScore();

        if (gameState === 'GAMEOVER') {
            drawGameOverScreen();
        }
    }

    requestAnimationFrame(loop);
}

// Start loop
loop();
