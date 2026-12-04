/**
 * Diff estrutural de gameState projetado (Fase 5) — patches no remote_action.
 *
 * Formato: { op: "set", path: "players.0.actions", value: ... }
 * path: chaves com índices numéricos (players.0.field).
 */
import { computeStateHash, recordStateHash } from "./df-state-hash.mjs";
const ROOT_KEYS = [
  "started",
  "currentPlayer",
  "playersCount",
  "turnNumber",
  "winPoints",
  "winner",
  "activeTalent",
];

const PLAYER_KEYS = [
  "name",
  "isAI",
  "heroId",
  "vp",
  "actions",
  "skipDraw",
  "skipNextAction",
  "bolhasActive",
  "podridaoHits",
  "podridaoStacks",
  "commandDiscount",
  "ultimateUses",
  "usedUltimateThisTurn",
  "hand",
  "field",
  "deckCount",
  "discard",
  "onEnterUsedThisTurn",
  "lastDestroyedSummon",
  "destroyedChampions",
  "wallActive",
  "necromanciaPending",
];

function stableStringify(v) {
  try {
    return JSON.stringify(v);
  } catch (e) {
    return String(v);
  }
}

function valuesEqual(a, b) {
  if (a === b) return true;
  if (a == null && b == null) return true;
  if (typeof a !== typeof b) return false;
  if (typeof a !== "object") return a === b;
  return stableStringify(a) === stableStringify(b);
}

function pushSet(patches, path, value) {
  patches.push({ op: "set", path, value: value === undefined ? null : value });
}

/**
 * Diff entre dois estados já projetados (fog aplicado).
 * @returns {Array<{op:string,path:string,value:unknown}>}
 */
export function diffProjectedStates(before, after) {
  const patches = [];
  if (!after || typeof after !== "object") return patches;
  if (!before || typeof before !== "object") {
    // Sem base — caller deve enviar full.
    return patches;
  }

  for (const key of ROOT_KEYS) {
    if (!valuesEqual(before[key], after[key])) {
      pushSet(patches, key, after[key] ?? null);
    }
  }

  const bPlayers = before.players || [];
  const aPlayers = after.players || [];
  const n = Math.max(bPlayers.length, aPlayers.length, after.playersCount | 0, 2);
  for (let i = 0; i < n; i++) {
    const bp = bPlayers[i];
    const ap = aPlayers[i];
    if (!ap) {
      if (bp) pushSet(patches, `players.${i}`, null);
      continue;
    }
    if (!bp) {
      pushSet(patches, `players.${i}`, ap);
      continue;
    }
    for (const key of PLAYER_KEYS) {
      if (!valuesEqual(bp[key], ap[key])) {
        pushSet(patches, `players.${i}.${key}`, ap[key] ?? null);
      }
    }
  }

  return patches;
}

/**
 * Aplica patches in-place (mutates target). Retorna target.
 */
export function applyStatePatches(target, patches) {
  if (!target || !Array.isArray(patches)) return target;
  for (const p of patches) {
    if (!p || p.op !== "set" || typeof p.path !== "string") continue;
    setPath(target, p.path, p.value);
  }
  return target;
}

function setPath(obj, path, value) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    const idx = /^\d+$/.test(key) ? Number(key) : key;
    const nextKey = parts[i + 1];
    const nextIsIdx = /^\d+$/.test(nextKey);
    if (cur[idx] == null || typeof cur[idx] !== "object") {
      cur[idx] = nextIsIdx ? [] : {};
    }
    cur = cur[idx];
  }
  const last = parts[parts.length - 1];
  const lastKey = /^\d+$/.test(last) ? Number(last) : last;
  cur[lastKey] = value;
}

export function estimateJsonBytes(value) {
  try {
    return Buffer.byteLength(JSON.stringify(value ?? null), "utf8");
  } catch (e) {
    return 0;
  }
}

/**
 * Decide se patches valem a pena vs full (economia mínima 10%).
 */
export function preferPatches(patches, fullState, opts = {}) {
  if (!Array.isArray(patches) || !patches.length) return false;
  if (patches.length > (opts.maxOps || 80)) return false;
  const fullBytes = estimateJsonBytes(fullState);
  const patchBytes = estimateJsonBytes(patches);
  if (fullBytes <= 0) return false;
  const ratio = opts.maxRatio != null ? opts.maxRatio : 0.9;
  return patchBytes < fullBytes * ratio;
}

/**
 * Monta envelope peer com stateDiff (ou full).
 * Atualiza room._peerProj / room._peerProjSeq.
 * @param {(meta: object) => void} [recordFn] — recordStateDiff opcional
 */
export function attachPeerStateDiff(room, envelope, seat, projectFn, recordFn = null) {
  const auth = envelope?.authoritativeState;
  if (!auth?.players?.length || typeof projectFn !== "function") {
    return envelope;
  }
  const projected = projectFn(auth, seat);
  const seq = envelope.seq | 0;
  // Frente 1 (ALTA 2, 2026-11-24): hash do estado projetado neste seq —
  // vai no stateDiff de cada envelope (full ou patch) e fica no
  // histórico da sala para o cliente conferir (match_ping/state_check).
  const stateHash = computeStateHash(projected);
  recordStateHash(room, seat, seq, stateHash);
  const useDiff = String(process.env.DF_STATE_DIFF || "1") !== "0";
  const actType = envelope?.action?.type;
  // SUMMON/END_TURN/TALENT_START/ABILITY_TARGET: full state — evita peer
  // sem campo por patch dropado. TALENT_START/ABILITY_TARGET: o ramo de patch
  // do cliente nunca faz staging do talento/habilidade remota (t_796/t_932:
  // o pouso de talento e o VFX de SEPARAR não tocavam na tela do oponente).
  // Retomada reativa (broadcastResume): full state — o cliente aplica o
  // estado cheio de forma síncrona (t_865: o patch caía na fila remota
  // atrás da sequência de início de turno e o uso gasto não aparecia).
  const forceFull =
    actType === "SUMMON" ||
    actType === "END_TURN" ||
    actType === "TALENT_START" ||
    actType === "ABILITY_TARGET" ||
    envelope?.forceFullState === true;
  const forceReason = envelope?.forceFullState === true
    ? "force_resume"
    : "force_" + String(actType || "action").toLowerCase();

  if (!room._peerProj) room._peerProj = [null, null];
  if (!room._peerProjSeq) room._peerProjSeq = [0, 0];

  const prev = room._peerProj[seat];
  const prevSeq = room._peerProjSeq[seat] | 0;
  const fullBytes = estimateJsonBytes(projected);
  let out;

  if (forceFull) {
    if (typeof recordFn === "function") {
      recordFn({
        mode: "full",
        reason: forceReason,
        roomCode: room.code,
        seat,
        seq,
        fullBytes,
        patchBytes: fullBytes,
      });
    }
    out = {
      ...envelope,
      authoritativeState: projected,
      stateDiff: { seq, full: true, reason: forceReason, stateHash },
    };
    room._peerProj[seat] = projected;
    room._peerProjSeq[seat] = seq;
    return out;
  }

  if (useDiff && prev && prevSeq > 0 && prevSeq === seq - 1) {
    const patches = diffProjectedStates(prev, projected);
    const patchBytes = estimateJsonBytes(patches);
    if (preferPatches(patches, projected)) {
      if (typeof recordFn === "function") {
        recordFn({
          mode: "patch",
          roomCode: room.code,
          seat,
          seq,
          fullBytes,
          patchBytes,
          ops: patches.length,
        });
      }
      out = {
        ...envelope,
        authoritativeState: null,
        stateDiff: {
          baseSeq: prevSeq,
          seq,
          full: false,
          patches,
          stateHash,
        },
      };
    } else {
      if (typeof recordFn === "function") {
        recordFn({
          mode: "full",
          reason: patches.length ? "not_smaller" : "empty",
          roomCode: room.code,
          seat,
          seq,
          fullBytes,
          patchBytes,
          ops: patches.length,
        });
      }
      out = {
        ...envelope,
        authoritativeState: projected,
        stateDiff: { seq, full: true, reason: patches.length ? "not_smaller" : "empty", stateHash },
      };
    }
  } else {
    if (typeof recordFn === "function") {
      recordFn({
        mode: "full",
        reason: !prev ? "no_base" : "seq_gap",
        roomCode: room.code,
        seat,
        seq,
        fullBytes,
        patchBytes: fullBytes,
      });
    }
    out = {
      ...envelope,
      authoritativeState: projected,
      stateDiff: {
        seq,
        full: true,
        reason: !prev ? "no_base" : "seq_gap",
        stateHash,
      },
    };
  }

  room._peerProj[seat] = projected;
  room._peerProjSeq[seat] = seq;
  return out;
}

/**
 * Frente 1 (MÉDIA 3, 2026-11-24): após um reinício, as bases de patch
 * são rederivadas do gameState atual (no actionSeq): todo cliente que
 * volta recebe o replay completo no join, então a base volta a ser
 * consistente. O guarda de seq_gap continua como rede de segurança.
 */
export function resetPeerProjectionBases(room, projectFn) {
  if (!room?.gameState?.players?.length || typeof projectFn !== "function") return;
  room._peerProj = [null, null];
  room._peerProjSeq = [room.actionSeq | 0, room.actionSeq | 0];
  for (let seat = 0; seat < 2; seat++) {
    try {
      room._peerProj[seat] = projectFn(room.gameState, seat);
      recordStateHash(room, seat, room.actionSeq | 0, computeStateHash(room._peerProj[seat]));
    } catch (e) { /* base fica nula -> próximo envelope é full */ }
  }
}
