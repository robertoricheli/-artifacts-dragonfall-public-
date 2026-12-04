// (1.51.120 Frente B) Sakura + 4 criaturas exclusivas — verificação node NO PACOTE DEPLOY (render-deploy-tmp/).
// Cópia adaptada do check-sakura.mjs (só os imports mudam para o layout flat do deploy).
// Cobre: dados (herói/token/renome), ultimate (validação, aplicação,
// sorteio), bursts (gelo/veneno/brasa/raio, silenciado, 0/1 alvo) e
// o portão da IA (planner). Padrão dos check-*.mjs do lote F.
import { bootDragonfallEngine } from "./lib/df-node-boot.mjs";
import { createInitialMatchState } from "./df-match-init.mjs";
import { getMaxUltimateUses, validateUltimatePlay, applyUltimatePlay } from "./motor/df-ultimate-resolve.js";
import { plan } from "./df-ai-planner.mjs";

bootDragonfallEngine();
const DfRules = globalThis.DfRules;
const DfData = globalThis.DfData;

let pass = 0, fail = 0;
function check(name, cond, extra = "") {
  if (cond) { pass++; console.log("  OK  " + name); }
  else { fail++; console.log("  FAIL " + name + " " + extra); }
}

function baseState() {
  const st = createInitialMatchState({
    heroIds: ["sakura", "euravia"], firstPlayer: 0,
    deckCardNames: ["GAROU", "GRISELDA"],
  });
  st.currentPlayer = 0;
  for (const pl of st.players) { pl.ultimateUses = 0; pl.usedUltimateThisTurn = false; }
  return st;
}
function champ(name, power, extra = {}) {
  return { name, power, currentPower: power, basePower: power, category: "champion",
    abilityType: "constant", uid: "uid-" + name + "-" + Math.random().toString(36).slice(2, 8), ...extra };
}

// --- dados ---
check("herói sakura existe", DfData.heroDefs.some((h) => h.id === "sakura"));
const sakuraHero = DfData.heroDefs.find((h) => h.id === "sakura");
check("ultimate Criatura Mágica / summonMagicCreature",
  sakuraHero?.ultimateName === "Criatura Mágica" && sakuraHero?.ultimateType === "summonMagicCreature",
  JSON.stringify(sakuraHero));
check("4 usos", getMaxUltimateUses("sakura") === 4);
check("4 criaturas definidas", (DfData.sakuraCreatureDefs || []).length === 4);
check("criaturas fora de cardDefs",
  !DfData.cardDefs.some((c) => ["PÉ GRANDE", "LINGUARUDO", "FÊNIX", "DRAGÃO CÚBICO"].includes(c.name)));
check("sakuraTokenDef(PÉ GRANDE) não vira MAGO DE GELO",
  DfData.sakuraTokenDef("PÉ GRANDE")?.name === "PÉ GRANDE"
  && DfData.sakuraTokenDef("PÉ GRANDE")?.onDestroy === "explosaoGelo");
check("sakuraTokenDef(DRAGÃO CÚBICO) não vira DRAGÃO AZUL",
  DfData.sakuraTokenDef("DRAGÃO CÚBICO")?.name === "DRAGÃO CÚBICO"
  && DfData.sakuraTokenDef("DRAGÃO CÚBICO")?.power === 1);
check("tokens Poder 1, constante",
  DfData.sakuraCreatureDefs.every((d) => d.power === 1 && d.abilityType === "constant"));

// --- ultimate ---
const full = baseState();
full.players[0].field = Array.from({ length: 6 }, (_, i) => champ("C" + i, 1));
check("campo cheio -> FIELD_FULL",
  validateUltimatePlay(full, { playerId: 0, heroId: "sakura" })?.code === "FIELD_FULL");
check("campo livre -> aceita",
  validateUltimatePlay(baseState(), { playerId: 0, heroId: "sakura" })?.ok === true);
const applied = applyUltimatePlay(baseState(), { playerId: 0, heroId: "sakura" });
const ev = (applied.events || []).find((e) => e.type === "SAKURA_TOKEN_SUMMON");
check("aplica e emite SAKURA_TOKEN_SUMMON", applied.ok === true && !!ev, JSON.stringify(applied.events?.map((e) => e.type)));
check("token no campo do dono, Poder 1, isToken",
  applied.state.players[0].field.length === 1
  && applied.state.players[0].field[0].currentPower === 1
  && applied.state.players[0].field[0].isToken === true,
  JSON.stringify(applied.state.players[0].field[0]));
check("uso gasto (4 -> 1 restante)", applied.state.players[0].ultimateUses === 1);
check("evento traz cardName + insertIdx + card",
  !!ev?.cardName && ev?.insertIdx === 0 && ev?.card?.name === ev?.cardName, JSON.stringify(ev));
// sorteio cobre os 4 em 40 usos
const seen = new Set();
for (let i = 0; i < 40; i++) {
  const r = applyUltimatePlay(baseState(), { playerId: 0, heroId: "sakura" });
  const e2 = (r.events || []).find((e) => e.type === "SAKURA_TOKEN_SUMMON");
  if (e2?.cardName) seen.add(e2.cardName);
}
check("sorteio cobre os 4 em 40 usos", seen.size === 4, [...seen].join(","));

// --- bursts ---
function burstState(deadDef, foes) {
  const st = baseState();
  const dead = { ...DfData.sakuraTokenDef(deadDef), uid: "uid-dead", currentPower: 1, basePower: 1,
    tapped: false, frozen: false, isToken: true };
  st.players[1].field = foes;
  return { st, dead };
}
const foes2 = [champ("FOE1", 2), champ("FOE2", 2), champ("FOE3", 3)];
let t = burstState("PÉ GRANDE", foes2.map((c) => ({ ...c })));
let b = DfRules.applyOnDestroyBurst(t.st, 0, t.dead, "combat");
check("Pé Grande: 2 alvos, gelo 1 rodada",
  b?.ability === "explosaoGelo" && b.targets.length === 2
  && b.applied.length === 2
  && b.applied.every((a) => { const v = t.st.players[a.p].field[a.i]; return v.frozen === true && v.frozenTurns === 1; }),
  JSON.stringify(b));
t = burstState("LINGUARUDO", foes2.map((c) => ({ ...c })));
b = DfRules.applyOnDestroyBurst(t.st, 0, t.dead, "combat");
check("Linguarudo: 2 alvos envenenados (2 rodadas)",
  b?.ability === "soproVenenoso" && b.applied.length === 2
  && b.applied.every((a) => { const v = t.st.players[a.p].field[a.i]; return v.poisoned === true && v.poisonTurns === 2 && v.poisonedByP === 0; }),
  JSON.stringify(b));
t = burstState("FÊNIX", foes2.map((c) => ({ ...c })));
b = DfRules.applyOnDestroyBurst(t.st, 0, t.dead, "combat");
check("Fênix: 2 alvos Em Chamas (4 rodadas)",
  b?.ability === "queimaBrasa" && b.applied.length === 2
  && b.applied.every((a) => { const v = t.st.players[a.p].field[a.i]; return v.burning === true && v.burningTurns === 4 && v.burningByP === 0; }),
  JSON.stringify(b));
t = burstState("DRAGÃO CÚBICO", foes2.map((c) => ({ ...c })));
b = DfRules.applyOnDestroyBurst(t.st, 0, t.dead, "combat");
check("Dragão Cúbico: 2 reduções pendentes, reason raioDuplo, sem PV",
  b?.ability === "tempestadeEletrica" && (b.pendingReductions || []).length === 2
  && b.pendingReductions.every((r) => r.reason === "raioDuplo" && r.killerP === -1 && r.amount === 1),
  JSON.stringify(b));
// Barreira fora do pool do raio e da brasa
t = burstState("DRAGÃO CÚBICO", [champ("BAR", 2, { barrier: true }), champ("FOE", 2)]);
b = DfRules.applyOnDestroyBurst(t.st, 0, t.dead, "combat");
check("Raio não mira Barreira",
  (b.pendingReductions || []).length === 1 && b.pendingReductions[0].targetName === "FOE", JSON.stringify(b));
t = burstState("FÊNIX", [champ("BAR", 2, { barrier: true }), champ("FOE", 2)]);
b = DfRules.applyOnDestroyBurst(t.st, 0, t.dead, "combat");
check("Brasa não mira Barreira",
  b.applied.length === 1 && b.applied[0].name === "FOE", JSON.stringify(b));
// alvo já envenenado: renova (2 rodadas) em vez de pular
t = burstState("LINGUARUDO", [champ("VELHO", 2, { poisoned: true, poisonTurns: 1, poisonedByP: 0 }), champ("NOVO", 2)]);
b = DfRules.applyOnDestroyBurst(t.st, 0, t.dead, "combat");
check("Linguarudo renova o já-envenenado (turns 1 -> 2)",
  b.applied.length === 2
  && t.st.players[1].field.every((v) => v.poisoned === true && v.poisonTurns === 2),
  JSON.stringify(b));
// silenciado não dispara
t = burstState("PÉ GRANDE", foes2.map((c) => ({ ...c })));
t.dead.silenced = true;
b = DfRules.applyOnDestroyBurst(t.st, 0, t.dead, "combat");
check("silenciado não dispara", b?.ability == null, JSON.stringify(b));
// 1 alvo e 0 alvos
t = burstState("LINGUARUDO", [champ("SÓ", 2)]);
b = DfRules.applyOnDestroyBurst(t.st, 0, t.dead, "combat");
check("1 alvo: afeta só ele", b.applied.length === 1, JSON.stringify(b));
t = burstState("LINGUARUDO", []);
b = DfRules.applyOnDestroyBurst(t.st, 0, t.dead, "combat");
check("0 alvos: sem quebrar", b?.ability === "soproVenenoso" && b.applied.length === 0, JSON.stringify(b));

// --- IA ---
const aiSt = baseState();
aiSt.players[0].hand = [];
aiSt.players[0].deck = [];
aiSt.players[0].actions = 3;
const aiPlan = plan(aiSt, 0);
check("IA planeja a ultimate da Sakura com campo livre",
  aiPlan?.type === "ultimate" && String(aiPlan?.ultAction?.ultimateType || aiPlan?.ultAction?.type || "") === "summonMagicCreature",
  JSON.stringify(aiPlan)?.slice(0, 300));
const aiFull = baseState();
aiFull.players[0].hand = [];
aiFull.players[0].deck = [];
aiFull.players[0].actions = 3;
aiFull.players[0].field = Array.from({ length: 6 }, (_, i) => champ("C" + i, 1));
const aiPlanFull = plan(aiFull, 0);
check("IA não planeja ultimate com campo cheio",
  !(aiPlanFull?.type === "ultimate" && String(aiPlanFull?.ultAction?.ultimateType || "") === "summonMagicCreature"),
  JSON.stringify(aiPlanFull)?.slice(0, 300));

console.log(`check-sakura-deploy node: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
