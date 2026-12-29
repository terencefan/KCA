const routes={
 11:[170,612],45:[170,654],46:[290,570],37:[393],
 1:[118],2:[118],3:[118],5:[239,529],6:[135],7:[153,529],8:[153,570],
 9:[170],10:[170],12:[273],13:[273],14:[256,529],15:[256,570],
 19:[205,529],21:[221,612],22:[239,570],24:[290,529],30:[290,612],32:[256,570]
}
function route(t){
 if(t.type===122)return [221]
 return routes[t.category] || (t.filter?[t.filter]:null)
}
async function selectFilter(io,t,listing,menu,same){
 const target=route(t)
 if(!target)throw Error('当前页未找到装备，尚未配置分类 '+t.category+' '+t.name)
 const [y,x]=target
 await io.click([487,101,24,12],listing,400,menu)
 if(y===393){
  // A curved move down the entire menu can close it before the click.
  await io.hover(487,y,menu)
  const ref=await io.see()
  if(!menu(ref))throw Error('全装备菜单已关闭')
  return io.click([487,y,22,8],f=>menu(f)&&same(f,ref,466,228,39,62,6),580,listing)
 }
 if(!x)return io.click([487,y,23,10],menu,550,listing)
 await io.hover(487,y,menu)
 const expanded=f=>menu(f)&&f[y*720+468]<170
 // Move horizontally before click so the curved approach cannot leave the submenu.
 await io.hover(x,y,expanded)
 const sub=await io.see()
 if(!expanded(sub))throw Error('装备子菜单未展开')
 return io.click([x,y,22,10],f=>expanded(f)&&same(f,sub,662,y-9,54,18,6),550,listing)
}
module.exports={route,selectFilter}
