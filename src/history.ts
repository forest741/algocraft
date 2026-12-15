import type { State } from './engine';

export interface History {
    states: State[];
    index: number;
}

export function createHistory(initial: State): History { 
    return {states: [initial], index: 0};
}

export function currentState(h: History): State { 
    return h.states[h.index];
}

export function canBack(h: History): boolean { 
    return h.index > 0;
}

export function back(h: History): History {
    if(canBack(h)){
        return {states: h.states, index: h.index - 1};
    }else{
        return h;
    }
}

export function advance(h: History, stepFn: (s: State) => State): History {
    
    throw new Error('未実装'); 
}

export function reset(h: History): History { 
    return {states: h.states, index: 0};
}