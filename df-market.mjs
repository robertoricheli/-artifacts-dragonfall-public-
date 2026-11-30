/**
 * Dragonfall — coleção de cartas, Moedas e Mercado (lógica pura, rng injetável).
 * Autoridade: o servidor. O cliente só exibe o que estas funções devolvem.
 */

export const MARKET_SIZE = 6;
export const CARD_PRICE = 10;
export const REFRESH_COST = 1;
export const MARKET_ROTATION_MS = 20 * 60 * 1000;
/** Escada de atualização manual dentro de um ciclo: 1ª=1, 2ª=2, 3ª=4 (teto 4). */
export const REFRESH_COSTS = [1, 2, 4];
export const MAX_REFRESHES = 3;

/** Início do ciclo global (:00/:20/:40 UTC) que contém `now`. */
export function cycleStartFor(now = Date.now()) {
  return Math.floor(now / MARKET_ROTATION_MS) * MARKET_ROTATION_MS;
}

/** Próximo custo da escada para quem já usou `used` atualizações no ciclo. */
export function refreshCostFor(used) {
  const u = Math.max(0, Number(used) | 0);
  return REFRESH_COSTS[Math.min(u, REFRESH_COSTS.length - 1)];
}
export const DECK_SLOTS = 24;
export const DECK_COUNT = 5;

/** Cartas iniciais: 7 Campeões Poder 1, 7 Campeões Poder 2, 5 Talentos, 1 Reação. */
export const STARTER_SHAPE = { champ1: 7, champ2: 7, talent: 5, reaction: 1 };

/** Recompensas por partida (XP + Moedas). */
export const MATCH_REWARDS = {
  ai: { win: { xp: 4, coins: 1 }, lose: { xp: 0, coins: 0 } },
  pvp: { win: { xp: 8, coins: 1 }, lose: { xp: 2, coins: 0 } },
};

export function rewardFor(matchType, outcome) {
  const key = matchType === "pvp" ? "pvp" : "ai";
  const row = MATCH_REWARDS[key][outcome === "win" ? "win" : "lose"];
  return { key, xp: row.xp, coins: row.coins };
}

export function cardKind(c) {
  if (!c) return null;
  if (c.category === "champion") {
    const p = Number(c.power) | 0;
    if (p === 1) return "champ1";
    if (p === 2) return "champ2";
    return "champOther";
  }
  if (c.subcategory === "reaction") return "reaction";
  if (c.category === "talent") return "talent";
  return null;
}

/** Cartas jogáveis únicas por nome (sem tokens `hidden`). */
export function playablePool(cardDefs) {
  const byName = new Map();
  for (const c of cardDefs || []) {
    if (!c || c.hidden || !c.name) continue;
    if (!byName.has(c.name)) byName.set(c.name, c);
  }
  return [...byName.values()];
}

function shuffled(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function rollStarter(cardDefs, rng = Math.random) {
  const pool = playablePool(cardDefs);
  const out = [];
  for (const kind of ["champ1", "champ2", "talent", "reaction"]) {
    const pick = shuffled(pool.filter((c) => cardKind(c) === kind), rng)
      .slice(0, STARTER_SHAPE[kind]);
    for (const c of pick) out.push(c.name);
  }
  return out;
}

/** Baralho 1 = cartas iniciais; baralhos 2..5 vazios. */
export function starterDecks(ownedCards) {
  return Array.from({ length: DECK_COUNT }, (_, i) => {
    const cards = Array(DECK_SLOTS).fill(null);
    if (i === 0) ownedCards.slice(0, DECK_SLOTS).forEach((n, s) => { cards[s] = n; });
    return { name: `Baralho ${i + 1}`, cards };
  });
}

/** Sorteia até `count` cartas NÃO possuídas, fora de `exclude`. */
export function rollCards(cardDefs, owned, exclude, count, rng = Math.random) {
  const ownedSet = new Set(owned || []);
  const ex = new Set((exclude || []).filter(Boolean));
  const candidates = playablePool(cardDefs).filter((c) => !ownedSet.has(c.name) && !ex.has(c.name));
  return shuffled(candidates, rng).slice(0, count).map((c) => c.name);
}

function padSlots(names) {
  const cards = names.slice(0, MARKET_SIZE);
  while (cards.length < MARKET_SIZE) cards.push(null);
  return cards;
}

/**
 * Garante mercado válido: rotação no ciclo global de 20 min (:00/:20/:40 UTC,
 * grátis) e remove cartas já possuídas ou inexistentes (repondo o slot).
 * O mercado é { cards, cycleStart, refreshesUsed } — `dailyAt` é mantido
 * espelhando `cycleStart` só por compatibilidade com leituras antigas.
 * Mercado legado (só `dailyAt`, sem `cycleStart`): o ciclo dele é o ciclo
 * que contém o `dailyAt`; se for um ciclo passado, sorteia de novo.
 * Devolve { market, changed }.
 */
export function ensureMarket(market, cardDefs, owned, now = Date.now(), rng = Math.random) {
  const valid = new Set(playablePool(cardDefs).map((c) => c.name));
  const ownedSet = new Set(owned || []);
  const cycleStart = cycleStartFor(now);
  const storedCycle = market && Number.isFinite(market.cycleStart)
    ? market.cycleStart
    : (market && Number.isFinite(market.dailyAt) ? cycleStartFor(market.dailyAt) : null);
  const fresh = !market || !Array.isArray(market.cards) || storedCycle == null
    || storedCycle !== cycleStart;
  if (fresh) {
    // (1.51.111 F-A) a virada de ciclo traz cartas NOVAS: o sorteio
    // exclui as ofertas do ciclo anterior. Se o monte de cartas que
    // o jogador não tem não der 6 novas, completa com o que houver
    // (mesmo padrão em duas passadas do refreshMarket).
    const prev = Array.isArray(market?.cards) ? market.cards.filter(Boolean) : [];
    let cards = rollCards(cardDefs, owned, prev, MARKET_SIZE, rng);
    if (cards.length < MARKET_SIZE) {
      cards = cards.concat(rollCards(cardDefs, owned, cards, MARKET_SIZE - cards.length, rng));
    }
    return {
      changed: true,
      market: {
        cards: padSlots(cards),
        cycleStart,
        dailyAt: cycleStart,
        refreshesUsed: 0,
      },
    };
  }
  const refreshesUsed = Math.max(0, Number(market.refreshesUsed) | 0);
  let changed = false;
  const cards = padSlots(market.cards.map((n) => (n && valid.has(n) && !ownedSet.has(n) ? n : null)));
  for (let i = 0; i < MARKET_SIZE; i++) {
    if (cards[i] !== (market.cards[i] ?? null)) changed = true;
    if (cards[i] == null) {
      const [n] = rollCards(cardDefs, owned, cards, 1, rng);
      if (n) { cards[i] = n; changed = true; }
    }
  }
  return { changed, market: { cards, cycleStart, dailyAt: cycleStart, refreshesUsed } };
}

/** Compra: exige carta no mercado e Moedas >= preço. Repõe o slot na hora. */
export function buyCard(state, name, cardDefs, rng = Math.random) {
  const market = state.market;
  const idx = market?.cards ? market.cards.indexOf(name) : -1;
  if (!name || idx < 0) return { ok: false, error: "NOT_IN_MARKET" };
  if ((state.ownedCards || []).includes(name)) return { ok: false, error: "ALREADY_OWNED" };
  if ((state.coins | 0) < CARD_PRICE) return { ok: false, error: "NOT_ENOUGH_COINS" };
  const ownedCards = [...(state.ownedCards || []), name];
  const cards = market.cards.slice();
  cards[idx] = null;
  const [replacement] = rollCards(cardDefs, ownedCards, cards, 1, rng);
  cards[idx] = replacement || null;
  const cycleStart = Number.isFinite(market.cycleStart)
    ? market.cycleStart
    : cycleStartFor(Number.isFinite(market.dailyAt) ? market.dailyAt : Date.now());
  return {
    ok: true,
    slot: idx,
    coins: (state.coins | 0) - CARD_PRICE,
    ownedCards,
    market: {
      cards,
      cycleStart,
      dailyAt: cycleStart,
      refreshesUsed: Math.max(0, Number(market.refreshesUsed) | 0),
    },
  };
}

/**
 * Atualizar mercado (manual): escada 1ª=1, 2ª=2, 3ª=4 moedas, no máximo
 * 3 por ciclo; a 4ª tentativa no mesmo ciclo é recusada (MAX_REFRESHES).
 * Se o ciclo virou desde o último mercado, o ciclo novo começa zerado
 * (o ensureMarket do authMarket já teria sorteado, mas aqui também vale).
 * Troca as 6 cartas, excluindo possuídas.
 */
export function refreshMarket(state, cardDefs, now = Date.now(), rng = Math.random) {
  const cycleStart = cycleStartFor(now);
  const stored = state.market || {};
  const storedCycle = Number.isFinite(stored.cycleStart)
    ? stored.cycleStart
    : (Number.isFinite(stored.dailyAt) ? cycleStartFor(stored.dailyAt) : null);
  const used = storedCycle === cycleStart ? Math.max(0, Number(stored.refreshesUsed) | 0) : 0;
  if (used >= MAX_REFRESHES) return { ok: false, error: "MAX_REFRESHES" };
  const cost = refreshCostFor(used);
  if ((state.coins | 0) < cost) return { ok: false, error: "NOT_ENOUGH_COINS" };
  const current = state.market?.cards || [];
  let names = rollCards(cardDefs, state.ownedCards, current, MARKET_SIZE, rng);
  if (names.length < MARKET_SIZE) {
    const more = rollCards(cardDefs, state.ownedCards, names, MARKET_SIZE - names.length, rng);
    names = names.concat(more);
  }
  return {
    ok: true,
    coins: (state.coins | 0) - cost,
    market: { cards: padSlots(names), cycleStart, dailyAt: cycleStart, refreshesUsed: used + 1 },
  };
}
