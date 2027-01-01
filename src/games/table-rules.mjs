export const size=15;
const directions=[[1,0],[0,1],[1,1],[1,-1]];
function index(x,y){return x<0||y<0||x>=size||y>=size?-1:y*size+x}
export function line(board,i,who){
  if(!who||board[i]!==who)return [];
  const x=i%size,y=Math.floor(i/size);
  for(const [dx,dy] of directions){
    const cells=[i];
    for(const s of [-1,1])for(let k=1;k<size;k++){
      const j=index(x+s*k*dx,y+s*k*dy);
      if(board[j]!==who)break;
      cells.push(j);
    }
    if(cells.length>=5)return cells;
  }
  return [];
}
// Count contiguous threats, open ends and five-point windows containing a gap.
function potential(board,i,who){
  const x=i%size,y=Math.floor(i/size);
  let value=0,threats=0;
  for(const [dx,dy] of directions){
    let n=1,ends=0;
    for(const s of [-1,1]){
      for(let k=1;k<=5;k++){
        const q=board[index(x+dx*k*s,y+dy*k*s)];
        if(q===who)n++;
        else{if(q===0)ends++;break}
      }
    }
    if(n>=5)return 1e8;
    if(ends)value+=(ends===2?[0,2,65,1700,65000]:[0,0,9,95,7100])[n];
    if(n>=3&&ends===2)threats++;
    for(let start=-4;start<=0;start++){
      let count=0;
      for(let k=start;k<start+5;k++){
        const q=board[index(x+dx*k,y+dy*k)];
        if(q===who)count++;
        else if(q!==0){count=-1;break}
      }
      if(count>=0)value+=[0,1,9,92,2000][count];
    }
  }
  return value+(threats>1?12000:0);
}
export function chooseMove(board){
  let best=-1,score=-1;
  for(let i=0;i<board.length;i++)if(board[i]===0){
    const attack=potential(board,i,2),defense=potential(board,i,1);
    const rank=attack+.94*defense+2-(Math.abs(i%15-7)+Math.abs(Math.floor(i/15)-7))*.09;
    if(rank>score){score=rank;best=i}
  }
  return best;
}
