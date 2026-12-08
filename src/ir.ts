/* IRは中間表現をするためのもの。
 * Blocklyのデータと、過去のXMLのデータをこのIRで定義したデータに変換する。
 * そうすると、IRのデータ型に対応したエンジンを一つ作るだけでよくなる。
 */


// 式を文字列のまま持つ。計算の仕組みは、実行エンジンを作るときに考える
export type Expr = string;

// フローチャートの部品を定義する
// ノードを番号で管理し、「next」には次のノード番号を入れる
export type IRNode =
  | { id: string; type: 'start'; next: string }
  | { id: string; type: 'end' }
  | { id: string; type: 'assign'; variable: string; expr: Expr; next: string }
  | { id: string; type: 'if'; cond: Expr; yes: string; no: string };

// プログラム全体
export interface IRProgram {
  version: 1;        // データ形式のバージョン
  entry: string;     // 開始ノードのid
  nodes: IRNode[];
}

// 手書きのサンプル:1から3までの合計を求める
export const sampleProgram: IRProgram = {
  version: 1,
  entry: 'n1',
  nodes: [
    { id: 'n1', type: 'start', next: 'n2' },
    { id: 'n2', type: 'assign', variable: 'sum', expr: '0', next: 'n3' },
    { id: 'n3', type: 'assign', variable: 'i', expr: '1', next: 'n4' },
    { id: 'n4', type: 'if', cond: 'i <= 3', yes: 'n5', no: 'n7' },
    { id: 'n5', type: 'assign', variable: 'sum', expr: 'sum + i', next: 'n6' },
    { id: 'n6', type: 'assign', variable: 'i', expr: 'i + 1', next: 'n4' },
    { id: 'n7', type: 'end' },
  ],
};