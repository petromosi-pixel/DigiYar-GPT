/* DigiYar membership access bridge. Server response is the only source of paid entitlements. */
(function(root){
'use strict';
var earlyAccessFree=true;
var state={status:'unknown',planId:'base',planLabel:'پایه',subscription:{active:false,startsAt:null,endsAt:null},features:[],paymentEnabled:false,earlyAccessFree:false};
var pending=null;
function publish(){try{root.dispatchEvent(new root.CustomEvent('digiyar:membership-access-updated',{detail:getState()}))}catch(_){}}
function getState(){return{status:state.status,planId:state.planId,planLabel:state.planLabel,subscription:Object.assign({},state.subscription),features:state.features.slice(),paymentEnabled:state.paymentEnabled,earlyAccessFree:state.earlyAccessFree===true}}
async function isSignedIn(){
 if(earlyAccessFree)return true;
 var auth=root.DigiYarAuth;
 if(!auth||typeof auth.getState!=='function')return false;
 try{
  if(typeof auth.refresh==='function')await auth.refresh();
  return auth.getState().signedIn===true;
 }catch(_){return false}
}
async function refresh(){
 if(pending)return pending;
 pending=(async function(){
  if(!await isSignedIn()){
   state={status:'unauthenticated',planId:'base',planLabel:'پایه',subscription:{active:false,startsAt:null,endsAt:null},features:[],paymentEnabled:false};
   publish();return getState();
  }
  try{
   var response=await root.fetch('/api/membership/access',{method:'GET',cache:'no-store',credentials:'same-origin',headers:{Accept:'application/json'}});
   if(!response.ok)throw new Error('membership_access_unavailable');
   var data=await response.json();
   if(!data||!['base','professional','commercial'].includes(data.planId)||!Array.isArray(data.features))throw new Error('invalid_membership_access_response');
   state={status:'ready',planId:data.planId,planLabel:data.planLabel||({base:'پایه',professional:'حرفه‌ای',commercial:'تجاری'}[data.planId]),subscription:data.subscription||{active:false,startsAt:null,endsAt:null},features:data.features.filter(function(x){return x&&x.enabled===true&&typeof x.id==='string'}).map(function(x){return x.id}),paymentEnabled:data.paymentEnabled===true,earlyAccessFree:data.earlyAccessFree===true};
  }catch(_){state={status:'unavailable',planId:'base',planLabel:'پایه',subscription:{active:false,startsAt:null,endsAt:null},features:[],paymentEnabled:false}}
  publish();return getState();
 })();
 try{return await pending}finally{pending=null}
}
function canAccess(featureId){return state.status==='ready'&&state.features.indexOf(String(featureId||''))!==-1}
function requireFeature(featureId){
 if(canAccess(featureId))return true;
 try{root.dispatchEvent(new root.CustomEvent('digiyar:membership-feature-locked',{detail:{featureId:String(featureId||'')}}))}catch(_){}
 if(typeof root.DigiYarMembershipOpen==='function')root.DigiYarMembershipOpen();
 return false;
}
function guardEvent(event){
 var target=event.target&&event.target.closest?event.target.closest('[data-membership-feature]'):null;
 if(!target)return;
 var featureId=target.getAttribute('data-membership-feature');
 if(canAccess(featureId))return;
 event.preventDefault();event.stopPropagation();if(event.stopImmediatePropagation)event.stopImmediatePropagation();
 if(state.status==='unknown'){
  refresh().then(function(){if(canAccess(featureId)){if(typeof target.click==='function')target.click()}else requireFeature(featureId)}).catch(function(){requireFeature(featureId)});
  return;
 }
 requireFeature(featureId);
}
if(root.document&&typeof root.document.addEventListener==='function'){
 root.document.addEventListener('click',guardEvent,true);
 root.document.addEventListener('submit',guardEvent,true);
}
if(typeof root.addEventListener==='function')root.addEventListener('digiyar:auth-state-changed',function(){refresh()});
root.DigiYarMembershipAccess=Object.freeze({refresh:refresh,getState:getState,canAccess:canAccess,requireFeature:requireFeature});
})(window);
