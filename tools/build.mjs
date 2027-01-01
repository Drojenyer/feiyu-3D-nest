import {build} from "esbuild";
import {cp,mkdir,copyFile,writeFile,readFile} from "node:fs/promises";
import {existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {join} from "node:path";

export const root=fileURLToPath(new URL("../",import.meta.url));
export const dist=join(root,"dist");
export async function buildSite({portable=false}={}){
  const outdir=portable?join(root,"dist-public"):dist;
  const local=join(root,"local-character");
  const custom=!portable&&process.env.NEST_SCENE_ONLY!=="1"&&existsSync(join(root,"feiyu.glb"))&&existsSync(join(local,"materials.json"));
  const original=!portable&&process.env.NEST_SCENE_ONLY!=="1"&&existsSync(join(local,"resident.glb"));
  await mkdir(outdir,{recursive:true});
  await build({absWorkingDir:root,entryPoints:{app:"src/app.mjs"},outdir,bundle:true,
    format:"esm",minify:true,target:"es2022"});
  await copyFile(join(root,"API.md"),join(outdir,"API.md"));
  await mkdir(join(outdir,"docs"),{recursive:true});
  await copyFile(join(root,"docs/character.md"),join(outdir,"docs/character.md"));
  const html=await readFile(join(root,"index.html"),"utf8");
  const publicHtml=html.replace('name="resident" content="大肥鱼"','name="resident" content="电脑"')
    .replace("大肥鱼的小窝","三维小窝").replace("邀请大肥鱼玩牌","选择纸牌游戏").replaceAll("大肥鱼","角色");
  await writeFile(join(outdir,"index.html"),original?html.replaceAll("大肥鱼","伙伴"):custom?html:publicHtml);
  await copyFile(join(root,"assets/lounge-nook.glb"),join(outdir,"lounge-nook.glb"));
  await cp(join(root,"assets/daylight"),join(outdir,"daylight"),{recursive:true,filter:file=>!file.endsWith(".png")});
  if(original){
    await copyFile(join(local,"resident.glb"),join(outdir,"resident.glb"));
    const config=join(local,"settings.json");
    const options=existsSync(config)?JSON.parse(await readFile(config,"utf8")):{};
    await writeFile(join(outdir,"resident.json"),JSON.stringify({model:true,height:options.height,yaw:options.yaw,credit:options.credit}));
  }else if(custom){
    await copyFile(join(root,"feiyu.glb"),join(outdir,"feiyu.glb"));
    const manifest=JSON.parse(await readFile(join(local,"materials.json"),"utf8"));
    const files=new Set([...Object.values(manifest),"toon.webp","skin.webp"]);
    await mkdir(join(outdir,"feiyu"),{recursive:true});
    for(const file of files){
      if(!/^[a-z0-9_-]+\.webp$/i.test(file))throw Error("Unexpected character asset name");
      await copyFile(join(local,"textures",file),join(outdir,"feiyu",file));
    }
    await copyFile(join(local,"materials.json"),join(outdir,"resident.json"));
  }else await writeFile(join(outdir,"resident.json"),"{}");
}
if(process.argv[1]===fileURLToPath(import.meta.url))await buildSite({portable:process.argv.includes("--public")});
