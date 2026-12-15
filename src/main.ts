import * as Blockly from 'blockly';
import './style.css';
import { sampleProgram } from './ir';
import { renderFlowchart } from './render';
import { workspaceToIR } from './fromBlockly';
import { highlightNode, renderVars } from './view';
import { createInitialState, step, type State } from './engine';

//blocklyの型
const toolbox = {
  kind: 'categoryToolbox',
  contents: [
    {
      kind: 'category',
      name: '制御',
      colour: '#5B80A5',
      contents: [
        { kind: 'block', type: 'controls_if' },
        { kind: 'block', type: 'controls_whileUntil' },
      ],
    },
    {
      kind: 'category',
      name: '計算・比較',
      colour: '#5BA55B',
      contents: [
        { kind: 'block', type: 'math_number' },
        { kind: 'block', type: 'math_arithmetic' },
        { kind: 'block', type: 'logic_compare' },
      ],
    },
    { kind: 'category', name: '変数', custom: 'VARIABLE' },
  ],
};
//フローチャートを作る場所
const workspace = Blockly.inject('blocklyDiv', { toolbox });

//Blocklyからフローチャートに変換
document.getElementById('convertButton')!.addEventListener('click', () => {
  const program = workspaceToIR(workspace);
  document.getElementById('irView')!.textContent = JSON.stringify(program, null, 2);
  renderFlowchart(program, document.getElementById('flowchartDiv')!);
});

//フローチャートの表示
const element = renderFlowchart(sampleProgram, document.getElementById('flowchartDiv')!);
let state = createInitialState(sampleProgram);
show(state);//初期化
document.getElementById('stepButton')!.addEventListener('click', () =>{
  state = step(sampleProgram, state);
  show(state);
});

//状態の描画
function show(state: State): void{
  highlightNode(element, state.current);
  renderVars(document.getElementById('varsDiv')!, state.vars);
}