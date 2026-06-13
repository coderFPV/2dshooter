import { CONFIG } from "./config";
import { GamePhase, MatchResult, MatchState, Team } from "./match_state";

/**
 * Lightweight DOM HUD (no Babylon GUI dependency — cheap and mobile-friendly).
 * Shows: Team A/B base HP, current phase, time remaining, and the world-threat
 * meter, plus a full-screen result banner on match end.
 */
export class Hud {
  private readonly aFill: HTMLDivElement;
  private readonly bFill: HTMLDivElement;
  private readonly aHp: HTMLDivElement;
  private readonly bHp: HTMLDivElement;
  private readonly phaseEl: HTMLDivElement;
  private readonly timeEl: HTMLDivElement;
  private readonly threatFill: HTMLDivElement;
  private readonly threatTxt: HTMLDivElement;
  private readonly banner: HTMLDivElement;
  private readonly debugEl: HTMLDivElement;
  private framesUntilRefresh = 0;

  constructor() {
    const root = document.createElement("div");
    root.style.cssText = `position:absolute;top:0;left:0;width:100%;padding:8px 12px;
      box-sizing:border-box;display:flex;justify-content:space-between;align-items:flex-start;
      font-family:monospace;color:#eee;pointer-events:none;z-index:20;text-shadow:0 1px 2px #000;`;

    const teamBox = (label: string, color: string) => {
      const wrap = document.createElement("div");
      wrap.style.cssText = "min-width:170px;";
      const title = document.createElement("div");
      title.textContent = label;
      title.style.cssText = `color:${color};font-weight:bold;`;
      const bar = document.createElement("div");
      bar.style.cssText =
        "height:10px;background:#333;border:1px solid #000;margin-top:2px;";
      const fill = document.createElement("div");
      fill.style.cssText = `height:100%;background:${color};width:100%;`;
      bar.appendChild(fill);
      const hp = document.createElement("div");
      hp.style.cssText = "font-size:12px;";
      wrap.append(title, bar, hp);
      return { wrap, fill, hp };
    };

    const a = teamBox("TEAM A BASE", "#4aa3ff");
    const b = teamBox("TEAM B BASE", "#ff6a5a");
    b.wrap.style.textAlign = "right";
    this.aFill = a.fill;
    this.aHp = a.hp;
    this.bFill = b.fill;
    this.bHp = b.hp;

    const center = document.createElement("div");
    center.style.cssText = "text-align:center;min-width:170px;";
    this.phaseEl = document.createElement("div");
    this.phaseEl.style.cssText = "font-size:20px;font-weight:bold;";
    this.timeEl = document.createElement("div");
    this.timeEl.style.cssText = "font-size:14px;";
    const threatLabel = document.createElement("div");
    threatLabel.textContent = "WORLD THREAT";
    threatLabel.style.cssText = "font-size:11px;margin-top:4px;color:#d36;";
    const threatBar = document.createElement("div");
    threatBar.style.cssText = "height:8px;background:#333;border:1px solid #000;";
    this.threatFill = document.createElement("div");
    this.threatFill.style.cssText = "height:100%;background:#c0392b;width:0%;";
    threatBar.appendChild(this.threatFill);
    this.threatTxt = document.createElement("div");
    this.threatTxt.style.cssText = "font-size:11px;";
    center.append(this.phaseEl, this.timeEl, threatLabel, threatBar, this.threatTxt);

    root.append(a.wrap, center, b.wrap);
    document.body.appendChild(root);

    this.banner = document.createElement("div");
    this.banner.style.cssText = `position:absolute;inset:0;display:none;align-items:center;
      justify-content:center;font-family:monospace;font-size:42px;font-weight:bold;color:#fff;
      background:rgba(0,0,0,0.72);z-index:30;text-align:center;padding:0 20px;`;
    document.body.appendChild(this.banner);

    this.debugEl = document.createElement("div");
    this.debugEl.style.cssText = `position:absolute;left:8px;bottom:8px;font-family:monospace;
      font-size:12px;color:#9f9;background:rgba(0,0,0,0.55);padding:3px 6px;z-index:25;
      pointer-events:none;display:none;`;
    document.body.appendChild(this.debugEl);
  }

  update(state: MatchState): void {
    // Throttle DOM writes — gameplay runs at 60fps, the HUD doesn't need to.
    if (this.framesUntilRefresh-- > 0) return;
    this.framesUntilRefresh = 4;

    const aPct = Math.max(0, (state.baseHp[Team.A] / CONFIG.baseHp) * 100);
    const bPct = Math.max(0, (state.baseHp[Team.B] / CONFIG.baseHp) * 100);
    this.aFill.style.width = `${aPct}%`;
    this.bFill.style.width = `${bPct}%`;
    this.aHp.textContent = `${Math.ceil(state.baseHp[Team.A])} / ${CONFIG.baseHp}`;
    this.bHp.textContent = `${Math.ceil(state.baseHp[Team.B])} / ${CONFIG.baseHp}`;

    if (state.apocalypse) {
      this.phaseEl.textContent = "☠ APOCALYPSE";
      this.phaseEl.style.color = "#ff3b30";
      this.timeEl.textContent = `${Math.ceil(Math.max(0, state.apocalypseTimeRemaining))}s left`;
    } else {
      const isDay = state.phase === GamePhase.Day;
      this.phaseEl.textContent = isDay ? "☀ DAY" : "☾ NIGHT";
      this.phaseEl.style.color = isDay ? "#ffd24a" : "#7aa6ff";
      this.timeEl.textContent = `${Math.ceil(Math.max(0, state.phaseTimeRemaining))}s left`;
    }

    this.threatFill.style.width = `${Math.max(0, Math.min(100, state.worldThreat))}%`;
    this.threatTxt.textContent = `${Math.round(state.worldThreat)} / ${CONFIG.worldThreatMax}`;
  }

  showResult(result: MatchResult): void {
    const messages: Record<MatchResult, string> = {
      [MatchResult.TeamAWins]: "TEAM A WINS",
      [MatchResult.TeamBWins]: "TEAM B WINS",
      [MatchResult.WorldWins]: "WORLD WINS — HUMANITY LOST",
      [MatchResult.Ongoing]: "",
    };
    this.banner.textContent = messages[result];
    this.banner.style.display = "flex";
  }

  updateDebug(visible: boolean, text: string): void {
    this.debugEl.style.display = visible ? "block" : "none";
    if (visible) this.debugEl.textContent = text;
  }
}
