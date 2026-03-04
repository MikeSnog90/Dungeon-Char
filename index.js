const readline = require('readline');

readline.emitKeypressEvents(process.stdin);
if (process.stdin.isTTY) process.stdin.setRawMode(true);

const TAMANHO = 15;
let PV_MAXIMO = 5;

let estado = {
    grade: [],
    player: { x: 1, y: 1, pv: PV_MAXIMO },
    inimigos: {},
    nivel: 1,
    logs: ["Limpe a sala! Boss: 1D8+2 base, escala 1D3-1."],
    ativo: true,
    hpBaseBoss: 0 // Será definido no primeiro inicializar
};

function adicionarLog(msg) {
    estado.logs.push(msg);
    if (estado.logs.length > 2) estado.logs.shift();
}

function rolarDado(lados) {
    return Math.floor(Math.random() * lados) + 1;
}

function encontrarEspaçoVazio(grade) {
    let x, y;
    do {
        x = Math.floor(Math.random() * (TAMANHO - 2)) + 1;
        y = Math.floor(Math.random() * (TAMANHO - 2)) + 1;
    } while (grade[y][x] !== ' ' || (x < 3 && y < 3)); 
    return { x, y };
}

function inicializarNivel(proximo = false) {
    if (!proximo) {
        // Setup inicial (Andar 1)
        estado.hpBaseBoss = rolarDado(8) + 2; 
    } else {
        // Progressão (Andar 2+)
        estado.nivel++;
        
        // Jogador escala 1D3
        const upgradePlayer = rolarDado(1);
        PV_MAXIMO += upgradePlayer;
        estado.player.pv = PV_MAXIMO;
        
        // Boss escala 1D3
        const upgradeBoss = rolarDado(3);
        estado.hpBaseBoss += upgradeBoss;
        
        adicionarLog(`Subiu de nível! +${upgradePlayer} HP Máx.`);
    }

    estado.grade = Array.from({ length: TAMANHO }, (_, y) =>
        Array.from({ length: TAMANHO }, (_, x) =>
            (y === 0 || y === TAMANHO - 1 || x === 0 || x === TAMANHO - 1) ? '#' : (Math.random() < 0.15 ? '#' : ' ')
        )
    );

    estado.player.x = 1; estado.player.y = 1;
    estado.grade[1][1] = '@';
    estado.inimigos = {};
    
    // Spawn Boss
    let posB = encontrarEspaçoVazio(estado.grade);
    estado.grade[posB.y][posB.x] = 'B';
    estado.inimigos[`${posB.y},${posB.x}`] = { tipo: 'B', pv: estado.hpBaseBoss };

    // Spawn Poções (1D3: 1,2 = 0 poções / 3 = 1 poção)
    let rolagemPoção = rolarDado(3);
    if (rolagemPoção === 3) {
        let p = encontrarEspaçoVazio(estado.grade);
        estado.grade[p.y][p.x] = '+';
    }

    // Spawn Zumbis
    for (let i = 0; i < (2 + estado.nivel); i++) {
        let p = encontrarEspaçoVazio(estado.grade);
        estado.grade[p.y][p.x] = 'z';
        estado.inimigos[`${p.y},${p.x}`] = { tipo: 'z', pv: 1 };
    }
}

function desenhar() {
    process.stdout.write('\x1Bc');
    let boss = Object.values(estado.inimigos).find(i => i.tipo === 'B');
    let nInimigos = Object.keys(estado.inimigos).length;

    console.log(`=== DUNGEON CHAR ===`);
        console.log(`=== ANDAR ${estado.nivel} ===`);
    console.log(`HP: [${estado.player.pv}/${PV_MAXIMO}] | BOSS HP: [${boss ? boss.pv : 0}] | RESTAM: [${nInimigos}]`);
    console.log("------------------------------------------");
    estado.logs.forEach(l => console.log(`> ${l}`));
    console.log("------------------------------------------");
    estado.grade.forEach(l => console.log('| ' + l.join(' ') + ' |'));
    console.log("-".repeat(TAMANHO * 2 + 3));
    if (!estado.ativo) console.log("\n [R] Reiniciar | [Q] Sair");
}

function turnoInimigos() {
    if (!estado.ativo) return;
    let novosInimigos = {};
    let gradeTemporaria = estado.grade.map(row => [...row]);

    for (let pos in estado.inimigos) {
        let [zy, zx] = pos.split(',').map(Number);
        let inimigo = estado.inimigos[pos];
        
        let dx = estado.player.x - zx;
        let dy = estado.player.y - zy;
        let dist = Math.abs(dx) + Math.abs(dy);

        if (dist === 1) { // ATAQUE INIMIGO
            if (inimigo.tipo === 'B') {
                let d = rolarDado(6);
                if (d === 1) { 
                    estado.player.pv -= 2; 
                    adicionarLog(`BOSS [${d}]: CRÍTICO! -2 HP`); 
                }
                else if (d >= 2 && d <= 4) { 
                    estado.player.pv -= 1; 
                    adicionarLog(`BOSS [${d}]: Acertou! -1 HP`); 
                }
                else if (d === 5) {
                    adicionarLog(`BOSS [${d}]: Você defendeu o golpe!`);
                }
                else { // d === 6
                    adicionarLog(`BOSS [${d}]: Boss errou o golpe!`);
                }
            } else {
                if (rolarDado(3) === 1) { 
                    estado.player.pv -= 1; 
                    adicionarLog(`ZUMBI: Mordeu! -1 HP`); 
                }
            }
            novosInimigos[`${zy},${zx}`] = inimigo;
        } else { // MOVIMENTO
            let ny = zy + Math.sign(dy);
            let nx = zx + Math.sign(dx);

            if (estado.grade[ny][nx] === ' ' && gradeTemporaria[ny][nx] === ' ') {
                gradeTemporaria[zy][zx] = ' ';
                gradeTemporaria[ny][nx] = inimigo.tipo;
                novosInimigos[`${ny},${nx}`] = inimigo;
            } else {
                novosInimigos[`${zy},${zx}`] = inimigo;
            }
        }
    }
    estado.grade = gradeTemporaria;
    estado.inimigos = novosInimigos;

    if (estado.player.pv <= 0) { 
        estado.player.pv = 0; 
        estado.ativo = false; 
        adicionarLog("GAME OVER!"); 
    }
}

function moverPlayer(dx, dy) {
    if (!estado.ativo) return;
    let nx = estado.player.x + dx, ny = estado.player.y + dy;
    let alvo = estado.grade[ny][nx];

    if (alvo === '#' || ny < 0 || ny >= TAMANHO || nx < 0 || nx >= TAMANHO) return;

    if (alvo === '>') {
        inicializarNivel(true);
    } else if (alvo === '+') {
        estado.player.pv = PV_MAXIMO;
        adicionarLog("Você usou a poção! Vida Máxima.");
        estado.grade[estado.player.y][estado.player.x] = ' ';
        estado.player.x = nx; estado.player.y = ny;
        estado.grade[ny][nx] = '@';
        turnoInimigos();
    } else if (alvo === 'z' || alvo === 'B') {
        // Ataque do jogador agora escala 1D3
        let d = rolarDado(3); 
        let id = `${ny},${nx}`;
        
        estado.inimigos[id].pv -= d;
        adicionarLog(`VOCÊ [${d}]: Atacou ${alvo} (-${d} HP)`);

        if (estado.inimigos[id].pv <= 0) {
            delete estado.inimigos[id];
            estado.grade[ny][nx] = (Object.keys(estado.inimigos).length === 0) ? '>' : ' ';
            if (estado.grade[ny][nx] === '>') adicionarLog("SALA LIMPA! ESCADA APARECEU!");
        }
        turnoInimigos();
    } else {
        estado.grade[estado.player.y][estado.player.x] = ' ';
        estado.player.x = nx; estado.player.y = ny;
        estado.grade[ny][nx] = '@';
        adicionarLog("Explorando...");
        turnoInimigos();
    }
    desenhar();
}

process.stdin.on('keypress', (s, k) => {
    if (k.ctrl && k.name === 'c') process.exit();
    if (!estado.ativo) {
        if (k.name === 'r') { 
            PV_MAXIMO = 5; estado.player.pv = 5; estado.nivel = 1;
            estado.ativo = true; inicializarNivel(); desenhar(); 
        }
        if (k.name === 'q') process.exit();
        return;
    }
    const m = { 'w': [0, -1], 's': [0, 1], 'a': [-1, 0], 'd': [1, 0] };
    if (m[k.name]) moverPlayer(m[k.name][0], m[k.name][1]);
    if (k.name === 'space') { adicionarLog("Você aguardou..."); turnoInimigos(); desenhar(); }
});

inicializarNivel();
desenhar();
