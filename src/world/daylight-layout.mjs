// Keep physics available to headless navigation and ball tests.
export function daylightLayout(world){
  world.daylight=true;
  for(const x of [-3.11,3.11])world.obstacles.push({x,z:12.3,halfX:.08,halfZ:.08,height:4,angle:0});
  world.obstacles.push({x:11.46,z:.17,halfX:.56,halfZ:3.2,height:.99,angle:0});
  const bench=world.obstacles.find(o=>o.z===-6.46);
  if(bench)bench.height=1;
}
