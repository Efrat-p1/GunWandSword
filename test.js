
        const canvas = document.getElementById('gameCanvas');
        const ctx = canvas.getContext('2d');

        // Audio Setup with safe initialization
        let audioCtx = null;
        
        function initAudio() {
            try {
                if (!audioCtx) {
                    const AudioContext = window.AudioContext || window.webkitAudioContext;
                    if (AudioContext) {
                        audioCtx = new AudioContext();
                    }
                }
                if (audioCtx && audioCtx.state === 'suspended') {
                    audioCtx.resume();
                }
            } catch (e) {
                console.warn('Audio initialization blocked or failed:', e);
            }
        }

        function playSound(type) {
            try {
                if (!audioCtx) return;
                if (audioCtx.state === 'suspended') audioCtx.resume();
                
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                
                const now = audioCtx.currentTime;
                
                switch(type) {
                    case 'dot':
                        osc.type = 'sine';
                        osc.frequency.setValueAtTime(880, now);
                        osc.frequency.exponentialRampToValueAtTime(1760, now + 0.05);
                        gain.gain.setValueAtTime(0.05, now);
                        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
                        osc.start(now);
                        osc.stop(now + 0.1);
                        break;
                    case 'weapon':
                        osc.type = 'square';
                        osc.frequency.setValueAtTime(440, now);
                        osc.frequency.setValueAtTime(554, now + 0.1);
                        osc.frequency.setValueAtTime(659, now + 0.2);
                        gain.gain.setValueAtTime(0.08, now);
                        gain.gain.linearRampToValueAtTime(0, now + 0.3);
                        osc.start(now);
                        osc.stop(now + 0.3);
                        break;
                    case 'shoot':
                        osc.type = 'sawtooth';
                        osc.frequency.setValueAtTime(400, now);
                        osc.frequency.exponentialRampToValueAtTime(50, now + 0.2);
                        gain.gain.setValueAtTime(0.1, now);
                        gain.gain.linearRampToValueAtTime(0, now + 0.2);
                        osc.start(now);
                        osc.stop(now + 0.2);
                        break;
                    case 'win':
                        osc.type = 'triangle';
                        osc.frequency.setValueAtTime(440, now);
                        osc.frequency.setValueAtTime(659, now + 0.15);
                        osc.frequency.setValueAtTime(880, now + 0.3);
                        osc.frequency.setValueAtTime(1046, now + 0.45);
                        gain.gain.setValueAtTime(0.1, now);
                        gain.gain.linearRampToValueAtTime(0, now + 0.8);
                        osc.start(now);
                        osc.stop(now + 0.8);
                        break;
                    case 'die':
                        osc.type = 'sawtooth';
                        osc.frequency.setValueAtTime(200, now);
                        osc.frequency.exponentialRampToValueAtTime(20, now + 0.5);
                        gain.gain.setValueAtTime(0.15, now);
                        gain.gain.linearRampToValueAtTime(0, now + 0.5);
                        osc.start(now);
                        osc.stop(now + 0.5);
                        break;
                }
            } catch (e) {
                // Ignore audio errors gracefully so the game continues
            }
        }

        // Game Configuration
        const tileSize = 40;
        const mapCols = 15;
        const mapRows = 15;

        // 1:Wall, 2:Dot, 3:Sword, 4:Wand, 5:Gun, 0:Empty
        const initialMap = [
            [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
            [1,2,2,2,2,2,2,1,2,2,2,2,2,2,1],
            [1,2,1,1,1,1,2,1,2,1,1,1,1,2,1],
            [1,3,1,2,2,2,2,2,2,2,2,2,1,4,1],
            [1,2,1,2,1,1,0,1,0,1,1,2,1,2,1],
            [1,2,2,2,1,2,2,2,2,2,1,2,2,2,1],
            [1,1,1,2,1,2,1,0,1,2,1,2,1,1,1],
            [1,2,2,2,2,2,1,0,1,2,2,2,2,2,1],
            [1,1,1,2,1,2,1,1,1,2,1,2,1,1,1],
            [1,2,2,2,1,2,2,2,2,2,1,2,2,2,1],
            [1,2,1,2,1,1,0,1,0,1,1,2,1,2,1],
            [1,5,1,2,2,2,2,2,2,2,2,2,1,2,1],
            [1,2,1,1,1,1,2,1,2,1,1,1,1,2,1],
            [1,2,2,2,2,2,2,1,2,2,2,2,2,2,1],
            [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
        ];

        let map = [];
        let lives = 3;
        let gameState = 'START';
        let inventory = { sword: false, wand: false, gun: false };
        let startTime = 0;
        let elapsedTime = 0;
        let pauseTime = 0;
        let records = JSON.parse(localStorage.getItem('drorRecords')) || { 0: null, 1: null, 2: null };

        const player = { x: 0, y: 0, r: 10, speed: 1.8, dirX: 1, dirY: 0 };
        const monster = { x: 0, y: 0, r: 12, speed: 0.2, dx: 0, dy: -1, lastCol: -1, lastRow: -1 };
        let projectile = null;

        const keys = {};

        // ----------------------------------------------------
        // Inputs - Highly resilient for all layouts and focus
        // ----------------------------------------------------

        // Global click/touch to start (fixes iframe focus issues)
        document.addEventListener('mousedown', (e) => { 
            if (e.target.closest('#btn-pause') || e.target.closest('#btn-speed')) return;
            if (gameState === 'START' || gameState === 'GAME_OVER' || gameState === 'WIN') startGame(); 
        });
        document.addEventListener('touchstart', (e) => { 
            if (e.target.closest('#btn-pause') || e.target.closest('#btn-speed')) return;
            if (gameState === 'START' || gameState === 'GAME_OVER' || gameState === 'WIN') {
                e.preventDefault();
                startGame(); 
            }
        }, {passive: false});

        function togglePause() {
            if (gameState === 'PLAYING') {
                gameState = 'PAUSED';
                pauseTime = Date.now();
            } else if (gameState === 'PAUSED') {
                gameState = 'PLAYING';
                startTime += (Date.now() - pauseTime);
            }
        }

        document.getElementById('btn-pause').addEventListener('click', togglePause);
        document.getElementById('btn-pause').addEventListener('touchstart', (e) => {
            e.preventDefault();
            togglePause();
        }, {passive: false});

        const monsterSpeeds = [
            { label: '🐢', speed: 0.2 },
            { label: '🚶', speed: 0.6 },
            { label: '🏃', speed: 1.2 }
        ];
        let currentSpeedIndex = 0;

        function cycleSpeed() {
            currentSpeedIndex = (currentSpeedIndex + 1) % monsterSpeeds.length;
            monster.speed = monsterSpeeds[currentSpeedIndex].speed;
            document.getElementById('btn-speed').innerText = monsterSpeeds[currentSpeedIndex].label;
        }

        document.getElementById('btn-speed').addEventListener('click', cycleSpeed);
        document.getElementById('btn-speed').addEventListener('touchstart', (e) => {
            e.preventDefault();
            cycleSpeed();
        }, {passive: false});

        window.addEventListener('keydown', e => {
            const code = e.code || "";
            const key = e.key || "";
            
            if (code === 'KeyP' || key.toLowerCase() === 'p' || key === 'פ' || code === 'Escape') {
                togglePause();
                return;
            }
            
            // If game hasn't started, ANY key starts it (like an arcade machine)
            if (gameState === 'START' || gameState === 'GAME_OVER' || gameState === 'WIN') {
                e.preventDefault();
                startGame();
                return;
            }
            
            if (gameState === 'PAUSED') return;

            // Prevent default scrolling for game keys
            if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) || key === ' ') {
                e.preventDefault();
            }
            
            keys[code] = true;
            keys[key.toLowerCase()] = true; // Fallback for basic keys
            
            if ((code === 'KeyZ' || key.toLowerCase() === 'z' || key === 'ז') && gameState === 'PLAYING') {
                shoot();
            }
        });

        window.addEventListener('keyup', e => {
            const code = e.code || "";
            const key = e.key || "";
            keys[code] = false;
            keys[key.toLowerCase()] = false;
        });

        function bindBtn(id, key) {
            const btn = document.getElementById(id);
            if (!btn) return;
            const press = (e) => { e.preventDefault(); keys[key] = true; if(key==='KeyZ') { if(gameState==='PLAYING') shoot(); else startGame(); } };
            const release = (e) => { e.preventDefault(); keys[key] = false; };
            btn.addEventListener('touchstart', press, {passive: false});
            btn.addEventListener('touchend', release, {passive: false});
            btn.addEventListener('mousedown', press);
            btn.addEventListener('mouseup', release);
            btn.addEventListener('mouseleave', release);
        }
        
        bindBtn('btn-up', 'ArrowUp');
        bindBtn('btn-down', 'ArrowDown');
        bindBtn('btn-left', 'ArrowLeft');
        bindBtn('btn-right', 'ArrowRight');
        bindBtn('btn-z', 'KeyZ');

        function startGame() {
            initAudio();
            map = JSON.parse(JSON.stringify(initialMap));
            lives = 3;
            inventory = { sword: false, wand: false, gun: false };
            gameState = 'PLAYING';
            startTime = Date.now();
            elapsedTime = 0;
            resetPositions();
            updateHUD();
        }

        function resetPositions() {
            // Player spawns top-left
            player.x = 1.5 * tileSize;
            player.y = 1.5 * tileSize;
            player.dirX = 1;
            player.dirY = 0;
            
            // Monster spawns center
            monster.x = 7.5 * tileSize;
            monster.y = 7.5 * tileSize;
            monster.dx = -1;
            monster.dy = 0;
            monster.lastCol = -1;
            monster.lastRow = -1;
            
            projectile = null;
        }

        function checkCollision(x, y, r) {
            const left = Math.floor((x - r + 1) / tileSize);
            const right = Math.floor((x + r - 1) / tileSize);
            const top = Math.floor((y - r + 1) / tileSize);
            const bottom = Math.floor((y + r - 1) / tileSize);
            
            for (let row = top; row <= bottom; row++) {
                for (let col = left; col <= right; col++) {
                    if (row < 0 || row >= mapRows || col < 0 || col >= mapCols || map[row][col] === 1) {
                        return true;
                    }
                }
            }
            return false;
        }

        function updatePlayer() {
            let dx = 0; let dy = 0;
            if (keys['ArrowUp'] || keys['KeyW'] || keys['w'] || keys['arrowup']) dy -= player.speed;
            if (keys['ArrowDown'] || keys['KeyS'] || keys['s'] || keys['arrowdown']) dy += player.speed;
            if (keys['ArrowLeft'] || keys['KeyA'] || keys['a'] || keys['arrowleft']) dx -= player.speed;
            if (keys['ArrowRight'] || keys['KeyD'] || keys['d'] || keys['arrowright']) dx += player.speed;
            
            // Normalize slightly for diagonals
            if (dx !== 0 && dy !== 0) {
                dx *= 0.707;
                dy *= 0.707;
            }
            
            if (dx !== 0 || dy !== 0) {
                if (Math.abs(dx) > Math.abs(dy)) {
                    player.dirX = Math.sign(dx);
                    player.dirY = 0;
                } else {
                    player.dirX = 0;
                    player.dirY = Math.sign(dy);
                }
            }
            
            if (dx !== 0 && !checkCollision(player.x + dx, player.y, player.r)) {
                player.x += dx;
            }
            if (dy !== 0 && !checkCollision(player.x, player.y + dy, player.r)) {
                player.y += dy;
            }
            
            // Item Pickup
            const centerCol = Math.floor(player.x / tileSize);
            const centerRow = Math.floor(player.y / tileSize);
            
            if (centerRow >= 0 && centerRow < mapRows && centerCol >= 0 && centerCol < mapCols) {
                const tile = map[centerRow][centerCol];
                if (tile === 2) {
                    map[centerRow][centerCol] = 0;
                    playSound('dot');
                } else if (tile >= 3 && tile <= 5) {
                    map[centerRow][centerCol] = 0;
                    if (tile === 3) inventory.sword = true;
                    if (tile === 4) inventory.wand = true;
                    if (tile === 5) inventory.gun = true;
                    playSound('weapon');
                    updateHUD();
                }
            }
        }

        function updateMonster() {
            let col = Math.floor(monster.x / tileSize);
            let row = Math.floor(monster.y / tileSize);
            
            let centerX = col * tileSize + tileSize/2;
            let centerY = row * tileSize + tileSize/2;
            
            let dist = Math.hypot(monster.x - centerX, monster.y - centerY);
            
            // Decide direction at intersections
            if (dist <= monster.speed && (monster.lastCol !== col || monster.lastRow !== row)) {
                monster.x = centerX;
                monster.y = centerY;
                monster.lastCol = col;
                monster.lastRow = row;
                
                const dirs = [];
                if (row > 0 && map[row-1][col] !== 1) dirs.push({dx: 0, dy: -1});
                if (row < mapRows-1 && map[row+1][col] !== 1) dirs.push({dx: 0, dy: 1});
                if (col > 0 && map[row][col-1] !== 1) dirs.push({dx: -1, dy: 0});
                if (col < mapCols-1 && map[row][col+1] !== 1) dirs.push({dx: 1, dy: 0});
                
                // Prevent reversing unless dead end
                let validDirs = dirs.filter(d => !(d.dx === -monster.dx && d.dy === -monster.dy));
                if (validDirs.length === 0) validDirs = dirs;
                
                if (validDirs.length > 0) {
                    let bestDir = validDirs[0];
                    let minDist = Infinity;
                    for (let d of validDirs) {
                        let nX = centerX + d.dx * tileSize;
                        let nY = centerY + d.dy * tileSize;
                        let dToPlayer = Math.hypot(nX - player.x, nY - player.y);
                        if (dToPlayer < minDist) {
                            minDist = dToPlayer;
                            bestDir = d;
                        }
                    }
                    
                    // 25% chance to pick random valid direction to prevent getting permanently stuck
                    if (Math.random() < 0.25) {
                        bestDir = validDirs[Math.floor(Math.random() * validDirs.length)];
                    }
                    
                    monster.dx = bestDir.dx;
                    monster.dy = bestDir.dy;
                } else {
                    monster.dx = 0;
                    monster.dy = 0;
                }
            }
            
            monster.x += monster.dx * monster.speed;
            monster.y += monster.dy * monster.speed;
        }

        function shoot() {
            if (inventory.sword && inventory.wand && inventory.gun && !projectile) {
                projectile = {
                    x: player.x,
                    y: player.y,
                    vx: player.dirX * 8,
                    vy: player.dirY * 8,
                    r: 6
                };
                // Fallback if direction is 0 (shouldn't happen with our logic)
                if (projectile.vx === 0 && projectile.vy === 0) { projectile.vx = 8; }
                playSound('shoot');
            }
        }

        function updateHUD() {
            document.getElementById('lives').innerText = lives;
            
            const setInv = (id, hasItem) => {
                const el = document.getElementById(id);
                el.className = 'inv-item ' + (hasItem ? 'acquired' : 'locked');
            };
            
            setInv('inv-sword', inventory.sword);
            setInv('inv-wand', inventory.wand);
            setInv('inv-gun', inventory.gun);
            
            const readySign = document.getElementById('ready-sign');
            if (inventory.sword && inventory.wand && inventory.gun) {
                readySign.style.display = 'block';
            } else {
                readySign.style.display = 'none';
            }
        }

        function draw() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            // Draw Map
            for (let r = 0; r < mapRows; r++) {
                for (let c = 0; c < mapCols; c++) {
                    let tile = map[r][c];
                    let tx = c * tileSize;
                    let ty = r * tileSize;
                    
                    if (tile === 1) {
                        ctx.fillStyle = '#060614';
                        ctx.fillRect(tx, ty, tileSize, tileSize);
                        
                        ctx.strokeStyle = '#00ffff';
                        ctx.lineWidth = 1;
                        ctx.strokeRect(tx, ty, tileSize, tileSize);
                        
                        ctx.shadowColor = '#00ffff';
                        ctx.shadowBlur = 8;
                        ctx.strokeStyle = 'rgba(0, 255, 255, 0.5)';
                        ctx.strokeRect(tx+2, ty+2, tileSize-4, tileSize-4);
                        ctx.shadowBlur = 0;
                    } else if (tile === 2) {
                        ctx.fillStyle = '#ff00ff';
                        ctx.shadowColor = '#ff00ff';
                        ctx.shadowBlur = 10;
                        ctx.beginPath();
                        ctx.arc(tx + tileSize/2, ty + tileSize/2, 4, 0, Math.PI*2);
                        ctx.fill();
                        ctx.shadowBlur = 0;
                    } else if (tile >= 3 && tile <= 5) {
                        ctx.font = '24px Arial';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.shadowColor = '#fff';
                        ctx.shadowBlur = 15;
                        let emoji = tile === 3 ? '🗡️' : (tile === 4 ? '🪄' : '🔫');
                        ctx.fillText(emoji, tx + tileSize/2, ty + tileSize/2);
                        ctx.shadowBlur = 0;
                    }
                }
            }
            
            // Draw Projectile
            if (projectile) {
                ctx.fillStyle = '#ffff00';
                ctx.shadowColor = '#ffff00';
                ctx.shadowBlur = 20;
                ctx.beginPath();
                ctx.arc(projectile.x, projectile.y, projectile.r, 0, Math.PI*2);
                ctx.fill();
                ctx.shadowBlur = 0;
            }
            
            // Draw Player
            ctx.fillStyle = '#00ffcc';
            ctx.shadowColor = '#00ffcc';
            ctx.shadowBlur = 15;
            ctx.beginPath();
            ctx.arc(player.x, player.y, player.r, 0, Math.PI*2);
            ctx.fill();
            
            // Player Eye/Direction Indicator
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(player.x, player.y);
            ctx.lineTo(player.x + player.dirX * player.r, player.y + player.dirY * player.r);
            ctx.stroke();
            ctx.shadowBlur = 0;
            
            // Draw Monster
            ctx.fillStyle = '#ff3333';
            ctx.shadowColor = '#ff0000';
            ctx.shadowBlur = 20;
            ctx.beginPath();
            ctx.arc(monster.x, monster.y, monster.r, 0, Math.PI*2);
            ctx.fill();
            // Monster eyes
            ctx.fillStyle = '#fff';
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.arc(monster.x - 4, monster.y - 3, 3, 0, Math.PI*2);
            ctx.arc(monster.x + 4, monster.y - 3, 3, 0, Math.PI*2);
            ctx.fill();
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.arc(monster.x - 4 + monster.dx, monster.y - 3 + monster.dy, 1, 0, Math.PI*2);
            ctx.arc(monster.x + 4 + monster.dx, monster.y - 3 + monster.dy, 1, 0, Math.PI*2);
            ctx.fill();
            
            // Overlays
            if (gameState !== 'PLAYING') {
                ctx.fillStyle = 'rgba(0, 0, 10, 0.75)';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                
                ctx.textAlign = 'center';
                
                if (gameState === 'START') {
                    ctx.fillStyle = '#00ffff';
                    ctx.shadowColor = '#00ffff';
                    ctx.shadowBlur = 20;
                    ctx.font = 'bold 44px "Segoe UI"';
                    ctx.fillText('המרדף של דרור', canvas.width/2, canvas.height/2 - 20);
                    
                    ctx.fillStyle = '#fff';
                    ctx.shadowBlur = 10;
                    ctx.font = '20px "Segoe UI"';
                    ctx.fillText('לחץ על מקש כלשהו כדי להתחיל', canvas.width/2, canvas.height/2 + 40);
                } else if (gameState === 'GAME_OVER') {
                    ctx.fillStyle = '#ff0055';
                    ctx.shadowColor = '#ff0055';
                    ctx.shadowBlur = 25;
                    ctx.font = 'bold 50px "Segoe UI"';
                    ctx.fillText('הפסדת!', canvas.width/2, canvas.height/2 - 20);
                    
                    ctx.fillStyle = '#fff';
                    ctx.shadowColor = '#fff';
                    ctx.shadowBlur = 10;
                    ctx.font = '20px "Segoe UI"';
                    ctx.fillText('לחץ על מקש כלשהו כדי לנסות שוב', canvas.width/2, canvas.height/2 + 40);
                } else if (gameState === 'PAUSED') {
                    ctx.fillStyle = '#ffff00';
                    ctx.shadowColor = '#ffff00';
                    ctx.shadowBlur = 25;
                    ctx.font = 'bold 50px "Segoe UI"';
                    ctx.fillText('הפסקה', canvas.width/2, canvas.height/2 - 20);
                    
                    ctx.fillStyle = '#fff';
                    ctx.shadowColor = '#fff';
                    ctx.shadowBlur = 10;
                    ctx.font = '20px "Segoe UI"';
                    ctx.fillText('לחץ P כדי לחזור למשחק', canvas.width/2, canvas.height/2 + 40);
                } else if (gameState === 'WIN') {
                    ctx.fillStyle = '#00ffcc';
                    ctx.shadowColor = '#00ffcc';
                    ctx.shadowBlur = 25;
                    ctx.font = 'bold 50px "Segoe UI"';
                    ctx.fillText('ניצחון!', canvas.width/2, canvas.height/2 - 40);
                    
                    ctx.fillStyle = '#fff';
                    ctx.shadowColor = '#fff';
                    ctx.shadowBlur = 10;
                    ctx.font = '22px "Segoe UI"';
                    
                    const speedNames = ["צב (מאוד איטי)", "הליכה (בינוני)", "ריצה (מהיר)"];
                    const levelName = speedNames[currentSpeedIndex];
                    const timeSecs = (elapsedTime/1000).toFixed(1);
                    const bestSecs = records[currentSpeedIndex] !== null ? (records[currentSpeedIndex]/1000).toFixed(1) : timeSecs;
                    
                    ctx.fillText('זמן שיא ברמה זו: ' + bestSecs + ' שניות', canvas.width/2, canvas.height/2 + 10);
                    ctx.fillText('הזמן שלך: ' + timeSecs + ' שניות', canvas.width/2, canvas.height/2 + 40);
                    ctx.fillText('רמה: ' + levelName, canvas.width/2, canvas.height/2 + 70);
                    
                    ctx.font = '18px "Segoe UI"';
                    ctx.fillText('לחץ על מקש כלשהו למשחק חדש', canvas.width/2, canvas.height/2 + 120);
                }
                ctx.shadowBlur = 0;
            }
        }

        function loop() {
            if (gameState === 'PLAYING') {
                elapsedTime = Date.now() - startTime;
                document.getElementById('score').innerText = (elapsedTime / 1000).toFixed(1);

                updatePlayer();
                updateMonster();
                
                if (projectile) {
                    projectile.x += projectile.vx;
                    projectile.y += projectile.vy;
                    
                    // Projectile hits wall
                    if (checkCollision(projectile.x, projectile.y, projectile.r)) {
                        projectile = null;
                    } 
                    // Projectile hits monster
                    else if (Math.hypot(projectile.x - monster.x, projectile.y - monster.y) < projectile.r + monster.r) {
                        gameState = 'WIN';
                        let currentRecord = records[currentSpeedIndex];
                        if (currentRecord === null || elapsedTime < currentRecord) {
                            records[currentSpeedIndex] = elapsedTime;
                            localStorage.setItem('drorRecords', JSON.stringify(records));
                        }
                        updateHUD();
                        playSound('win');
                        projectile = null;
                    }
                }
                
                // Monster hits Player
                if (gameState === 'PLAYING') {
                    if (Math.hypot(player.x - monster.x, player.y - monster.y) < player.r + monster.r) {
                        lives--;
                        playSound('die');
                        updateHUD();
                        if (lives > 0) {
                            resetPositions();
                        } else {
                            gameState = 'GAME_OVER';
                        }
                    }
                }
            }
            
            draw();
            requestAnimationFrame(loop);
        }

        // Initialize display
        map = JSON.parse(JSON.stringify(initialMap));
        resetPositions();
        draw();
        requestAnimationFrame(loop);

    