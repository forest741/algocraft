import { recordArtifact } from 'vitest';
import type { IRNode, IRProgram } from './ir';

export interface State {
  current: string;               // 次に実行するノードのid
  vars: Record<string, number>;  // 変数の名前 → 今の値
  done: boolean;                 // 終了したか
}

interface Parsed {
    value: number;   // 計算した結果
    pos: number;     // 次に読むトークンの番号
}

//計算を行う
export function evalExpr(src: string, vars: Record<string, number>): number{
    const tokens = tokenize(src);
    const left = parseCompare(tokens,vars,0);
    return left.value;
}

//四階層：比較
function parseCompare(tokens: string[], vars: Record<string, number>, pos: number): Parsed{
    const left = parseSum(tokens,vars,pos);
    const op = tokens[left.pos];
    if(! ['<', '<=', '>', '>=', '==', '!='].includes(op)){
        return left;
    }
    const right = parseSum(tokens,vars,left.pos + 1);
    let result: boolean;
    switch(op){
        case '<': result = left.value < right.value; break;
        case '<=': result = left.value <= right.value; break;
        case '>': result = left.value > right.value; break;
        case '>=': result = left.value >= right.value; break;
        case '==': result = left.value == right.value; break;
        case '!=': result = left.value != right.value; break;
        default: throw new Error('何かがおかしい');
    }
    return {value: result ? 1 : 0, pos: right.pos};
}

//三階層：足し算と引き算
function parseSum(tokens: string[], vars: Record<string, number>, pos: number): Parsed{
    const left = parseTerm(tokens,vars,pos);
    while(tokens[left.pos] === '+' || tokens[left.pos] === '-'){
        const right = parseTerm(tokens, vars, left.pos + 1);
        if(tokens[left.pos] === '+'){
            left.value += right.value;
        }else{
            left.value -= right.value;
        }
        left.pos = right.pos;
    }
    return left;
}

//二階層：掛け算と割り算
function parseTerm(tokens: string[], vars: Record<string, number>, pos: number): Parsed{
    const left = parseValue(tokens,vars,pos);
    while(tokens[left.pos] === '*' || tokens[left.pos] === '/'){
        const right = parseValue(tokens, vars, left.pos + 1);
        if(tokens[left.pos] === '*'){
            left.value *= right.value;
        }else{
            left.value /= right.value;
        }
        left.pos = right.pos;
    }
    return left;
}

//一階層：数字と変数の取得
function parseValue(tokens: string[], vars: Record<string, number>, pos: number): Parsed{
    const token = tokens[pos];
    if(token === '('){
        const formula = parseCompare(tokens, vars, pos + 1);
        formula.pos++;
        return formula;
    }else if(! Number.isNaN(Number(token))){
        return {value: Number(token), pos: pos + 1};
    }else{
        return {value: vars[token], pos: pos + 1};
    }
}


const OPERATORS_1 = '+-/()';
const OPERATORS_2 = '**<=>==!=';
//式を意味のある単位で区切る
function tokenize(src: string): string[]{
    let tokens:string[] = [];
    let i = 0;
    while(i < src.length){
        let c = src.charAt(i);
        if('0' <= c && c <= '9' || c === '.'){ //数字
            const numChunk = taKeNumber(src,i);
            tokens.push(numChunk)
            i = i + numChunk.length;
        }else if(OPERATORS_1.includes(c)){ //演算子(1文字)
            tokens.push(c);
            i++;
        }else if(OPERATORS_2.includes(c)){ //演算子(1or2文字)
            c += src.charAt(i + 1);
            if(['**','<=','>=','==','!='].includes(c)){ //2文字
                tokens.push(c);
                i += 2;
            }else{ //1文字
                tokens.push(c.charAt(0));
                i++;
            }
        }else if(c === ' '){ //空白
            i++;
        }else{//変数名
            const varChunk = takeVariable(src,i);
            tokens.push(varChunk);
            i = i + varChunk.length
        }
    }
    return tokens;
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

//ノードを一ステップずつ進める動作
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