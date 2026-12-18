import test from 'node:test';
import assert from 'node:assert/strict';
import { DominoEngine } from './DominoEngine.js';

test('setup deals 7 tiles to each player and 14 to boneyard', () => {
  const engine = new DominoEngine();
  const humanState = engine.setup({ humanName: 'عمر', agentName: 'الوكيل الذكي' });
  const agentState = engine.getAgentState();

  assert.equal(humanState.setupRequired, false);
  assert.equal(humanState.hand.length, 7);
  assert.equal(humanState.agentTileCount, 7);
  assert.equal(humanState.boneyardCount, 14);
  assert.equal(agentState.my.length, 7);
  assert.equal(agentState.opp.tileCount, 7);
  assert.equal(agentState.myName, 'الوكيل الذكي');
  assert.equal(agentState.opp.name, 'عمر');
});

test('agent state never leaks human hidden tiles while playing', () => {
  const engine = new DominoEngine();
  engine.loadTestScenario({
    humanHand: [
      [6, 6],
      [5, 4],
    ],
    agentHand: [
      [6, 3],
      [2, 1],
    ],
    turn: 'agent',
  });

  const agentView = engine.getAgentState();
  const serialized = JSON.stringify(agentView);

  assert.equal(serialized.includes('6-6'), false);
  assert.equal(serialized.includes('5-4'), false);
  assert.equal(agentView.opp.tileCount, 2);
});

test('rejects invalid move with reason and preserves turn', () => {
  const engine = new DominoEngine();
  engine.loadTestScenario({
    humanHand: [[1, 1]],
    agentHand: [
      [6, 3],
      [2, 0],
    ],
    board: [
      { id: 'b1', left: 5, right: 6, isDouble: false, playedBy: 'human', seq: 1 },
    ],
    turn: 'agent',
  });

  const badCmd = engine.parseAndApplyMove('agent', { cmd: 'PLAY 2-0 right' });
  assert.equal(badCmd.ok, false);
  assert.ok(badCmd.error && badCmd.error.length > 0);
  assert.equal(engine.getAgentState().turn, 'agent');

  const wrongSide = engine.parseAndApplyMove('agent', { tile: '6-3', end: 'left' });
  assert.equal(wrongSide.ok, false);
  assert.equal(engine.getAgentState().turn, 'agent');
});

test('accepts numbered command, PLAY a-b end, and reversed tile notation and orients correctly', () => {
  const engine = new DominoEngine();
  engine.loadTestScenario({
    humanHand: [[4, 2]],
    agentHand: [
      [3, 6],
      [5, 1],
    ],
    board: [
      { id: 'b1', left: 5, right: 6, isDouble: false, playedBy: 'human', seq: 1 },
    ],
    turn: 'agent',
  });

  const moves = engine.getLegalMoves('agent');
  assert.equal(moves.length, 2);
  assert.equal(moves[0].index, 1);

  const res = engine.parseAndApplyMove('agent', { cmd: 'PLAY 6-3 right' });
  assert.equal(res.ok, true);

  const state = engine.getAgentState();
  assert.equal(state.turn, 'human');
  assert.equal(state.rightEnd, 3);
  assert.equal(state.leftEnd, 5);
  assert.equal(state.board[1].left, 6);
  assert.equal(state.board[1].right, 3);

  const humanRes = engine.parseAndApplyMove('human', { cmd: '1' });
  assert.equal(humanRes.ok, true);
});

test('draw mode draws from boneyard and blocked round awards opponent pips', () => {
  const engine = new DominoEngine();
  engine.loadTestScenario({
    humanHand: [[0, 0]],
    agentHand: [[1, 1]],
    boneyard: [[2, 2]],
    board: [
      { id: 'b1', left: 6, right: 5, isDouble: false, playedBy: 'human', seq: 1 },
    ],
    turn: 'agent',
    mode: 'draw',
    targetScore: 100,
  });

  // Agent has no legal play and boneyard has 1 tile -> must DRAW
  const drawRes = engine.parseAndApplyMove('agent', { cmd: 'DRAW' });
  assert.equal(drawRes.ok, true);
  assert.equal(engine.getAgentState().turn, 'agent');
  assert.equal(engine.getAgentState().my.length, 2);
  assert.equal(engine.getAgentState().boneyardCount, 0);

  // Still cannot play -> PASS
  const passAgent = engine.parseAndApplyMove('agent', { cmd: 'PASS' });
  assert.equal(passAgent.ok, true);
  assert.equal(engine.getAgentState().turn, 'human');

  // Human also cannot play -> PASS triggers blocked round
  const passHuman = engine.parseAndApplyMove('human', { cmd: 'PASS' });
  assert.equal(passHuman.ok, true);

  const finalState = engine.getHumanState();
  assert.equal(finalState.status, 'round_over');
  assert.equal(finalState.winner, 'human');
  // Agent has [1,1] (2) + [2,2] (4) = 6 points awarded to human
  assert.equal(finalState.scores.human, 6);
  assert.equal(finalState.agentHand?.length, 2);
});
