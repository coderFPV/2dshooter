import { describe, it, expect } from "vitest";
import {
  createMatchState,
  GamePhase,
  MatchResult,
  Team,
} from "./match_state";
import { evaluateMatch } from "./match_end_system";
import { GamePhaseDirector } from "./game_phase_director";
import { ThreatSystem } from "./threat";
import { Combatant } from "./combat";
import { CONFIG } from "./config";

// These cover the pure game logic — no Babylon, runs fully headless.

describe("match win conditions", () => {
  it("is ongoing at start", () => {
    expect(evaluateMatch(createMatchState())).toBe(MatchResult.Ongoing);
  });
  it("Team A wins when Team B base falls", () => {
    const s = createMatchState();
    s.baseHp[Team.B] = 0;
    expect(evaluateMatch(s)).toBe(MatchResult.TeamAWins);
  });
  it("Team B wins when Team A base falls", () => {
    const s = createMatchState();
    s.baseHp[Team.A] = 0;
    expect(evaluateMatch(s)).toBe(MatchResult.TeamBWins);
  });
  it("World wins when both bases fall", () => {
    const s = createMatchState();
    s.baseHp[Team.A] = 0;
    s.baseHp[Team.B] = 0;
    expect(evaluateMatch(s)).toBe(MatchResult.WorldWins);
  });
});

describe("day/night director", () => {
  it("starts in DAY", () => {
    expect(createMatchState().phase).toBe(GamePhase.Day);
  });
  it("switches to NIGHT after the day duration and counts the night", () => {
    const s = createMatchState();
    const d = new GamePhaseDirector(s);
    d.update(CONFIG.dayDurationSec + 0.01);
    expect(s.phase).toBe(GamePhase.Night);
    expect(s.nightCount).toBe(1);
    expect(s.phaseTimeRemaining).toBeCloseTo(CONFIG.nightDurationSec, 1);
  });
  it("loops back to DAY after the night duration", () => {
    const s = createMatchState();
    const d = new GamePhaseDirector(s);
    d.update(CONFIG.dayDurationSec + 0.01);
    d.update(CONFIG.nightDurationSec + 0.01);
    expect(s.phase).toBe(GamePhase.Day);
  });
  it("fires phase-change listeners on transition", () => {
    const s = createMatchState();
    const d = new GamePhaseDirector(s);
    let calls = 0;
    d.onPhaseChange(() => {
      calls += 1;
    });
    d.update(CONFIG.dayDurationSec + 0.01);
    expect(calls).toBe(1);
  });
});

describe("world threat + apocalypse (Phase 2)", () => {
  it("rises by worldThreatPerNight when a night begins", () => {
    const s = createMatchState();
    const d = new GamePhaseDirector(s);
    d.update(CONFIG.dayDurationSec + 0.01); // -> night 1
    expect(s.worldThreat).toBe(CONFIG.worldThreatPerNight);
  });
  it("scales zombie difficulty with night count", () => {
    const s = createMatchState();
    const d = new GamePhaseDirector(s);
    d.update(CONFIG.dayDurationSec + 0.01); // night 1
    expect(s.zombieDifficulty).toBeCloseTo(1, 5);
    d.update(CONFIG.nightDurationSec + 0.01); // back to day
    d.update(CONFIG.dayDurationSec + 0.01); // night 2
    expect(s.zombieDifficulty).toBeCloseTo(1 + CONFIG.zombieDifficultyPerNight, 5);
  });
  it("adds threat the moment a tower falls", () => {
    const s = createMatchState();
    const d = new GamePhaseDirector(s);
    s.towerHp[Team.A] = 0;
    d.update(0.016);
    expect(s.worldThreat).toBe(CONFIG.worldThreatTowerFall);
    d.update(0.016); // does not double-count
    expect(s.worldThreat).toBe(CONFIG.worldThreatTowerFall);
  });
  it("triggers apocalypse + permanent night at max threat", () => {
    const s = createMatchState();
    const d = new GamePhaseDirector(s);
    s.worldThreat = CONFIG.worldThreatMax - CONFIG.worldThreatPerNight;
    d.update(CONFIG.dayDurationSec + 0.01); // night -> +perNight -> hits max
    expect(s.apocalypse).toBe(true);
    expect(s.phase).toBe(GamePhase.Night);
    expect(s.apocalypseTimeRemaining).toBeGreaterThan(0);
  });
  it("stays in NIGHT and counts down during apocalypse", () => {
    const s = createMatchState();
    s.apocalypse = true;
    s.phase = GamePhase.Night;
    s.apocalypseTimeRemaining = 10;
    const d = new GamePhaseDirector(s);
    d.update(5);
    expect(s.phase).toBe(GamePhase.Night);
    expect(s.apocalypseTimeRemaining).toBeCloseTo(5, 1);
  });
  it("world wins when the apocalypse timer finishes", () => {
    const s = createMatchState();
    s.apocalypse = true;
    s.apocalypseTimeRemaining = 0;
    expect(evaluateMatch(s)).toBe(MatchResult.WorldWins);
  });
});

describe("threat / aggro (Phase 3)", () => {
  const fake = (kind: Combatant["kind"], faction: Combatant["faction"] = "world"): Combatant => ({
    kind,
    faction,
    alive: true,
    position: { x: 0, y: 0, z: 0 },
    takeDamage() {},
  });

  it("a base radiates more threat at night than by day", () => {
    const t = new ThreatSystem();
    const base = fake("base", Team.A);
    const s = createMatchState();
    s.phase = GamePhase.Day;
    const day = t.threatOf(base, s);
    s.phase = GamePhase.Night;
    const night = t.threatOf(base, s);
    expect(night).toBeGreaterThan(day);
  });

  it("shooting raises the player above an idle minion, then decays away", () => {
    const t = new ThreatSystem();
    const s = createMatchState();
    const player = fake("player", Team.A);
    const minion = fake("minion", Team.A);
    t.addThreat(player, CONFIG.threatPerShot * 3);
    expect(t.threatOf(player, s)).toBeGreaterThan(t.threatOf(minion, s));
    t.decay(1000); // a long quiet stretch
    expect(t.getDynamic(player)).toBe(0);
  });
});
