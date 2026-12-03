/**
 * Estado inicial de partida 1v1 no servidor (mesma lógica que resetState + deckSeed).
 */
import { bootDragonfallEngine } from "./lib/df-node-boot.mjs";

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleInPlace(deck, rand) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
}

function cloneCard(c) {
  return JSON.parse(JSON.stringify(c));
}

function slugName(n) {
  const s = String(n || "carta").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return s || "carta";
}

// uid estável por carta (Lote F, bug #2 — duplo descarte de talento):
// o motor clona o estado por JSON a cada ação (cloneState, df-engine.js),
// então a identidade de referência se perde; o dedupe do clearActive
// (C-B16) só funciona com uid. Sem uid, o talento ia ao descarte 2×.
// O uid NÃO vaza para o oponente: mão/deck adversários são fog
// (projectStateForSeat). O deck é único por nome, então p+nome é único.
function assignDeckUids(deck, p) {
  for (const c of deck || []) {
    if (c && !c.uid) c.uid = `u-p${p}-${slugName(c.name)}`;
  }
}

function buildDecks(state, cardDefs, deckSeed, deckCardNames) {
  const playable = cardDefs.filter((c) => !c.hidden);
  const byName = new Map();
  for (const c of playable) {
    if (!byName.has(c.name)) byName.set(c.name, c);
  }
  const uniqueByName = [...byName.values()];
  // (1.51.112) baralhos antigos usam os nomes pré-renome: resolve pelo
  // cardRenameMap do motor antes do lookup exato; nomes novos passam
  // direto. A dedupe é pelo nome RESOLVIDO (um baralho com AMIGÃO e
  // MECHA DE COMBATE não duplica a carta).
  const { DfData } = bootDragonfallEngine();
  const resolveDeckName = (nm) => {
    const n = String(nm || "").trim();
    if (!n || byName.has(n)) return n;
    const r = DfData?.resolveCardName ? DfData.resolveCardName(n) : n;
    return r || n;
  };

  for (let p = 0; p < state.players.length; p++) {
    const names = Array.isArray(deckCardNames?.[p]) ? deckCardNames[p] : null;
    if (names && names.length >= 10) {
      const deck = [];
      const seen = new Set();
      for (const n of names) {
        const nm = resolveDeckName(n);
        if (!nm || seen.has(nm)) continue;
        const card = byName.get(nm);
        if (!card) continue;
        seen.add(nm);
        deck.push(cloneCard(card));
      }
      if (deck.length >= 10) {
        state.players[p].deck = deck;
        state.players[p].discard = [];
        assignDeckUids(state.players[p].deck, p);
        const seed = deckSeed != null ? (deckSeed + p * 9973) >>> 0 : null;
        if (seed != null) shuffleInPlace(state.players[p].deck, mulberry32(seed));
        else shuffleInPlace(state.players[p].deck, Math.random);
        continue;
      }
    }
    state.players[p].deck = uniqueByName.map(cloneCard);
    state.players[p].discard = [];
    assignDeckUids(state.players[p].deck, p);
    const seed = deckSeed != null ? (deckSeed + p * 9973) >>> 0 : null;
    if (seed != null) shuffleInPlace(state.players[p].deck, mulberry32(seed));
    else shuffleInPlace(state.players[p].deck, Math.random);
  }
}

/**
 * @param {{ heroIds: string[], winPoints?: number, firstPlayer?: number, deckSeed?: number, deckCardNames?: (string[]|null)[], equippedSkins?: (string|null)[] }} opts
 */
export function createInitialMatchState(opts) {
  const { DfData } = bootDragonfallEngine();
  const heroIds = opts.heroIds || [];
  const winPoints = opts.winPoints ?? 15;
  const firstPlayer = opts.firstPlayer ?? 0;
  // (1.51.114) skin equipada por assento (id da skin ou null): vem de
  // startMatchForRoom (a mesma regra do encontro — skin do herói
  // escolhido). Só string não vazia vale; o resto vira null.
  const equippedSkins = Array.isArray(opts.equippedSkins) ? opts.equippedSkins : [];
  const equippedSkinFor = (i) => {
    const s = equippedSkins[i];
    return typeof s === "string" && s ? s : null;
  };

  const state = {
    started: true,
    winner: null,
    currentPlayer: firstPlayer,
    turnNumber: 1,
    playersCount: 2,
    winPoints,
    activeTalent: null,
    players: [],
  };

  for (let i = 0; i < 2; i++) {
    const hero = DfData.heroDefs.find((h) => h.id === heroIds[i]);
    state.players.push({
      name: hero?.name || `Jogador ${i + 1}`,
      isAI: false,
      heroId: heroIds[i] || null,
      heroDef: hero ? cloneCard(hero) : null,
      // (1.51.114) skin equipada do herói deste jogador (ou null).
      equippedSkin: equippedSkinFor(i),
      vp: 0,
      actions: 3,
      hand: [],
      field: [],
      deck: [],
      discard: [],
      skipDraw: false,
      skipNextAction: false,
      ultimateUses: 0,
      usedUltimateThisTurn: false,
      onEnterUsedThisTurn: [],
      lastDestroyedSummon: null,
      destroyedChampions: [],
    });
  }

  buildDecks(state, DfData.cardDefs, opts.deckSeed, opts.deckCardNames);

  for (let p = 0; p < 2; p++) {
    for (let d = 0; d < 4; d++) {
      const card = state.players[p].deck.pop();
      if (card) state.players[p].hand.push(card);
    }
  }

  // (1.51.78 ponto 2) O saque livre do 1º turno NÃO acontece aqui:
  // os dois jogadores saem do match_start com 4 cartas (igual ao
  // offline, que dá 4 e só saca a 5ª depois). A 5ª carta de quem começa
  // é sacada por startMatchForRoom (index.mjs), 1,5 s após o match_start
  // (1,5 s a partir da 1.51.95 D2; os 4,5 s antigos supunham uma contagem
  // de 3 s depois do match_start que não existe no cliente atual)
  // via envelope DRAW_CARD (o cliente já o aplica).
  // A manutenção de início de turno continua (status/PV/refresh do
  // campo vazio); só o saque explícito saiu daqui.
  const { DfRules } = bootDragonfallEngine();
  if (DfRules?.runTurnMaintenance) {
    DfRules.runTurnMaintenance(state, firstPlayer);
  }

  return state;
}
