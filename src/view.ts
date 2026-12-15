//現在のノードを光らせる
export function highlightNode(nodes: Map<string, SVGGElement>, id: string): void {
    //nodes の全部から、'current' クラスを外す
    nodes.forEach((g) => {
        g.classList.remove('current');
    });
    //id のノードに、'current' クラスを付ける
    const g = nodes.get(id);
    if(g === undefined){
        throw new Error('ノードが見つかりません');
    }else{
        g.classList.add('current');
    }
}

//変数を描画
export function renderVars(container: HTMLElement, vars: Record<string, number>): void {
    container.innerHTML = ''
    for(const [name,value] of Object.entries(vars)){
        //変数の箱
        const box = document.createElement('div');
        box.className = 'var-box';
        
        //変数の名前
        const nameDiv = document.createElement('div');
        nameDiv.className = 'var-name';
        nameDiv.textContent = name;
        box.appendChild(nameDiv);

        //変数の値
        const valueDiv = document.createElement('div');
        valueDiv.className = 'var-value';
        valueDiv.textContent = String(value);
        box.appendChild(valueDiv);

        container.appendChild(box);
    }
}