import { beforeAll, describe, it, expect } from 'vitest';
import { createInitialState, evalExpr, run, step } from './engine';
import { sampleProgram } from './ir';
import type { IRProgram } from './ir';

describe('evalExpr: 基本(数・変数・四則・かっこ)', () => {
  it('数字だけ', () => {
    expect(evalExpr('42', {})).toBe(42);
  });
  it('小数', () => {
    expect(evalExpr('10 / 4', {})).toBe(2.5);
  });
  it('変数を使う', () => {
    expect(evalExpr('sum + i', { sum: 3, i: 2 })).toBe(5);
  });
  it('日本語の変数名', () => {
    expect(evalExpr('合計 + 1', { 合計: 1 })).toBe(2);
  });
  it('掛け算は足し算より先', () => {
    expect(evalExpr('2 + 3 * 4', {})).toBe(14);
  });
  it('かっこは先に計算する', () => {
    expect(evalExpr('(2 + 3) * 4', {})).toBe(20);
  });
  it('引き算は左から順に', () => {
    expect(evalExpr('10 - 3 - 2', {})).toBe(5);
  });
  it('スペースがなくても読める', () => {
    expect(evalExpr('(i+1)*2', { i: 4 })).toBe(10);
  });
});

describe('evalExpr: 比較(成り立てば1、成り立たなければ0)', () => {
  it('<= が成り立つ', () => {
    expect(evalExpr('i <= 3', { i: 3 })).toBe(1);
  });
  it('<= が成り立たない', () => {
    expect(evalExpr('i <= 3', { i: 4 })).toBe(0);
  });
  it('== と !=', () => {
    expect(evalExpr('a == b', { a: 2, b: 2 })).toBe(1);
    expect(evalExpr('a != b', { a: 2, b: 2 })).toBe(0);
  });
  it('計算のあとに比較する', () => {
    expect(evalExpr('i + 1 > 3', { i: 3 })).toBe(1);
  });
});

describe('evalExpr: 発展(単項マイナス・べき乗)', () => {
  it('負の数', () => {
    expect(evalExpr('-3 + 5', {})).toBe(2);
  });
  it('掛け算の中の負の数', () => {
    expect(evalExpr('2 * -3', {})).toBe(-6);
  });
  it('べき乗', () => {
    expect(evalExpr('2 ** 3', {})).toBe(8);
  });
  it('べき乗は掛け算より先', () => {
    expect(evalExpr('2 * 3 ** 2', {})).toBe(18);
  });
  it('べき乗は右から順に', () => {
    expect(evalExpr('2 ** 3 ** 2', {})).toBe(512);
  });
});

describe('evalExpr: エラー(学生にわかる言葉で、例外を投げる)', () => {
  it('値のない変数', () => {
    expect(() => evalExpr('x + 1', {})).toThrow();
  });
  it('0で割る', () => {
    expect(() => evalExpr('1 / 0', {})).toThrow();
  });
  it('式が途中で終わっている', () => {
    expect(() => evalExpr('1 +', {})).toThrow();
  });
  it('かっこが閉じていない', () => {
    expect(() => evalExpr('(1 + 2', {})).toThrow();
  });
  it('知らない記号', () => {
    expect(() => evalExpr('1 $ 2', {})).toThrow();
  });
});

describe('step: 1ステップ進める', () => {
  const program: IRProgram = {
    version: 1,
    entry: 'a',
    nodes: [
      { id: 'a', type: 'start', next: 'b' },
      { id: 'b', type: 'assign', variable: 'x', expr: '5', next: 'c' },
      { id: 'c', type: 'if', cond: 'x > 3', yes: 'd', no: 'e' },
      { id: 'd', type: 'end' },
      { id: 'e', type: 'end' },
    ],
  };


  it('最初の状態', () => {
    expect(createInitialState(program)).toEqual({ current: 'a', vars: {}, done: false });
  });
  it('start は次へ進むだけ', () => {
    const s = step(program, createInitialState(program));
    expect(s).toEqual({ current: 'b', vars: {}, done: false });
  });
  it('assign は変数に値を入れて、次へ進む', () => {
    const s = step(program, { current: 'b', vars: {}, done: false });
    expect(s).toEqual({ current: 'c', vars: { x: 5 }, done: false });
  });
  it('元の状態は書き換えない(「戻る」ボタンのため)', () => {
    const before = { current: 'b', vars: {}, done: false };
    step(program, before);
    expect(before).toEqual({ current: 'b', vars: {}, done: false });
  });
  it('if は条件が成り立てば yes へ', () => {
    const s = step(program, { current: 'c', vars: { x: 5 }, done: false });
    expect(s.current).toBe('d');
  });
  it('if は条件が成り立たなければ no へ', () => {
    const s = step(program, { current: 'c', vars: { x: 1 }, done: false });
    expect(s.current).toBe('e');
  });
  it('end に着いて実行すると、終了した状態になる', () => {
    const s = step(program, { current: 'd', vars: { x: 5 }, done: false });
    expect(s).toEqual({ current: 'd', vars: { x: 5 }, done: true });
  });
  it('終了後にもう一度 step しても、何も変わらない', () => {
    const done = { current: 'd', vars: { x: 5 }, done: true };
    expect(step(program, done)).toEqual(done);
  });
  it('存在しないノードに着いたらエラー', () => {
    expect(() => step(program, { current: 'zzz', vars: {}, done: false })).toThrow();
  });
});

describe('run: 最後まで動かす(1から3の合計)', () => {
  let states: ReturnType<typeof run>;
  beforeAll(() => {
    states = run(sampleProgram);
  });

  it('最初の状態から終了の状態まで、15個の状態が並ぶ', () => {
    expect(states).toHaveLength(15);
  });
  it('今いるノードの移り変わり', () => {
    expect(states.map((s) => s.current)).toEqual([
      'n1', 'n2', 'n3', 'n4', 'n5', 'n6',
      'n4', 'n5', 'n6',
      'n4', 'n5', 'n6',
      'n4', 'n7', 'n7',
    ]);
  });
  it('変数の移り変わり(条件を調べる直前の値)', () => {
    expect(states[3].vars).toEqual({ sum: 0, i: 1 });
    expect(states[6].vars).toEqual({ sum: 1, i: 2 });
    expect(states[9].vars).toEqual({ sum: 3, i: 3 });
    expect(states[12].vars).toEqual({ sum: 6, i: 4 });
  });
  it('最後の状態', () => {
    const last = states[states.length - 1];
    expect(last.done).toBe(true);
    expect(last.vars).toEqual({ sum: 6, i: 4 });
  });
  it('止まらないプログラムは、上限を超えたらエラー', () => {
    const forever: IRProgram = {
      version: 1,
      entry: 'a',
      nodes: [
        { id: 'a', type: 'start', next: 'b' },
        { id: 'b', type: 'if', cond: '1', yes: 'b', no: 'c' },
        { id: 'c', type: 'end' },
      ],
    };
    expect(() => run(forever, 50)).toThrow();
  });
});