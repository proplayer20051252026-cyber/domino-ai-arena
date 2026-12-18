export type PlayerId = 'human' | 'agent';
export type GameMode = 'draw' | 'block';
export type StarterRule = 'highest-double' | 'human' | 'agent' | 'alternate';
export type MatchStatus = 'playing' | 'round_over' | 'match_over';
export type AnimationSpeed = 'slow' | 'normal' | 'fast';

export interface PlacedTile {
  id: string;
  left: number;
  right: number;
  isDouble: boolean;
  playedBy: PlayerId;
  seq: number;
}

export interface LegalMove {
  index: number;
  type: 'play' | 'draw' | 'pass';
  tile?: string;
  end?: 'left' | 'right';
  cmd: string;
}

export interface GameSettings {
  humanName: string;
  agentName: string;
  mode: GameMode;
  targetScore: number;
  starterRule: StarterRule;
}

export interface LogEntry {
  id: number;
  timestamp: string;
  actor: PlayerId | 'system';
  actorName: string;
  message: string;
  round: number;
}

export interface RoundSummary {
  round: number;
  winner: PlayerId | 'draw';
  winnerName: string;
  reason: 'domino' | 'blocked';
  pointsAwarded: number;
  humanRemainingPips: number;
  agentRemainingPips: number;
  humanHand: string[];
  agentHand: string[];
}

export interface HumanGameState {
  status: MatchStatus;
  setupRequired: boolean;
  round: number;
  settings: GameSettings;
  turn: PlayerId;
  turnName: string;
  hand: string[];
  agentTileCount: number;
  agentHand: string[] | null;
  board: PlacedTile[];
  leftEnd: number | null;
  rightEnd: number | null;
  boneyardCount: number;
  scores: Record<PlayerId, number>;
  winner: PlayerId | 'draw' | null;
  roundSummary: RoundSummary | null;
  legalMoves: LegalMove[];
  log: LogEntry[];
  agentTextPreview: string;
}
