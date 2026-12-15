// The in-game Academy now routes learners to the dedicated Go interface.
// Python and Go have separate full learning experiences in python.html and go.html.
function openGoLesson(lesson=0){location.href="./go.html?lesson="+encodeURIComponent(lesson);}
window.openOdysseyAcademy=()=>openGoLesson(0);
window.openOdysseyLesson=(worldIndex,lessonIndex=0)=>openGoLesson(lessonIndex);
document.addEventListener("DOMContentLoaded",()=>{
 const go= document.getElementById("academyBtn");
 if(go) go.onclick=()=>openGoLesson(0);
 const close=document.getElementById("academyClose");
 if(close) close.onclick=()=>{document.getElementById("academy").hidden=true;if(window.game)window.game.state.open=false;};
 const next=document.getElementById("winAcademy");
 if(next) next.onclick=()=>openGoLesson(0);
});
