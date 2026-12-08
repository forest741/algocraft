import * as Blockly from 'blockly';
import { sampleProgram } from './ir';
import { renderFlowchart } from './render';
import { workspaceToIR } from './fromBlockly';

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

const workspace = Blockly.inject('blocklyDiv', { toolbox });

renderFlowchart(sampleProgram, document.getElementById('flowchartDiv')!);

document.getElementById('convertButton')!.addEventListener('click', () => {
  const program = workspaceToIR(workspace);
  document.getElementById('irView')!.textContent = JSON.stringify(program, null, 2);
  renderFlowchart(program, document.getElementById('flowchartDiv')!);
});