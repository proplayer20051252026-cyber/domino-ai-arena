import {
  AgentStateView,
  GameMode,
  GameSettings,
  HumanStateView,
  LegalMove,
  LogEntry,
  MatchStatus,
  MoveInput,
  MoveResult,
  PlacedTile,
  PlayerId,
  RoundSummary,
  StarterRule,
  Tile,
} from './types.js';

export function formatTile(tile: Tile): string {
  return `${tile[0]}-${tile[1]}`;
}

export function parseTileString(raw: string): Tile | null {
  const match = raw.trim().match(/^([0-6])\s*[-:|,]\s*([0-6])$/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2])];
}

export function tilePips(tile: Tile): number {
  return tile[0] + tile[1];
}

function sameTile(a: Tile, b: Tile): boolean {
  return (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
}

function sanitizeName(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().slice(0, 32);
  return cleaned.length > 0 ? cleaned : fallback;
}

export class DominoEngine {
  private settings: GameSettings = {
    humanName: 'اللاعب',
    agentName: 'الوكيل',
    mode: 'draw',
    targetScore: 100,
    starterRule: 'highest-double',
  };

  private setupRequired = true;
  private status: MatchStatus = 'playing';
  private round = 1;
  private turn: PlayerId = 'human';
  private lastStarter: PlayerId = 'agent';
  private scores: Record<PlayerId, number> = { human: 0, agent: 0 };
  private hands: Record<PlayerId, Tile[]> = { human: [], agent: [] };
  private boneyard: Tile[] = [];
  private board: PlacedTile[] = [];
  private consecutivePasses = 0;
  private seqCounter = 0;
  private logCounter = 0;
  private log: LogEntry[] = [];
  private winner: PlayerId | 'draw' | null = null;
  private roundSummary: RoundSummary | null = null;
  private readonly rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
    this.startRound(false);
  }

  public setup(partial: Partial<GameSettings>): HumanStateView {
    this.applySettingsFields(partial);
    this.setupRequired = false;
    this.rematch();
    return this.getHumanState();
  }

  public updateSettings(
    partial: Partial<GameSettings> & { resetMatch?: boolean },
  ): HumanStateView {
    const prevMode = this.settings.mode;
    this.applySettingsFields(partial);
    if (partial.resetMatch) {
      this.rematch();
      return this.getHumanState();
    }
    if (prevMode !== this.settings.mode && this.status === 'playing') {
      this.addLog(
        'system',
        'النظام',
        `تم تغيير نظام اللعب إلى ${this.settings.mode === 'draw' ? 'السحب (Draw)' : 'الباص المباشر (Block)'}`,
      );
    }
    return this.getHumanState();
  }

  public rematch(): HumanStateView {
    this.scores = { human: 0, agent: 0 };
    this.round = 1;
    this.lastStarter = 'agent';
    this.log = [];
    this.logCounter = 0;
    this.startRound(true);
    return this.getHumanState();
  }

  public nextRound(): HumanStateView {
    if (this.status === 'match_over') {
      return this.rematch();
    }
    if (this.status === 'round_over') {
      this.round += 1;
      this.startRound(true);
    }
    return this.getHumanState();
  }

  /**
   * Deterministic test helper to set an explicit round state in unit tests.
   */
  public loadTestScenario(scenario: {
    humanHand: Tile[];
    agentHand: Tile[];
    boneyard?: Tile[];
    board?: PlacedTile[];
    turn: PlayerId;
    scores?: Record<PlayerId, number>;
    mode?: GameMode;
    targetScore?: number;
  }): void {
    this.setupRequired = false;
    this.status = 'playing';
    this.winner = null;
    this.roundSummary = null;
    this.consecutivePasses = 0;
    this.hands = {
      human: scenario.humanHand.map((t) => [...t] as Tile),
      agent: scenario.agentHand.map((t) => [...t] as Tile),
    };
    this.boneyard = (scenario.boneyard ?? []).map((t) => [...t] as Tile);
    this.board = (scenario.board ?? []).map((p) => ({ ...p }));
    this.seqCounter = this.board.reduce((m, t) => Math.max(m, t.seq), 0);
    this.turn = scenario.turn;
    if (scenario.scores) {
      this.scores = { ...scenario.scores };
    }
    if (scenario.mode) {
      this.settings.mode = scenario.mode;
    }
    if (typeof scenario.targetScore === 'number') {
      this.settings.targetScore = scenario.targetScore;
    }
  }

  public getLegalMoves(player: PlayerId): LegalMove[] {
    if (this.status !== 'playing' || this.turn !== player) {
      return [];
    }

    const hand = this.hands[player];
    const moves: LegalMove[] = [];

    if (this.board.length === 0) {
      for (const tile of hand) {
        const label = formatTile(tile);
        moves.push({
          index: moves.length + 1,
          type: 'play',
          tile: label,
          end: 'left',
          cmd: `PLAY ${label} left`,
        });
      }
      return moves;
    }

    const leftEnd = this.board[0].left;
    const rightEnd = this.board[this.board.length - 1].right;

    for (const tile of hand) {
      const label = formatTile(tile);
      if (tile[0] === leftEnd || tile[1] === leftEnd) {
        moves.push({
          index: moves.length + 1,
          type: 'play',
          tile: label,
          end: 'left',
          cmd: `PLAY ${label} left`,
        });
      }
      if (tile[0] === rightEnd || tile[1] === rightEnd) {
        moves.push({
          index: moves.length + 1,
          type: 'play',
          tile: label,
          end: 'right',
          cmd: `PLAY ${label} right`,
        });
      }
    }

    if (moves.length === 0) {
      if (this.settings.mode === 'draw' && this.boneyard.length > 0) {
        moves.push({ index: 1, type: 'draw', cmd: 'DRAW' });
      } else {
        moves.push({ index: 1, type: 'pass', cmd: 'PASS' });
      }
    }

    return moves;
  }

  public parseAndApplyMove(player: PlayerId, input: MoveInput): MoveResult {
    const currentMoves = this.getLegalMoves(player);

    if (this.status !== 'playing') {
      return {
        ok: false,
        error: `الماتش أو الجولة انتهت بالفعل (${this.status}). ابدأ جولة جديدة أو أعد اللعب.`,
        legalMoves: currentMoves,
      };
    }

    if (this.turn !== player) {
      const currentActor = this.getPlayerName(this.turn);
      return {
        ok: false,
        error: `ليس دورك الآن. الدور الحالي عند ${currentActor}.`,
        legalMoves: currentMoves,
      };
    }

    const parsed = this.normalizeMoveInput(input, currentMoves);
    if (!parsed.ok) {
      return {
        ok: false,
        error: parsed.error,
        legalMoves: currentMoves,
      };
    }

    if (parsed.type === 'draw') {
      return this.applyDraw(player, currentMoves);
    }

    if (parsed.type === 'pass') {
      return this.applyPass(player, currentMoves);
    }

    if (parsed.type === 'play') {
      return this.applyPlay(player, parsed.tile, parsed.end, currentMoves);
    }

    return { ok: false, error: 'نوع حركة غير معروف.', legalMoves: currentMoves };
  }

  public formatAgentText(): string {
    const myHand = this.hands.agent.map(formatTile);
    const boardStr =
      this.board.length === 0
        ? '(empty)'
        : `[left=${this.board[0].left}] ${this.board
            .map((t) => `${t.left}-${t.right}`)
            .join(' | ')} [right=${this.board[this.board.length - 1].right}]`;

    const turnStatus =
      this.status !== 'playing'
        ? this.status.toUpperCase()
        : this.turn === 'agent'
          ? 'YOUR TURN'
          : 'WAITING FOR OPPONENT';

    const moves = this.getLegalMoves('agent');
    const movesLines =
      moves.length > 0
        ? moves.map((m) => `${m.index}. ${m.cmd}`).join('\n')
        : this.status !== 'playing'
          ? '(round ended)'
          : '(wait for opponent turn)';

    const lines = [
      `STATUS: ${this.status}`,
      `TURN: ${this.getPlayerName(this.turn)} (${turnStatus})`,
      `MY: ${myHand.length > 0 ? myHand.join(', ') : '(empty)'}`,
      `BOARD: ${boardStr}`,
      `OPP: ${this.settings.humanName} (${this.hands.human.length} tiles) | BONEYARD: ${this.boneyard.length} | MODE: ${this.settings.mode.toUpperCase()}`,
      `SCORE: ${this.settings.agentName}=${this.scores.agent} | ${this.settings.humanName}=${this.scores.human} | ROUND=${this.round} | TARGET=${this.settings.targetScore === 0 ? 'SINGLE_ROUND' : this.settings.targetScore}`,
      `LEGAL_MOVES:`,
      movesLines,
    ];

    return lines.join('\n');
  }

  public getAgentState(): AgentStateView {
    return {
      status: this.status,
      setupRequired: this.setupRequired,
      round: this.round,
      targetScore: this.settings.targetScore,
      mode: this.settings.mode,
      turn: this.turn,
      turnName: this.getPlayerName(this.turn),
      isYourTurn: this.status === 'playing' && this.turn === 'agent',
      myName: this.settings.agentName,
      my: this.hands.agent.map(formatTile),
      board: this.board.map((t) => ({ ...t })),
      leftEnd: this.board.length > 0 ? this.board[0].left : null,
      rightEnd: this.board.length > 0 ? this.board[this.board.length - 1].right : null,
      opp: {
        name: this.settings.humanName,
        tileCount: this.hands.human.length,
      },
      boneyardCount: this.boneyard.length,
      scores: { ...this.scores },
      winner: this.winner,
      roundSummary: this.roundSummary ? { ...this.roundSummary } : null,
      legalMoves: this.getLegalMoves('agent'),
      log: [...this.log],
      text: this.formatAgentText(),
    };
  }

  public getHumanState(): HumanStateView {
    const revealAgentHand = this.status === 'round_over' || this.status === 'match_over';
    return {
      status: this.status,
      setupRequired: this.setupRequired,
      round: this.round,
      settings: { ...this.settings },
      turn: this.turn,
      turnName: this.getPlayerName(this.turn),
      hand: this.hands.human.map(formatTile),
      agentTileCount: this.hands.agent.length,
      agentHand: revealAgentHand ? this.hands.agent.map(formatTile) : null,
      board: this.board.map((t) => ({ ...t })),
      leftEnd: this.board.length > 0 ? this.board[0].left : null,
      rightEnd: this.board.length > 0 ? this.board[this.board.length - 1].right : null,
      boneyardCount: this.boneyard.length,
      scores: { ...this.scores },
      winner: this.winner,
      roundSummary: this.roundSummary ? { ...this.roundSummary } : null,
      legalMoves: this.getLegalMoves('human'),
      log: [...this.log],
      agentTextPreview: this.formatAgentText(),
    };
  }

  private applySettingsFields(partial: Partial<GameSettings>): void {
    if (partial.humanName !== undefined) {
      this.settings.humanName = sanitizeName(partial.humanName, this.settings.humanName);
    }
    if (partial.agentName !== undefined) {
      this.settings.agentName = sanitizeName(partial.agentName, this.settings.agentName);
    }
    if (partial.mode === 'draw' || partial.mode === 'block') {
      this.settings.mode = partial.mode;
    }
    if (
      typeof partial.targetScore === 'number' &&
      [0, 50, 100, 150, 200].includes(partial.targetScore)
    ) {
      this.settings.targetScore = partial.targetScore;
    }
    if (
      partial.starterRule === 'highest-double' ||
      partial.starterRule === 'human' ||
      partial.starterRule === 'agent' ||
      partial.starterRule === 'alternate'
    ) {
      this.settings.starterRule = partial.starterRule;
    }
  }

  private startRound(withLog: boolean): void {
    const deck = this.buildShuffledDeck();
    this.hands = {
      human: deck.slice(0, 7),
      agent: deck.slice(7, 14),
    };
    this.boneyard = deck.slice(14);
    this.board = [];
    this.consecutivePasses = 0;
    this.seqCounter = 0;
    this.status = 'playing';
    this.winner = null;
    this.roundSummary = null;
    this.turn = this.determineStarter();
    this.lastStarter = this.turn;

    if (withLog) {
      this.addLog(
        'system',
        'النظام',
        `بدأت الجولة ${this.round} — الدور الأول لـ ${this.getPlayerName(this.turn)}`,
      );
    }
  }

  private buildShuffledDeck(): Tile[] {
    const deck: Tile[] = [];
    for (let i = 0; i <= 6; i += 1) {
      for (let j = i; j <= 6; j += 1) {
        deck.push([i, j]);
      }
    }
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.rng() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  private determineStarter(): PlayerId {
    const rule: StarterRule = this.settings.starterRule;
    if (rule === 'human') return 'human';
    if (rule === 'agent') return 'agent';
    if (rule === 'alternate') {
      return this.lastStarter === 'human' ? 'agent' : 'human';
    }

    for (let d = 6; d >= 0; d -= 1) {
      const humanHas = this.hands.human.some((t) => t[0] === d && t[1] === d);
      if (humanHas) return 'human';
      const agentHas = this.hands.agent.some((t) => t[0] === d && t[1] === d);
      if (agentHas) return 'agent';
    }

    const humanMax = Math.max(...this.hands.human.map(tilePips));
    const agentMax = Math.max(...this.hands.agent.map(tilePips));
    return agentMax > humanMax ? 'agent' : 'human';
  }

  private normalizeMoveInput(
    input: MoveInput,
    legalMoves: LegalMove[],
  ):
    | { ok: true; type: 'play'; tile: Tile; end?: 'left' | 'right' }
    | { ok: true; type: 'draw' | 'pass' }
    | { ok: false; error: string } {
    if (typeof input.index === 'number' && Number.isInteger(input.index)) {
      const chosen = legalMoves.find((m) => m.index === input.index);
      if (!chosen) {
        return {
          ok: false,
          error: `رقم الحركة ${input.index} غير موجود في الحركات القانونية (1 إلى ${legalMoves.length}).`,
        };
      }
      if (chosen.type === 'draw' || chosen.type === 'pass') {
        return { ok: true, type: chosen.type };
      }
      const parsedTile = parseTileString(chosen.tile!);
      return { ok: true, type: 'play', tile: parsedTile!, end: chosen.end };
    }

    if (input.action === 'draw') {
      return { ok: true, type: 'draw' };
    }
    if (input.action === 'pass') {
      return { ok: true, type: 'pass' };
    }

    if (typeof input.tile === 'string' && input.tile.trim().length > 0) {
      const parsedTile = parseTileString(input.tile);
      if (!parsedTile) {
        return {
          ok: false,
          error: `صيغة القطعة غير صحيحة ("${input.tile}"). استخدم مثل 6-3.`,
        };
      }
      const rawEnd = input.end?.toLowerCase();
      if (rawEnd !== undefined && rawEnd !== 'left' && rawEnd !== 'right') {
        return {
          ok: false,
          error: `الطرف "${input.end}" غير صحيح. استخدم left أو right.`,
        };
      }
      return { ok: true, type: 'play', tile: parsedTile, end: rawEnd };
    }

    if (typeof input.cmd === 'string') {
      const trimmed = input.cmd.trim();
      if (!trimmed) {
        return { ok: false, error: 'الأمر فارغ. أرسل رقم الحركة أو PLAY a-b left/right أو DRAW أو PASS.' };
      }

      if (/^\d+$/.test(trimmed)) {
        const idx = Number(trimmed);
        return this.normalizeMoveInput({ index: idx }, legalMoves);
      }

      const upper = trimmed.toUpperCase();
      if (upper === 'DRAW') {
        return { ok: true, type: 'draw' };
      }
      if (upper === 'PASS') {
        return { ok: true, type: 'pass' };
      }

      const playMatch = trimmed.match(/^(?:PLAY\s+)?([0-6]\s*[-:|,]\s*[0-6])(?:\s+(left|right))?$/i);
      if (playMatch) {
        const parsedTile = parseTileString(playMatch[1]);
        const end = playMatch[2]?.toLowerCase() as 'left' | 'right' | undefined;
        if (!parsedTile) {
          return { ok: false, error: `صيغة القطعة غير صحيحة في "${trimmed}".` };
        }
        return { ok: true, type: 'play', tile: parsedTile, end };
      }

      return {
        ok: false,
        error: `أمر غير مفهوم: "${trimmed}". الصيغ المقبولة: رقم الحركة (مثل 1) أو PLAY 6-3 right أو DRAW أو PASS.`,
      };
    }

    return {
      ok: false,
      error: 'لم يتم إرسال حركة صالحة. أرسل cmd أو tile & end أو index.',
    };
  }

  private applyDraw(player: PlayerId, legalMoves: LegalMove[]): MoveResult {
    if (this.settings.mode !== 'draw') {
      return {
        ok: false,
        error: 'السحب غير مسموح في نظام Block. استخدم PASS إذا لم يكن لديك لعب.',
        legalMoves,
      };
    }
    if (this.boneyard.length === 0) {
      return {
        ok: false,
        error: 'الكومة فارغة، لا يمكن السحب. استخدم PASS.',
        legalMoves,
      };
    }
    const hasPlayableTile = legalMoves.some((m) => m.type === 'play');
    if (hasPlayableTile) {
      return {
        ok: false,
        error: 'لديك قطع قانونية يمكنك لعبها؛ لا يمكنك السحب الآن.',
        legalMoves,
      };
    }

    const drawn = this.boneyard.pop()!;
    this.hands[player].push(drawn);
    this.consecutivePasses = 0;

    this.addLog(
      player,
      this.getPlayerName(player),
      `سحب قطعة من الكومة (المتبقي ${this.boneyard.length})`,
    );

    return {
      ok: true,
      move: { type: 'draw', tile: formatTile(drawn), cmd: 'DRAW' },
      legalMoves: this.getLegalMoves(player),
    };
  }

  private applyPass(player: PlayerId, legalMoves: LegalMove[]): MoveResult {
    const hasPlayableTile = legalMoves.some((m) => m.type === 'play');
    if (hasPlayableTile) {
      return {
        ok: false,
        error: 'لديك حركات قانونية، لا يمكنك عمل PASS.',
        legalMoves,
      };
    }
    if (this.settings.mode === 'draw' && this.boneyard.length > 0) {
      return {
        ok: false,
        error: `الكومة ما زال بها ${this.boneyard.length} قطعة. يجب السحب (DRAW) قبل عمل PASS.`,
        legalMoves,
      };
    }

    this.consecutivePasses += 1;
    this.addLog(player, this.getPlayerName(player), 'عمل PASS (بدون لعب)');

    if (this.consecutivePasses >= 2) {
      this.finishRound('blocked', null);
      return {
        ok: true,
        move: { type: 'pass', cmd: 'PASS' },
        legalMoves: [],
      };
    }

    this.turn = player === 'human' ? 'agent' : 'human';
    return {
      ok: true,
      move: { type: 'pass', cmd: 'PASS' },
      legalMoves: [],
    };
  }

  private applyPlay(
    player: PlayerId,
    tile: Tile,
    requestedEnd: 'left' | 'right' | undefined,
    legalMoves: LegalMove[],
  ): MoveResult {
    const hand = this.hands[player];
    const handIdx = hand.findIndex((t) => sameTile(t, tile));
    if (handIdx === -1) {
      return {
        ok: false,
        error: `القطعة ${formatTile(tile)} ليست في يدك.`,
        legalMoves,
      };
    }

    const actualTile = hand[handIdx];

    if (this.board.length === 0) {
      const end: 'left' | 'right' = requestedEnd ?? 'left';
      hand.splice(handIdx, 1);
      this.seqCounter += 1;
      this.board.push({
        id: `t-${this.round}-${this.seqCounter}`,
        left: actualTile[0],
        right: actualTile[1],
        isDouble: actualTile[0] === actualTile[1],
        playedBy: player,
        seq: this.seqCounter,
      });
      this.consecutivePasses = 0;
      this.addLog(
        player,
        this.getPlayerName(player),
        `لعب ${formatTile(actualTile)} (بداية السلسلة)`,
      );

      if (hand.length === 0) {
        this.finishRound('domino', player);
      } else {
        this.turn = player === 'human' ? 'agent' : 'human';
      }

      return {
        ok: true,
        move: {
          type: 'play',
          tile: formatTile(actualTile),
          end,
          cmd: `PLAY ${formatTile(actualTile)} ${end}`,
        },
        legalMoves: [],
      };
    }

    const leftEnd = this.board[0].left;
    const rightEnd = this.board[this.board.length - 1].right;
    const matchesLeft = actualTile[0] === leftEnd || actualTile[1] === leftEnd;
    const matchesRight = actualTile[0] === rightEnd || actualTile[1] === rightEnd;

    let chosenEnd = requestedEnd;
    if (!chosenEnd) {
      if (matchesLeft && !matchesRight) {
        chosenEnd = 'left';
      } else if (matchesRight && !matchesLeft) {
        chosenEnd = 'right';
      } else if (matchesLeft && matchesRight) {
        return {
          ok: false,
          error: `القطعة ${formatTile(actualTile)} تنفع على الطرفين. حدد left أو right.`,
          legalMoves,
        };
      } else {
        return {
          ok: false,
          error: `القطعة ${formatTile(actualTile)} لا تطابق أياً من الطرفين (الشمال=${leftEnd}، اليمين=${rightEnd}).`,
          legalMoves,
        };
      }
    }

    if (chosenEnd === 'left' && !matchesLeft) {
      return {
        ok: false,
        error: `القطعة ${formatTile(actualTile)} لا تطابق الطرف الشمال (${leftEnd}).`,
        legalMoves,
      };
    }
    if (chosenEnd === 'right' && !matchesRight) {
      return {
        ok: false,
        error: `القطعة ${formatTile(actualTile)} لا تطابق الطرف اليمين (${rightEnd}).`,
        legalMoves,
      };
    }

    hand.splice(handIdx, 1);
    this.seqCounter += 1;

    let placedLeft: number;
    let placedRight: number;
    if (chosenEnd === 'left') {
      if (actualTile[1] === leftEnd) {
        placedLeft = actualTile[0];
        placedRight = actualTile[1];
      } else {
        placedLeft = actualTile[1];
        placedRight = actualTile[0];
      }
      this.board.unshift({
        id: `t-${this.round}-${this.seqCounter}`,
        left: placedLeft,
        right: placedRight,
        isDouble: placedLeft === placedRight,
        playedBy: player,
        seq: this.seqCounter,
      });
    } else {
      if (actualTile[0] === rightEnd) {
        placedLeft = actualTile[0];
        placedRight = actualTile[1];
      } else {
        placedLeft = actualTile[1];
        placedRight = actualTile[0];
      }
      this.board.push({
        id: `t-${this.round}-${this.seqCounter}`,
        left: placedLeft,
        right: placedRight,
        isDouble: placedLeft === placedRight,
        playedBy: player,
        seq: this.seqCounter,
      });
    }

    this.consecutivePasses = 0;
    this.addLog(
      player,
      this.getPlayerName(player),
      `لعب ${formatTile(actualTile)} على الطرف ${chosenEnd === 'left' ? 'الشمال' : 'اليمين'}`,
    );

    if (hand.length === 0) {
      this.finishRound('domino', player);
    } else {
      this.turn = player === 'human' ? 'agent' : 'human';
    }

    return {
      ok: true,
      move: {
        type: 'play',
        tile: formatTile(actualTile),
        end: chosenEnd,
        cmd: `PLAY ${formatTile(actualTile)} ${chosenEnd}`,
      },
      legalMoves: [],
    };
  }

  private finishRound(reason: 'domino' | 'blocked', dominoWinner: PlayerId | null): void {
    const humanPips = this.hands.human.reduce((sum, t) => sum + tilePips(t), 0);
    const agentPips = this.hands.agent.reduce((sum, t) => sum + tilePips(t), 0);

    let winner: PlayerId | 'draw';
    let pointsAwarded = 0;

    if (reason === 'domino' && dominoWinner) {
      winner = dominoWinner;
      pointsAwarded = dominoWinner === 'human' ? agentPips : humanPips;
    } else {
      if (humanPips < agentPips) {
        winner = 'human';
        pointsAwarded = agentPips;
      } else if (agentPips < humanPips) {
        winner = 'agent';
        pointsAwarded = humanPips;
      } else {
        winner = 'draw';
        pointsAwarded = 0;
      }
    }

    if (winner === 'human' || winner === 'agent') {
      this.scores[winner] += pointsAwarded;
    }

    const winnerName =
      winner === 'draw' ? 'تعادل' : this.getPlayerName(winner);

    this.roundSummary = {
      round: this.round,
      winner,
      winnerName,
      reason,
      pointsAwarded,
      humanRemainingPips: humanPips,
      agentRemainingPips: agentPips,
      humanHand: this.hands.human.map(formatTile),
      agentHand: this.hands.agent.map(formatTile),
    };

    const isMatchOver =
      this.settings.targetScore === 0 ||
      this.scores.human >= this.settings.targetScore ||
      this.scores.agent >= this.settings.targetScore;

    this.status = isMatchOver ? 'match_over' : 'round_over';
    this.winner = winner;

    if (winner === 'draw') {
      this.addLog('system', 'النظام', `انتهت الجولة ${this.round} بالتعادل (قفلة متساوية النقاط)`);
    } else {
      const reasonText = reason === 'domino' ? 'دومينو (خلص ورقه)' : 'قفلة (أقل نقط)';
      this.addLog(
        'system',
        'النظام',
        `فاز ${winnerName} بالجولة ${this.round} (${reasonText}) وحصل على +${pointsAwarded} نقطة`,
      );
    }
  }

  private getPlayerName(player: PlayerId): string {
    return player === 'human' ? this.settings.humanName : this.settings.agentName;
  }

  private addLog(actor: PlayerId | 'system', actorName: string, message: string): void {
    this.logCounter += 1;
    const now = new Date();
    const timestamp = now.toTimeString().slice(0, 8);
    this.log.push({
      id: this.logCounter,
      timestamp,
      actor,
      actorName,
      message,
      round: this.round,
    });
  }
}
