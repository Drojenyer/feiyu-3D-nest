export const suits=["♠","♥","♣","♦"];
export function rank(id){return id===52?"鬼":["A","2","3","4","5","6","7","8","9","10","J","Q","K"][id%13]}
export const label=id=>id===52?"鬼牌":suits[Math.floor(id/13)]+rank(id);
export function shuffle(cards,random=Math.random){
  for(let i=cards.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [cards[i],cards[j]]=[cards[j],cards[i]];
  }
  return cards;
}
function deck(n,random){return shuffle(Array.from({length:n},(_,i)=>i),random)}
function pair(hand,card){
  const i=hand.findIndex(other=>rank(other)===rank(card));
  if(i===-1){hand.push(card);return []}
  return [hand.splice(i,1)[0],card];
}
function checkTurtle(g){
  if(!g.hands[0].length)g.winner=0;
  else if(!g.hands[1].length)g.winner=1;
}
export function turtle(random=Math.random){
  const g={hands:[[],[]],discard:[],winner:null,turn:0,round:0};
  deck(53,random).forEach((id,i)=>g.discard.push(...pair(g.hands[i%2],id)));
  checkTurtle(g);
  return g;
}
export function draw(g,index,random=Math.random){
  const turn=g.turn,other=g.hands[1-turn];
  if(g.winner!==null||!Number.isInteger(index)||index<0||index>=other.length)return;
  const card=other.splice(index,1)[0];
  const out=pair(g.hands[turn],card);
  g.discard.push(...out);
  shuffle(g.hands[1],random);
  g.round++;g.turn=1-turn;checkTurtle(g);
  return {turn,card,out};
}

// A five-card score is a lexicographic tuple: category followed by kickers.
const value=id=>id%13===0?14:id%13+1;
export const categories=["高牌","一对","两对","三条","顺子","同花","葫芦","四条","同花顺"];
export function score(cards){
  const sorted=cards.map(value).sort((a,b)=>b-a);
  const counts=new Map();
  for(const n of sorted)counts.set(n,(counts.get(n)||0)+1);
  const groups=[...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a)||b-a);
  const top=counts.get(groups[0]),second=counts.get(groups[1]);
  const flush=cards.length===5&&cards.every(c=>Math.floor(c/13)===Math.floor(cards[0]/13));
  const high=groups.length!==5?0:sorted[0]-sorted[4]===4?sorted[0]:
    sorted[0]===14&&sorted[1]===5?5:0;
  if(flush&&high)return [8,high];
  if(top===4)return [7,...groups];
  if(top===3&&second===2)return [6,...groups];
  if(flush)return [5,...sorted];
  if(high)return [4,high];
  return [top===3?3:top===2?second===2?2:1:0,...groups];
}
export function compare(a,b){
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return Math.sign(a[i]-b[i]);
  return 0;
}
function street(g){
  for(const hand of g.hands)hand.push(g.deck.pop());
  g.turn=compare(score(g.hands[0].slice(1)),score(g.hands[1].slice(1)))<0?1:0;
  g.checked=false;g.raises=0;
}
export function stud(random=Math.random){
  const pack=deck(52,random);
  const g={deck:pack,hands:[[pack.pop()],[pack.pop()]],chips:[95,95],pot:10,
    winner:null,round:0,show:false};
  street(g);return g;
}
export function options(g){
  if(g.winner!==null)return {};
  const left=g.chips[g.turn],owe=left-g.chips[1-g.turn];
  const moves=owe?{call:owe,fold:0}:{check:0};
  if(left>owe){
    if(left>owe+10&&g.raises<2)moves.raise=owe+10;
    moves.all=left;
  }
  return moves;
}
export function bet(g,key){
  const amount=options(g)[key];
  if(typeof amount!=="number")return;
  const turn=g.turn;
  g.round++;
  g.chips[turn]-=amount;g.pot+=amount;
  if(key==="fold")g.winner=1-turn;
  else if(key==="call"||(key==="check"&&g.checked)){
    if(!g.chips[0])while(g.hands[0].length<5)street(g);
    if(g.hands[0].length===5){
      const result=compare(score(g.hands[0]),score(g.hands[1]));
      g.winner=result===0?-1:result>0?0:1;
      g.show=true;
    }else street(g);
  }else{
    if(key==="check")g.checked=true;
    else g.raises++;
    g.turn=1-turn;
  }
  if(g.winner!==null){
    if(g.winner===-1)g.chips=g.chips.map(c=>c+g.pot/2);
    else g.chips[g.winner]+=g.pot;
    g.pot=0;
  }
  return {turn,amount,key};
}
// Estimate equity using only our hand and the opponent's exposed cards.
export function studAI(g,random=Math.random){
  const own=g.hands[1],open=g.hands[0].slice(1);
  const unknown=Array.from({length:52},(_,i)=>i).filter(c=>!own.includes(c)&&!open.includes(c));
  let wins=0;
  for(let i=0;i<120;i++){
    shuffle(unknown,random);
    const mine=score(own.concat(unknown.slice(0,5-own.length)));
    const theirs=score(open.concat(unknown.slice(5-own.length,10-own.length-open.length)));
    wins+=(compare(mine,theirs)+1)/2;
  }
  const p=wins/120,m=options(g);
  if(m.call&&p+.07<m.call/(g.pot+m.call)&&random()>.09)return "fold";
  if(m.all&&p>.81&&random()<.55)return "all";
  if(m.raise&&(p>.6||random()<.1))return "raise";
  return m.call?"call":"check";
}
