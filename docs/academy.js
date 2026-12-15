// The Academy is part of the same Odyssey game; no separate language sites.
window.openOdysseyAcademy = () => {
 const panel=document.getElementById("academy");
 if(panel) panel.hidden=false;
 if(window.game) window.game.state.open=true;
};
document.addEventListener("DOMContentLoaded",()=>{
 const close=document.getElementById("academyClose");
 if(close) close.onclick=()=>{
  const panel=document.getElementById("academy");
  if(panel) panel.hidden=true;
  if(window.game) window.game.state.open=false;
 };
 const next=document.getElementById("winAcademy");
 if(next) next.onclick=()=>{
  const win=document.getElementById("win");
  if(win) win.hidden=true;
  window.openOdysseyAcademy();
 };
 const academy=document.getElementById("academyBtn");
 if(academy) academy.onclick=()=>window.openOdysseyAcademy();
});
