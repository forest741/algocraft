import * as Blockly from 'blockly';
import type { IRNode, IRProgram } from './ir';

// Blocklyの演算子の名前 → 式に書く記号
const OPERATORS: Record<string, string> = {
  ADD: '+',
  MINUS: '-',
  MULTIPLY: '*',
  DIVIDE: '/',
  POWER: '**',
  EQ: '==',
  NEQ: '!=',
  LT: '<',
  LTE: '<=',
  GT: '>',
  GTE: '>=',
};

// 変数ブロックから、変数の名前(sum, i など)を取り出す
function variableName(block: Blockly.Block): string {
  const id = block.getFieldValue('VAR') as string;
  return block.workspace.getVariableMap().getVariableById(id)?.getName() ?? '?';
}

// ブロックから式(文字列)を作る。空いている入力は「?」にする
function exprOf(block: Blockly.Block | null, top = true): string {
  if (!block) return '?';
  switch (block.type) {
    case 'math_number':
      return String(block.getFieldValue('NUM'));
    case 'variables_get':
      return variableName(block);
    case 'math_arithmetic':
    case 'logic_compare': {
      const op = OPERATORS[block.getFieldValue('OP') as string] ?? '?';
      const left = exprOf(block.getInputTargetBlock('A'), false);
      const right = exprOf(block.getInputTargetBlock('B'), false);
      const text = `${left} ${op} ${right}`;
      return top ? text : `(${text})`;
    }
    default:
      return '?';
  }
}

// 作業エリアのブロックを、IR(フローチャートのデータ)に変換する
export function workspaceToIR(workspace: Blockly.Workspace): IRProgram {
  let counter = 0;
  const nodes: IRNode[] = [];
  const newId = (): string => `n${++counter}`;
  const add = (node: IRNode): string => {
    nodes.push(node);
    return node.id;
  };

  // ブロックの並び(上から下)を、IRのノードにする。
  // 「この並びが終わったあとに実行するノード(after)」を受け取り、
  // 並びの最初のノードのidを返す。後ろから順に作ると、「次はどれか」が先に分かる
  const buildChain = (first: Blockly.Block | null, after: string): string => {
    const chain: Blockly.Block[] = [];
    for (let b = first; b; b = b.getNextBlock()) chain.push(b);
    let next = after;
    for (const block of chain.reverse()) next = buildBlock(block, next);
    return next;
  };

  // ブロック1つを、IRのノードにする。nextは「このブロックの次に実行するノード」
  const buildBlock = (block: Blockly.Block, next: string): string => {
    switch (block.type) {
      case 'variables_set':
        return add({
          id: newId(),
          type: 'assign',
          variable: variableName(block),
          expr: exprOf(block.getInputTargetBlock('VALUE')),
          next,
        });
      case 'controls_if': {
        const yes = buildChain(block.getInputTargetBlock('DO0'), next);
        const no = buildChain(block.getInputTargetBlock('ELSE'), next);
        return add({
          id: newId(),
          type: 'if',
          cond: exprOf(block.getInputTargetBlock('IF0')),
          yes,
          no,
        });
      }
      case 'controls_whileUntil': {
        const loopId = newId(); // 繰り返しの先頭(条件を調べるノード)。本体の最後から、ここへ戻る
        const body = buildChain(block.getInputTargetBlock('DO'), loopId);
        const isUntil = block.getFieldValue('MODE') === 'UNTIL';
        add({
          id: loopId,
          type: 'if',
          cond: exprOf(block.getInputTargetBlock('BOOL')),
          yes: isUntil ? next : body,
          no: isUntil ? body : next,
        });
        return loopId;
      }
      default:
        return next; // 未対応のブロックは、いまは飛ばす
    }
  };

  // 一番上にあるブロックの並びを、「開始」と「終了」で挟む
  const first = workspace.getTopBlocks(true).find((b) => b.previousConnection !== null) ?? null;
  const startId = newId();
  const endId = newId();
  const entry = buildChain(first, endId);
  add({ id: startId, type: 'start', next: entry });
  add({ id: endId, type: 'end' });

  return { version: 1, entry: startId, nodes };
}   