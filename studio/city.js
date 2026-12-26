// An illustrated topology. No map tiles, vendor traces or geographic coordinates.
export function city(){
 let seed=82731
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const rect=(x,y,w,h,c,r=2)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>'
 let out='<defs><linearGradient id="water" x2="0" y2="1"><stop stop-color="#7bc6ec"/><stop offset="1" stop-color="#aae3f6"/></linearGradient><g id="tree"><ellipse rx="5" ry="3" cx="2" cy="2" fill="#789a7344"/><circle r="4" fill="#92c9a0"/><circle r="3.4" cx="-1" cy="-1.6" fill="#b1dfab"/></g></defs>'+rect(-900,-800,3000,2400,'#fcfcf9')
 const tree=(x,y,r=1)=>'<use href="#tree" transform="translate('+x+' '+y+') scale('+r+')"/>'
 out+='<g transform="rotate(-12 550 350) skewX(7)">'
 for(let i=-5;i<16;i++)for(let j=-6;j<15;j++){
  let x=i*97+Math.floor(i/4)*9,y=j*73+Math.floor(j/3)*10
  const garden=rand()<.13
  out+=rect(x,y,89,65,garden?'#cce7c1':'#e8e8e2',6)
  if(garden){
   out+='<path d="M'+x+' '+(y+40)+' q38 -33 89 -4" fill="none" stroke="#f5f5dd" stroke-width="4"/>'
   for(let a=0;a<16;a++)out+=tree(x+6+rand()*77,y+5+rand()*55,.65+rand()*.7)
  }else{
   for(let a=0;a<3;a++)for(let b=0;b<2;b++){
    const xx=x+6+a*27,yy=y+7+b*28
    if(rand()<.15){out+=tree(xx+8,yy+8);continue}
    const w=11+rand()*12,h=9+rand()*11,z=2+rand()*5
    out+=rect(xx+2,yy+2,w+2,h+1,'#cdd0cd')+rect(xx,yy-z,w,h+z,'#dadcd8')+rect(xx,yy-z,w,h,rand()<.5?'#f7f7f3':'#efefed')
   }
  }
 }
 out+='</g>'
 const river='M-500 330 C-100 320 32 405 224 356 S471 326 590 346 S810 399 984 337 S1340 272 1700 357'
 const line=(d,c,w)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>'
 out+=line(river,'#fff',102)+line(river,'#c3e5b8',91)+line(river,'#e5f1d3',64)+line(river,'#66b5da',51)+line(river,'url(#water)',47)
 for(let x=-50;x<1200;x+=9){
  const y= x<224?366-10*(x/224):x<590?356-24*Math.sin((x-224)/366*Math.PI)-10*(x-224)/366:x<984?346+24*Math.sin((x-590)/394*Math.PI):337-(x-984)*.26
  for(let dir of [-1,1])if(rand()>.2)out+=tree(x,y+dir*(35+rand()*6),.7+rand()*.7)
 }
 for(const [x,y] of [[80,366],[376,331],[745,370],[1032,321]]){
  const d='M'+(x-14)+' '+(y-64)+' l28 128'
  out+=line(d,'#83969d44',25)+line(d,'white',21)+line(d,'#e3e4df',13)+'<path d="'+d+'" stroke="white" stroke-width="2" stroke-dasharray="7 6"/>'
 }
 return out+'<text x="523" y="343" transform="rotate(8 523 343)" fill="#257aa1" font-size="15" font-weight="600" letter-spacing="9">北小河</text>'
}
