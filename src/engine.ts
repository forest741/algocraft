import { recordArtifact } from 'vitest';
import type { IRNode, IRProgram } from './ir';

export interface State {
  current: string;               // 次に実行するノードのid
  vars: Record<string, number>;  // 変数の名前 → 今の値
  done: boolean;                 // 終了したか
}

//計算を行う
export function evalExpr(src: string, vars: Record<string, number>): number{
    const n = Number(src);
    if(Number.isNaN(n)){
        return vars[src];
    }else{
        return n;
    }
}


const OPERATORS_1 = '+-/()';
const OPERATORS_2 = '**<=>==!=';
//式を意味のある単位で区切る
function tokenize(src: string): string[]{
    let token:string[] = [];
    let i = 0;
    while(i < src.length){
        let c = src.charAt(i);
        if('0' <= c && c <= '9' || c === '.'){ //数字
            const numChunk = taKeNumber(src,i);
            token.push(numChunk)
            i = i + numChunk.length;
        }else if(OPERATORS_1.includes(c)){ //演算子(1文字)
            token.push(c);
            i++;
        }else if(OPERATORS_2.includes(c)){ //演算子(1or2文字)
            c += src.charAt(i + 1);
            if(['**','<=','>=','==','!='].includes(c)){ //2文字
                token.push(c);
                i += 2;
            }else{ //1文字
                token.push(c.charAt(0));
                i++;
            }
        }else if(c === ' '){ //空白
            i++;
        }else{//変数名
            const varChunk = takeVariable(src,i);
            token.push(varChunk);
            i = i + varChunk.length
        }
    }
    return token;
}

//数字の塊を取得する
function taKeNumber(s: string, i: number): string{
    let result = '';
    while(i < s.length && ('0' <= s.charAt(i) && s.charAt(i) <= '9' || s.charAt(i) === '.')){
        result += s.charAt(i);
        i++;
    }
    return result;
}

const SEPARATORS = ' +-*/()<>=!';//変数を区切るための文字
//変数の塊を取得する
function takeVariable(s: string, i: number): string{
    let result = '';
    while(i < s.length && ! SEPARATORS.includes(s.charAt(i))){
        result += s.charAt(i);
        i++;
    }
    return result;
}

//最初の状態を定義する
export function createInitialState(program: IRProgram): State{
    const state: State = {current: program.entry, vars: {}, done: false};
    return state;
}

//一ステップずつ進める動作
export function step(program: IRProgram, state: State): State{
    if(state.done === true){
        return state;//既に終了していたら何もしない
    }
    const currentNode = program.nodes.find((val) => val.id === state.current);
    if(currentNode === undefined){
        throw new Error('ノードがありません。:' + state.current);//ノードが見つからなければエラー
    }
    //ノードの種類ごとに分ける
    switch(currentNode.type){
        case 'start':
            return {current: currentNode.next, vars: state.vars, done: false};
        case 'end':
            return {current: currentNode.id, vars: state.vars, done: true};
        case 'assign':{
            const newVars = {...state.vars, [currentNode.variable]: evalExpr(currentNode.expr, state.vars)};
            return {current: currentNode.next, vars: newVars, done: false};
        }
        case 'if':
            if(evalExpr(currentNode.cond, state.vars) !== 0){
                return {current: currentNode.yes, vars: state.vars, done: false};
            }else{
                return {current: currentNode.no, vars: state.vars, done: false};
            }
    }
}

export function run(program: IRProgram, maxSteps = 1000): State[]{
    throw new Error('未実装');
}