/**
 * Dragonfall — coleção de cartas, Moedas e Mercado (lógica pura, rng injetável).
 * Autoridade: o servidor. O cliente só exibe o que estas funções devolvem.
 *
 * (1.51.113) o mercado passa a ter ABAS — cartas | cosmeticos | herois |
 * outros — com o MESMO ciclo global de 20 min (:00/:20/:40 UTC) e
 * contadores de refresh SEPARADOS por aba (escada 1/2/4 moedas, máx. 3
 * por ciclo por aba). A aba cartas mantém o formato antigo no topo do
 * objeto (`cards`/`refreshesUsed`) para leituras antigas não quebrarem;
 * `market.tabs` guarda o estado por aba. Heróis e Outros não têm nada
 * para sortear: ofertas sempre vazias (o refresh nelas é no-op gratuito).
 */

export const MARKET_SIZE = 6;
export const CARD_PRICE = 10;
export const REFRESH_COST = 1;
export const MARKET_ROTATION_MS = 20 * 60 * 1000;
/** Escada de atualização manual dentro de um ciclo: 1ª=1, 2ª=2, 3ª=4 (teto 4). */
export const REFRESH_COSTS = [1, 2, 4];
export const MAX_REFRESHES = 3;
/** Abas do mercado (1.51.113). */
export const MARKET_TABS = Object.freeze(["cartas", "cosmeticos", "herois", "outros"]);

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

/* ================= Cosméticos (1.51.113) =================
 * Catálogo idêntico ao do cliente (scripts/cosmetics_db.gd).
 * id = nome completo minúsculo sem acento, `_` no lugar de espaço.
 * `name` = nome de exibição (conferido com os arquivos de arte).
 * `hero_id` = id CANÔNICO do herói no motor (heroDefs): Frosty é
 * `iceWitch`, Bastion é `ironGuard`, Florisbella é `linguarudo` —
 * NÃO os apelidos "frosty"/"bastion"/"florisbella". A frente de
 * fechamento precisa reconciliar isto com o cosmetics_db.gd do
 * cliente; o servidor normaliza os apelidos na equipagem (df-auth).
 * Preços: skin 20 diamantes; moldura épica 10; moldura mítica 15. */
export const SKIN_PRICE_DIAMONDS = 20;
export const FRAME_PRICE_EPIC_DIAMONDS = 10;
export const FRAME_PRICE_MYTHIC_DIAMONDS = 15;
/** Ofertas de cosméticos por ciclo: 4 skins + 2 molduras. */
export const COSMETICS_SKINS_PER_CYCLE = 4;
export const COSMETICS_FRAMES_PER_CYCLE = 2;

export const SKIN_CATALOG = Object.freeze([
  Object.freeze({ id: "quimera_dos_mares", name: "QUIMERA DOS MARES", hero_id: "quimera", price_diamonds: 20 }),
  Object.freeze({ id: "quimera_celestial", name: "QUIMERA CELESTIAL", hero_id: "quimera", price_diamonds: 20 }),
  Object.freeze({ id: "jekiro_robo", name: "JEKIRO ROBÔ", hero_id: "jekiro", price_diamonds: 20 }),
  Object.freeze({ id: "jekiro_cosmico", name: "JEKIRO CÓSMICO", hero_id: "jekiro", price_diamonds: 20 }),
  Object.freeze({ id: "bastion_ursinho_fofinho", name: "BASTION URSINHO FOFINHO", hero_id: "ironGuard", price_diamonds: 20 }),
  Object.freeze({ id: "bastion_cavaleiro_neon", name: "BASTION CAVALEIRO NEON", hero_id: "ironGuard", price_diamonds: 20 }),
  Object.freeze({ id: "diablos_astro_do_rock", name: "DIABLOS ASTRO DO ROCK", hero_id: "diablos", price_diamonds: 20 }),
  Object.freeze({ id: "diablos_bad_ass", name: "DIABLOS BAD ASS", hero_id: "diablos", price_diamonds: 20 }),
  Object.freeze({ id: "estrelar_natalina", name: "ESTRELAR NATALINA", hero_id: "estrelar", price_diamonds: 20 }),
  Object.freeze({ id: "estrelar_princesa_encantada", name: "ESTRELAR PRINCESA ENCANTADA", hero_id: "estrelar", price_diamonds: 20 }),
  Object.freeze({ id: "frosty_dragao_de_gelo", name: "FROSTY DRAGÃO DE GELO", hero_id: "iceWitch", price_diamonds: 20 }),
  Object.freeze({ id: "frosty_boneco_de_neve", name: "FROSTY BONECO DE NEVE", hero_id: "iceWitch", price_diamonds: 20 }),
  Object.freeze({ id: "euravia_arquimago", name: "EURÁVIA ARQUIMAGO", hero_id: "euravia", price_diamonds: 20 }),
  Object.freeze({ id: "jovem_euravia", name: "JOVEM EURÁVIA", hero_id: "euravia", price_diamonds: 20 }),
  Object.freeze({ id: "florisbella_bombeira", name: "FLORISBELLA BOMBEIRA", hero_id: "linguarudo", price_diamonds: 20 }),
  Object.freeze({ id: "florisbella_amiga_dos_dragoes", name: "FLORISBELLA AMIGA DOS DRAGÕES", hero_id: "linguarudo", price_diamonds: 20 }),
]);

export const FRAME_CATALOG = Object.freeze([
  Object.freeze({ id: "epica_1", name: "FORJA RELUZENTE", rarity: "epica", price_diamonds: 10 }),
  Object.freeze({ id: "epica_2", name: "CORAL", rarity: "epica", price_diamonds: 10 }),
  Object.freeze({ id: "epica_3", name: "PEDRA", rarity: "epica", price_diamonds: 10 }),
  Object.freeze({ id: "epica_4", name: "PRATA CELESTIAL", rarity: "epica", price_diamonds: 10 }),
  Object.freeze({ id: "epica_5", name: "FLORESTA", rarity: "epica", price_diamonds: 10 }),
  Object.freeze({ id: "epica_6", name: "TRIUNFANTE", rarity: "epica", price_diamonds: 10 }),
  Object.freeze({ id: "epica_7", name: "CRISTAL", rarity: "epica", price_diamonds: 10 }),
  Object.freeze({ id: "epica_8", name: "PLATINA", rarity: "epica", price_diamonds: 10 }),
  Object.freeze({ id: "mitica_1", name: "LUNAR", rarity: "mitica", price_diamonds: 15 }),
  Object.freeze({ id: "mitica_2", name: "DOS CAMPEÕES", rarity: "mitica", price_diamonds: 15 }),
]);

/** Oferta pública de uma skin (contrato 1.51.113). */
export function skinOffer(skin) {
  return {
    type: "skin",
    id: skin.id,
    name: skin.name,
    hero_id: skin.hero_id,
    price_diamonds: skin.price_diamonds,
  };
}

/** Oferta pública de uma moldura (contrato 1.51.113). */
export function frameOffer(frame) {
  return {
    type: "frame",
    id: frame.id,
    name: frame.name,
    rarity: frame.rarity,
    price_diamonds: frame.price_diamonds,
  };
}

/** Oferta pública de um cosmético pelo id (skin ou moldura) — null se não existe. */
export function cosmeticOfferById(id) {
  const skin = skinById(id);
  if (skin) return skinOffer(skin);
  const frame = FRAME_CATALOG.find((f) => f.id === id);
  if (frame) return frameOffer(frame);
  return null;
}

export function skinById(id) {
  return SKIN_CATALOG.find((s) => s.id === normalizeSkinId(id)) || null;
}

export function frameById(id) {
  return FRAME_CATALOG.find((f) => f.id === id) || null;
}

/** Id antigo com erro de digitação (1.51.117): "florisbela" com um L.
 * O catálogo certo é "florisbella" (dois Ls, igual ao cliente e ao
 * arquivo de arte). Referências guardadas com o id antigo (posse,
 * equipagem, ofertas do mercado) continuam valendo. */
export const SKIN_ID_ALIASES = Object.freeze({
  florisbela_amiga_dos_dragoes: "florisbella_amiga_dos_dragoes",
});

function normalizeSkinId(id) {
  return SKIN_ID_ALIASES[id] || id;
}

/** Normaliza o id de uma oferta guardada (objeto {id} ou string legada). */
function offerId(o) {
  if (!o) return null;
  if (typeof o === "string") return normalizeSkinId(o);
  if (typeof o === "object" && typeof o.id === "string") return normalizeSkinId(o.id);
  return null;
}

/** Sorteia até `count` itens de um catálogo, fora de `owned` e de `exclude`. */
function rollFromCatalog(catalog, owned, exclude, count, rng) {
  const ownedSet = new Set(owned || []);
  const ex = new Set((exclude || []).filter(Boolean));
  const candidates = catalog.filter((c) => !ownedSet.has(c.id) && !ex.has(c.id));
  return shuffled(candidates, rng).slice(0, count);
}

/**
 * Sorteia até `count` itens de um catálogo, fora de `owned` e de
 * `exclude` (1.51.117): primeiro itens NOVOS (fora do `exclude`),
 * depois itens distintos que sobraram, e por fim REPETE os
 * disponíveis em ciclo até encher `count` — o mercado nunca deixa
 * slot vazio havendo item para comprar. Só devolve null quando NÃO
 * HÁ item disponível (categoria toda possuída).
 */
function fillWithRepeats(catalog, owned, exclude, count, rng) {
  const ownedSet = new Set(owned || []);
  const avail = shuffled(catalog.filter((c) => !ownedSet.has(c.id)), rng);
  if (avail.length === 0) return Array(count).fill(null);
  const ex = new Set((exclude || []).filter(Boolean));
  const out = [];
  for (const c of avail) {
    if (out.length >= count) break;
    if (!ex.has(c.id)) out.push(c);
  }
  for (const c of avail) {
    if (out.length >= count) break;
    if (!out.includes(c)) out.push(c);
  }
  let i = 0;
  while (out.length < count) {
    out.push(avail[i % avail.length]);
    i++;
  }
  return out;
}

/**
 * Sorteia as ofertas de cosméticos de um ciclo: 4 skins + 2 molduras,
 * só o que o jogador NÃO possui. As 2 molduras são ALEATÓRIAS entre as
 * 10 (não 1 épica + 1 mítica). `exclude` = ofertas a evitar (ciclo
 * anterior no giro, ofertas atuais no refresh) — aceita objetos de
 * oferta ou ids. (1.51.117) RODÍZIO: quando uma categoria esgota, os
 * slots dela são preenchidos com itens da outra categoria (repetindo
 * os disponíveis); null só quando NÃO HÁ mais nenhum cosmético para
 * comprar. Ordem estável: skins 0–3, molduras 4–5.
 */
export function rollCosmetics(ownedSkins, ownedFrames, exclude, rng = Math.random) {
  const exIds = (exclude || []).map(offerId).filter(Boolean);
  const exSkins = exIds.filter((id) => SKIN_CATALOG.some((s) => s.id === id));
  const exFrames = exIds.filter((id) => FRAME_CATALOG.some((f) => f.id === id));
  const skins = fillWithRepeats(SKIN_CATALOG, ownedSkins, exSkins, COSMETICS_SKINS_PER_CYCLE, rng);
  const frames = fillWithRepeats(FRAME_CATALOG, ownedFrames, exFrames, COSMETICS_FRAMES_PER_CYCLE, rng);
  const offers = skins.map((s) => (s ? skinOffer(s) : null));
  for (const f of frames) offers.push(f ? frameOffer(f) : null);
  // Categoria esgotada: os slots null dela viram itens da outra
  // categoria (rodízio — nunca slot vazio havendo item para comprar).
  for (let i = 0; i < COSMETICS_SKINS_PER_CYCLE; i++) {
    if (offers[i] == null) {
      const [f] = fillWithRepeats(FRAME_CATALOG, ownedFrames, offers.map(offerId), 1, rng);
      offers[i] = f ? frameOffer(f) : null;
    }
  }
  for (let i = COSMETICS_SKINS_PER_CYCLE; i < MARKET_SIZE; i++) {
    if (offers[i] == null) {
      const [s] = fillWithRepeats(SKIN_CATALOG, ownedSkins, offers.map(offerId), 1, rng);
      offers[i] = s ? skinOffer(s) : null;
    }
  }
  return offers;
}

/**
 * (1.51.122 item 5, F-ARSENAL20) Cartas iniciais FIXAS: todo jogador
 * (conta nova ou antiga) tem EXATAMENTE estas 20 cartas. Nada é
 * sorteado — a ordem é a do pedido do Roberto. O pool de cartas do
 * jogo continua inteiro (122 cartas): o que muda é só a POSSE, e as
 * outras 102 são compradas no mercado com moedas (10 cada).
 */
export const STARTER_CARDS = Object.freeze([
  "REI CAVEIRA", "CAVALEIRO DA NOITE", "TIGRE DE GELO", "MAGO DE GELO",
  "WYVERN", "FERAGROSS", "LILITH", "ELEMENTISTA", "COME PEDRA",
  "CROCOLOSSO", "MIRA OCULTA", "VEGA", "FAUNO", "AQUÁRIA", "GAROU",
  "PISTOLEIRA NEON", "BOLA DE FOGO", "ZERO ABSOLUTO", "FORTALECER",
  "INVESTIDA",
]);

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

/** Cartas iniciais: devolve cópia nova da lista fixa (ninguém muta a constante). */
export function starterCards() {
  return [...STARTER_CARDS];
}

/** Baralho 1 = cartas iniciais; baralhos 2..5 vazios. */
export function starterDecks(ownedCards) {
  return Array.from({ length: DECK_COUNT }, (_, i) => {
    const cards = Array(DECK_SLOTS).fill(null);
    if (i === 0) ownedCards.slice(0, DECK_SLOTS).forEach((n, s) => { cards[s] = n; });
    return { name: `Baralho ${i + 1}`, cards };
  });
}

/**
 * Sorteia até `count` cartas NÃO possuídas, fora de `exclude`
 * (1.51.117): primeiro cartas NOVAS (fora do `exclude`), depois as
 * distintas que sobraram, e por fim REPETE as disponíveis em ciclo
 * até encher `count` — com poucas cartas restantes o mercado faz
 * rodízio em vez de deixar slot vazio. Só devolve menos que `count`
 * quando NÃO HÁ carta para comprar (pool 0).
 */
export function rollCards(cardDefs, owned, exclude, count, rng = Math.random) {
  const ownedSet = new Set(owned || []);
  const avail = shuffled(playablePool(cardDefs).filter((c) => !ownedSet.has(c.name)), rng);
  if (avail.length === 0) return [];
  const ex = new Set((exclude || []).filter(Boolean));
  const out = [];
  for (const c of avail) {
    if (out.length >= count) break;
    if (!ex.has(c.name)) out.push(c.name);
  }
  for (const c of avail) {
    if (out.length >= count) break;
    if (!out.includes(c.name)) out.push(c.name);
  }
  let i = 0;
  while (out.length < count) {
    out.push(avail[i % avail.length].name);
    i++;
  }
  return out;
}

function padSlots(names) {
  const cards = names.slice(0, MARKET_SIZE);
  while (cards.length < MARKET_SIZE) cards.push(null);
  return cards;
}

/** Estado vazio de uma aba sem sorteio (heróis / outros). */
function emptyTabState() {
  return { offers: [], refreshesUsed: 0 };
}

function tabsOf(market) {
  return market && typeof market.tabs === "object" && market.tabs !== null ? market.tabs : {};
}

/**
 * Garante ofertas de cosméticos válidas dentro do ciclo: remove o que o
 * jogador já possui ou o que não existe no catálogo (repondo o slot com
 * o mesmo tipo) e completa slots vazios. Devolve { offers, changed }.
 */
export function ensureCosmeticsOffers(offers, ownedSkins, ownedFrames, rng = Math.random) {
  const ownedSkinSet = new Set(ownedSkins || []);
  const ownedFrameSet = new Set(ownedFrames || []);
  let changed = false;
  const out = Array.from({ length: MARKET_SIZE }, (_, i) => {
    const raw = Array.isArray(offers) ? offers[i] : null;
    const id = offerId(raw);
    if (!id) return null;
    const isSkinSlot = i < COSMETICS_SKINS_PER_CYCLE;
    if (isSkinSlot) {
      const s = skinById(id);
      if (!s || ownedSkinSet.has(id)) { changed = true; return null; }
      return skinOffer(s);
    }
    const f = frameById(id);
    if (!f || ownedFrameSet.has(id)) { changed = true; return null; }
    return frameOffer(f);
  });
  for (let i = 0; i < MARKET_SIZE; i++) {
    if (out[i] == null) {
      const isSkinSlot = i < COSMETICS_SKINS_PER_CYCLE;
      const pool = isSkinSlot ? SKIN_CATALOG : FRAME_CATALOG;
      const owned = isSkinSlot ? ownedSkinSet : ownedFrameSet;
      const exclude = out.map(offerId);
      // (1.51.117) RODÍZIO: sem item distinto, repete um disponível
      // do mesmo tipo; com o tipo esgotado, usa o outro tipo.
      const [cand] = fillWithRepeats(pool, [...owned], exclude, 1, rng);
      if (cand) {
        out[i] = isSkinSlot ? skinOffer(cand) : frameOffer(cand);
        changed = true;
        continue;
      }
      const crossPool = isSkinSlot ? FRAME_CATALOG : SKIN_CATALOG;
      const crossOwned = isSkinSlot ? ownedFrameSet : ownedSkinSet;
      const [cross] = fillWithRepeats(crossPool, [...crossOwned], out.map(offerId), 1, rng);
      if (cross) {
        out[i] = isSkinSlot ? frameOffer(cross) : skinOffer(cross);
        changed = true;
      }
    }
  }
  return { offers: out, changed };
}

/**
 * Garante mercado válido: rotação no ciclo global de 20 min (:00/:20/:40 UTC,
 * grátis) e remove cartas já possuídas ou inexistentes (repondo o slot).
 * O mercado é { cards, cycleStart, refreshesUsed, tabs } — `dailyAt` é mantido
 * espelhando `cycleStart` só por compatibilidade com leituras antigas.
 * Mercado legado (só `dailyAt`, sem `cycleStart`): o ciclo dele é o ciclo
 * que contém o `dailyAt`; se for um ciclo passado, sorteia de novo.
 * A virada de ciclo sorteia TODAS as abas juntas (cartas + cosméticos);
 * heróis/outros ficam vazios. `cosmetics` = { ownedSkins, ownedFrames }
 * (aceita o próprio player). Devolve { market, changed }.
 */
export function ensureMarket(market, cardDefs, owned, now = Date.now(), rng = Math.random, cosmetics = {}) {
  const valid = new Set(playablePool(cardDefs).map((c) => c.name));
  const ownedSet = new Set(owned || []);
  const cycleStart = cycleStartFor(now);
  const storedCycle = market && Number.isFinite(market.cycleStart)
    ? market.cycleStart
    : (market && Number.isFinite(market.dailyAt) ? cycleStartFor(market.dailyAt) : null);
  const fresh = !market || !Array.isArray(market.cards) || storedCycle == null
    || storedCycle !== cycleStart;
  const ownedSkins = cosmetics?.ownedSkins || [];
  const ownedFrames = cosmetics?.ownedFrames || [];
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
    cards = padSlots(cards);
    // Cosméticos: mesmo padrão — o giro exclui as ofertas do ciclo
    // anterior (nunca oferece o que já possui).
    const prevOffers = Array.isArray(tabsOf(market).cosmeticos?.offers)
      ? tabsOf(market).cosmeticos.offers : [];
    const offers = rollCosmetics(ownedSkins, ownedFrames, prevOffers, rng);
    return {
      changed: true,
      market: {
        cards,
        cycleStart,
        dailyAt: cycleStart,
        refreshesUsed: 0,
        tabs: {
          cartas: { cards, refreshesUsed: 0 },
          cosmeticos: { offers, refreshesUsed: 0 },
          herois: emptyTabState(),
          outros: emptyTabState(),
        },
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
  // Abas: cartas espelha o topo (legado); cosméticos são validados e
  // repostos; heróis/outros ficam vazios. Mercado legado (sem `tabs`)
  // sorteia os cosméticos do ciclo atual na primeira leitura.
  const tabs = tabsOf(market);
  const cartasTab = tabs.cartas && Array.isArray(tabs.cartas.cards)
    ? { cards, refreshesUsed: Math.max(0, Number(tabs.cartas.refreshesUsed) | 0) }
    : { cards, refreshesUsed };
  if (!tabs.cartas || !Array.isArray(tabs.cartas.cards)) changed = true;
  let cosmeticosTab = tabs.cosmeticos && Array.isArray(tabs.cosmeticos.offers)
    ? {
      offers: tabs.cosmeticos.offers,
      refreshesUsed: Math.max(0, Number(tabs.cosmeticos.refreshesUsed) | 0),
    }
    : { offers: rollCosmetics(ownedSkins, ownedFrames, [], rng), refreshesUsed: 0 };
  if (!tabs.cosmeticos || !Array.isArray(tabs.cosmeticos.offers)) changed = true;
  const ensured = ensureCosmeticsOffers(cosmeticosTab.offers, ownedSkins, ownedFrames, rng);
  if (ensured.changed) { cosmeticosTab = { ...cosmeticosTab, offers: ensured.offers }; changed = true; }
  return {
    changed,
    market: {
      cards,
      cycleStart,
      dailyAt: cycleStart,
      refreshesUsed,
      tabs: {
        cartas: cartasTab,
        cosmeticos: cosmeticosTab,
        herois: emptyTabState(),
        outros: emptyTabState(),
      },
    },
  };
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
  // (1.51.117) RODÍZIO: a carta pode aparecer em mais de um slot —
  // todas as cópias dela saem do mercado ao comprar (nunca oferece
  // carta possuída) e cada uma ganha reposição.
  for (let i = 0; i < cards.length; i++) {
    if (cards[i] !== name) continue;
    cards[i] = null;
    const [replacement] = rollCards(cardDefs, ownedCards, cards, 1, rng);
    cards[i] = replacement || null;
  }
  const cycleStart = Number.isFinite(market.cycleStart)
    ? market.cycleStart
    : cycleStartFor(Number.isFinite(market.dailyAt) ? market.dailyAt : Date.now());
  const tabs = tabsOf(market);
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
      tabs: {
        cartas: { cards, refreshesUsed: Math.max(0, Number(tabs.cartas?.refreshesUsed ?? market.refreshesUsed) | 0) },
        cosmeticos: tabs.cosmeticos || { offers: [], refreshesUsed: 0 },
        herois: tabs.herois || emptyTabState(),
        outros: tabs.outros || emptyTabState(),
      },
    },
  };
}

/**
 * Compra de cosmético (1.51.113): exige a oferta no mercado da aba
 * cosméticos e Diamantes >= preço. Debita DIAMANTES (não moedas) e
 * repõe o slot na hora com outro item do MESMO tipo. Sem diamantes
 * suficientes, recusa SEM debitar (NOT_ENOUGH_DIAMONDS).
 * `state` = { market, ownedSkins, ownedFrames, diamonds }.
 * Devolve { ok, slot, type, diamonds, ownedSkins, ownedFrames, market }.
 */
export function buyCosmetic(state, type, id, rng = Math.random) {
  const market = state?.market;
  const offers = Array.isArray(tabsOf(market).cosmeticos?.offers)
    ? tabsOf(market).cosmeticos.offers
    : [];
  const idx = offers.findIndex((o) => offerId(o) === id);
  if (!id || idx < 0) return { ok: false, error: "NOT_IN_MARKET" };
  const offer = offers[idx];
  const offerType = offer?.type || (skinById(id) ? "skin" : frameById(id) ? "frame" : null);
  if (type !== "skin" && type !== "frame") return { ok: false, error: "BAD_TYPE" };
  if (offerType && offerType !== type) return { ok: false, error: "BAD_TYPE" };
  const catalogEntry = type === "skin" ? skinById(id) : frameById(id);
  if (!catalogEntry) return { ok: false, error: "NOT_IN_MARKET" };
  const ownedSkins = [...(state.ownedSkins || [])];
  const ownedFrames = [...(state.ownedFrames || [])];
  if (type === "skin" && ownedSkins.includes(id)) return { ok: false, error: "ALREADY_OWNED" };
  if (type === "frame" && ownedFrames.includes(id)) return { ok: false, error: "ALREADY_OWNED" };
  const price = catalogEntry.price_diamonds;
  if ((state.diamonds | 0) < price) return { ok: false, error: "NOT_ENOUGH_DIAMONDS" };
  if (type === "skin") ownedSkins.push(id);
  else ownedFrames.push(id);
  const nextOffers = offers.slice();
  const pool = type === "skin" ? SKIN_CATALOG : FRAME_CATALOG;
  const owned = type === "skin" ? ownedSkins : ownedFrames;
  // (1.51.117) RODÍZIO: sem item distinto do mesmo tipo, repete um
  // disponível; com o tipo esgotado, repõe com o outro tipo.
  const replaceSlot = (arr, i) => {
    const [replacement] = fillWithRepeats(pool, owned, arr.map(offerId), 1, rng);
    if (replacement) {
      arr[i] = type === "skin" ? skinOffer(replacement) : frameOffer(replacement);
      return;
    }
    const crossPool = type === "skin" ? FRAME_CATALOG : SKIN_CATALOG;
    const crossOwned = type === "skin" ? ownedFrames : ownedSkins;
    const [cross] = fillWithRepeats(crossPool, crossOwned, arr.map(offerId), 1, rng);
    arr[i] = cross
      ? (type === "skin" ? frameOffer(cross) : skinOffer(cross))
      : null;
  };
  // O item pode aparecer em mais de um slot — todas as cópias dele
  // saem ao comprar (nunca oferece item possuído) e cada uma ganha
  // reposição.
  for (let i = 0; i < nextOffers.length; i++) {
    if (offerId(nextOffers[i]) !== id) continue;
    nextOffers[i] = null;
    replaceSlot(nextOffers, i);
  }
  const cycleStart = Number.isFinite(market.cycleStart)
    ? market.cycleStart
    : cycleStartFor(Number.isFinite(market.dailyAt) ? market.dailyAt : Date.now());
  const tabs = tabsOf(market);
  const cards = Array.isArray(market.cards) ? market.cards : [];
  return {
    ok: true,
    slot: idx,
    type,
    // Moedas não mudam na compra de cosmético (só diamantes).
    coins: Math.max(0, state.coins | 0),
    diamonds: (state.diamonds | 0) - price,
    ownedSkins,
    ownedFrames,
    market: {
      cards,
      cycleStart,
      dailyAt: cycleStart,
      refreshesUsed: Math.max(0, Number(market.refreshesUsed) | 0),
      tabs: {
        cartas: tabs.cartas || { cards, refreshesUsed: Math.max(0, Number(market.refreshesUsed) | 0) },
        cosmeticos: {
          offers: nextOffers,
          refreshesUsed: Math.max(0, Number(tabs.cosmeticos?.refreshesUsed) | 0),
        },
        herois: tabs.herois || emptyTabState(),
        outros: tabs.outros || emptyTabState(),
      },
    },
  };
}

/* ================= Heróis (1.51.120 Frente E) =================
 * Os 3 heróis novos são vendidos SÓ na aba HERÓIS do mercado, por
 * 50 MOEDAS cada, sem sorteio e sem ciclo (sempre os mesmos 3).
 * A compra é de POSSE fixa: debita as moedas e marca o id em
 * ownedHeroes; o mercado volta INTACTO (nada gira, nada repõe).
 * O servidor valida só o id do catálogo — o herói só precisa
 * existir no motor quando for JOGADO (as frentes B/C/D criam os
 * defs; o cliente mostra o def provisório até lá). Se B/C/D usarem
 * ids diferentes em CardDB.HEROES, o fechamento ajusta os dois
 * catálogos juntos. */
export const HERO_PRICE_COINS = 50;
export const HERO_CATALOG = Object.freeze([
  Object.freeze({ id: "sakura", name: "Sakura" }),
  Object.freeze({ id: "caspian", name: "Caspian" }),
  Object.freeze({ id: "galick", name: "Galick" }),
]);

export function heroById(id) {
  return HERO_CATALOG.find((h) => h.id === id) || null;
}

/**
 * Compra de herói (1.51.120): exige o id no catálogo e Moedas >= 50.
 * `state` = { market, ownedHeroes, coins }.
 * Devolve { ok, coins, ownedHeroes, market } (mercado INTACTO) ou
 * { ok:false, error } (NOT_IN_MARKET / ALREADY_OWNED /
 * NOT_ENOUGH_COINS). Sem moedas suficientes, recusa SEM debitar.
 */
export function buyHero(state, id) {
  if (!id || !heroById(id)) return { ok: false, error: "NOT_IN_MARKET" };
  const ownedHeroes = [...(state.ownedHeroes || [])];
  if (ownedHeroes.includes(id)) return { ok: false, error: "ALREADY_OWNED" };
  if ((state.coins | 0) < HERO_PRICE_COINS) return { ok: false, error: "NOT_ENOUGH_COINS" };
  ownedHeroes.push(id);
  return {
    ok: true,
    coins: (state.coins | 0) - HERO_PRICE_COINS,
    ownedHeroes,
    market: state.market,
  };
}

/* ================= Slots de baralho e troca de nome (1.51.124, item 8) =================
 * Ofertas FIXAS da aba OUTROS (não entram no sorteio do mercado):
 * - "Comprar slot de baralho extra": 10 diamantes cada; 1 compra = 2
 *   slots, 2 = 3 slots, até 5. Com 5 slots, recusa (MAX_DECK_SLOTS).
 * - "Editar nome": preço em escada 10/30/50... (10 + 20 x compras
 *   já feitas); cada compra = UMA troca (nameChanges +1).
 * `state` = { market, diamonds, deckSlots, nameChanges,
 * nameChangePurchases }. O mercado NÃO muda (ofertas fixas).
 * Devolvem { ok, coins, diamonds, deckSlots, nameChanges,
 * nameChangePurchases, market } ou { ok:false, error }.
 */
export const DECK_SLOT_PRICE_DIAMONDS = 10;
export const MAX_DECK_SLOTS = 5;
export const NAME_CHANGE_BASE_PRICE = 10;
export const NAME_CHANGE_PRICE_STEP = 20;

export function nameChangePrice(purchases) {
  return NAME_CHANGE_BASE_PRICE + NAME_CHANGE_PRICE_STEP * Math.max(0, Number(purchases) | 0);
}

export function buyDeckSlot(state) {
  const slots = Math.min(MAX_DECK_SLOTS, Math.max(1, Number(state?.deckSlots ?? 1) | 0));
  if (slots >= MAX_DECK_SLOTS) return { ok: false, error: "MAX_DECK_SLOTS" };
  if ((state.diamonds | 0) < DECK_SLOT_PRICE_DIAMONDS) return { ok: false, error: "NOT_ENOUGH_DIAMONDS" };
  return {
    ok: true,
    coins: Math.max(0, state.coins | 0),
    diamonds: (state.diamonds | 0) - DECK_SLOT_PRICE_DIAMONDS,
    deckSlots: slots + 1,
    nameChanges: Math.max(0, Number(state?.nameChanges ?? 0) | 0),
    nameChangePurchases: Math.max(0, Number(state?.nameChangePurchases ?? 0) | 0),
    market: state?.market ?? null,
  };
}

export function buyNameChange(state) {
  const purchases = Math.max(0, Number(state?.nameChangePurchases ?? 0) | 0);
  const price = nameChangePrice(purchases);
  if ((state.diamonds | 0) < price) return { ok: false, error: "NOT_ENOUGH_DIAMONDS" };
  return {
    ok: true,
    coins: Math.max(0, state.coins | 0),
    diamonds: (state.diamonds | 0) - price,
    deckSlots: Math.min(MAX_DECK_SLOTS, Math.max(1, Number(state?.deckSlots ?? 1) | 0)),
    nameChanges: Math.max(0, Number(state?.nameChanges ?? 0) | 0) + 1,
    nameChangePurchases: purchases + 1,
    market: state?.market ?? null,
  };
}

/**
 * Atualizar mercado (manual) de UMA aba (1.51.113): escada 1ª=1, 2ª=2,
 * 3ª=4 moedas, no máximo 3 por ciclo POR ABA; a 4ª tentativa no mesmo
 * ciclo é recusada (MAX_REFRESHES). Se o ciclo virou desde o último
 * mercado, o ciclo novo começa zerado (o ensureMarket do authMarket já
 * teria sorteado, mas aqui também vale). Troca as ofertas da aba,
 * excluindo possuídas (cartas) / possuídos (cosméticos).
 * Abas vazias (herois/outros): nada para sortear — devolve ok com as
 * ofertas vazias, SEM cobrar e SEM gastar refresh (no-op).
 * Devolve { ok, coins, market } ou { ok:false, error }.
 */
export function refreshTabMarket(state, tab, cardDefs, now = Date.now(), rng = Math.random) {
  const t = MARKET_TABS.includes(tab) ? tab : "cartas";
  const cycleStart = cycleStartFor(now);
  const market = state.market || {};
  const tabs = tabsOf(market);
  if (t === "herois" || t === "outros") {
    return {
      ok: true,
      empty: true,
      tab: t,
      coins: Math.max(0, state.coins | 0),
      market: {
        cards: Array.isArray(market.cards) ? market.cards : [],
        cycleStart: Number.isFinite(market.cycleStart) ? market.cycleStart : cycleStart,
        dailyAt: Number.isFinite(market.dailyAt) ? market.dailyAt : cycleStart,
        refreshesUsed: Math.max(0, Number(market.refreshesUsed) | 0),
        tabs: {
          cartas: tabs.cartas || { cards: [], refreshesUsed: 0 },
          cosmeticos: tabs.cosmeticos || { offers: [], refreshesUsed: 0 },
          herois: emptyTabState(),
          outros: emptyTabState(),
        },
      },
    };
  }
  const stored = t === "cartas"
    ? { cycleStart: market.cycleStart, dailyAt: market.dailyAt, refreshesUsed: market.refreshesUsed }
    : tabs[t] || {};
  const storedCycle = Number.isFinite(stored.cycleStart)
    ? stored.cycleStart
    : (Number.isFinite(stored.dailyAt) ? cycleStartFor(stored.dailyAt)
      : (Number.isFinite(market.cycleStart) ? market.cycleStart : null));
  const used = storedCycle === cycleStart ? Math.max(0, Number(stored.refreshesUsed) | 0) : 0;
  if (used >= MAX_REFRESHES) return { ok: false, error: "MAX_REFRESHES" };
  const cost = refreshCostFor(used);
  if ((state.coins | 0) < cost) return { ok: false, error: "NOT_ENOUGH_COINS" };
  const cards = Array.isArray(market.cards) ? market.cards : [];
  if (t === "cartas") {
    const current = market.cards || [];
    let names = rollCards(cardDefs, state.ownedCards, current, MARKET_SIZE, rng);
    if (names.length < MARKET_SIZE) {
      const more = rollCards(cardDefs, state.ownedCards, names, MARKET_SIZE - names.length, rng);
      names = names.concat(more);
    }
    names = padSlots(names);
    return {
      ok: true,
      tab: t,
      coins: (state.coins | 0) - cost,
      market: {
        cards: names,
        cycleStart,
        dailyAt: cycleStart,
        refreshesUsed: used + 1,
        tabs: {
          cartas: { cards: names, refreshesUsed: used + 1 },
          cosmeticos: tabs.cosmeticos || { offers: [], refreshesUsed: 0 },
          herois: tabs.herois || emptyTabState(),
          outros: tabs.outros || emptyTabState(),
        },
      },
    };
  }
  // Cosmeticos: re-sorteia 4 skins + 2 molduras, excluindo as atuais.
  const currentOffers = Array.isArray(tabs.cosmeticos?.offers) ? tabs.cosmeticos.offers : [];
  const offers = rollCosmetics(state.ownedSkins, state.ownedFrames, currentOffers, rng);
  return {
    ok: true,
    tab: t,
    coins: (state.coins | 0) - cost,
    market: {
      cards,
      cycleStart,
      dailyAt: cycleStart,
      refreshesUsed: Math.max(0, Number(market.refreshesUsed) | 0),
      tabs: {
        cartas: tabs.cartas || { cards, refreshesUsed: Math.max(0, Number(market.refreshesUsed) | 0) },
        cosmeticos: { offers, refreshesUsed: used + 1 },
        herois: tabs.herois || emptyTabState(),
        outros: tabs.outros || emptyTabState(),
      },
    },
  };
}

/**
 * Atualizar mercado (manual) — aba cartas (compat: mesma assinatura e
 * mesmo retorno de antes da 1.51.113). Para outras abas, usar
 * refreshTabMarket(state, tab, ...).
 */
export function refreshMarket(state, cardDefs, now = Date.now(), rng = Math.random) {
  return refreshTabMarket(state, "cartas", cardDefs, now, rng);
}
