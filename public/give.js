(function(){
  if(!document.getElementById("g-go")) return;
  // Online giving: Stripe Checkout via a Netlify Function. Same endpoint and payload as before.
  var GIVE_ENDPOINT="/.netlify/functions/create-checkout-session";
  var GIVE_MIN=1, GIVE_MAX=10000; // dollars; the server enforces its own limits too
  var amt=50, freq="once", busy=false;
  var IMPACT=[[500,"Covers a month of help for a rider in crisis."],[250,"Launches a new Road Crew with training and materials."],[100,"Equips a new Road Crew leader with the Field Guide and training."],[25,"Welcomes a new rider at a bike night, with follow-up."],[0,"Every gallon counts. Thank you."]];
  var AMOUNT_RE=/^\d+(?:\.\d{0,2})?$/;
  function fmt(n){return "$"+n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,",");}
  function parseAmount(raw){
    var s=String(raw||"").trim().replace(/^\$/,"").replace(/,/g,"");
    if(s==="") return {amt:0, bad:false};
    if(!AMOUNT_RE.test(s)) return {amt:0, bad:true};
    var n=parseFloat(s);
    return {amt:isNaN(n)?0:n, bad:false};
  }
  function updateGive(){
    var label=fmt(amt)+(freq==="monthly"?" / mo":"");
    document.getElementById("g-readout").textContent=label;
    if(!busy) document.getElementById("g-go").textContent=amt>0?"Give "+label:"Enter an amount";
    var line=IMPACT.find(function(r){return amt>=r[0]});
    document.getElementById("g-impact").textContent=amt>0?line[1]+(freq==="monthly"?" Every month.":""):"";
    var m=freq==="monthly";
    document.getElementById("g-consent-wrap").hidden=!m;
    if(!m)document.getElementById("g-consent").checked=false;
    document.getElementById("g-consent-amt").textContent=fmt(amt);
  }
  document.querySelectorAll("[data-amt]").forEach(function(b){b.onclick=function(){
    if(busy)return;
    document.querySelectorAll("[data-amt]").forEach(function(x){x.setAttribute("aria-pressed","false")});
    b.setAttribute("aria-pressed","true");
    var other=b.dataset.amt==="other";
    document.getElementById("g-other-wrap").hidden=!other;
    if(other){amt=parseAmount(document.getElementById("g-other").value).amt;document.getElementById("g-other").focus();}
    else amt=+b.dataset.amt;
    clearInvalid();
    updateGive();
  }});
  document.getElementById("g-other").oninput=function(){amt=parseAmount(this.value).amt;clearInvalid();updateGive();};
  document.querySelectorAll("[data-freq]").forEach(function(b){b.onclick=function(){
    if(busy)return;
    document.querySelectorAll("[data-freq]").forEach(function(x){x.setAttribute("aria-pressed","false")});
    b.setAttribute("aria-pressed","true");freq=b.dataset.freq;clearInvalid();updateGive();
  }});
  var gGo=document.getElementById("g-go"), gErr=document.getElementById("g-err"), gErrText=document.getElementById("g-err-text"), gOther=document.getElementById("g-other"), gConsent=document.getElementById("g-consent"), gResult=document.getElementById("g-result"), attempt=null, attemptSig="";
  function attemptFor(sig){if(sig!==attemptSig||!attempt){attemptSig=sig;attempt=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():null;}return attempt;}
  function clearInvalid(){
    gOther.removeAttribute("aria-invalid");
    gOther.setAttribute("aria-describedby","g-limits");
    gConsent.removeAttribute("aria-invalid");
    gConsent.removeAttribute("aria-describedby");
    gGo.removeAttribute("aria-invalid");
    gGo.removeAttribute("aria-describedby");
    gErrText.textContent="";
    gErr.classList.remove("has-msg");
  }
  function giveErr(msg, field){
    gErrText.textContent=msg||"";
    gErr.classList.toggle("has-msg", !!msg);
    if(!msg){clearInvalid();return;}
    if(!field)return;
    field.setAttribute("aria-invalid","true");
    field.setAttribute("aria-describedby","g-err");
  }
  function setBusy(on){
    busy=on;
    gGo.disabled=on;
    gGo.setAttribute("aria-busy",on?"true":"false");
    document.querySelectorAll("[data-amt],[data-freq]").forEach(function(el){el.disabled=on;});
    gOther.disabled=on;
    gConsent.disabled=on;
    if(on) gGo.textContent="Opening secure checkout…";
    else updateGive();
  }
  gConsent.onchange=function(){clearInvalid();};
  gGo.onclick=function(){
    if(busy)return;
    clearInvalid();
    var otherOn=!document.getElementById("g-other-wrap").hidden;
    if(otherOn){
      var parsed=parseAmount(gOther.value);
      if(parsed.bad){giveErr("Please enter dollars and cents only, like 25 or 25.50.", gOther);gOther.focus();return;}
      amt=parsed.amt;
      updateGive();
    }
    if(!(amt>0)){giveErr("Enter an amount to give.", otherOn?gOther:gGo);if(otherOn)gOther.focus();else gGo.focus();return;}
    if(amt<GIVE_MIN||amt>GIVE_MAX){giveErr("Please enter an amount from "+fmt(GIVE_MIN)+" to "+fmt(GIVE_MAX)+".", otherOn?gOther:gGo);if(otherOn)gOther.focus();return;}
    var cents=Math.round(amt*100);
    if(Math.abs(amt*100-cents)>1e-6){giveErr("Please enter dollars and cents only, like 25 or 25.50.", gOther);gOther.focus();return;}
    if(freq==="monthly"&&!gConsent.checked){giveErr("Please check the box to confirm your monthly gift.", gConsent);gConsent.focus();return;}
    var payload={amount_cents:cents,frequency:freq==="monthly"?"monthly":"one_time",currency:"usd"};
    if(freq==="monthly")payload.monthly_consent=true;
    var key=attemptFor(payload.frequency+":"+cents);
    if(key)payload.idempotency_key=key;
    setBusy(true);
    fetch(GIVE_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)})
      .then(function(r){return r.json().catch(function(){return {};}).then(function(d){return {ok:r.ok,d:d};});})
      .then(function(res){
        if(res.ok&&res.d&&typeof res.d.url==="string"&&res.d.url.indexOf("https://checkout.stripe.com/")===0){window.location.assign(res.d.url);return;}
        setBusy(false);giveErr((res.d&&res.d.error)||"Something went wrong starting your gift. Please try again.", gGo);gGo.focus();
      })
      .catch(function(){setBusy(false);giveErr("We couldn't reach our giving page. Check your connection and try again.", gGo);gGo.focus();});
  };
  addEventListener("pageshow",function(e){if(e.persisted){attempt=null;if(busy)setBusy(false);}});
  (function(){
    var p; try{p=new URLSearchParams(location.search).get("donation");}catch(_){return;}
    if(p!=="success"&&p!=="cancel")return;
    gResult.className="g-result"+(p==="cancel"?" cancel":"");
    gResult.innerHTML=p==="success"
      ?"<strong>Thank you for giving</strong>Your gift was submitted. You'll get an email confirmation from Stripe, our payment processor."
      :"<strong>Gift cancelled</strong>You weren't charged. You can choose an amount and try again anytime.";
    gResult.hidden=false;
    if(document.getElementById("v-give")){
      window.__donationView="give";
      try{history.replaceState(null,"",location.pathname+"#give");}catch(_){}
    }else{
      try{history.replaceState(null,"",location.pathname);}catch(_){}
    }
    setTimeout(function(){gResult.focus();},50);
  })();
  updateGive();
})();
