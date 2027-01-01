export const tables={
  gomoku:{x:-9.45,z:.42,name:"五子棋"},
  cards:{x:4.6,z:-2.33,name:"牌桌"}
};

export function tableLayout(world){
  for(const {x,z} of Object.values(tables)){
    world.obstacles.push({x,z,halfX:1.16,halfZ:.83,angle:0,height:.82});
    world.obstacles.push({x,z:z-1.19,halfX:.4,halfZ:.4,angle:0,height:.48});
  }
}
