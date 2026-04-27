
    (function() {
        // ---------- CANVAS ----------
        const canvas = document.getElementById('gameCanvas');
        const ctx = canvas.getContext('2d');
        let width = 1000, height = 650;
        canvas.width = width;
        canvas.height = height;

        // ---------- GAME STATE ----------
        let gameActive = true;
        let score = 0;
        let lives = 3;
        let highScore = 0;

        try {
            let saved = localStorage.getItem('galacticHigh');
            if(saved && !isNaN(parseInt(saved))) highScore = parseInt(saved);
            document.getElementById('highScoreValue').innerText = highScore;
        } catch(e) {}

        // ---------- PLAYER ----------
        let playerX = width / 2;
        const PLAYER_Y = height - 70;
        const PLAYER_RADIUS = 18;

        // ---------- WEAPON SYSTEM ----------
        let bullets = [];
        let shootCooldown = 0;
        let rapidFireActive = false;
        let rapidFireTimer = 0;
        let baseShootDelay = 8;     // frames
        let currentShootDelay = baseShootDelay;
        
        // ---------- ENEMIES ----------
        let enemies = [];
        let enemySpawnCounter = 0;
        let baseSpawnDelay = 40;
        
        // enemy types
        const ENEMY_TYPES = {
            DRONE: { radius: 12, speed: 2.2, color: '#e34d4d', points: 10, hp: 1, glow: '#ff4444' },
            FIGHTER: { radius: 16, speed: 1.7, color: '#c96eff', points: 20, hp: 2, glow: '#b266ff' },
            SWARMER: { radius: 9, speed: 3.0, color: '#ffaa44', points: 8, hp: 1, glow: '#ffaa33' }
        };
        
        // ---------- POWER-UPS ----------
        let powerups = [];
        const POWERUP_TYPES = ['rapid', 'shield', 'scoreBoost'];
        
        // ---------- PARTICLES (FX) ----------
        let particles = [];
        
        // ---------- BACKGROUND STARS + NEBULA ----------
        let stars = [];
        for(let i=0; i<220; i++) {
            stars.push({
                x: Math.random() * width,
                y: Math.random() * height,
                size: Math.random() * 2.5 + 1,
                alpha: Math.random() * 0.6 + 0.3,
                speed: Math.random() * 1.2 + 0.3
            });
        }
        
        // ---------- HELPER FUNCTIONS ----------
        function updateUI() {
            document.getElementById('scoreValue').innerText = score;
            let heartStr = '';
            for(let i=0; i<lives; i++) heartStr += '❤️ ';
            if(lives <= 0) heartStr = '💀 CRASHED 💀';
            document.getElementById('livesValue').innerHTML = heartStr.trim();
            if(score > highScore) {
                highScore = score;
                document.getElementById('highScoreValue').innerText = highScore;
                localStorage.setItem('galacticHigh', highScore);
            }
            let powerText = rapidFireActive ? "⚡ RAPID FIRE (ACTIVE)" : "🔫 STANDARD LASER";
            document.getElementById('powerupStatus').innerHTML = powerText;
        }
        
        function spawnEnemy() {
            let typeKey = Math.random();
            let type;
            if(typeKey < 0.5) type = ENEMY_TYPES.DRONE;
            else if(typeKey < 0.8) type = ENEMY_TYPES.SWARMER;
            else type = ENEMY_TYPES.FIGHTER;
            
            let enemy = {
                x: 40 + Math.random() * (width - 80),
                y: -20,
                radius: type.radius,
                speed: type.speed,
                hp: type.hp,
                maxHp: type.hp,
                points: type.points,
                color: type.color,
                glow: type.glow,
                typeName: type === ENEMY_TYPES.DRONE ? 'drone' : (type === ENEMY_TYPES.SWARMER ? 'swarmer' : 'fighter')
            };
            enemies.push(enemy);
        }
        
        function spawnPowerup(x, y) {
            if(Math.random() > 0.22) return; // 22% chance on enemy death
            let type = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
            powerups.push({
                x: x, y: y, radius: 12,
                type: type,
                color: type === 'rapid' ? '#3eff9e' : (type === 'shield' ? '#3ac0ff' : '#ffe484')
            });
        }
        
        function addExplosion(px, py, intense = false) {
            let count = intense ? 22 : 12;
            for(let i=0; i<count; i++) {
                let angle = Math.random() * Math.PI * 2;
                let speed = Math.random() * 3 + 1.5;
                let vx = Math.cos(angle) * speed;
                let vy = Math.sin(angle) * speed;
                let life = 0.5 + Math.random() * 0.9;
                particles.push({
                    x: px, y: py, vx: vx, vy: vy,
                    size: Math.random() * 4 + 2,
                    alpha: 1, life: life, maxLife: life,
                    color: `hsl(${Math.random() * 40 + 20}, 85%, 60%)`
                });
            }
        }
        
        function damagePlayer() {
            if(!gameActive) return;
            lives--;
            addExplosion(playerX, PLAYER_Y, true);
            updateUI();
            if(lives <= 0) {
                gameActive = false;
                document.getElementById('powerupStatus').innerHTML = "💀 GAME OVER 💀";
                updateUI();
            }
        }
        
        function applyPowerup(type) {
            if(type === 'rapid') {
                rapidFireActive = true;
                rapidFireTimer = 600;  // ~10 seconds at 60fps
                currentShootDelay = 3;
            } else if(type === 'shield') {
                if(lives < 5) lives++;
                updateUI();
            } else if(type === 'scoreBoost') {
                score += 50;
                updateUI();
                addExplosion(playerX, PLAYER_Y-10, false);
            }
        }
        
        function resetGame() {
            gameActive = true;
            score = 0;
            lives = 3;
            bullets = [];
            enemies = [];
            powerups = [];
            particles = [];
            rapidFireActive = false;
            rapidFireTimer = 0;
            currentShootDelay = baseShootDelay;
            shootCooldown = 0;
            enemySpawnCounter = 10;
            updateUI();
            playerX = width/2;
        }
        
        // ---------- UPDATE LOGIC ----------
        function updateGame() {
            if(!gameActive) return;
            
            // rapid fire timer
            if(rapidFireActive) {
                rapidFireTimer--;
                if(rapidFireTimer <= 0) {
                    rapidFireActive = false;
                    currentShootDelay = baseShootDelay;
                }
            }
            
            // shooting
            if(shootCooldown <= 0) {
                bullets.push({
                    x: playerX, y: PLAYER_Y - 12, radius: 5,
                    vx: 0, vy: -9,
                    damage: 1
                });
                if(rapidFireActive) {
                    // extra bullet for rapid feel
                    bullets.push({
                        x: playerX-4, y: PLAYER_Y - 8, radius: 4,
                        vx: -0.6, vy: -8,
                        damage: 1
                    });
                    bullets.push({
                        x: playerX+4, y: PLAYER_Y - 8, radius: 4,
                        vx: 0.6, vy: -8,
                        damage: 1
                    });
                }
                shootCooldown = currentShootDelay;
            } else {
                shootCooldown--;
            }
            
            // bullet movement
            for(let i=0; i<bullets.length; i++) {
                bullets[i].x += bullets[i].vx;
                bullets[i].y += bullets[i].vy;
                if(bullets[i].y + 10 < 0 || bullets[i].y > height+50 || bullets[i].x < -50 || bullets[i].x > width+50) {
                    bullets.splice(i,1); i--;
                }
            }
            
            // enemy movement & collision with player
            for(let i=0; i<enemies.length; i++) {
                let e = enemies[i];
                e.y += e.speed;
                if(e.y + e.radius > height + 100 || e.y + e.radius < -100) {
                    enemies.splice(i,1); i--;
                    continue;
                }
                let dx = playerX - e.x, dy = PLAYER_Y - e.y;
                if(Math.hypot(dx, dy) < PLAYER_RADIUS + e.radius) {
                    damagePlayer();
                    addExplosion(e.x, e.y, true);
                    enemies.splice(i,1); i--;
                    if(!gameActive) break;
                }
            }
            if(!gameActive) return;
            
            // bullet vs enemy collision
            for(let i=0; i<bullets.length; i++) {
                let bullet = bullets[i];
                for(let j=0; j<enemies.length; j++) {
                    let e = enemies[j];
                    if(Math.hypot(bullet.x - e.x, bullet.y - e.y) < bullet.radius + e.radius) {
                        e.hp -= bullet.damage;
                        bullets.splice(i,1); i--;
                        if(e.hp <= 0) {
                            score += e.points;
                            updateUI();
                            addExplosion(e.x, e.y, e.typeName === 'fighter');
                            spawnPowerup(e.x, e.y);
                            enemies.splice(j,1);
                        }
                        break;
                    }
                }
            }
            
            // spawn enemies (dynamic difficulty)
            let dynamicDelay = Math.max(22, baseSpawnDelay - Math.floor(score / 180));
            if(enemySpawnCounter <= 0) {
                spawnEnemy();
                if(score > 400 && Math.random() < 0.3) spawnEnemy(); // double spawn
                enemySpawnCounter = dynamicDelay;
            } else {
                enemySpawnCounter--;
            }
            
            // power-up collection
            for(let i=0; i<powerups.length; i++) {
                let p = powerups[i];
                p.y += 2.2;
                if(p.y + p.radius > height + 50) { powerups.splice(i,1); i--; continue; }
                if(Math.hypot(playerX - p.x, PLAYER_Y - p.y) < PLAYER_RADIUS + p.radius) {
                    applyPowerup(p.type);
                    addExplosion(p.x, p.y, false);
                    powerups.splice(i,1); i--;
                }
            }
            
            // particles update
            for(let i=0; i<particles.length; i++) {
                let p = particles[i];
                p.x += p.vx;
                p.y += p.vy;
                p.life -= 0.025;
                p.alpha = p.life / p.maxLife;
                if(p.life <= 0 || p.y > height+100 || p.y < -100) {
                    particles.splice(i,1); i--;
                }
            }
        }
        
        // ---------- RENDERING (Pro Graphics) ----------
        function drawStars() {
            for(let s of stars) {
                ctx.globalAlpha = s.alpha;
                ctx.fillStyle = `rgb(255, 245, 210)`;
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.size, 0, Math.PI*2);
                ctx.fill();
                s.y += s.speed * 0.5;
                if(s.y > height) s.y = 0;
            }
            ctx.globalAlpha = 1;
        }
        
        function drawShip() {
            ctx.save();
            ctx.shadowBlur = 12;
            ctx.shadowColor = "#0ff";
            let grd = ctx.createLinearGradient(playerX-15, PLAYER_Y-10, playerX+15, PLAYER_Y+12);
            grd.addColorStop(0, '#7df9ff');
            grd.addColorStop(1, '#2a9df4');
            ctx.beginPath();
            ctx.moveTo(playerX, PLAYER_Y-22);
            ctx.lineTo(playerX+18, PLAYER_Y+2);
            ctx.lineTo(playerX+10, PLAYER_Y-2);
            ctx.lineTo(playerX+10, PLAYER_Y+12);
            ctx.lineTo(playerX, PLAYER_Y+6);
            ctx.lineTo(playerX-10, PLAYER_Y+12);
            ctx.lineTo(playerX-10, PLAYER_Y-2);
            ctx.lineTo(playerX-18, PLAYER_Y+2);
            ctx.closePath();
            ctx.fillStyle = grd;
            ctx.fill();
            ctx.beginPath();
            ctx.arc(playerX, PLAYER_Y-8, 9, 0, Math.PI*2);
            ctx.fillStyle = '#ffffc2';
            ctx.fill();
            ctx.fillStyle = "#000";
            ctx.beginPath();
            ctx.arc(playerX-4, PLAYER_Y-11, 2, 0, Math.PI*2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(playerX+4, PLAYER_Y-11, 2, 0, Math.PI*2);
            ctx.fill();
            // engine flare
            ctx.fillStyle = "#ffaa33";
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.moveTo(playerX-5, PLAYER_Y+9);
            ctx.lineTo(playerX, PLAYER_Y+18);
            ctx.lineTo(playerX+5, PLAYER_Y+9);
            ctx.fill();
            ctx.restore();
        }
        
        function drawEnemies() {
            for(let e of enemies) {
                ctx.save();
                ctx.shadowBlur = 10;
                ctx.shadowColor = e.glow;
                ctx.beginPath();
                ctx.arc(e.x, e.y, e.radius-1, 0, Math.PI*2);
                ctx.fillStyle = e.color;
                ctx.fill();
                ctx.beginPath();
                ctx.arc(e.x, e.y, e.radius-3, 0, Math.PI*2);
                ctx.fillStyle = "#ffa5a5";
                ctx.fill();
                ctx.fillStyle = "#ffffff";
                ctx.beginPath();
                ctx.arc(e.x-4, e.y-3, 2.5, 0, Math.PI*2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(e.x+4, e.y-3, 2.5, 0, Math.PI*2);
                ctx.fill();
                if(e.hp > 1) {
                    ctx.fillStyle = "#ffdd99";
                    ctx.font = "bold 10px monospace";
                    ctx.fillText("🛡️", e.x-7, e.y-8);
                }
                ctx.restore();
            }
        }
        
        function drawBullets() {
            for(let b of bullets) {
                ctx.shadowBlur = 8;
                ctx.shadowColor = "cyan";
                ctx.beginPath();
                ctx.arc(b.x, b.y, 4, 0, Math.PI*2);
                ctx.fillStyle = '#aaffff';
                ctx.fill();
                ctx.beginPath();
                ctx.arc(b.x, b.y, 2, 0, Math.PI*2);
                ctx.fillStyle = 'white';
                ctx.fill();
            }
        }
        
        function drawPowerups() {
            for(let p of powerups) {
                ctx.shadowBlur = 8;
                ctx.shadowColor = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.radius-2, 0, Math.PI*2);
                ctx.fillStyle = p.color;
                ctx.fill();
                ctx.fillStyle = "#ffffff";
                ctx.font = "bold 14px monospace";
                let icon = p.type === 'rapid' ? '⚡' : (p.type === 'shield' ? '🛡️' : '🌟');
                ctx.fillText(icon, p.x-7, p.y+6);
            }
        }
        
        function drawParticles() {
            for(let p of particles) {
                ctx.globalAlpha = p.alpha * 0.9;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI*2);
                ctx.fillStyle = p.color || '#ffaa55';
                ctx.fill();
            }
            ctx.globalAlpha = 1;
        }
        
        function drawHUDandEffects() {
            ctx.font = "bold 22px 'Orbitron'";
            ctx.shadowBlur = 0;
            ctx.fillStyle = "#eef5ff";
            ctx.fillText(`⚡ ${score}`, 28, 55);
            if(!gameActive) {
                ctx.font = "bold 38px 'Orbitron'";
                ctx.shadowBlur = 5;
                ctx.fillStyle = "#ffbb99";
                ctx.fillText("MISSION FAILED", width/2-160, height/2-50);
                ctx.font = "18px monospace";
                ctx.fillStyle = "#9ad7ff";
                ctx.fillText("⚠️ PRESS 'NEW MISSION' ⚠️", width/2-150, height/2+40);
            }
            if(rapidFireActive) {
                ctx.font = "bold 11px monospace";
                ctx.fillStyle = "#9eff9e";
                ctx.fillText(`RAPID: ${Math.ceil(rapidFireTimer/60)}s`, width-110, 35);
            }
            // crosshair
            ctx.beginPath();
            ctx.moveTo(playerX, PLAYER_Y-28);
            ctx.lineTo(playerX, PLAYER_Y-18);
            ctx.moveTo(playerX, PLAYER_Y+14);
            ctx.lineTo(playerX, PLAYER_Y+24);
            ctx.moveTo(playerX-24, PLAYER_Y);
            ctx.lineTo(playerX-14, PLAYER_Y);
            ctx.moveTo(playerX+14, PLAYER_Y);
            ctx.lineTo(playerX+24, PLAYER_Y);
            ctx.strokeStyle = "#b7f0ff";
            ctx.lineWidth = 1.8;
            ctx.stroke();
        }
        
        function drawBackgroundGrid() {
            ctx.globalAlpha = 0.08;
            ctx.strokeStyle = "#4effd0";
            ctx.lineWidth = 0.6;
            for(let i=0; i<width; i+=50) {
                ctx.beginPath();
                ctx.moveTo(i, 0);
                ctx.lineTo(i, height);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(0, i%height);
                ctx.lineTo(width, i%height);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }
        
        function render() {
            ctx.fillStyle = "#010614";
            ctx.fillRect(0, 0, width, height);
            drawBackgroundGrid();
            drawStars();
            drawEnemies();
            drawPowerups();
            drawBullets();
            drawShip();
            drawParticles();
            drawHUDandEffects();
        }
        
        // ---------- MOUSE & RESTART ----------
        function handleMouseMove(e) {
            if(!gameActive) return;
            const rect = canvas.getBoundingClientRect();
            const scaleX = canvas.width / rect.width;
            let mouseX = (e.clientX - rect.left) * scaleX;
            mouseX = Math.min(Math.max(mouseX, PLAYER_RADIUS + 12), width - PLAYER_RADIUS - 12);
            playerX = mouseX;
        }
        
        canvas.addEventListener('mousemove', handleMouseMove);
        canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            if(!gameActive) return;
            const rect = canvas.getBoundingClientRect();
            const touch = e.touches[0];
            let touchX = (touch.clientX - rect.left) * (canvas.width / rect.width);
            playerX = Math.min(Math.max(touchX, PLAYER_RADIUS + 12), width - PLAYER_RADIUS - 12);
        });
        canvas.addEventListener('touchstart', (e) => e.preventDefault());
        
        document.getElementById('restartBtn').addEventListener('click', () => {
            resetGame();
        });
        
        // initial start
        resetGame();
        setInterval(() => { updateGame(); render(); }, 1000/60);
        render();
    })();
