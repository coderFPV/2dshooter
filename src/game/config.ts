/**
 * Central tuning config for the MOBA + FPS + horror-survival match prototype.
 *
 * EVERYTHING gameplay-tunable lives here. All durations are in SECONDS, all
 * distances in Babylon world units. Adjust freely — every value is annotated
 * with `// tune` where it is meant to be experimented with.
 */
export const CONFIG = {
  // ---- Health (HP) ----
  playerHp: 100, // tune
  towerHp: 1000, // tune
  baseHp: 2500, // tune
  minionHp: 100, // tune
  zombieHp: 80, // tune (Phase 3)

  // ---- Damage ----
  zombieDamage: 10, // tune (Phase 3)
  minionDamage: 10, // tune — per minion attack
  towerDamage: 25, // tune — per tower shot
  playerBulletDamage: 50, // tune — hitscan damage per bullet

  // ---- Attack cadence (seconds between attacks) ----
  minionAttackIntervalSec: 1.0, // tune
  towerAttackIntervalSec: 1.0, // tune

  // ---- Ranges (world units) ----
  towerRange: 16, // tune
  minionAttackRange: 3, // tune — how close before a minion stops to attack
  minionAggroRange: 8, // tune — how far a minion notices an enemy

  // ---- Spawning ----
  minionWaveIntervalSec: 20, // tune — DAY minion waves
  minionsPerWave: 4, // tune
  zombieWaveIntervalNightSec: 15, // tune (Phase 3)
  zombiesPerWaveBase: 4, // tune (Phase 3)

  // ---- Phase durations (short TEST timings) ----
  dayDurationSec: 90, // tune
  nightDurationSec: 60, // tune

  // ---- World threat (0..100) ----
  worldThreatMax: 100, // tune
  worldThreatPerNight: 10, // tune (Phase 2)
  worldThreatTowerFall: 10, // tune (Phase 2)
  worldThreatNestSurvived: 5, // tune (Phase 2/3)
  apocalypseDurationSec: 90, // tune (Phase 2) — countdown to world-win once threat maxes
  zombieDifficultyPerNight: 0.35, // tune (Phase 2) — +35% zombie strength per night
  apocalypseDifficultyMultiplier: 2.0, // tune (Phase 2)

  // ---- Movement (world units / second) ----
  minionSpeed: 4, // tune
  zombieSpeed: 3, // tune (Phase 3)

  // ---- Lane / arena geometry (world units) ----
  laneLength: 120, // tune — distance between the two bases (runs along +Z)
  laneWidth: 14, // tune — playable corridor width (X)
  towerLaneFraction: 0.28, // tune — tower distance from its own base (0=at base, 0.5=mid)

  // ---- Zombie behaviour (Phase 3) ----
  zombieAttackRange: 2.5, // tune
  zombieAttackIntervalSec: 1.0, // tune
  zombieAggroScanRange: 22, // tune — how far a zombie scans for threat targets

  // ---- Aggro threat weights (Phase 3) ----
  threatPerShot: 6, // tune — player shooting (dynamic, decays)
  threatNoisePerSec: 12, // tune — holding Shift to make noise / bait the horde
  threatProximityPerSec: 4, // tune — accrued while standing near zombies
  threatProximityRange: 10, // tune
  threatTowerFire: 3, // tune — tower firing (dynamic)
  threatDecayPerSec: 4, // tune — how fast dynamic threat fades
  threatBaseDay: 1, // tune — base passive threat (day)
  threatBaseNight: 8, // tune — base passive threat (night) — draws the horde
  threatTowerPassive: 4, // tune
  threatMinion: 2, // tune — minions are low priority
  threatPlayerBase: 3, // tune — baseline player threat
  threatDistanceWeight: 0.4, // tune — distance penalty when scoring targets
} as const;

export type GameConfig = typeof CONFIG;
