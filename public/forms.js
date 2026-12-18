(function(){
  var STATES=["AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY"];

  function sendForm(f,errEl,done){
    var btn=f.querySelector('button[type="submit"]'); var t=btn.textContent; btn.disabled=true; btn.textContent="Sending…";
    fetch("/",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(new FormData(f)).toString()})
      .then(function(r){if(!r.ok)throw new Error(r.status);done();})
      .catch(function(){errEl.textContent="Your form didn't go through. Check your connection and try again.";errEl.hidden=false;})
      .then(function(){btn.disabled=false;btn.textContent=t;});
  }
  function fillStates(select){
    if(!select)return;
    STATES.forEach(function(s){var o=document.createElement("option");o.textContent=s;select.appendChild(o);});
  }

  var form=document.getElementById("intake");
  if(form){
    fillStates(document.getElementById("i-state"));
    var err=document.getElementById("i-err");
    form.addEventListener("submit",function(e){
      e.preventDefault();
      var need=[["i-first","first name"],["i-last","last name"],["i-email","email"],["i-city","city"],["i-state","state"],["i-why","who you hope to reach"]];
      var missing=need.filter(function(n){return !document.getElementById(n[0]).value.trim()}).map(function(n){return n[1]});
      var email=document.getElementById("i-email").value.trim();
      if(missing.length){err.textContent="Please add your "+missing.join(", ")+".";err.hidden=false;return;}
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){err.textContent="That email doesn't look right. Check it and try again.";err.hidden=false;return;}
      if(!document.getElementById("i-agree").checked){err.textContent="Please check the box confirming the leader standards.";err.hidden=false;return;}
      err.hidden=true;
      document.getElementById("ok-title").textContent="Thanks for raising your hand, "+document.getElementById("i-first").value.trim()+".";
      document.getElementById("ok-email").textContent=email;
      sendForm(form,err,function(){form.hidden=true; document.getElementById("intake-ok").hidden=false;});
    });
    document.getElementById("ok-reset").onclick=function(){form.reset();form.hidden=false;document.getElementById("intake-ok").hidden=true;};
  }

  var pForm=document.getElementById("partner-form");
  if(pForm){
    fillStates(document.getElementById("p-state"));
    var pErr=document.getElementById("p-err");
    pForm.addEventListener("submit",function(e){
      e.preventDefault();
      var need=[["p-church","church name"],["p-name","name"],["p-email","email"],["p-city","city"],["p-state","state"]];
      var missing=need.filter(function(n){return !document.getElementById(n[0]).value.trim()}).map(function(n){return n[1]});
      var em=document.getElementById("p-email").value.trim();
      if(missing.length){pErr.textContent="Please add your "+missing.join(", ")+".";pErr.hidden=false;return;}
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){pErr.textContent="That email doesn't look right. Check it and try again.";pErr.hidden=false;return;}
      pErr.hidden=true;
      document.getElementById("p-ok-title").textContent="Thank you, "+document.getElementById("p-church").value.trim()+".";
      document.getElementById("p-ok-email").textContent=em;
      sendForm(pForm,pErr,function(){pForm.hidden=true; document.getElementById("partner-ok").hidden=false;});
    });
    document.getElementById("p-ok-reset").onclick=function(){pForm.reset();pForm.hidden=false;document.getElementById("partner-ok").hidden=true;};
  }
})();
