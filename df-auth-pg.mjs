/**
 * Dragonfall — contas de jogador em PostgreSQL.
 */
import { getPgPool, isPostgresEnabled } from "./df-postgres.mjs";

const AUTH_SCHEMA = `
CREATE TABLE IF NOT EXISTS df_players (
  id UUID PRIMARY KEY,
  email VARCHAR(120) NOT NULL UNIQUE,
  password_salt TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL DEFAULT '',
  password_enc TEXT,
  display_name VARCHAR(32),
  display_name_locked BOOLEAN NOT NULL DEFAULT FALSE,
  avatar_hero_id VARCHAR(32),
  hub_background_id VARCHAR(64),
  custom_decks JSONB,
  xp_total INT NOT NULL DEFAULT 0,
  profile_revision BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS df_players_email ON df_players (email);
-- A busca de login usa LOWER(email) (pgFindPlayerByEmail) — o índice em
-- (email) não serve e o Postgres fazia Seq Scan. Índice funcional.
CREATE INDEX IF NOT EXISTS df_players_email_lower ON df_players (LOWER(email));
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS owned_cards JSONB;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS coins INT NOT NULL DEFAULT 0;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS market_state JSONB;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS collection_epoch INT NOT NULL DEFAULT 0;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS owned_heroes JSONB;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS journey_claimed JSONB;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS redeemed_codes JSONB;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS dev_unlock_all BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS language VARCHAR(8);
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS ach_stats JSONB;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS ach_claimed JSONB;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS ach_showcase JSONB;
-- Customização por conta (1.51.70): cor/moldura do avatar e fundo de
-- batalha. Contas antigas ficam NULL (ausente) até o primeiro PATCH.
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS avatar_color TEXT;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS avatar_frame TEXT;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS battle_bg TEXT;
-- Perfil do Jogador (2026-11-25): diamantes e fundo do perfil. O rank
-- da temporada vive em df_rank_players (df-rank.mjs) e é exposto no
-- /auth/me via rankPublic(); as colunas rank_* abaixo existem para
-- consulta/administração e NÃO são a fonte do rank exibido.
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS diamonds INT NOT NULL DEFAULT 0;
-- Slots de baralho e trocas de nome (1.51.124, item 8): deck_slots
-- (1..5, 1 = só o slot 1 editável), name_changes (trocas compradas
-- e ainda não usadas) e name_change_purchases (compras feitas —
-- base do preço da escada 10/30/50...). Contas antigas leem
-- 1/0/0: o item vale para todos desde já, sem migração (item 9).
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS deck_slots INT NOT NULL DEFAULT 1;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS name_changes INT NOT NULL DEFAULT 0;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS name_change_purchases INT NOT NULL DEFAULT 0;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS profile_bg TEXT;
-- País do jogador (1.51.103 item 2, frente F2): ISO 3166-1 alpha-3
-- maiúsculo ("BRA"); NULL = não escolhido. Contas antigas ficam NULL.
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS country VARCHAR(3);
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS rank_tier TEXT;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS rank_level INT;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS rank_best_tier TEXT;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS rank_best_level INT;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS placement_done BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS placement_wins INT NOT NULL DEFAULT 0;
-- Migração 2026-11-12-01 (Fase 1 multiplayer — login com Google).
-- Testada na cópia local do backup antes do deploy; reversível (ver
-- migrations/2026-11-12-01-google-auth.sql). Contas existentes ficam
-- provider='email' pelo DEFAULT; google_sub NULL até vincularem o Google.
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS google_sub TEXT;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS provider TEXT NOT NULL DEFAULT 'email';
-- (1.51.112) flag one-shot da migração de renomes (baralhos + coleção).
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS renames_151112 INT NOT NULL DEFAULT 0;
-- (1.51.122 item 5, F-ARSENAL20) flag one-shot da migração do arsenal de 20.
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS arsenal_151122 INT NOT NULL DEFAULT 0;
-- Cosméticos (1.51.113): posse e equipagem. Contas antigas ficam NULL
-- (ausente) até a primeira escrita; a leitura normaliza para []/{}/null.
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS owned_skins JSONB;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS owned_frames JSONB;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS equipped_skin JSONB;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS equipped_frame TEXT;
-- Volume de musica e efeitos (1.51.122 item 14, F-AUDIO): 0-100, padrao 50.
-- Contas antigas ficam 50 pelo DEFAULT.
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS music_volume INT NOT NULL DEFAULT 50;
ALTER TABLE df_players ADD COLUMN IF NOT EXISTS sfx_volume INT NOT NULL DEFAULT 50;
CREATE UNIQUE INDEX IF NOT EXISTS df_players_google_sub_key ON df_players (google_sub);
CREATE TABLE IF NOT EXISTS df_sessions (
  token TEXT PRIMARY KEY,
  player_id UUID NOT NULL REFERENCES df_players(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL
);
-- Login em 1 dispositivo só (1.51.70, item 7): identifica o aparelho dono
-- da sessão para avisar o aparelho antigo quando outro logar na conta.
-- ALTER ... IF NOT EXISTS = migração automática no boot, sem script manual.
ALTER TABLE df_sessions ADD COLUMN IF NOT EXISTS device_id TEXT;
ALTER TABLE df_sessions ADD COLUMN IF NOT EXISTS device_label TEXT;
ALTER TABLE df_sessions ADD COLUMN IF NOT EXISTS created_at BIGINT;
CREATE INDEX IF NOT EXISTS df_sessions_player ON df_sessions (player_id);
CREATE INDEX IF NOT EXISTS df_sessions_expires ON df_sessions (expires_at);
CREATE TABLE IF NOT EXISTS df_display_names (
  name_key VARCHAR(32) PRIMARY KEY,
  player_id UUID NOT NULL UNIQUE REFERENCES df_players(id) ON DELETE CASCADE
);
-- Recuperação de senha por link (1.51.68): token guardado como hash SHA-256,
-- expiração em 1 h e uso único (used_at). A senha atual NÃO é invalidada ao
-- pedir o reset — só muda quando o jogador cria a nova pelo link.
CREATE TABLE IF NOT EXISTS df_password_resets (
  token_hash TEXT PRIMARY KEY,
  player_id UUID NOT NULL REFERENCES df_players(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL,
  used_at BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS df_password_resets_player ON df_password_resets (player_id);
CREATE INDEX IF NOT EXISTS df_password_resets_expires ON df_password_resets (expires_at);
`;

function rowToPlayer(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    passwordSalt: row.password_salt,
    passwordHash: row.password_hash,
    passwordEnc: row.password_enc,
    displayName: row.display_name,
    displayNameLocked: !!row.display_name_locked,
    googleSub: row.google_sub ?? null,
    provider: row.provider ?? "email",
    avatarHeroId: row.avatar_hero_id,
    hubBackgroundId: row.hub_background_id,
    customDecks: row.custom_decks ?? null,
    xpTotal: row.xp_total ?? 0,
    ownedCards: row.owned_cards ?? null,
    coins: row.coins ?? 0,
    market: row.market_state ?? null,
    collectionEpoch: row.collection_epoch ?? 0,
    ownedHeroes: row.owned_heroes ?? null,
    claimedLevels: row.journey_claimed ?? null,
    redeemedCodes: row.redeemed_codes ?? null,
    devUnlockAll: !!row.dev_unlock_all,
    language: row.language ?? null,
    achStats: row.ach_stats ?? null,
    achClaimed: row.ach_claimed ?? null,
    achShowcase: row.ach_showcase ?? null,
    avatarColor: row.avatar_color ?? null,
    avatarFrame: row.avatar_frame ?? null,
    battleBg: row.battle_bg ?? null,
    diamonds: row.diamonds ?? 0,
    profileBg: row.profile_bg ?? null,
    rankTier: row.rank_tier ?? null,
    rankLevel: row.rank_level ?? null,
    rankBestTier: row.rank_best_tier ?? null,
    rankBestLevel: row.rank_best_level ?? null,
    placementDone: !!row.placement_done,
    country: row.country ?? null,
    placementWins: row.placement_wins ?? 0,
    renames151112: Number(row.renames_151112 ?? 0),
    arsenal151122: Number(row.arsenal_151122 ?? 0),
    ownedSkins: row.owned_skins ?? null,
    ownedFrames: row.owned_frames ?? null,
    equippedSkin: row.equipped_skin ?? null,
    equippedFrame: row.equipped_frame ?? null,
    // Slots de baralho e trocas de nome (1.51.124, item 8).
    deckSlots: Number(row.deck_slots ?? 1),
    nameChanges: Number(row.name_changes ?? 0),
    nameChangePurchases: Number(row.name_change_purchases ?? 0),
    // Volume (1.51.122 item 14, F-AUDIO): 0-100, padrao 50.
    musicVolume: row.music_volume ?? 50,
    sfxVolume: row.sfx_volume ?? 50,
    profileRevision: Number(row.profile_revision ?? 0),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  };
}

function playerToRow(p) {
  return [
    p.id,
    p.email,
    p.passwordSalt || "",
    p.passwordHash || "",
    p.passwordEnc ?? null,
    p.displayName ?? null,
    !!p.displayNameLocked,
    p.googleSub ?? null,
    p.provider ?? "email",
    p.avatarHeroId ?? null,
    p.hubBackgroundId ?? null,
    p.customDecks != null ? JSON.stringify(p.customDecks) : null,
    p.xpTotal ?? 0,
    Number(p.profileRevision ?? 0),
    p.createdAt || new Date().toISOString(),
    p.ownedCards != null ? JSON.stringify(p.ownedCards) : null,
    p.coins ?? 0,
    p.market != null ? JSON.stringify(p.market) : null,
    p.collectionEpoch ?? 0,
    p.ownedHeroes != null ? JSON.stringify(p.ownedHeroes) : null,
    p.claimedLevels != null ? JSON.stringify(p.claimedLevels) : null,
    p.redeemedCodes != null ? JSON.stringify(p.redeemedCodes) : null,
    !!p.devUnlockAll,
    p.language ?? null,
    p.achStats != null ? JSON.stringify(p.achStats) : null,
    p.achClaimed != null ? JSON.stringify(p.achClaimed) : null,
    p.achShowcase != null ? JSON.stringify(p.achShowcase) : null,
    p.avatarColor ?? null,
    p.avatarFrame ?? null,
    p.battleBg ?? null,
    p.diamonds ?? 0,
    p.profileBg ?? null,
    p.rankTier ?? null,
    p.rankLevel ?? null,
    p.rankBestTier ?? null,
    p.rankBestLevel ?? null,
    !!p.placementDone,
    p.placementWins ?? 0,
    p.country ?? null,
    Number(p.renames151112 ?? 0),
    p.ownedSkins != null ? JSON.stringify(p.ownedSkins) : null,
    p.ownedFrames != null ? JSON.stringify(p.ownedFrames) : null,
    p.equippedSkin != null ? JSON.stringify(p.equippedSkin) : null,
    p.equippedFrame ?? null,
    // Volume (1.51.122 item 14, F-AUDIO): 0-100, padrao 50.
    p.musicVolume ?? 50,
    p.sfxVolume ?? 50,
    // (1.51.122 item 5, F-ARSENAL20) flag one-shot do arsenal de 20.
    Number(p.arsenal151122 ?? 0),
  ];
}

export async function initAuthPgSchema() {
  const pool = getPgPool();
  if (!pool) return false;
  await pool.query(AUTH_SCHEMA);
  return true;
}

export async function pgFindPlayerByEmail(email) {
  const pool = getPgPool();
  if (!pool) return null;
  const res = await pool.query(
    "SELECT * FROM df_players WHERE LOWER(email) = LOWER($1) LIMIT 1",
    [email],
  );
  return rowToPlayer(res.rows[0]);
}

export async function pgGetPlayerById(id) {
  const pool = getPgPool();
  if (!pool || !id) return null;
  const res = await pool.query("SELECT * FROM df_players WHERE id = $1 LIMIT 1", [id]);
  return rowToPlayer(res.rows[0]);
}

export async function pgFindPlayerByGoogleSub(sub) {
  const pool = getPgPool();
  if (!pool || !sub) return null;
  const res = await pool.query("SELECT * FROM df_players WHERE google_sub = $1 LIMIT 1", [sub]);
  return rowToPlayer(res.rows[0]);
}

export async function pgInsertPlayer(player) {
  const pool = getPgPool();
  if (!pool) throw new Error("PG_UNAVAILABLE");
  const vals = playerToRow(player);
  await pool.query(
    `INSERT INTO df_players
      (id, email, password_salt, password_hash, password_enc, display_name, display_name_locked,
       google_sub, provider,
       avatar_hero_id, hub_background_id, custom_decks, xp_total, profile_revision, created_at,
       owned_cards, coins, market_state, collection_epoch, owned_heroes, journey_claimed,
       redeemed_codes, dev_unlock_all, language, ach_stats, ach_claimed, ach_showcase,
       avatar_color, avatar_frame, battle_bg,
       diamonds, profile_bg, rank_tier, rank_level, rank_best_tier, rank_best_level,
       placement_done, placement_wins, country, renames_151112,
       owned_skins, owned_frames, equipped_skin, equipped_frame,
        music_volume, sfx_volume, arsenal_151122)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14,$15::timestamptz,$16::jsonb,$17,$18::jsonb,$19,$20::jsonb,$21::jsonb,$22::jsonb,$23,$24,$25::jsonb,$26::jsonb,$27::jsonb,$28,$29,$30,$31,$32,$33,$34,$35,$36,$37,$38,$39,$40,$41::jsonb,$42::jsonb,$43::jsonb,$44,$45,$46,$47)`,
    vals,
  );
  return pgGetPlayerById(player.id);
}

export async function pgUpdatePlayer(player, { expectedRevision } = {}) {
  const pool = getPgPool();
  if (!pool) throw new Error("PG_UNAVAILABLE");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const cur = await client.query(
      "SELECT profile_revision FROM df_players WHERE id = $1 FOR UPDATE",
      [player.id],
    );
    if (!cur.rows[0]) {
      await client.query("ROLLBACK");
      return { ok: false, error: "NOT_FOUND" };
    }
    const currentRev = Number(cur.rows[0].profile_revision ?? 0);
    if (expectedRevision != null && Number(expectedRevision) !== currentRev) {
      const fresh = await pgGetPlayerById(player.id);
      await client.query("ROLLBACK");
      return { ok: false, error: "PROFILE_CONFLICT", player: fresh };
    }
    const nextRev = currentRev + 1;
    await client.query(
      `UPDATE df_players SET
        email = $2, password_salt = $3, password_hash = $4, password_enc = $5,
        display_name = $6, display_name_locked = $7, avatar_hero_id = $8,
        hub_background_id = $9, custom_decks = $10::jsonb, xp_total = $11,
        profile_revision = $12, owned_cards = $13::jsonb, coins = $14,
        market_state = $15::jsonb, collection_epoch = $16, owned_heroes = $17::jsonb,
        journey_claimed = $18::jsonb, redeemed_codes = $19::jsonb, dev_unlock_all = $20,
        language = $21, ach_stats = $22::jsonb, ach_claimed = $23::jsonb, ach_showcase = $24::jsonb,
        google_sub = $25, provider = $26,
        avatar_color = $27, avatar_frame = $28, battle_bg = $29,
        diamonds = $30, profile_bg = $31, rank_tier = $32, rank_level = $33,
        rank_best_tier = $34, rank_best_level = $35, placement_done = $36,
        placement_wins = $37, country = $38, renames_151112 = $39,
        owned_skins = $40::jsonb, owned_frames = $41::jsonb,
        equipped_skin = $42::jsonb, equipped_frame = $43,
        music_volume = $44, sfx_volume = $45, arsenal_151122 = $46,
        deck_slots = $47, name_changes = $48, name_change_purchases = $49,
        updated_at = NOW()
       WHERE id = $1`,
      [
        player.id,
        player.email,
        player.passwordSalt || "",
        player.passwordHash || "",
        player.passwordEnc ?? null,
        player.displayName ?? null,
        !!player.displayNameLocked,
        player.avatarHeroId ?? null,
        player.hubBackgroundId ?? null,
        player.customDecks != null ? JSON.stringify(player.customDecks) : null,
        player.xpTotal ?? 0,
        nextRev,
        player.ownedCards != null ? JSON.stringify(player.ownedCards) : null,
        player.coins ?? 0,
        player.market != null ? JSON.stringify(player.market) : null,
        player.collectionEpoch ?? 0,
        player.ownedHeroes != null ? JSON.stringify(player.ownedHeroes) : null,
        player.claimedLevels != null ? JSON.stringify(player.claimedLevels) : null,
        player.redeemedCodes != null ? JSON.stringify(player.redeemedCodes) : null,
        !!player.devUnlockAll,
        player.language ?? null,
        player.achStats != null ? JSON.stringify(player.achStats) : null,
        player.achClaimed != null ? JSON.stringify(player.achClaimed) : null,
        player.achShowcase != null ? JSON.stringify(player.achShowcase) : null,
        player.googleSub ?? null,
        player.provider ?? "email",
        player.avatarColor ?? null,
        player.avatarFrame ?? null,
        player.battleBg ?? null,
        player.diamonds ?? 0,
        player.profileBg ?? null,
        player.rankTier ?? null,
        player.rankLevel ?? null,
        player.rankBestTier ?? null,
        player.rankBestLevel ?? null,
        !!player.placementDone,
        player.placementWins ?? 0,
        player.country ?? null,
        Number(player.renames151112 ?? 0),
        player.ownedSkins != null ? JSON.stringify(player.ownedSkins) : null,
        player.ownedFrames != null ? JSON.stringify(player.ownedFrames) : null,
        player.equippedSkin != null ? JSON.stringify(player.equippedSkin) : null,
        player.equippedFrame ?? null,
        // Volume (1.51.122 item 14, F-AUDIO): 0-100, padrao 50.
        player.musicVolume ?? 50,
        player.sfxVolume ?? 50,
        // (1.51.122 item 5, F-ARSENAL20) flag one-shot do arsenal de 20.
        Number(player.arsenal151122 ?? 0),
        // Slots de baralho e trocas de nome (1.51.124, item 8).
        Math.min(5, Math.max(1, Number(player.deckSlots ?? 1) | 0)),
        Math.max(0, Number(player.nameChanges ?? 0) | 0),
        Math.max(0, Number(player.nameChangePurchases ?? 0) | 0),
      ],
    );
    await client.query("COMMIT");
    player.profileRevision = nextRev;
    return { ok: true, player: await pgGetPlayerById(player.id) };
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

export async function pgCreateSession(playerId, token, expiresAt, device = {}) {
  const pool = getPgPool();
  if (!pool) throw new Error("PG_UNAVAILABLE");
  await pool.query(
    "INSERT INTO df_sessions (token, player_id, expires_at, device_id, device_label, created_at) VALUES ($1, $2, $3, $4, $5, $6)",
    [
      token,
      playerId,
      expiresAt,
      typeof device.deviceId === "string" ? device.deviceId : null,
      typeof device.deviceLabel === "string" ? device.deviceLabel : null,
      Number.isFinite(device.createdAt) ? device.createdAt : Date.now(),
    ],
  );
}

/**
 * Login em 1 dispositivo só (1.51.70, item 7): apaga TODAS as sessões da
 * conta, exceto a do token informado (null = apaga todas). Devolve
 * quantas sessões foram revogadas.
 */
export async function pgRevokePlayerSessionsExcept(playerId, keepTokenHash = null) {
  const pool = getPgPool();
  if (!pool || !playerId) return 0;
  const res = await pool.query(
    "DELETE FROM df_sessions WHERE player_id = $1 AND ($2::text IS NULL OR token <> $2)",
    [playerId, keepTokenHash],
  );
  return res.rowCount | 0;
}

/** Existe alguma sessão com este hash (mesmo expirada)? Distingue sessão
 *  revogada (linha apagada) de sessão expirada (linha presente) no /auth/me. */
export async function pgSessionExists(tokenHash) {
  const pool = getPgPool();
  if (!pool || !tokenHash) return false;
  const res = await pool.query("SELECT 1 FROM df_sessions WHERE token = $1 LIMIT 1", [tokenHash]);
  return !!res.rows[0];
}

export async function pgDeleteSession(token) {
  const pool = getPgPool();
  if (!pool) return;
  await pool.query("DELETE FROM df_sessions WHERE token = $1", [token]);
}

export async function pgPruneSessions() {
  const pool = getPgPool();
  if (!pool) return;
  await pool.query("DELETE FROM df_sessions WHERE expires_at < $1", [Date.now()]);
}

export async function pgAuthPlayerFromToken(tokenHash) {
  const pool = getPgPool();
  if (!pool || !tokenHash) return null;
  const res = await pool.query(
    `SELECT p.* FROM df_sessions s
     JOIN df_players p ON p.id = s.player_id
     WHERE s.token = $1 AND s.expires_at >= $2
     LIMIT 1`,
    [tokenHash, Date.now()],
  );
  return rowToPlayer(res.rows[0]);
}

export async function pgGetDisplayNameOwner(nameKey) {
  const pool = getPgPool();
  if (!pool) return null;
  const res = await pool.query(
    "SELECT player_id FROM df_display_names WHERE name_key = $1 LIMIT 1",
    [nameKey],
  );
  return res.rows[0]?.player_id || null;
}

export async function pgSetDisplayName(playerId, oldKey, newKey) {
  const pool = getPgPool();
  if (!pool) throw new Error("PG_UNAVAILABLE");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (oldKey) {
      await client.query("DELETE FROM df_display_names WHERE name_key = $1 AND player_id = $2", [
        oldKey,
        playerId,
      ]);
    }
    if (newKey) {
      const ins = await client.query(
        `INSERT INTO df_display_names (name_key, player_id) VALUES ($1, $2)
         ON CONFLICT (name_key) DO NOTHING
         RETURNING player_id`,
        [newKey, playerId],
      );
      if (!ins.rows[0]) {
        const owner = await client.query(
          "SELECT player_id FROM df_display_names WHERE name_key = $1 LIMIT 1",
          [newKey],
        );
        if (owner.rows[0]?.player_id && owner.rows[0].player_id !== playerId) {
          await client.query("ROLLBACK");
          throw new Error("NAME_TAKEN");
        }
      }
    }
    await client.query("COMMIT");
  } catch (e) {
    try { await client.query("ROLLBACK"); } catch (_) { /* */ }
    throw e;
  } finally {
    client.release();
  }
}

/** Mantém no máximo `keep` sessões mais recentes do jogador. */
export async function pgPrunePlayerSessions(playerId, keep = 7) {
  const pool = getPgPool();
  if (!pool || !playerId) return;
  await pool.query(
    `DELETE FROM df_sessions
     WHERE player_id = $1
       AND token NOT IN (
         SELECT token FROM df_sessions
         WHERE player_id = $1
         ORDER BY expires_at DESC
         LIMIT $2
       )`,
    [playerId, Math.max(0, keep | 0)],
  );
}

/** Recuperação de senha por link (1.51.68). Token cru nunca é persistido. */
export async function pgCreatePasswordReset(playerId, tokenHash, expiresAt) {
  const pool = getPgPool();
  if (!pool) throw new Error("PG_UNAVAILABLE");
  await pool.query(
    "INSERT INTO df_password_resets (token_hash, player_id, expires_at) VALUES ($1, $2, $3)",
    [tokenHash, playerId, expiresAt],
  );
}

/**
 * Consome o token de reset de forma atômica: só a primeira chamada com um
 * token válido, não expirado e não usado devolve o player_id (uso único,
 * sem condição de corrida entre duas requisições simultâneas).
 */
export async function pgConsumePasswordReset(tokenHash, now = Date.now()) {
  const pool = getPgPool();
  if (!pool) throw new Error("PG_UNAVAILABLE");
  const res = await pool.query(
    `UPDATE df_password_resets SET used_at = $2
     WHERE token_hash = $1 AND used_at IS NULL AND expires_at >= $2
     RETURNING player_id`,
    [tokenHash, now],
  );
  return res.rows[0]?.player_id || null;
}

export async function pgPrunePasswordResets(now = Date.now()) {
  const pool = getPgPool();
  if (!pool) return;
  await pool.query(
    "DELETE FROM df_password_resets WHERE expires_at < $1 OR used_at IS NOT NULL",
    [now],
  );
}

/** Upsert player + optional display name (migration). */export async function pgUpsertPlayerFromJson(player, displayNameKey) {
  const pool = getPgPool();
  if (!pool) throw new Error("PG_UNAVAILABLE");
  const existing = await pgGetPlayerById(player.id);
  if (existing) {
    const merged = { ...existing, ...player, profileRevision: existing.profileRevision };
    const r = await pgUpdatePlayer(merged);
    if (!r.ok) throw new Error(r.error || "UPDATE_FAILED");
    if (displayNameKey) await pgSetDisplayName(player.id, null, displayNameKey);
    return r.player;
  }
  await pgInsertPlayer({
    ...player,
    profileRevision: player.profileRevision ?? 0,
  });
  if (displayNameKey) await pgSetDisplayName(player.id, null, displayNameKey);
  return pgGetPlayerById(player.id);
}

export async function pgUpsertSession(token, playerId, expiresAt) {
  const pool = getPgPool();
  if (!pool) return;
  if (expiresAt < Date.now()) return;
  await pool.query(
    `INSERT INTO df_sessions (token, player_id, expires_at) VALUES ($1, $2, $3)
     ON CONFLICT (token) DO UPDATE SET player_id = EXCLUDED.player_id, expires_at = EXCLUDED.expires_at`,
    [token, playerId, expiresAt],
  );
}

export function pgEnabled() {
  return isPostgresEnabled();
}
