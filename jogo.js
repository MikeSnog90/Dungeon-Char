/**
 * PROFESSOR: Bem-vindo à análise do nosso Dungeon Crawler!
 * Este código utiliza o módulo 'readline' para transformar o terminal 
 * em uma interface de jogo interativa em tempo real.
 */

const readline = require('readline');

// CONFIGURAÇÃO DO TERMINAL:
// Aqui preparamos o Node.js para ouvir cada tecla pressionada individualmente,
// sem precisar que o usuário aperte 'Enter' (isso é o Raw Mode).
readline.emitKeypressEvents(process.stdin);
if (process.stdin.isTTY) process.stdin.setRawMode(true);

// VARIÁVEIS GLOBAIS (O ESTADO DO JOGO):
const TAMANHO = 15;        // Define a dimensão da nossa arena (15x15)
let grade = [];            // Matriz que armazena o mapa visual
let playerPos = { x: 1, y: 1 }; // Coordenadas atuais do herói
let playerPv = 5;          // Pontos de Vida do jogador
const PV_MAXIMO = 5;       // Limite de cura
let inimigosPv = {};       // Dicionário/Objeto para guardar a vida de cada zumbi/boss
let statusLog = "Bem-vindo a Masmorra!"; // Mensagens de feedback para o usuário
let jogoAtivo = true;      // Controla se o loop de comandos está funcionando
let nivel = 1;             // Contador de progressão

/**
 * FUNÇÃO: gerarMapaAleatorio
 * OBJETIVO: Criar o cenário do zero usando lógica de probabilidade.
 */
function gerarMapaAleatorio(dim) {
    let novaGrade = [];
    for (let y = 0; y < dim; y++) {
        let linha = [];
        for (let x = 0; x < dim; x++) {
            // Desenha as bordas (paredes externas)
            if (y === 0 || y === dim - 1 || x === 0 || x === dim - 1) {
                linha.push('#');
            } else {
                // 20% de chance de criar uma parede interna aleatória
                linha.push(Math.random() < 0.2 ? '#' : ' ');
            }
        }
        novaGrade.push(linha);
    }

    // Posicionamento inicial garantido do jogador
    novaGrade[1][1] = '@';
    playerPos = { x: 1, y: 1 };

    // Função interna (Helper) para sortear um lugar vazio para itens/inimigos
    const colocarItem = (char) => {
        let colocado = false;
        while (!colocado) {
            let ry = Math.floor(Math.random() * dim);
            let rx = Math.floor(Math.random() * dim);
            if (novaGrade[ry][rx] === ' ') {
                novaGrade[ry][rx] = char;
                colocado = true;
            }
        }
    };

    // Populando o nível:
    colocarItem('B'); // 1 Boss obrigatório
    for (let i = 0; i < 2; i++) colocarItem('+'); // Itens de cura
    for (let i = 0; i < (5 + nivel * 2); i++) colocarItem('z'); // Escala de dificuldade

    return novaGrade;
}

/**
 * FUNÇÃO: scanMap
 * OBJETIVO: "Ler" a matriz e registrar a vida dos inimigos no dicionário.
 */
function scanMap() {
    inimigosPv = {}; // Limpa dados do nível anterior
    for (let y = 0; y < grade.length; y++) {
        for (let x = 0; x < grade[y].length; x++) {
            // Se encontrar um zumbi, dá 1 HP. Se for o Boss, dá 10 HP.
            if (grade[y][x] === '@') playerPos = { x, y };
            if (grade[y][x] === 'z') inimigosPv[`${y},${x}`] = 1;
            if (grade[y][x] === 'B') inimigosPv[`${y},${x}`] = 5;
        }
    }
}

/**
 * FUNÇÃO: proximoNivel
 * OBJETIVO: Gerenciar a transição entre andares da masmorra.
 */
function proximoNivel() {
    nivel++; // Incrementa o andar
    statusLog = `Nivel ${nivel}! Mate o Boss para abrir a escada!`;
    grade = gerarMapaAleatorio(TAMANHO); // Gera novo layout
    scanMap(); // Mapeia novos inimigos
    desenhar();
}

/**
 * FUNÇÃO: reiniciarDoZero
 * OBJETIVO: Resetar o estado global para um novo começo.
 */
function reiniciarDoZero() {
    nivel = 1;
    playerPv = PV_MAXIMO;
    grade = gerarMapaAleatorio(TAMANHO);
    scanMap();
    jogoAtivo = true;
    statusLog = "Encontre o Boss (B)!";
    desenhar();
}

/**
 * FUNÇÃO: desenhar
 * OBJETIVO: A "Renderização". Limpa o terminal e imprime o estado atual.
 */
function desenhar() {
    process.stdout.write('\x1Bc'); // Código ANSI para limpar a tela do terminal
    
    // Lógica para encontrar o HP do Boss dinamicamente para a interface
    let bossHp = "Morto";
    for (let id in inimigosPv) {
        let [y, x] = id.split(',').map(Number);
        if (grade[y][x] === 'B') {
            bossHp = inimigosPv[id];
            break;
        }
    }

    // Interface do Usuário (UI)
    console.log(`=== MASMORRA PROFUNDA - ANDAR ${nivel} ===`);
    console.log(`PLAYER HP: [${playerPv}/${PV_MAXIMO}] | BOSS HP: [${bossHp}]`);
    console.log(`Status: ${statusLog}`);
    console.log("-".repeat(TAMANHO * 2 + 3));
    
    // Loop para imprimir a matriz linha por linha
    grade.forEach(linha => console.log('| ' + linha.join(' ') + ' |'));
    
    console.log("-".repeat(TAMANHO * 2 + 3));
    
    // Rodapé condicional
    if (!jogoAtivo) {
        console.log("\n [R] Tentar Novamente | [Q] Sair");
    } else {
        console.log(" WASD: Mover | ESPACO: Esperar | BOSS: B | ESCADA: >");
    }
}

/**
 * FUNÇÃO: turnoDosInimigos
 * OBJETIVO: IA básica. Faz os inimigos caçarem o jogador.
 */
function turnoDosInimigos() {
    if (!jogoAtivo) return;
    let novasPosicoesPv = {};
    let movimentosParaFazer = [];

    for (let id in inimigosPv) {
        let [zy, zx] = id.split(',').map(Number);
        let tipo = grade[zy][zx];
        let dx = playerPos.x - zx;
        let dy = playerPos.y - zy;

        // DISTÂNCIA MANHATTAN: Se a soma da distância for 1, o inimigo está adjacente.
        if (Math.abs(dx) + Math.abs(dy) === 1) {
            playerPv -= 1; // O inimigo ataca o jogador
            statusLog = `O ${tipo === 'B' ? 'BOSS' : 'Zumbi'} te acertou!`;
            novasPosicoesPv[`${zy},${zx}`] = inimigosPv[id];
            continue; // Se atacou, ele não se move
        }

        // CÁLCULO DE MOVIMENTO: Decide se anda no eixo X ou Y para chegar perto.
        let nx = zx, ny = zy;
        if (Math.abs(dx) > Math.abs(dy)) nx += Math.sign(dx);
        else ny += Math.sign(dy);

        // Só move se o caminho estiver livre (não pisa em paredes ou itens)
        if (grade[ny][nx] === ' ') {
            grade[zy][zx] = ' '; // Limpa rastro antigo
            novasPosicoesPv[`${ny},${nx}`] = inimigosPv[id];
            movimentosParaFazer.push({y: ny, x: nx, t: tipo});
        } else {
            novasPosicoesPv[`${zy},${zx}`] = inimigosPv[id]; // Fica parado
        }
    }

    // Aplica os movimentos na grade
    movimentosParaFazer.forEach(m => grade[m.y][m.x] = m.t);
    inimigosPv = novasPosicoesPv; // Atualiza as coordenadas no dicionário de HP

    // Checagem de derrota
    if (playerPv <= 0) {
        jogoAtivo = false;
        statusLog = "Voce morreu!";
        desenhar();
    }
}

/**
 * FUNÇÃO: mover
 * OBJETIVO: Processar a intenção do jogador e resolver colisões.
 */
function mover(dx, dy) {
    if (!jogoAtivo) return;
    let nx = playerPos.x + dx;
    let ny = playerPos.y + dy;

    // Proteção contra saída dos limites do array
    if (ny < 0 || ny >= grade.length || nx < 0 || nx >= grade[0].length) return;

    let alvo = grade[ny][nx];
    let id = ny + "," + nx;

    // CASO 1: Escada (Avançar de nível)
    if (alvo === '>') {
        proximoNivel();
        return;
    } 
    
    // CASO 2: Cura
    if (alvo === '+') {
        playerPv = PV_MAXIMO;
        statusLog = "Cura total!";
        grade[playerPos.y][playerPos.x] = ' ';
        playerPos = { x: nx, y: ny };
        grade[ny][nx] = '@';
    } 
    // CASO 3: Combate (Atacar inimigo)
    else if (alvo === 'z' || alvo === 'B') {
        inimigosPv[id] -= 1; // Reduz vida do inimigo
        statusLog = `Voce bateu no ${alvo}!`;
        if (inimigosPv[id] <= 0) {
            // Se o Boss morrer, ele se transforma na escada '>'
            grade[ny][nx] = (alvo === 'B') ? '>' : ' ';
            delete inimigosPv[id];
            statusLog = (alvo === 'B') ? "O BOSS MORREU! ESCADA (>) ABERTA!" : "Zumbi morto!";
        }
    } 
    // CASO 4: Espaço Vazio (Caminhar)
    else if (alvo === ' ') {
        grade[playerPos.y][playerPos.x] = ' ';
        playerPos = { x: nx, y: ny };
        grade[ny][nx] = '@';
        statusLog = "Explorando...";
    }

    // TURNO DO MUNDO: Após o movimento do player, os inimigos agem.
    if (alvo !== '#') {
        turnoDosInimigos();
    }
    
    if (jogoAtivo) desenhar();
}

/**
 * ESCUTADOR DE EVENTOS (Keypress):
 * É aqui que o programa fica "vivo", esperando as entradas do teclado.
 */
process.stdin.on('keypress', (str, key) => {
    // CTRL+C para fechar o programa a qualquer momento
    if (key.ctrl && key.name === 'c') process.exit();
    
    // Lógica para quando o jogo está pausado (Tela de Game Over)
    if (!jogoAtivo) {
        if (key.name === 'r') reiniciarDoZero();
        if (key.name === 'q') process.exit();
        return;
    }

    // Tecla de Espaço (Pular turno)
    if (key.name === 'space') {
        statusLog = "Voce esperou...";
        turnoDosInimigos();
        if (jogoAtivo) desenhar();
        return;
    }

    // Mapeamento das teclas WASD
    const comandos = { 'w': [0, -1], 's': [0, 1], 'a': [-1, 0], 'd': [1, 0] };
    if (key && comandos[key.name]) {
        mover(comandos[key.name][0], comandos[key.name][1]);
    }
});

// INÍCIO DO PROGRAMA:
reiniciarDoZero();
