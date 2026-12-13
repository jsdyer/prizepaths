import {filter,prepare,links,stats,unique,timeline,decade,exportCSV,serialize,keys} from "./model.mjs";
import {firstAward,examples,pageSize} from "./presets.mjs";

const $=id=>document.getElementById(id);
const num=n=>n.toLocaleString("en-CA");
const named=(number,label)=>num(number)+" "+label+(number===1?"":"s");
const place=a=>[a.city,a.country].filter(Boolean).join(", ");
const text=(tag,s)=>{const n=document.createElement(tag); n.textContent=s; return n;};
function button(label,fn) {
  const b=text("button",label);
  b.type="button";
  b.onclick=fn;
  return b;
}
const data=async filename=>{
  const res=await fetch("./data/"+filename+".json");
  if(!res.ok) throw Error(res.status);
  return res.json();
};
function toggle(on) {
  $("places").hidden=!on;
  $("toggle").setAttribute("aria-expanded",on);
  const active=["city","country","institution","based","kind"].filter(id=>$(id).value).length;
  $("toggle").textContent="Places & universities"+(active?" ("+active+")":"")+(on?" −":" +");
}
function start(raw,meta) {
  if(meta.records!==raw.length) throw Error("Mismatched capture");
  const all=prepare(raw);
  const years=timeline(all,meta.first,meta.last);
  let results=[], selected=0, page=0, csvURL;
  const range=meta.first+"–"+meta.last;
  $("edition").textContent=num(meta.count)+" laureates · "+range+" · Checked "+meta.checked_at.slice(0,10)+" UTC · Weekly refresh";
  $("range").textContent="Entries, "+range+". Choose a bar to narrow the years. Other filters apply to all bars.";
  function options(id,items) {
    for(const name of unique(items)) $(id).append(new Option(name,name));
  }
  options("field",all.map(r=>r.field));
  options("country",all.map(r=>r.birth?.country));
  options("cities",all.map(r=>r.birth?.city));
  const affiliations=all.flatMap(r=>r.affiliations);
  options("schools",affiliations.map(a=>a.name));
  options("based",affiliations.map(a=>a.country));
  for(const {year} of years) $("period").append(new Option(year+"s",year));
  const read=()=>Object.fromEntries(keys.map(k=>[k,$(k).value]));
  function hash(push=false) {
    const target=serialize(read(),results[selected]?.slug);
    if (location.hash!==target) history[push?"pushState":"replaceState"](null,"",target);
    $("copied").textContent="";
    $("copy").textContent="Copy view";
  }
  function focus() {
    $("profile").focus({preventScroll:true});
    if ($("profile").getBoundingClientRect().top<0 || $("profile").getBoundingClientRect().top>window.innerHeight*.5)
      $("profile").scrollIntoView({block:"start"});
  }
  function select(i,push=true,focusProfile=false) {
    selected=i;
    page=Math.floor(i/pageSize);
    if(results.length) {
      renderProfile(results[i]);
      showList();
    }
    hash(push);
    if(focusProfile) focus();
  }
  function pivot(row,params={}) {
    set({...params,award:row.slug},true);
    if(results.length)focus();
  }
  function renderProfile(r) {
    $("badge").textContent=r.year+"   ·   "+r.field;
    $("rank").textContent=num(selected+1)+" / "+num(results.length);
    $("person").textContent=r.name;
    $("full").textContent=r.full || (r.organization?"Organization":"");
    $("full").hidden=!$("full").textContent;
    $("motivation").textContent="“"+r.motivation+"”";
    $("trail").replaceChildren();
    function point(label,content,extra) {
      const item=document.createElement("div");
      item.append(text("span",label),content);
      if(extra)item.append(text("small",extra));
      $("trail").append(item);
    }
    if(!r.organization) {
      const label=place(r.birth);
      const origin=label ? button(label,()=>pivot(r,{country:r.birth.country,city:r.birth.city})) : text("strong","Unlisted");
      if(label) origin.title="Show others born here";
      point("Born"+(r.born?" · "+r.born:""),origin);
    }
    for(const a of r.affiliations) {
      const school=button(a.name,()=>pivot(r,{institution:a.name,based:a.country}));
      school.title="Explore this institution";
      point("Affiliation at award",school,place(a));
    }
    if(!r.affiliations.length && !r.organization)point("Affiliation at award",text("strong","No institution listed"));
    point("Share of prize",text("strong",(r.share==="1"?"Full prize":r.share)+(r.status==="received"?"":" · "+r.status)));
    $("facts").href=r.facts;
    $("related").replaceChildren();
    const {shared,again}=links(all,r);
    for(const [name,items] of [["Shared with",shared],["Other awards",again]]) {
      if(!items.length)continue;
      const row=document.createElement("div");
      row.append(text("span",name));
      for(const person of items) {
        const i=results.indexOf(person);
        const label=items===shared?person.name:person.field+" · "+person.year;
        const go=button(label,()=>i<0?pivot(person):select(i,true,true));
        go.title=i<0?"Open this record in the full catalogue":"Open this record";
        row.append(go);
      }
      $("related").append(row);
    }
    $("previous").disabled=selected===0;
    $("next").disabled=selected===results.length-1;
    $("random").disabled=results.length<2;
  }
  function showList() {
    const offset=page*pageSize;
    const slice=results.slice(offset,offset+pageSize);
    $("list").replaceChildren();
    $("page").textContent=num(offset+1)+"–"+num(offset+slice.length)+" of "+num(results.length);
    $("back").disabled=!page;
    $("forward").disabled=offset+pageSize>=results.length;
    slice.forEach((r,j)=>{
      const b=button("",()=>select(j+offset,true,true));
      b.append(text("span",r.year),text("strong",r.name),text("small",r.field));
      if(j+offset===selected)b.setAttribute("aria-current","true");
      $("list").append(b);
    });
  }
  function periodChange(year) {
    $("period").value=year;
    refresh(results[selected]?.slug,true);
  }
  function bars(f) {
    const counts=timeline(filter(all,{...f,period:""}),meta.first,meta.last);
    const peak=Math.max(1,...counts.map(x=>x.count));
    const active=document.activeElement?.dataset?.decade;
    $("plot").replaceChildren();
    for(const {year,count} of counts) {
      const on=String(year)===f.period;
      const b=button("",()=>periodChange(on?"":year));
      b.dataset.decade=year;
      b.setAttribute("aria-pressed",on);
      b.disabled=count===0 && !on;
      const title=year+"s · "+count+(count===1?" entry":" entries");
      b.setAttribute("aria-label",title);
      b.title=title;
      const bar=text("i","");
      bar.style.height=(count*68/peak)+"px";
      b.append(text("span",count),bar,text("small",year+"s"));
      $("plot").append(b);
      if(String(year)===active)b.focus({preventScroll:true});
    }
    $("all-years").disabled=!f.period;
  }
  function refresh(slug,push=false) {
    const f=read();
    results=filter(all,f);
    const {recipients,entries,prizes}=stats(results);
    $("status").textContent=named(recipients,"laureate")+" · "+named(prizes,"prize")+" · "+num(entries)+(entries===1?" entry":" entries");
    bars(f);
    if(csvURL) URL.revokeObjectURL(csvURL);
    csvURL=URL.createObjectURL(new Blob([exportCSV(results)],{type:"text/csv;charset=utf-8"}));
    $("csv").href=csvURL;
    $("csv").hidden=$("selection").hidden=$("browse").hidden=!entries;
    $("no-results").hidden=!!entries;
    toggle(!$("places").hidden);
    [...$("examples").children].forEach((e,i)=>{
      e.setAttribute("aria-pressed", keys.every(k=>f[k]===(examples[i][k]||"")));
    });
    select(Math.max(0,results.findIndex(r=>r.slug===slug)),push);
  }
  function set(params={}, push=false) {
    for(const key of keys) {
      $(key).value=params[key]||"";
      if($(key).selectedIndex===-1) $(key).selectedIndex=0;
    }
    toggle(["city","country","institution","based","kind"].some(k=>$(k).value));
    refresh(params.award,push);
  }
  for(const preset of examples)$("examples").append(button(preset.label,()=>set(preset,true)));
  $("previous").onclick=()=>select(selected-1,true,true);
  $("next").onclick=()=>select(selected+1,true,true);
  $("random").onclick=()=>select((selected+1+Math.floor(Math.random()*(results.length-1)))%results.length,true,true);
  $("back").onclick=()=>{page--;showList()};
  $("forward").onclick=()=>{page++;showList()};
  $("all-years").onclick=()=>periodChange("");
  $("toggle").onclick=()=>toggle($("places").hidden);
  $("clear").onclick=$("again").onclick=()=>set({},true);
  $("filters").onsubmit=e=>e.preventDefault();
  for(const k of keys)$(k).oninput=()=>refresh(k==="order"?results[selected]?.slug:undefined);
  $("copy").onclick=async()=>{
    try {await navigator.clipboard.writeText(location.href); $("copied").textContent="Link copied.";}
    catch {$("copied").textContent="Copy this page’s address to share the view.";}
  };
  function restore() {
    const params=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
    if(!location.hash)params.award=firstAward;
    set(params);
  }
  window.addEventListener("popstate",restore);
  $("workspace").hidden=false;
  restore();
  $("load").hidden=true;
}
Promise.all([data("awards"), data("status")]).then(([rows,meta])=>start(rows,meta)).catch(()=>{
  $("workspace").hidden=true;
  $("load").textContent="The saved catalogue could not load. Reload this page or use the official API under Sources.";
});
