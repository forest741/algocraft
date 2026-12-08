//フローチャートをSVGで描画する
//SVG：拡大・縮小しても劣化せずXMLで記述できる画像ファイル
import type { IRNode, IRProgram } from './ir';

const SVG_NS = 'http://www.w3.org/2000/svg';

// ---- 見た目の設定 ----
const COLOR = { stroke: '#2E7D5B', fill: '#E1F0E7', text: '#243027' };
const GAP_Y = 40;    // ノードとノードの縦の間隔
const LANE_GAP = 26; // 迂回路(横に逃がす線)どうしの間隔
const LANE_OFFSET = 36; // 一番内側の迂回路と、ノードの端との距離
const PAD = 24;      // 図全体の外側の余白

type Size = { w: number; h: number };
type Edge = { from: string; to: string; label?: string };

// ノードの種類ごとの大きさ
function sizeOf(node: IRNode): Size {
  switch (node.type) {
    case 'start':
    case 'end':
      return { w: 120, h: 40 };
    case 'assign':
      return { w: 180, h: 48 };
    case 'if':
      return { w: 200, h: 84 };
  }
}

// ノードに表示する文字
function labelOf(node: IRNode): string {
  switch (node.type) {
    case 'start':
      return '開始';
    case 'end':
      return '終了';
    case 'assign':
      return `${node.variable} ← ${node.expr}`;
    case 'if':
      return node.cond;
  }
}

// ノードから出ていく矢印の一覧
function edgesOf(node: IRNode): Edge[] {
  switch (node.type) {
    case 'start':
    case 'assign':
      return [{ from: node.id, to: node.next }];
    case 'if':
      return [
        { from: node.id, to: node.yes, label: 'はい' },
        { from: node.id, to: node.no, label: 'いいえ' },
      ];
    case 'end':
      return [];
  }
}

// 上から何番目に置くか(開始から矢印をたどった順。「はい」側を先にたどる)
function decideOrder(program: IRProgram, byId: Map<string, IRNode>): string[] {
  const order: string[] = [];
  const visited = new Set<string>();
  const visit = (id: string): void => {
    if (visited.has(id)) return;
    visited.add(id);
    order.push(id);
    for (const edge of edgesOf(byId.get(id)!)) visit(edge.to);
  };
  visit(program.entry);
  return order;
}

// SVGの部品を1つ作って、親にくっつける小道具
function make<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  parent: Element,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  parent.appendChild(el);
  return el;
}

// IRのプログラムを、containerの中にSVGのフローチャートとして描く
export function renderFlowchart(
  program: IRProgram,
  container: HTMLElement,
): Map<string, SVGGElement> {
  const byId = new Map<string, IRNode>(program.nodes.map((n): [string, IRNode] => [n.id, n]));
  const order = decideOrder(program, byId);
  const row = new Map<string, number>(order.map((id, i): [string, number] => [id, i]));

  // 各ノードの縦位置(中心のy座標)を決める
  const pos = new Map<string, { cy: number; size: Size }>();
  let y = PAD;
  for (const id of order) {
    const size = sizeOf(byId.get(id)!);
    pos.set(id, { cy: y + size.h / 2, size });
    y += size.h + GAP_Y;
  }
  const totalH = y - GAP_Y + PAD;

  // 矢印を「真下へ」「左へ迂回」「右へ迂回」に分類する
  const edges = order.flatMap((id) => edgesOf(byId.get(id)!));
  const kindOf = (e: Edge): 'down' | 'left' | 'right' => {
    const r1 = row.get(e.from)!;
    const r2 = row.get(e.to)!;
    if (r2 === r1 + 1) return 'down';
    return r2 > r1 ? 'left' : 'right';
  };
  const leftCount = edges.filter((e) => kindOf(e) === 'left').length;
  const rightCount = edges.filter((e) => kindOf(e) === 'right').length;

  // 図の横幅と、ノードを並べる中心線(cx)を決める
  const maxW = Math.max(...order.map((id) => pos.get(id)!.size.w));
  const laneSpace = (count: number): number =>
    count > 0 ? LANE_OFFSET + (count - 1) * LANE_GAP : 0;
  const cx = PAD + laneSpace(leftCount) + maxW / 2;
  const totalW = cx + maxW / 2 + laneSpace(rightCount) + PAD;

  // SVGの土台を作る
  container.innerHTML = '';
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${totalW} ${totalH}`);
  svg.setAttribute('width', String(totalW));
  svg.setAttribute('height', String(totalH));
  container.appendChild(svg);

  // 矢じりの形を登録しておく
  const defs = make('defs', {}, svg);
  const marker = make(
    'marker',
    {
      id: 'arrow',
      viewBox: '0 0 10 10',
      refX: 9,
      refY: 5,
      markerWidth: 7,
      markerHeight: 7,
      orient: 'auto-start-reverse',
    },
    defs,
  );
  make('path', { d: 'M0,0 L10,5 L0,10 z', fill: COLOR.stroke }, marker);

  // 矢印を描く(ノードより先に描いて、ノードを上に重ねる)
  let leftUsed = 0;
  let rightUsed = 0;
  for (const e of edges) {
    const a = pos.get(e.from)!;
    const b = pos.get(e.to)!;
    const kind = kindOf(e);
    let points: [number, number][];
    let label: { x: number; y: number; anchor: string };

    if (kind === 'down') {
      const startY = a.cy + a.size.h / 2;
      points = [
        [cx, startY],
        [cx, b.cy - b.size.h / 2],
      ];
      label = { x: cx + 8, y: startY + 16, anchor: 'start' };
    } else if (kind === 'left') {
      const laneX = cx - maxW / 2 - LANE_OFFSET - leftUsed * LANE_GAP;
      leftUsed += 1;
      points = [
        [cx - a.size.w / 2, a.cy],
        [laneX, a.cy],
        [laneX, b.cy],
        [cx - b.size.w / 2, b.cy],
      ];
      label = { x: cx - a.size.w / 2 - 6, y: a.cy - 6, anchor: 'end' };
    } else {
      const laneX = cx + maxW / 2 + LANE_OFFSET + rightUsed * LANE_GAP;
      rightUsed += 1;
      points = [
        [cx + a.size.w / 2, a.cy],
        [laneX, a.cy],
        [laneX, b.cy],
        [cx + b.size.w / 2, b.cy],
      ];
      label = { x: cx + a.size.w / 2 + 6, y: a.cy - 6, anchor: 'start' };
    }

    const d = points.map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px} ${py}`).join(' ');
    make(
      'path',
      { d, fill: 'none', stroke: COLOR.stroke, 'stroke-width': 2, 'marker-end': 'url(#arrow)' },
      svg,
    );
    if (e.label) {
      const t = make(
        'text',
        {
          x: label.x,
          y: label.y,
          'text-anchor': label.anchor,
          'font-size': 13,
          fill: COLOR.text,
        },
        svg,
      );
      t.textContent = e.label;
    }
  }

  // ノードを描く
  const nodeElements = new Map<string, SVGGElement>();
  for (const id of order) {
    const node = byId.get(id)!;
    const { cy, size } = pos.get(id)!;
    const g = make('g', { 'data-node-id': id }, svg);
    const shape = { fill: COLOR.fill, stroke: COLOR.stroke, 'stroke-width': 2 };

    if (node.type === 'if') {
      const points = [
        [cx, cy - size.h / 2],
        [cx + size.w / 2, cy],
        [cx, cy + size.h / 2],
        [cx - size.w / 2, cy],
      ]
        .map(([px, py]) => `${px},${py}`)
        .join(' ');
      make('polygon', { points, ...shape }, g);
    } else {
      make(
        'rect',
        {
          x: cx - size.w / 2,
          y: cy - size.h / 2,
          width: size.w,
          height: size.h,
          rx: node.type === 'assign' ? 4 : size.h / 2,
          ...shape,
        },
        g,
      );
    }

    const text = make(
      'text',
      {
        x: cx,
        y: cy,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        'font-size': 16,
        fill: COLOR.text,
      },
      g,
    );
    text.textContent = labelOf(node);
    nodeElements.set(id, g);
  }

  return nodeElements;
}