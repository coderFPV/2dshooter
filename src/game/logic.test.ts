import { describe, it, expect } from "vitest";
import {
  createMatchState,
  GamePhase,
  MatchResult,
  Team,
} from "./match_state";
import { evaluateMatch } from "./match_end_system";
import { GamePhaseDirector } from "./game_phase_director";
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
