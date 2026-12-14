// Odyssey Academy: self-contained learning library and quiz UI.
const ACADEMY = [
 {world:"Go Foundations", lessons:[
  ["What is Go?","Go is a compiled, statically typed language. Source code is compiled before it runs. It is designed to be readable and efficient.","fmt.Println(\"Hello, world!\")","fmt is a package. Println writes a line to standard output."],
  ["Variables","A variable is a named place for a value. Use := for short declaration inside a function, or var when you want to state the type.","name := \"Ada\"\nage := 21\nvar score int = 0",":= creates and infers a variable. var can declare a variable with an explicit type."],
  ["Types","Common Go types include int, float64, string and bool. Go does not silently mix different numeric types.","var count int = 4\nvar price float64 = 2.5\nready := true","Use int for whole numbers, float64 for decimal numbers, string for text and bool for true/false."],
  ["Operators","Arithmetic: + - * / %. Comparisons: == != < > <= >=. Logical operators: && || !.","x := 10\ny := 3\nfmt.Println(x%y)","% gives the remainder. 10 divided by 3 leaves remainder 1."],
  ["Conditions","if and else choose which code runs. Go conditions do not need parentheses.","if score >= 50 {\n fmt.Println(\"Pass\")\n} else {\n fmt.Println(\"Try again\")\n}","Only one branch runs. The condition must be a bool."],
  ["Loops","Go uses for for looping. A classic loop has initialization, condition and post statement.","for i := 0; i < 3; i++ {\n fmt.Println(i)\n}","This prints 0, 1, 2. The condition is checked before each iteration."],
  ["Functions","Functions package reusable logic. Parameters have types and a function may return one or more values.","func add(a int, b int) int {\n return a+b\n}","Call add(2, 3) to receive 5. Return types follow the parameter list."],
  ["Arrays and slices","An array has a fixed length. A slice is a flexible view over an underlying array. append can grow a slice.","nums := []int{2,4}\nnums = append(nums, 6)\nfmt.Println(len(nums))","len reports the current number of elements: 3."],
  ["Maps","A map stores key/value pairs. A lookup can return both the value and whether the key exists.","ages := map[string]int{\"Mina\": 20}\nage, ok := ages[\"Mina\"]","ok is true when the key exists. Map iteration order is not guaranteed."],
  ["Structs and methods","A struct groups fields into one type. A method is a function with a receiver.","type Player struct { Name string; Level int }","Use player.Level to read a field. Methods can use value or pointer receivers."],
  ["Pointers","A pointer stores the address of a value. * reads or changes the value at that address; & takes an address.","n := 7\np := &n\n*p = 9","After the assignment, n is 9. A pointer receiver can update the original struct."],
  ["Interfaces","An interface describes behaviour through a set of methods. A type satisfies an interface by implementing those methods.","type Speaker interface { Speak() string }","Go uses implicit interface satisfaction: no implements keyword is required."],
  ["Errors","Go commonly returns errors as values. Check them instead of ignoring them.","value, err := strconv.Atoi(\"42\")\nif err != nil { return err }","A nil error means success. Handle the error path explicitly."]
 ]},
 {world:"Crypto & Web3",lessons:[
  ["What is a blockchain?","A blockchain is a shared ledger replicated across a network. Transactions are grouped into blocks and linked cryptographically.","Transaction → validation → block → shared ledger","Consensus lets network participants agree on the ledger state."],
  ["Public and private keys","A wallet uses cryptographic keys. The public address can be shared; the private key or seed phrase must stay secret.","Private key → public key → address","Never paste a seed phrase or private key into a website, chat, or game."],
  ["Wallets","A wallet manages keys and asks the user to approve actions. Connecting a wallet is not the same as approving a transaction.","Connect → inspect request → approve or reject","The wallet popup should show what the user is signing. Reject anything unexpected."],
  ["Transactions","A transaction is a signed request to change blockchain state. It may need fees and network confirmation.","Build → sign in wallet → broadcast → confirm","A game should wait for confirmation and verify the resulting chain state."],
  ["Smart contracts","A smart contract is code deployed to a blockchain. Its public functions can be called by transactions or queried for read-only data.","Call function → validate → update state","Never assume a button click means a transaction succeeded; verify the chain result."],
  ["Gas and fees","Gas measures computational work. Networks use fees to limit spam and compensate validators.","More computation or storage can mean higher fees.","Keep on-chain operations small and explain expected fees before asking for approval."],
  ["Consensus","Consensus is how network participants agree which transactions and state changes are accepted.","Propose → validate → commit","Different networks use different consensus designs and security assumptions."],
  ["Hashing","A cryptographic hash maps input data to a fixed-size digest. Small input changes produce very different digests.","data → hash(data)","Hashes help identify data and link blocks; a hash alone does not encrypt data."],
  ["Security basics","Beware of phishing, fake wallet popups, malicious approvals, exposed secrets and unaudited contracts.","Pause → verify domain → inspect transaction → approve","Use a test wallet and testnet while learning. Never risk funds to test a game."]
 ]},
 {world:"Gno",lessons:[
  ["What is Gno?","Gno is a smart-contract platform using a Go-like language and realms. Gno.land realms can store state and expose functions.","Realm = package + persistent on-chain state","Go and Gno are related, but they are not identical. Check the current Gno language and platform documentation."],
  ["Go vs Gno","Go programs usually run as processes. A Gno realm runs in a blockchain environment where state changes are recorded through transactions.","Go process memory ≠ persistent realm state","A realm must follow platform rules for determinism, state and transaction execution."],
  ["Realm state","Package-level variables in a realm can persist between successful transactions.","var score int\nfunc Add(cur realm) { score++ }","A successful transaction can update persistent state; a read-only query should not mutate it."],
  ["Transactions and callers","A realm function can inspect its call context and enforce who may call it.","Validate caller → validate input → update state","Access control must be enforced by the realm, not only by hiding a frontend button."],
  ["Determinism","Consensus systems need every validator to compute the same result. Avoid behaviour that depends on local clocks, random sources or external network responses.","Same state + same input → same result","Keep consensus-critical logic deterministic and validate inputs."],
  ["Testing a realm","Tests check expected results, failure cases and state transitions before deployment.","test success + test invalid call + test repeated call","Test ordering, permissions, duplicate submissions and edge cases."]
 ]}
];
const AQ = [
 ["What does := do in a Go function?",["Declares a new variable","Deletes a variable","Compares two values"],0,"Short variable declaration creates a variable and infers its type."],
 ["What does len([]int{2,4,6}) return?",["2","3","6"],1,"There are three elements in the slice."],
 ["Which operator means logical AND?",["||","&&","!"],1,"&& is true only when both conditions are true."],
 ["What does a pointer store?",["A value's address","A file name","A package"],0,"A pointer refers to the memory location of a value."],
 ["Does a wallet connection automatically approve a transaction?",["Yes","No"],1,"Connection and transaction approval are separate actions."],
 ["Should a seed phrase be shared with a game?",["Yes","Never"],1,"A seed phrase gives control over the wallet. Keep it private."],
 ["What is gas?",["A theme in a game","A measure of computation","A wallet password"],1,"Gas measures computational work and helps price network usage."],
 ["What is a Gno realm?",["A persistent on-chain package","A browser tab","A private key"],0,"A realm is a package with persistent state on Gno.land."],
 ["Why verify a transaction on chain?",["A click is not proof of success","To change the screen colour","To reveal a seed phrase"],0,"Only chain confirmation and state verification prove the action succeeded."]
];
let academyWorld=0, academyLesson=0, academyScore=0, academyAsked=0;
function academyOpen(){
 const panel=document.getElementById("academy"); if(!panel)return;
 panel.hidden=false; if(window.game)window.game.state.open=true; document.getElementById("book").hidden=true;
 document.getElementById("puzzle").hidden=true; document.getElementById("win").hidden=true;
 document.getElementById("academyWorld").innerHTML=ACADEMY.map((w,i)=>'<button data-world="'+i+'">'+w.world+'</button>').join("");
 document.querySelectorAll("[data-world]").forEach(b=>b.onclick=()=>{academyWorld=+b.dataset.world;academyLesson=0;academyRender();});
 academyRender();
}
function academyRender(){
 const w=ACADEMY[academyWorld], lesson=w.lessons[academyLesson];
 document.querySelectorAll("[data-world]").forEach((b,i)=>b.classList.toggle("active",i===academyWorld));
 const total=ACADEMY.reduce((n,x)=>n+x.lessons.length,0);
 const before=ACADEMY.slice(0,academyWorld).reduce((n,x)=>n+x.lessons.length,0);
 document.getElementById("academyProgressFill").style.width=((before+academyLesson+1)/total*100)+"%";
 document.getElementById("academyTitle").textContent=w.world+" · "+(academyLesson+1)+"/"+w.lessons.length;
 document.getElementById("academyLessonName").textContent=lesson[0];
 document.getElementById("academyExplain").textContent=lesson[1];
 document.getElementById("academyCode").textContent=lesson[2];
 document.getElementById("academyTip").textContent=lesson[3];
 document.getElementById("academyPrev").disabled=academyLesson===0;
 document.getElementById("academyNext").textContent=academyLesson===w.lessons.length-1?"Quiz time":"Next lesson";
}
function academyQuiz(){
 const q=AQ[academyAsked%AQ.length]; document.getElementById("academyQuizQ").textContent=q[0];
 document.getElementById("academyAnswers").innerHTML=q[1].map((a,i)=>'<button data-answer="'+i+'">'+a+'</button>').join("");
 document.querySelectorAll("[data-answer]").forEach(b=>b.onclick=()=>{
  const ok=+b.dataset.answer===q[2]; if(ok)academyScore++;
  document.getElementById("academyFeedback").textContent=(ok?"Correct! ":"Not quite. ")+q[3]+"  Score: "+academyScore+"/"+(academyAsked+1);
  academyAsked++; document.getElementById("academyNextQ").hidden=false;
  document.querySelectorAll("[data-answer]").forEach(x=>x.disabled=true);
 });
 document.getElementById("academyNextQ").hidden=true;
}
document.addEventListener("DOMContentLoaded",()=>{
 const panel=document.getElementById("academy"); if(!panel)return;
 const academyButton=document.getElementById("academyBtn");
 if(academyButton)academyButton.onclick=academyOpen;
 window.openOdysseyAcademy=academyOpen;
 document.getElementById("academyClose").onclick=()=>{
  panel.hidden=true;
  if(window.game){
   if(window.game.state.won){document.getElementById("win").hidden=false;window.game.state.open=true;}
   else window.game.state.open=false;
  }
 };
 document.getElementById("academyPrev").onclick=()=>{academyLesson--;academyRender();};
 document.getElementById("academyNext").onclick=()=>{
  if(academyLesson<ACADEMY[academyWorld].lessons.length-1){academyLesson++;academyRender();}
  else {document.getElementById("academyStudy").hidden=true;document.getElementById("academyQuizBox").hidden=false;academyQuiz();}
 };
 document.getElementById("academyNextQ").onclick=()=>{academyQuiz();};
 document.getElementById("academyQuizBtn").onclick=()=>{panel.hidden=false;document.getElementById("academyStudy").hidden=true;document.getElementById("academyQuizBox").hidden=false;academyQuiz();};
 document.getElementById("winAcademy").onclick=()=>{document.getElementById("win").hidden=true;academyOpen();};
});
